import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { type GLTF, GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { inTurns } from "./turns";

/**
 * The region's model, loaded a tile at a time (tools/world/build.py cuts it into square tiles): only the
 * tiles near where you look are in memory, so a region may be as large as it likes and there may be any
 * number of them. Trees, bushes, rocks, grass tufts and flowers come from the region's kit, a few variants of
 * each loaded once; each tile lists where its copies stand.
 *
 * Everything is drawn batched, by material: whatever number of tiles is loaded, all the roof tiles are one
 * draw, all the plaster one, all the trees one, all the grass one... The batches are made again when a tile
 * comes or goes: all at once before the map shows, and after that a few in each frame, so that no frame is
 * held up (a town's batches take some 70 ms together). Each piece in a batch (a tile's part, a copy of a tree) is left out when it is off screen.
 */

/** How far a tile's ground runs over its edges (metres). */
const LAP = 0.02;

/** Makes a tile's ground a little wider than the tile. Each file rounds its own points, so the edges of two tiles are
 * some millimetres apart, and the bright sky showed between them as a thin line along the ground. */
export function widened([x0, z0, x1, z1]: TileInfo["rect"]) {
  const [w, d] = [1 + (2 * LAP) / (x1 - x0), 1 + (2 * LAP) / (z1 - z0)];
  return new THREE.Matrix4().makeScale(w, 1, d).setPosition(((x0 + x1) / 2) * (1 - w), 0, ((z0 + z1) / 2) * (1 - d));
}

export type TileInfo = { id: string; file: string; rect: [number, number, number, number]; bytes?: number };
/** Where one copy stands: x, y, z, turn about the vertical, scale, variant. */
type Copy = [number, number, number, number, number, number];
/** A piece of geometry with its material and where it stands (the model's node, which also undoes the
 * compression of its positions). */
type Part = { geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4 };

type Tile = {
  info: TileInfo;
  /** set while it loads and once it is in */
  ready?: Promise<void>;
  parts?: Part[];
  copies?: Record<string, Copy[]>;
  /** last time something wanted it, and when it last failed to load (seconds) */
  wanted: number;
  failed?: number;
};

export type WorldOptions = {
  base: string;
  tiles: TileInfo[];
  kit: string;
  scene: THREE.Scene;
  /** Resolves when there is time to make the batches (not while another page is being opened). */
  free: () => Promise<void>;
  /** Whether the map is on the screen: its batches are then made a few in each frame. */
  showing: () => boolean;
  /** Whether what is asked of the map waits for its tiles (a drag): the batches are then made in fewer frames. */
  awaited: () => boolean;
  /** Gets ready what the materials (by name) of a file that has come in need, before the file is put on the map. */
  paint?: (materials: Set<string>) => Promise<void>;
  /** What is slow in dressing a material for the first time, in steps, done before its batch is made. */
  prepare: (material: THREE.Material) => Iterable<unknown>;
  /** Prepares a drawn mesh (its material, shadows); called again for each new batch of the same material. */
  dress: (mesh: THREE.Mesh) => void;
  /** Called with a batch as it is replaced, and with a material no loaded tile uses any more. */
  release: (mesh: THREE.Mesh) => void;
  retire: (material: THREE.Material) => void;
};

/**
 * Lays a piece's numbers out plainly, each attribute in an array of its own, and measures its bounds: once, before it
 * first goes into a batch. (The compressed files weave the attributes together, and a batch copies woven ones number by
 * number, which took most of the time of making it; and a piece goes into a new batch each time a tile comes or goes.)
 */
export function layOut(g: THREE.BufferGeometry) {
  for (const [name, a] of Object.entries(g.attributes)) {
    if (!(a instanceof THREE.InterleavedBufferAttribute)) continue;
    const { array: from, stride } = a.data;
    const { count, itemSize, offset } = a;
    const to = new (from.constructor as new (n: number) => typeof from)(count * itemSize);
    for (let i = 0, at = offset, k = 0; i < count; i++, at += stride) for (let c = 0; c < itemSize; c++) to[k++] = from[at + c];
    g.setAttribute(name, new THREE.BufferAttribute(to, itemSize, a.normalized));
  }
  if (!g.boundingBox) g.computeBoundingBox();
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g;
}

/** How far beyond the wanted reach a tile stays loaded before it is let go (metres). */
const KEEP = 30;

export function createWorld(o: WorldOptions) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (file: string) =>
    new Promise<GLTF>((resolve, reject) => loader.load(`${o.base}/${file}`, resolve, undefined, reject));
  const tiles = new Map<string, Tile>(o.tiles.map((info) => [info.id, { info, wanted: -1 }]));
  const root = new THREE.Group();
  root.name = "world";
  o.scene.add(root);
  let clock = 0;
  let bytes = 0;
  let dirty = false;

  const partsOf = (scene: THREE.Object3D) => {
    scene.updateMatrixWorld(true);
    const parts: Part[] = [];
    scene.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh)
        parts.push({ geometry: mesh.geometry, material: mesh.material as THREE.Material, matrix: mesh.matrixWorld.clone() });
    });
    return parts;
  };

  const painted = async (gltf: GLTF) => {
    const names = new Set<string>();
    gltf.scene.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) names.add(((m as THREE.Mesh).material as THREE.Material).name);
    });
    await o.paint?.(names);
    return gltf;
  };

  // ---- the kit: kind__variant → its parts
  const kit = new Map<string, Part[]>();
  let kitReady: Promise<void> | undefined;
  const getKit = () =>
    (kitReady ??= load(o.kit)
      .then(painted)
      .then((gltf) => {
        for (const node of gltf.scene.children) kit.set(node.name, partsOf(node));
        dirty = true;
      })
      .catch((e) => {
        kitReady = undefined;
        throw e;
      }));

  // ---- the batches
  const materials = new Map<string, THREE.Material>(); // one material per name, shared by its batch
  const shared = (m: THREE.Material) => {
    const have = materials.get(m.name);
    if (have) return have;
    materials.set(m.name, m);
    return m;
  };
  /** What is drawn, by material name: the meshes, and what they were made of (`of`: they are made again when it changes). */
  const batches = new Map<string, { of: string; meshes: THREE.Mesh[] }>();
  const drawn = () => [...batches.values()].flatMap((b) => b.meshes);

  /**
   * Pieces of one material from different files may store an attribute differently (the compression picks
   * per file, and some pieces have no colours): a batch needs them all alike, so the odd ones out get a
   * plain float copy (a missing colour white, a missing coordinate zero).
   */
  function alike(items: { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] }[]) {
    const names = new Set<string>();
    for (const it of items) for (const n of Object.keys(it.geometry.attributes)) names.add(n);
    const want = new Map<string, { size: number; same: boolean }>();
    for (const n of names) {
      const attrs = items.map((it) => it.geometry.getAttribute(n) as THREE.BufferAttribute | undefined);
      const first = attrs[0];
      const same = attrs.every(
        (a) => a && first && a.itemSize === first.itemSize && a.normalized === first.normalized && a.array.constructor === first.array.constructor,
      );
      want.set(n, { size: Math.max(...attrs.map((a) => a?.itemSize ?? 0)), same });
    }
    const indexed = items.some((it) => it.geometry.index);
    return items.map((it) => {
      const g = it.geometry;
      const odd = [...want].some(([n, w]) => !w.same || !g.getAttribute(n));
      if (!odd && (!indexed || g.index)) return it;
      const out = new THREE.BufferGeometry();
      out.boundingBox = g.boundingBox;
      out.boundingSphere = g.boundingSphere;
      const count = g.attributes.position.count;
      for (const [n, w] of want) {
        const src = g.getAttribute(n) as THREE.BufferAttribute | undefined;
        if (w.same && src) {
          out.setAttribute(n, src);
          continue;
        }
        const dst = new THREE.BufferAttribute(new Float32Array(count * w.size), w.size);
        for (let i = 0; i < count; i++) {
          for (let c = 0; c < w.size; c++) {
            const v = src && c < src.itemSize ? src.getComponent(i, c) : n === "color" ? 1 : 0;
            dst.setComponent(i, c, v);
          }
        }
        out.setAttribute(n, dst);
      }
      if (g.index) out.setIndex(g.index);
      else if (indexed) out.setIndex([...Array(count).keys()]);
      return { geometry: out, at: it.at };
    });
  }

  /** One batch: each item a geometry and the matrices of its copies. */
  function batch(material: THREE.Material, given: { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] }[]) {
    for (const it of given) layOut(it.geometry);
    const items = alike(given);
    let vertices = 0;
    let indices = 0;
    let copies = 0;
    for (const it of items) {
      vertices += it.geometry.attributes.position.count;
      indices += it.geometry.index?.count ?? 0;
      copies += it.at.length;
    }
    const b = new THREE.BatchedMesh(copies, vertices, indices, material);
    for (const it of items) {
      const g = b.addGeometry(it.geometry);
      for (const m of it.at) b.setMatrixAt(b.addInstance(g), m);
    }
    b.computeBoundingBox();
    b.computeBoundingSphere();
    return b as unknown as THREE.Mesh;
  }
  const isBatch = (m: THREE.Object3D): m is THREE.BatchedMesh => (m as THREE.BatchedMesh).isBatchedMesh === true;

  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();

  /** Takes a material's batch off the map. */
  function undraw(name: string) {
    for (const m of batches.get(name)?.meshes ?? []) {
      root.remove(m);
      o.release(m);
      if (isBatch(m)) m.dispose();
    }
    batches.delete(name);
  }

  /** What it takes to draw the tiles that are in: step by step: each material whose pieces changed, then the clearing up. */
  function plan(): Iterable<unknown> {
    dirty = false;
    // what to draw, by material name
    type Item = { geometry: THREE.BufferGeometry; at: THREE.Matrix4[] };
    const byName = new Map<string, { material: THREE.Material; items: Item[]; of: string }>();
    const add = (p: Part, at: THREE.Matrix4[], from: string) => {
      const m = shared(p.material);
      let e = byName.get(m.name);
      if (!e) byName.set(m.name, (e = { material: m, items: [], of: "" }));
      e.items.push({ geometry: p.geometry, at });
      e.of += `${p.geometry.uuid} ${from};`;
    };
    const copiesOf = new Map<string, { list: Copy[]; from: string }>();
    for (const t of tiles.values()) {
      if (!t.parts) continue;
      for (const p of t.parts) add(p, [p.matrix], "");
      for (const [kind, list] of Object.entries(t.copies ?? {})) {
        for (const c of list) {
          const key = `${kind}__${c[5]}`;
          let a = copiesOf.get(key);
          if (!a) copiesOf.set(key, (a = { list: [], from: "" }));
          if (!a.from.endsWith(`${t.info.id},`)) a.from += `${t.info.id},`;
          a.list.push(c);
        }
      }
    }
    for (const [key, { list, from }] of copiesOf) {
      const stands = list.map((c) => {
        at.set(c[0], c[1], c[2]);
        q.setFromAxisAngle(up, c[3]);
        size.setScalar(c[4]);
        return new THREE.Matrix4().compose(at, q, size);
      });
      for (const p of kit.get(key) ?? []) add(p, stands.map((m) => m.clone().multiply(p.matrix)), from);
    }
    function* work() {
      for (const [name, { material, items, of }] of byName) {
        if (batches.get(name)?.of === of) continue;
        yield* o.prepare(material);
        let meshes: THREE.Mesh[];
        try {
          meshes = [batch(material, items)];
        } catch (e) {
          // pieces that cannot share a batch (their attributes differ) are drawn one by one
          console.warn(`journey map: ${material.name} drawn unbatched`, e);
          meshes = items.flatMap((it) =>
            it.at.map((m) => {
              const mesh = new THREE.Mesh(it.geometry, material);
              mesh.matrixAutoUpdate = false;
              mesh.matrix.copy(m);
              return mesh;
            }),
          );
        }
        // the old batch goes, the new comes
        undraw(name);
        for (const m of meshes) {
          m.name = material.name;
          m.castShadow = true;
          m.receiveShadow = true;
          o.dress(m);
          root.add(m);
        }
        batches.set(name, { of, meshes });
        yield;
      }
      for (const name of [...batches.keys()]) if (!byName.has(name)) undraw(name);
      // materials nothing loaded uses any more
      const inKit = new Set<THREE.Material>();
      for (const parts of kit.values()) for (const p of parts) inKit.add(p.material);
      for (const [name, m] of materials) {
        if (byName.has(name) || inKit.has(m)) continue;
        materials.delete(name);
        o.retire(m);
        m.dispose();
      }
    }
    return work();
  }

  let gone = false;
  let making: Promise<void> | null = null;
  /** Draws the tiles that are in. While the map shows, a few batches in each frame: a tile that comes or goes in the
   * meantime makes a new plan (what is made already stays). */
  function rebatch(): Promise<void> {
    if (making) return making;
    if (!dirty || gone) return Promise.resolve();
    if (!o.showing()) {
      const left = plan()[Symbol.iterator]();
      while (!left.next().done);
      return Promise.resolve();
    }
    return (making = (async () => {
      try {
        while (dirty && !gone) await inTurns(plan(), { ready: o.free, off: () => dirty || gone, awaited: o.awaited });
      } finally {
        making = null;
      }
    })());
  }

  // ---- the tiles
  function start(t: Tile) {
    t.ready = load(t.info.file)
      .then(painted)
      .then((gltf) => {
        bytes += t.info.bytes ?? 0;
        gltf.scene.traverse((m) => {
          if (typeof m.userData.kit === "string") t.copies = JSON.parse(m.userData.kit);
        });
        t.parts = partsOf(gltf.scene);
        for (const p of t.parts) if (p.material.name === "ground") p.matrix.premultiply(widened(t.info.rect));
        dirty = true;
      })
      .catch((e) => {
        // tried again a few seconds later, if it is still wanted
        t.ready = undefined;
        t.failed = clock;
        throw e;
      });
    return t.ready;
  }

  function free(t: Tile) {
    for (const p of t.parts ?? []) {
      p.geometry.dispose();
      if (materials.get(p.material.name) !== p.material) p.material.dispose(); // (a batch's own one stays)
    }
    t.parts = undefined;
    t.copies = undefined;
    t.ready = undefined;
    dirty = true;
  }

  /** Distance from a point to a tile's rectangle, on the ground. */
  const away = (t: Tile, x: number, z: number) => {
    const [x0, z0, x1, z1] = t.info.rect;
    return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  };

  /** Loads the tiles within `radius` of any of the points; resolves when they (and the kit) are in and batched
   * (`onIn` is called in between). */
  function want(points: THREE.Vector3[], radius: number, onIn?: () => void) {
    const waits: Promise<unknown>[] = [getKit()];
    for (const t of tiles.values()) {
      if (!points.some((p) => away(t, p.x, p.z) <= radius)) continue;
      t.wanted = clock;
      if (!t.ready && t.failed !== undefined && clock - t.failed < 5) continue;
      waits.push(t.ready ?? start(t));
    }
    return Promise.all(waits).then(o.free).then(() => {
      onIn?.();
      return rebatch();
    });
  }

  /** Each frame: keeps the tiles around `focus` loaded and lets go of those long out of reach. */
  let since = 0;
  function update(dt: number, focus: THREE.Vector3, radius: number) {
    clock += dt;
    since += dt;
    if (dirty && kit.size) void rebatch();
    if (since < 0.5) return;
    since = 0;
    want([focus], radius).catch((e) => console.error("journey map: a tile did not load", e));
    for (const t of tiles.values()) {
      // let go of a tile out of reach for a while (not one a journey asked for a moment ago)
      if (t.parts && away(t, focus.x, focus.z) > radius + KEEP && clock - t.wanted > 4) free(t);
    }
  }

  function stats() {
    let loaded = 0;
    for (const t of tiles.values()) if (t.parts) loaded++;
    return { tiles: loaded, of: tiles.size, bytes, batches: drawn().length };
  }

  function dispose() {
    gone = true;
    for (const t of tiles.values()) if (t.parts) free(t);
    for (const m of drawn()) if (isBatch(m)) m.dispose();
    for (const m of materials.values()) m.dispose();
    o.scene.remove(root);
  }

  const clip = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const box = new THREE.Box3();
  const copyAt = new THREE.Matrix4();
  /**
   * The drawn pieces of this material (by name) that may be in the camera's view: each copy's bounds, grown by
   * `margin` metres. Null when it cannot tell (a piece not batched). The map uses it to draw only the part of the
   * water's mirror that shows, and none while no water is on the screen.
   */
  function inView(name: string, camera: THREE.Camera, margin = 0.15) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const seen: THREE.Box3[] = [];
    for (const m of batches.get(name)?.meshes ?? []) {
      if (!isBatch(m)) return null;
      m.updateWorldMatrix(true, false);
      for (let i = 0; i < m.instanceCount; i++) {
        const id = m.getGeometryIdAt(i);
        if (id === undefined || id === null || id < 0) return null;
        m.getMatrixAt(i, copyAt);
        m.getBoundingBoxAt(id, box);
        box.applyMatrix4(copyAt.premultiply(m.matrixWorld)).expandByScalar(margin);
        if (frustum.intersectsBox(box)) seen.push(box.clone());
      }
    }
    return seen;
  }

  return { want, update, stats, dispose, inView };
}
