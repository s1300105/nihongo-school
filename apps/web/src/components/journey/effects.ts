import * as THREE from "three";
import { keepClear } from "./clearing";
import type { Zone } from "./mood";

/**
 * What moves in the air of each area (the region file's `zones[].effect`): mist drifting low over the kappa's
 * wetland, leaves falling in the shrine's woods, fireworks over the festival at night, butterflies over the
 * meadows and dragonflies darting over a pond. Each runs only near its area, so a device only pays for what can be
 * seen. A town's weather (the region file's `weather`) falls everywhere: "rain" is a soft rain around where you
 * are, easing off now and then for a bright spell with a rainbow (`clear` says how bright, 0 to 1).
 */
export function buildEffects(zones: (Zone & { effect?: string | null })[], weather?: string | null) {
  const group = new THREE.Group();
  const updates: ((dt: number, near: number, time: number) => void)[] = [];
  const weights: { zone: Zone; run: (dt: number, near: number, time: number) => void }[] = [];
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  for (const zone of zones) {
    // (a zone may put its effect somewhere of its own: the falls' spray over its pool)
    const [cx, cz] = zone.effectAt ?? zone.at;
    const reach = zone.effectR ?? zone.r;
    // (and hot water anywhere in it may steam, besides: see steamColumns)
    if (zone.steam?.length) weights.push({ zone, run: steamColumns(group, zone.steam, rand) });
    if (zone.effect === "mist") {
      const tex = softDisc();
      const puffs: { s: THREE.Sprite; a: number; r: number; speed: number; y: number }[] = [];
      for (let k = 0; k < 26; k++) {
        const s = new THREE.Sprite(keepClear(new THREE.SpriteMaterial({ map: tex, color: "#f4fbf8", transparent: true, opacity: 0, depthWrite: false, fog: false })));
        const scale = 5 + rand() * 6;
        s.scale.set(scale, scale * 0.45, 1);
        group.add(s);
        puffs.push({ s, a: rand() * Math.PI * 2, r: rand() * reach * 0.75, speed: (0.02 + rand() * 0.03) * (rand() < 0.5 ? -1 : 1), y: 0.5 + rand() * 0.9 });
      }
      weights.push({
        zone,
        run: (dt, near) => {
          for (const p of puffs) {
            p.a += p.speed * dt;
            p.s.position.set(cx + Math.cos(p.a) * p.r, p.y, cz + Math.sin(p.a) * p.r);
            (p.s.material as THREE.SpriteMaterial).opacity = 0.22 * near;
          }
        },
      });
    } else if (zone.effect === "leaves") {
      const N = 320;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      const palette = ["#7fa35a", "#a8b85c", "#c59b4a", "#6d8f4a"].map((c) => new THREE.Color(c));
      const reset = (i: number, anywhere: boolean) => {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * reach * 0.9;
        pos[i * 3] = cx + Math.cos(a) * r;
        pos[i * 3 + 1] = anywhere ? 2 + rand() * 9 : 9 + rand() * 3;
        pos[i * 3 + 2] = cz + Math.sin(a) * r;
      };
      for (let i = 0; i < N; i++) {
        reset(i, true);
        const c = palette[i % palette.length];
        col.set([c.r, c.g, c.b], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, map: leafTexture(), transparent: true, depthWrite: false, opacity: 0 }));
      pts.frustumCulled = false;
      group.add(pts);
      weights.push({
        zone,
        run: (dt, near, time) => {
          (pts.material as THREE.PointsMaterial).opacity = near;
          if (near <= 0) return;
          for (let i = 0; i < N; i++) {
            pos[i * 3] += Math.sin(time * 1.3 + i) * 0.5 * dt;
            pos[i * 3 + 1] -= (0.45 + (i % 5) * 0.08) * dt;
            pos[i * 3 + 2] += Math.cos(time * 1.1 + i * 0.7) * 0.4 * dt;
            if (pos[i * 3 + 1] < 2.5) reset(i, false);
          }
          geo.attributes.position.needsUpdate = true;
        },
      });
    } else if (zone.effect === "butterflies" || zone.effect === "dragonflies") {
      // Each flier wanders round a spot of its own: butterflies flutter low and slow over the flowers, dragonflies
      // dart about over the water, hanging still a moment between darts.
      const dragon = zone.effect === "dragonflies";
      const N = dragon ? 26 : 40;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      const palette = (dragon ? ["#d8422f", "#3f7fd0", "#d8422f", "#6a9a3a"] : ["#ffffff", "#f6d548", "#f39a3a", "#ffffff", "#b9a4f0"]).map(
        (c) => new THREE.Color(c),
      );
      const home = new Float32Array(N * 2);
      const at = new Float32Array(N * 2); // where a dragonfly is now, and where it darts to
      const to = new Float32Array(N * 2);
      const wait = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * reach * 0.85;
        home[i * 2] = cx + Math.cos(a) * r;
        home[i * 2 + 1] = cz + Math.sin(a) * r;
        at[i * 2] = to[i * 2] = home[i * 2];
        at[i * 2 + 1] = to[i * 2 + 1] = home[i * 2 + 1];
        wait[i] = rand() * 2;
        const c = palette[i % palette.length];
        col.set([c.r, c.g, c.b], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({ size: dragon ? 0.2 : 0.22, vertexColors: true, map: wingTexture(dragon), transparent: true, depthWrite: false, opacity: 0 });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      group.add(pts);
      weights.push({
        zone,
        run: (dt, near, time) => {
          mat.opacity = near;
          if (near <= 0) return;
          for (let i = 0; i < N; i++) {
            if (dragon) {
              wait[i] -= dt;
              if (wait[i] <= 0) {
                const a = rand() * Math.PI * 2;
                to[i * 2] = home[i * 2] + Math.cos(a) * (1 + rand() * 3);
                to[i * 2 + 1] = home[i * 2 + 1] + Math.sin(a) * (1 + rand() * 3);
                wait[i] = 0.8 + rand() * 1.8;
              }
              const k = 1 - Math.exp(-dt * 6);
              at[i * 2] += (to[i * 2] - at[i * 2]) * k;
              at[i * 2 + 1] += (to[i * 2 + 1] - at[i * 2 + 1]) * k;
              pos.set([at[i * 2], 0.7 + 0.25 * Math.sin(time * 0.9 + i * 2.3), at[i * 2 + 1]], i * 3);
            } else {
              const t = time * (0.35 + (i % 4) * 0.06) + i * 1.7;
              pos.set(
                [
                  home[i * 2] + Math.sin(t) * 1.6 + Math.sin(t * 2.3) * 0.5,
                  0.45 + 0.35 * Math.abs(Math.sin(t * 3.1)) + 0.1 * Math.sin(time * 14 + i),
                  home[i * 2 + 1] + Math.cos(t * 0.8) * 1.6 + Math.sin(t * 1.9) * 0.4,
                ],
                i * 3,
              );
            }
          }
          geo.attributes.position.needsUpdate = true;
        },
      });
    } else if (zone.effect === "fireworks") {
      const bursts: { pts: THREE.Points; vel: Float32Array; age: number; life: number }[] = [];
      const colours = ["#ff6a5a", "#ffd25a", "#7ad7ff", "#b98cff", "#7dff9a", "#ffffff"].map((c) => new THREE.Color(c));
      const M = 150;
      for (let b = 0; b < 4; b++) {
        const pos = new Float32Array(M * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({ size: 0.45, map: softDisc(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
        const pts = new THREE.Points(geo, mat);
        pts.frustumCulled = false;
        group.add(pts);
        bursts.push({ pts, vel: new Float32Array(M * 3), age: 99, life: 2.4 });
      }
      let next = 0.5;
      const launch = (b: (typeof bursts)[number]) => {
        const origin = new THREE.Vector3(cx + (rand() - 0.5) * 14, 16 + rand() * 9, cz - 6 - rand() * 10);
        const pos = b.pts.geometry.attributes.position.array as Float32Array;
        const speed = 5 + rand() * 4;
        for (let i = 0; i < M; i++) {
          const u = rand() * 2 - 1;
          const t = rand() * Math.PI * 2;
          const s = Math.sqrt(1 - u * u);
          b.vel.set([Math.cos(t) * s * speed, u * speed, Math.sin(t) * s * speed], i * 3);
          pos.set([origin.x, origin.y, origin.z], i * 3);
        }
        (b.pts.material as THREE.PointsMaterial).color.copy(colours[Math.floor(rand() * colours.length)]);
        b.age = 0;
      };
      weights.push({
        zone,
        run: (dt, near) => {
          next -= dt;
          if (near > 0.25 && next <= 0) {
            const free = bursts.find((b) => b.age > b.life);
            if (free) launch(free);
            next = 0.9 + rand() * 1.5;
          }
          for (const b of bursts) {
            if (b.age > b.life) {
              (b.pts.material as THREE.PointsMaterial).opacity = 0;
              continue;
            }
            b.age += dt;
            const pos = b.pts.geometry.attributes.position.array as Float32Array;
            for (let i = 0; i < M; i++) {
              b.vel[i * 3 + 1] -= 3.2 * dt; // they fall as they fade
              b.vel[i * 3] *= 1 - dt * 0.9;
              b.vel[i * 3 + 2] *= 1 - dt * 0.9;
              pos[i * 3] += b.vel[i * 3] * dt;
              pos[i * 3 + 1] += b.vel[i * 3 + 1] * dt;
              pos[i * 3 + 2] += b.vel[i * 3 + 2] * dt;
            }
            b.pts.geometry.attributes.position.needsUpdate = true;
            (b.pts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - b.age / b.life) * Math.min(1, near * 1.5);
          }
        },
      });
    }
  }

  const rain = weather === "rain" ? buildRain(group, rand) : null;

  /** Runs each area's effect by how near `at` is to it (0 far, 1 in it); `look` is where the camera faces. */
  const update = (dt: number, at: THREE.Vector3, time: number, look?: THREE.Vector3) => {
    for (const { zone, run } of weights) {
      const d = Math.hypot(at.x - zone.at[0], at.z - zone.at[1]);
      run(dt, THREE.MathUtils.smoothstep(zone.r * 1.6 - d, 0, zone.r * 0.8), time);
    }
    for (const u of updates) u(dt, 1, time);
    rain?.update(dt, at, time, look);
  };
  return { group, update, clear: () => rain?.clear ?? 0 };
}

/** How hard it rains over a minute: a long shower, easing to a drizzle for a bright spell, then rain again. */
const SHOWER = 60;
function rainfall(time: number) {
  const t = time % SHOWER;
  if (t < 38) return 1;
  if (t < 43) return THREE.MathUtils.lerp(1, 0.08, THREE.MathUtils.smoothstep(t, 38, 43));
  if (t < 55) return 0.08;
  return THREE.MathUtils.lerp(0.08, 1, THREE.MathUtils.smoothstep(t, 55, 60));
}

/** Soft rain falling all round `at` (the drops wrap round it as it moves), and a rainbow in the bright spells. */
function buildRain(group: THREE.Group, rand: () => number) {
  const N = 2400;
  const R = 24; // the drops fill a box this far each way round where you are
  const TOP = 17;
  const WIND = 1.1; // metres a second sideways: the rain slants a little
  const pos = new Float32Array(N * 3);
  const speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos.set([(rand() * 2 - 1) * R, rand() * TOP, (rand() * 2 - 1) * R], i * 3);
    speed[i] = 9 + rand() * 4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 1.1, color: "#eef4f8", map: streakTexture(), transparent: true, depthWrite: false, opacity: 0 });
  const drops = new THREE.Points(geo, mat);
  drops.frustumCulled = false;
  group.add(drops);
  let placed = false;

  // The rainbow: an arc of soft bands far off, a little to one side of where you look; it follows you, as a
  // rainbow does (on the map, which looks down, it is out of sight; on the walk it stands over the land).
  const bowMat = new THREE.MeshBasicMaterial({ map: rainbowTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false });
  const bow = new THREE.Mesh(new THREE.PlaneGeometry(170, 85), bowMat);
  bow.geometry.translate(0, 42.5, 0); // its foot on its origin
  bow.frustumCulled = false;
  group.add(bow);
  const away = new THREE.Vector2(0.45, -0.9).normalize(); // where it stands, eased towards where you look
  const want = new THREE.Vector2();

  const state = {
    clear: 0,
    update(dt: number, at: THREE.Vector3, time: number, look?: THREE.Vector3) {
      const fall = rainfall(time);
      state.clear = THREE.MathUtils.clamp((1 - fall) / 0.92, 0, 1);
      mat.opacity = 0.8 * fall;
      bowMat.opacity = 0.42 * THREE.MathUtils.smoothstep(state.clear, 0.55, 1);
      bow.visible = bowMat.opacity > 0.005;
      if (look && Math.hypot(look.x, look.z) > 0.1) {
        want.set(look.x, look.z).normalize().rotateAround(new THREE.Vector2(), 0.35);
        away.lerp(want, 1 - Math.exp(-dt * 0.8)).normalize();
      }
      bow.position.set(at.x + away.x * 170, at.y - 52, at.z + away.y * 170); // its arch a little over the land
      bow.lookAt(at.x, at.y - 52, at.z);
      if (!placed) {
        for (let i = 0; i < N; i++) {
          pos[i * 3] += at.x;
          pos[i * 3 + 1] += at.y;
          pos[i * 3 + 2] += at.z;
        }
        placed = true;
      }
      if (fall <= 0.01) return;
      for (let i = 0; i < N; i++) {
        let x = pos[i * 3] + WIND * dt;
        let y = pos[i * 3 + 1] - speed[i] * dt;
        let z = pos[i * 3 + 2];
        if (y < at.y - 0.6) {
          y += TOP;
          x = at.x + (rand() * 2 - 1) * R;
          z = at.z + (rand() * 2 - 1) * R;
        }
        if (x - at.x > R) x -= 2 * R;
        else if (x - at.x < -R) x += 2 * R;
        if (z - at.z > R) z -= 2 * R;
        else if (z - at.z < -R) z += 2 * R;
        pos.set([x, y, z], i * 3);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
  return state;
}

/** A rainbow on a transparent sheet: seven soft bands round the middle of its bottom edge, fading at the foot. */
function rainbowTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  const bands = ["#8a5cc0", "#5a62c4", "#4c9bd6", "#6dbb57", "#f2d04a", "#ee8a35", "#d8473b"];
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.8, "rgba(255,255,255,0)");
  bands.forEach((b, i) => grad.addColorStop(0.82 + (i / (bands.length - 1)) * 0.14, b));
  grad.addColorStop(0.99, "rgba(216,71,59,0)");
  grad.addColorStop(1, "rgba(216,71,59,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  // soft at the inner edge too, and fading towards the ground
  g.globalCompositeOperation = "destination-in";
  const inner = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  inner.addColorStop(0, "rgba(0,0,0,0)");
  inner.addColorStop(0.8, "rgba(0,0,0,0)");
  inner.addColorStop(0.86, "rgba(0,0,0,1)");
  inner.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = inner;
  g.fillRect(0, 0, 512, 256);
  const foot = g.createLinearGradient(0, 256, 0, 150);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = foot;
  g.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A raindrop as it falls: a thin bright streak, leaning a little with the wind, fading at its ends. */
function streakTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 2, 0, 30);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.strokeStyle = grad;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(18, 2);
  g.lineTo(14, 30);
  g.stroke();
  return new THREE.CanvasTexture(c);
}

/**
 * Steam rising off hot water (a zone's `steam`: [x, z, y, size?] for each spring, pool or vent): soft puffs
 * that swell, lean with the breeze and thin out as they climb, then start again at the water. A zone's steam is
 * drawn all at once, as points whose size and fade each puff sets for itself.
 */
function steamColumns(group: THREE.Group, vents: number[][], rand: () => number) {
  const PER = 7;
  const N = vents.length * PER;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const alpha = new Float32Array(N);
  const age = new Float32Array(N);
  const life = new Float32Array(N);
  const lean = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    age[i] = rand();
    life[i] = 3.2 + rand() * 2.6;
    lean[i * 2] = (rand() - 0.5) * 0.8;
    lean[i * 2 + 1] = (rand() - 0.5) * 0.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: softDisc() }, opacity: { value: 0 }, scale: { value: 400 }, tall: { value: 1 } },
    vertexShader: `attribute float size; attribute float alpha; varying float vAlpha; uniform float scale; uniform float tall;
      void main() { vAlpha = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * tall * scale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float opacity; varying float vAlpha;
      void main() { float a = texture2D(map, gl_PointCoord).a * vAlpha * opacity; if (a < 0.004) discard;
        gl_FragColor = vec4(0.86, 0.89, 0.93, a); }`,
    transparent: true,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.onBeforeRender = (_renderer, _scene, camera) => {
    // (the water's mirror draws a part of its picture: createNature)
    mat.uniforms.tall.value = camera.userData.tall ?? camera.projectionMatrix.elements[5];
    mat.uniformsNeedUpdate = true;
  };
  group.add(pts);
  return (dt: number, near: number, time: number) => {
    mat.uniforms.opacity.value = near;
    if (near <= 0) return;
    mat.uniforms.scale.value = (window.innerHeight / 2) * Math.min(window.devicePixelRatio, 2); // half the screen's height, in pixels
    for (let i = 0; i < N; i++) {
      age[i] += dt / life[i];
      if (age[i] >= 1) age[i] -= 1;
      const v = vents[Math.floor(i / PER)];
      const s = v[3] ?? 1;
      const t = age[i];
      const sway = Math.sin(time * 0.6 + i * 1.3) * 0.25 * t;
      pos[i * 3] = v[0] + (lean[i * 2] + 0.9) * t * 1.6 * s + sway;
      pos[i * 3 + 1] = v[2] + 0.15 + t * 3.4 * s;
      pos[i * 3 + 2] = v[1] + lean[i * 2 + 1] * t * 1.6 * s - sway * 0.5;
      size[i] = (0.7 + t * 2.4) * s;
      alpha[i] = Math.min(1, t * 6) * (1 - t) * 0.34;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.size.needsUpdate = true;
    geo.attributes.alpha.needsUpdate = true;
  };
}

function softDisc() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function leafTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.ellipse(16, 16, 13, 6, 0.7, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

/** A flier seen from above: a butterfly's four round wings, or a dragonfly's long body and narrow wings. */
function wingTexture(dragon: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  if (dragon) {
    g.fillRect(15, 4, 2, 24);
    for (const [y, r] of [[11, -0.25], [15, 0.25]] as const) {
      g.beginPath();
      g.ellipse(9, y, 7, 2, r, 0, Math.PI * 2);
      g.ellipse(23, y, 7, 2, -r, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    for (const [x, y, rx, ry] of [[10, 12, 7, 6], [22, 12, 7, 6], [11, 21, 5, 4], [21, 21, 5, 4]]) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  return new THREE.CanvasTexture(c);
}
