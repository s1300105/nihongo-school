import * as T from "three";
import {
  createLook,
  skyEnvironment,
} from "../../apps/web/src/components/journey/look";
import {
  buildAir,
  dressForAtmos,
  sunOffset,
} from "../../apps/web/src/components/journey/atmos";
import { buildEffects } from "../../apps/web/src/components/journey/effects";
import {
  groundDetail,
  moodAt,
  newAir,
} from "../../apps/web/src/components/journey/mood";
import { createNature } from "../../apps/web/src/components/journey/nature";
import { dressMaterial } from "../../apps/web/src/components/journey/surfaces";
import {
  buildScenery,
  HORIZON,
} from "../../apps/web/src/components/journey/scenery";
import { createWorld } from "../../apps/web/src/components/journey/world";

// Aim, start and end of a short dolly over a local landmark, in map metres.
const shots = {
  3: ["shrine", [32, 6, -41], [15, 23, -13], [21, 17, -21]],
  4: ["tea", [0, 6, -8], [-22, 21, 20], [-11, 16, 15]],
  5: ["festival", [24, 3, -13], [5, 15, 6], [14, 10, 4]],
  6: ["ferry", [-41, 1, -12], [-47, 13, 12], [-39, 8, 6]],
  7: ["onsen", [-30, 5, -11], [-46, 19, 14], [-36, 14, 11]],
  8: ["pass", [16, 26, -49], [44, 38, -27], [34, 32, -34]],
};

window.setup = async (town) => {
  let seed = 12345;
  Math.random = () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const [name, aim, a, b] = shots[town],
    base = "/world/n5-" + name;
  const region = await (await fetch(base + "/region.json")).json();
  const { atmos, zones, weather } = region;
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.3, 1400);
  scene.fog = new T.Fog(HORIZON, 35, 420);
  scene.environment = skyEnvironment(renderer, atmos.env);
  scene.environmentIntensity = 0.4;
  const scenery = buildScenery(region.size, region.rim, region.openings, atmos);
  scenery.group.visible = true;
  const effects = buildEffects(zones, weather),
    sky = buildAir(atmos, region.size);
  if (weather === "rain") scenery.petals.visible = false;
  const sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight();
  scene.add(scenery.group, effects.group, sky.group, sun, sun.target, hemi);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, {
    left: -39,
    right: 39,
    top: 39,
    bottom: -39,
    near: 1,
    far: 150,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = atmos.shadowSoft ?? 3;
  const airy = [scenery.petals, effects.group, sky.group],
    look = createLook(renderer, scene, camera, airy);
  look.look(atmos.contrast, atmos.vignette);
  const nature = createNature(8, atmos.wind ?? 1),
    detail = groundDetail(),
    seen = new WeakSet();
  const world = createWorld({
    base,
    tiles: region.tiles,
    kit: region.kit,
    scene,
    dress(mesh) {
      mesh.receiveShadow = true;
      for (const m of [mesh.material].flat()) {
        if (m.name === "soil") mesh.visible = false;
        if (seen.has(m)) continue;
        seen.add(m);
        if (!["ground", "paint"].includes(m.name)) m.vertexColors = false;
        if (m.name === "ground") m.map = detail;
        dressMaterial(m, 8);
        dressForAtmos(m, atmos);
      }
      if (nature.dress(mesh)) airy.push(mesh);
    },
    release() {},
    retire(m) {
      nature.retire(m);
    },
  });
  await world.want([new T.Vector3()], 300);
  const stats = world.stats();
  if (stats.tiles !== stats.of) throw Error("Incomplete map");
  const road = new T.CatmullRomCurve3(
    region.road.map((p) => new T.Vector3(...p)),
  );
  const start =
    town === 7
      ? 0
      : region.size[0] * -0.5 -
        region.road[0][0] +
        ([3, 5].includes(town) ? 1 : 6);
  const entry = road.getPointAt(start / road.getLength()),
    ahead = road.getPointAt((start + 9) / road.getLength());
  const air = newAir(region.mood ?? undefined);
  const V = (p) => new T.Vector3(...p);
  window.resizeMovie = (w, h) => {
    renderer.setSize(w, h);
    look.setSize(w, h);
    camera.aspect = w / h;
  };
  window.frame = (frame) => {
    const landing = frame >= 84,
      t = (frame % 84) / 83;
    const u = landing ? 1 - (1 - t) ** 2 : t;
    const target = landing ? ahead.clone().add(V([0, 0.75, 0])) : V(aim);
    const eye = camera.position;
    if (landing)
      eye
        .copy(entry)
        .add(
          V([
            ([3, 5].includes(town) ? -0.6 : -4) * (1 - u),
            1.5 + ([3, 5].includes(town) ? 2 : 4.5) * (1 - u),
            1 * (1 - u),
          ]),
        );
    else eye.copy(V(a)).lerp(V(b), u);
    camera.fov = (landing ? 58 : 42) + (camera.aspect < 1 ? 14 : 0);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    const focus = landing ? entry : target;
    sun.target.position.copy(focus);
    sun.position.copy(focus).add(sunOffset(atmos));
    moodAt(zones, focus.x, focus.z, air, region.mood ?? undefined);
    const clear = effects.clear();
    sun.color.copy(air.sun);
    sun.intensity = air.sunIntensity * (1 + 0.6 * clear);
    hemi.color.copy(air.hemiSky);
    hemi.groundColor.copy(air.hemiGround);
    hemi.intensity = air.hemiIntensity;
    renderer.toneMappingExposure = air.exposure + 0.04 * clear;
    look.air(air.tint, air.saturation, air.bloom);
    scene.fog.color.copy(air.fog);
    scene.fog.near = air.fogNear;
    scene.fog.far = air.fogFar * 3.2;
    scenery.tintSky(air.fog, air.sky, air.night);
    const dt = 1 / 24,
      now = frame * dt;
    effects.update(dt, eye, now, camera.getWorldDirection(new T.Vector3()));
    sky.update(dt, eye, now);
    nature.update(dt);
    scenery.update(dt, eye, now);
    look.render();
    return renderer.domElement.toDataURL("image/jpeg", 0.98).split(",")[1];
  };
  return stats;
};
