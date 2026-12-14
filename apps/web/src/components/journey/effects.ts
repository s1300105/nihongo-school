import * as THREE from "three";
import type { Zone } from "./mood";

/**
 * What moves in the air of each area (the region file's `zones[].effect`): mist drifting low over the kappa's
 * wetland, leaves falling in the shrine's woods, fireworks over the festival at night, butterflies over the
 * meadows and dragonflies darting over a pond. Each runs only near its area, so a device only pays for what can be
 * seen.
 */
export function buildEffects(zones: (Zone & { effect?: string | null })[]) {
  const group = new THREE.Group();
  const updates: ((dt: number, near: number, time: number) => void)[] = [];
  const weights: { zone: Zone; run: (dt: number, near: number, time: number) => void }[] = [];
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  for (const zone of zones) {
    // (a zone may put its effect somewhere of its own: the falls' spray over its pool)
    const [cx, cz] = zone.effectAt ?? zone.at;
    const reach = zone.effectR ?? zone.r;
    if (zone.effect === "mist") {
      const tex = softDisc();
      const puffs: { s: THREE.Sprite; a: number; r: number; speed: number; y: number }[] = [];
      for (let k = 0; k < 26; k++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: "#f4fbf8", transparent: true, opacity: 0, depthWrite: false, fog: false }));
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

  /** Runs each area's effect by how near `at` is to it (0 far, 1 in it). */
  const update = (dt: number, at: THREE.Vector3, time: number) => {
    for (const { zone, run } of weights) {
      const d = Math.hypot(at.x - zone.at[0], at.z - zone.at[1]);
      run(dt, THREE.MathUtils.smoothstep(zone.r * 1.6 - d, 0, zone.r * 0.8), time);
    }
    for (const u of updates) u(dt, 1, time);
  };
  return { group, update };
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
