// Test the actual decoded geometry along the centreline, including kit instances.
const fs = require("node:fs"),
  path = require("node:path");
const THREE = require("three");
const { GLTFLoader } = require("three/addons/loaders/GLTFLoader.js");
const {
  MeshoptDecoder,
} = require("three/addons/libs/meshopt_decoder.module.js");
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const out = process.argv[2];
const step = Number(process.argv[3] ?? 0.12);
if (!Number.isFinite(step) || step <= 0) throw Error("Invalid step");
async function test(region, id) {
  const dir = path.join("apps/web/public/world", region);
  const data = JSON.parse(fs.readFileSync(path.join(dir, "region.json")));
  const road = new THREE.CatmullRomCurve3(
    data.road.map((p) => new THREE.Vector3(...p)),
  );
  const len = road.getLength(),
    points = [];
  const cells = new Map();
  for (let i = 0; i < 8; i++) {
    const a = data.places[i].t,
      b = data.places[i + 1].t,
      count = Math.ceil(((b - a) * len) / step);
    for (let j = 0; j <= count; j++) {
      const t = a + ((b - a) * j) / count,
        p = road.getPointAt(t);
      const s = {
        i: i + 1,
        t,
        x: p.x,
        y: p.y,
        z: p.z,
        h: -Infinity,
        obstacles: [],
      };
      const key = Math.floor(p.x) + "," + Math.floor(p.z);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(s);
      points.push(s);
    }
  }
  const a = new THREE.Vector3(),
    b = a.clone(),
    c = a.clone();
  function mesh(o, m) {
    const g = o.geometry,
      v = g.attributes.position,
      idx = g.index;
    for (let k = 0; k < idx.count; k += 3) {
      for (const [p, j] of [
        [a, 0],
        [b, 1],
        [c, 2],
      ])
        p.fromBufferAttribute(v, idx.getX(k + j)).applyMatrix4(m);
      const x0 = Math.floor(Math.min(a.x, b.x, c.x)),
        x1 = Math.floor(Math.max(a.x, b.x, c.x));
      const z0 = Math.floor(Math.min(a.z, b.z, c.z)),
        z1 = Math.floor(Math.max(a.z, b.z, c.z));
      const den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(den) < 1e-10) continue;
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const list = cells.get(x + "," + z);
          if (!list) continue;
          for (const s of list) {
            const u =
              ((b.z - c.z) * (s.x - c.x) + (c.x - b.x) * (s.z - c.z)) / den;
            const w =
              ((c.z - a.z) * (s.x - c.x) + (a.x - c.x) * (s.z - c.z)) / den;
            if (u < 0 || w < 0 || u + w > 1) continue;
            const y = u * a.y + w * b.y + (1 - u - w) * c.y - s.y;
            if (y <= 0.18 && y > s.h) {
              s.h = y;
              s.mat = o.material.name;
            }
            if (y > 0.18 && y < 1.7)
              s.obstacles.push([o.material.name, Math.round(y * 100)]);
          }
        }
    }
  }
  async function read(file) {
    const buf = fs.readFileSync(path.join(dir, file));
    const { scene } = await loader.parseAsync(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
      "",
    );
    scene.updateMatrixWorld(true);
    return scene;
  }
  const kit = await read(data.kit);
  for (const tile of data.tiles) {
    const scene = await read(tile.file);
    scene.traverse((o) => {
      if (o.isMesh) mesh(o, o.matrixWorld);
      if (o.userData.kit)
        for (const [kind, copies] of Object.entries(JSON.parse(o.userData.kit)))
          for (const [x, y, z, yaw, scale, index] of copies) {
            const mat = new THREE.Matrix4()
              .makeRotationY(yaw)
              .scale(new THREE.Vector3(scale, scale, scale))
              .setPosition(x, y, z);
            kit.getObjectByName(kind + "__" + index).traverse((p) => {
              if (p.isMesh) mesh(p, mat.clone().multiply(p.matrixWorld));
            });
          }
    });
  }
  const bad = points.filter((s) => s.h < -0.18 || s.obstacles.length);
  console.log(
    id,
    points.length,
    bad.length,
    [...new Set(bad.flatMap((s) => s.obstacles.map((x) => x[0])))].join(","),
  );
  fs.writeFileSync(
    path.join(out, id + "-check.json"),
    JSON.stringify({ count: points.length, bad }),
  );
}
(async () => {
  for (const f of fs
    .readdirSync(out)
    .filter((n) => /^n[45]-\d-1\.json$/.test(n))) {
    const { region } = JSON.parse(fs.readFileSync(path.join(out, f)));
    await test(region, f.slice(0, 4));
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
