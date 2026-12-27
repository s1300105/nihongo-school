import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Atmos } from "./atmos";

/**
 * What lies beyond the diorama, for the first-person journey: a sky with clouds, fields and hills around the
 * region, a ring of far mountains (the tallest, snow-capped, beyond the road's end: the way to Tengu's
 * mountain), and cherry petals drifting past the eye. Hidden on the map, where the diorama stands alone.
 */
export const HORIZON = "#f1ece0";

/**
 * `rim`: a town ringed by wooded high ground (tools/world/build.py): the woods then go on outside its edge,
 * left, right and behind (not in front, where the map's camera stands), except where its road leaves.
 */
export function buildScenery(size: [number, number], rim?: { h: number } | null, openings: [number, number][] = [], atmos?: Atmos | null) {
  const group = new THREE.Group();
  const [W, D] = size;
  const land = atmos?.land ?? {};
  const sea = atmos?.clouds?.sea; // a sea of cloud below the town: the fields and hills round it are cloud
  const seaDark = sea ? "#" + new THREE.Color(sea).multiplyScalar(0.92).getHexString() : undefined;

  // The sky: a dome that fades from blue overhead to a warm haze at the horizon.
  const skyTop = new THREE.Color("#7fb6e6");
  const skyHorizon = new THREE.Color(HORIZON);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: { top: { value: skyTop }, horizon: { value: skyHorizon }, night: { value: 0 } },
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader:
        `uniform vec3 top; uniform vec3 horizon; uniform float night; varying vec3 vDir;
         void main(){
           float h = clamp(vDir.y, 0.0, 1.0);
           vec3 c = mix(horizon, top, pow(h, 0.55));
           // at night: stars, and a moon over the far mountains
           vec3 cell = floor(vDir * 260.0);
           float n = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
           c += vec3(step(0.9965, n) * smoothstep(0.04, 0.3, h) * night * (0.6 + 0.4 * n));
           float moon = dot(vDir, normalize(vec3(0.55, 0.32, -0.77)));
           c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.9993, 0.9996, moon) * night);
           c += vec3(1.0, 0.9, 0.7) * pow(max(moon, 0.0), 400.0) * 0.35 * night;
           gl_FragColor = vec4(c, 1.0);
         }`,
    }),
  );
  group.add(sky);
  const sky_ = sky;

  // Fields all around the region (a ring with the region cut out of it).
  const ground = new THREE.Shape();
  ground.moveTo(-1200, -1200).lineTo(1200, -1200).lineTo(1200, 1200).lineTo(-1200, 1200).lineTo(-1200, -1200);
  const hole = new THREE.Path();
  const hw = W / 2 - 0.05;
  const hd = D / 2 - 0.05;
  hole.moveTo(-hw, -hd).lineTo(-hw, hd).lineTo(hw, hd).lineTo(hw, -hd).lineTo(-hw, -hd);
  ground.holes.push(hole);
  const field = new THREE.Mesh(new THREE.ShapeGeometry(ground), new THREE.MeshStandardMaterial({ color: land.field ?? sea ?? "#93bb76", roughness: 1, emissive: sea ?? "#000000", emissiveIntensity: sea ? 0.25 : 0 }));
  field.rotation.x = -Math.PI / 2;
  field.position.y = -0.04;
  field.receiveShadow = true;
  group.add(field);

  const rand = mulberry(11);

  // Low green hills, thick behind the region so its back edge never shows.
  const hillCols = land.hills ?? (sea && seaDark ? [sea, seaDark] : ["#86b26c", "#7aa863"]);
  const hillMat = hillCols.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: sea ? color : "#000000", emissiveIntensity: sea ? 0.25 : 0 }));
  const hillGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const hill = (x: number, z: number, r: number, h: number) => {
    const m = new THREE.Mesh(hillGeo, hillMat[Math.floor(rand() * 2)]);
    m.position.set(x, -0.5, z);
    m.scale.set(r, h, r * (0.7 + rand() * 0.5));
    group.add(m);
  };
  if (rim) {
    // Wooded heights hard against the town's edge, a little higher than its rim, so it is all you see.
    const woods = (land.woods ?? ["#4f7a46", "#5b8650"]).map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    const height = (r: number) => rim.h + 1.5 + rand() * 4 + r * 0.1;
    const wood = (x: number, z: number, r: number) => {
      if (openings.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < r + 10)) return;
      const m = new THREE.Mesh(hillGeo, woods[Math.floor(rand() * 2)]);
      m.position.set(x, -0.5, z);
      m.scale.set(r, height(r), r * (0.8 + rand() * 0.4));
      group.add(m);
    };
    for (let x = -W / 2 - 6; x <= W / 2 + 6; x += 7) {
      const r = 9 + rand() * 5;
      wood(x + rand() * 3, -D / 2 - r * 0.45, r);
    }
    for (let z = -D / 2; z <= D / 2 - 6; z += 7) {
      for (const side of [-1, 1]) {
        const r = 9 + rand() * 5;
        wood(side * (W / 2 + r * 0.45), z + rand() * 3, r);
      }
    }
  } else {
    for (let x = -W / 2 - 10; x <= W / 2 + 10; x += 9) hill(x + rand() * 4, -D / 2 - 12 - rand() * 6, 9 + rand() * 5, 5 + rand() * 5);
  }
  // Rolling hills further out: each kept clear of the region (its own radius past the region's corner).
  const reach = Math.hypot(W / 2, D / 2);
  for (let k = 0; k < 40; k++) {
    const a = rand() * Math.PI * 2;
    const size = 14 + rand() * 22;
    const r = reach + size * 1.25 + 6 + rand() * 110;
    hill(Math.cos(a) * r, Math.sin(a) * r, size, 6 + rand() * 14);
  }

  if (sea) {
    // The sea of cloud: soft, flattened billows all round below the town's edge.
    const billow = new THREE.SphereGeometry(1, 16, 8);
    const seaMat = new THREE.MeshStandardMaterial({ color: sea, roughness: 1, emissive: sea, emissiveIntensity: 0.35 });
    for (let k = 0; k < 140; k++) {
      const a = rand() * Math.PI * 2;
      const r = reach + 4 + rand() * 170;
      const m = new THREE.Mesh(billow, seaMat);
      const s = 7 + rand() * 12;
      m.position.set(Math.cos(a) * r, -1 + rand() * 2, Math.sin(a) * r);
      m.scale.set(s * 1.4, s * 0.28, s);
      group.add(m);
    }
  }

  // Far mountains, pale in the haze; the great one stands beyond the road's end. Each is a cone roughened by
  // noise, coloured from forest at its foot through bare rock to snow (on the tall ones).
  const forest = new THREE.Color(land.forest ?? "#5f8a6f");
  const rockCol = new THREE.Color(land.rock ?? "#8c9ba3");
  const snowCol = new THREE.Color(land.snow ?? "#f7f8fb");
  const mountainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const mountain = (x: number, z: number, r: number, h: number, capped: boolean) => {
    const geo = new THREE.ConeGeometry(r, h, 22, 8, true);
    const p = geo.attributes.position;
    const colors = new Float32Array(p.count * 3);
    const seed = rand() * 100;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const up = (vy + h / 2) / h; // 0 at the foot, 1 at the peak
      const a = Math.atan2(vz, vx);
      const rough = 1 + 0.16 * Math.sin(a * 5 + seed) * (1 - up) + 0.1 * Math.sin(a * 11 + seed * 2) + 0.06 * Math.sin(vy * 0.3 + seed);
      p.setXYZ(i, vx * rough, vy + Math.sin(a * 7 + seed) * h * 0.02 * (1 - up), vz * rough);
      const c = forest.clone().lerp(rockCol, THREE.MathUtils.smoothstep(up, 0.25, 0.6));
      if (capped) c.lerp(snowCol, THREE.MathUtils.smoothstep(up + 0.05 * Math.sin(a * 9 + seed), 0.66, 0.74));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mountainMat);
    m.position.set(x, h / 2 - 3, z);
    m.rotation.y = rand() * Math.PI;
    group.add(m);
  };
  mountain(330, -150, 170, 240, true); // beyond the gate: the way to Tengu's mountain
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + rand() * 0.3;
    const r = 280 + rand() * 200;
    mountain(Math.cos(a) * r, Math.sin(a) * r, 70 + rand() * 80, 80 + rand() * 110, rand() < 0.45);
  }

  // Clouds: soft white clusters high up.
  const cloudCol = atmos?.clouds?.color ?? "#ffffff";
  const cloudMat = new THREE.MeshStandardMaterial({ color: cloudCol, roughness: 1, emissive: cloudCol, emissiveIntensity: atmos?.clouds?.glow ?? 0.25 });
  const puff = new THREE.SphereGeometry(1, 14, 10);
  for (let k = 0; k < (atmos?.clouds?.n ?? 16); k++) {
    const a = rand() * Math.PI * 2;
    const r = 160 + rand() * 260;
    const cloud = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const p = new THREE.Mesh(puff, cloudMat);
      p.position.set((j - 2) * 9 + rand() * 4, rand() * 3, rand() * 6);
      const s = 7 + rand() * 6;
      p.scale.set(s * 1.3, s * 0.55, s);
      cloud.add(p);
    }
    cloud.position.set(Math.cos(a) * r, (atmos?.clouds?.y ?? 70) + rand() * 50, Math.sin(a) * r);
    group.add(cloud);
  }

  // Each material's hills, woods, billows, mountains and clouds drawn at once (docs/依頼/app/2026-12-27_assetsからapp_一人称の旅の描画負荷.md):
  // one by one they were some 60 draws in each of the frame's passes (the picture, its contact shadows, its depth
  // of field, the water's mirror), half of all on the journey.
  together(group, [sky, field]);

  // Cherry petals drifting around the eye.
  const N = 700;
  const pos = new Float32Array(N * 3);
  const drift = new Float32Array(N);
  const petals = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ size: 0.13, map: petalTexture(), transparent: true, depthWrite: false, color: "#ffd2de" }),
  );
  petals.frustumCulled = false;
  let seeded = false;
  const spawn = (i: number, at: THREE.Vector3, anywhere: boolean) => {
    pos[i * 3] = at.x + (rand() - 0.5) * 30;
    pos[i * 3 + 1] = anywhere ? rand() * 9 : 7 + rand() * 3;
    pos[i * 3 + 2] = at.z + (rand() - 0.5) * 30;
    drift[i] = 0.4 + rand() * 0.6;
  };
  group.add(petals);

  /** Moves the petals around the camera. */
  const update = (dt: number, eye: THREE.Vector3, time: number) => {
    for (let i = 0; i < N; i++) {
      if (!seeded) spawn(i, eye, true);
      pos[i * 3] += (0.9 + Math.sin(time * 0.7 + i) * 0.4) * dt;
      pos[i * 3 + 1] -= drift[i] * dt;
      pos[i * 3 + 2] += Math.cos(time * 0.9 + i * 1.7) * 0.3 * dt;
      const far = Math.abs(pos[i * 3] - eye.x) > 15 || Math.abs(pos[i * 3 + 2] - eye.z) > 15;
      if (pos[i * 3 + 1] < -0.2 || far) spawn(i, eye, far);
    }
    seeded = true;
    petals.geometry.attributes.position.needsUpdate = true;
  };

  group.visible = false;
  /** Tints the sky to an area's air: the horizon takes its haze, the zenith leans towards it. */
  const tintSky = (haze: THREE.Color, sky: THREE.Color, night = 0) => {
    skyHorizon.copy(haze);
    skyTop.set(atmos?.skyTop ?? "#7fb6e6").lerp(sky, (atmos?.skyTop ? 0.15 : 0.45) + night * 0.5);
    (sky_.material as THREE.ShaderMaterial).uniforms.night.value = night;
  };
  return { group, update, tintSky, petals };
}

/**
 * Draws the meshes of `group` (and of its groups, but those in `keep`) that share a material as one: copies of one
 * shape as instances of it, different shapes merged into one, in slices round the region so that what is behind the
 * eye is still left out. They stand still: nothing changes but the number of draws.
 */
const SLICES = 8;
function together(group: THREE.Group, keep: THREE.Object3D[]) {
  group.updateMatrixWorld(true);
  const byMaterial = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();
  const where = new THREE.Vector3();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || keep.includes(m) || Array.isArray(m.material)) return;
    // in eight slices round the middle, so that those behind are still left out
    m.getWorldPosition(where);
    const slice = Math.floor(((Math.atan2(where.z, where.x) + Math.PI) / (Math.PI * 2)) * SLICES) % SLICES;
    const key = `${m.material.uuid} ${slice}`;
    const e = byMaterial.get(key) ?? { material: m.material, meshes: [] };
    e.meshes.push(m);
    byMaterial.set(key, e);
  });
  const inverse = group.matrixWorld.clone().invert();
  for (const { material, meshes } of byMaterial.values()) {
    if (meshes.length < 2) continue;
    const at = meshes.map((m) => inverse.clone().multiply(m.matrixWorld));
    let one: THREE.Mesh;
    if (meshes.every((m) => m.geometry === meshes[0].geometry)) {
      const many = new THREE.InstancedMesh(meshes[0].geometry, material, meshes.length);
      at.forEach((a, i) => many.setMatrixAt(i, a));
      many.computeBoundingSphere();
      one = many;
    } else {
      const merged = mergeGeometries(meshes.map((m, i) => m.geometry.clone().applyMatrix4(at[i])));
      if (!merged) continue;
      one = new THREE.Mesh(merged, material);
    }
    one.castShadow = meshes[0].castShadow;
    one.receiveShadow = meshes[0].receiveShadow;
    for (const m of meshes) m.removeFromParent();
    group.add(one);
  }
  // the clouds' groups, now empty
  for (const g of [...group.children]) if ((g as THREE.Group).isGroup && g.children.length === 0) g.removeFromParent();
}

function petalTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  grad.addColorStop(0, "rgba(255,240,245,1)");
  grad.addColorStop(0.6, "rgba(255,190,210,0.9)");
  grad.addColorStop(1, "rgba(255,190,210,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(16, 16, 14, 9, 0.6, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

/** A small seeded random number generator, so the scenery is the same each time. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
