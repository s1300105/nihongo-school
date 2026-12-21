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

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { stage } from "./ridge";

// Landmark, ridge viewpoint, close-up and farewell. All distances in metres.
const shots = {
  1: ["pass", [11, 23, -50.94], [15.62, 24.006, -49.917], "wave", "cheer"],
  3: ["shrine", [32, 5, -40], [14, 18, -10], "bow", "wave"],
  4: ["tea", [0, 5, -7], [-20, 19, 21], "nod", "point"],
  5: ["festival", [24, 3, -13], [4, 16, 10], "clap", "joy"],
  6: ["ferry", [-41, 1, -12], [-44, 14, 16], "wave", "nod"],
  7: ["onsen", [-30, 5, -11], [-45, 19, 15], "shy", "clap"],
  8: ["pass", [16, 26, -49], [45, 40, -25], "point", "cheer"],
};
const summerShots = {
  1: ["harbor", [-38, 0, -3], [-38, 0.16, -13], "wave", "cheer"],
  2: ["beach", [-32, 2, -2], [-48, 13, 19], "wave", "joy"],
  3: ["mansion", [-3, 1, -3], [-17, 15, 17], "bow", "nod"],
  4: ["cape", [-33, 2, -3], [-17, 15, 16], "point", "wave"],
  5: ["island", [-10, 4, -3], [-27, 17, 17], "nod", "point"],
  6: ["matsuri", [-2, 1, -2], [-17, 15, 17], "clap", "joy"],
  7: ["post", [-31, 1, -4], [-45, 15, 16], "shy", "clap"],
  8: ["dream", [35, 3, -10], [20, 18, 12], "wave", "cheer"],
};
async function locationShot(town, summer) {
  let seed = 12345 + town * 37;
  Math.random = () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const [name, aim, peak, gesture, farewell] = (summer ? summerShots : shots)[
      town
    ],
    base = (summer ? "/world/n4-" : "/world/n5-") + name;
  const region = await (await fetch(base + "/region.json")).json();
  const { atmos, zones, weather } = region;
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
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
  if (summer || weather === "rain") scenery.petals.visible = false;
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
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const actor = await loader.loadAsync("/actor.glb");
  const kit = await loader.loadAsync(base + "/" + region.kit);
  const pose = stage(
    scene,
    camera,
    actor,
    kit.scene,
    peak,
    aim,
    town,
    gesture,
    farewell,
    summer,
  );
  const focus = new T.Vector3(...aim);
  const air = newAir(region.mood ?? undefined);
  moodAt(zones, focus.x, focus.z, air, region.mood ?? undefined);
  const lightAt = new T.Vector3(...peak).lerp(focus, 0.35);
  sun.target.position.copy(lightAt);
  sun.position.copy(lightAt).add(sunOffset(atmos));
  const resize = (w, h) => {
    renderer.setSize(w, h);
    look.setSize(w, h);
    camera.aspect = w / h;
  };
  const render = (frame) => {
    const eye = camera.position;
    const distance = pose(frame);
    look.journey(distance > 0, distance);
    const clear = effects.clear();
    sun.color.copy(air.sun);
    sun.intensity = air.sunIntensity * (1 + 0.6 * clear);
    hemi.color.copy(air.hemiSky);
    hemi.groundColor.copy(air.hemiGround);
    hemi.intensity = air.hemiIntensity;
    renderer.toneMappingExposure = air.exposure + 0.04 * clear;
    look.air(air.tint, air.saturation, air.bloom * 0.65);
    scene.fog.color.copy(air.fog);
    scene.fog.near = air.fogNear;
    scene.fog.far = air.fogFar * 3.2;
    scenery.tintSky(air.fog, air.sky, air.night);
    const dt = 1 / 30,
      now = frame * dt;
    effects.update(dt, eye, now, camera.getWorldDirection(new T.Vector3()));
    // The pier is inside the fog bank. Thin the foreground mist as we land.
    if (town === 1 && summer) {
      const opacity = 1 - 0.89 * T.MathUtils.smoothstep(frame, 90, 150);
      for (const puff of effects.group.children)
        if (puff.isSprite) puff.material.opacity *= opacity;
    }
    sky.update(dt, eye, now);
    nature.update(dt);
    scenery.update(dt, eye, now);
    // Read back before advancing the simulation; never write a cleared buffer.
    for (let attempt = 0; attempt < 3; attempt++) {
      look.render();
      const jpeg = renderer.domElement
        .toDataURL("image/jpeg", 0.98)
        .split(",")[1];
      if (
        jpeg.length >
        renderer.domElement.width * renderer.domElement.height * 0.02
      )
        return jpeg;
    }
    throw Error("Empty GPU readback at frame " + frame);
  };
  return { stats, resize, render };
}

window.setup = async (town, summer) => {
  const pass = town === 1 ? await locationShot(town, false) : null;
  const destination = await locationShot(town, summer);
  window.resizeMovie = (w, h) => {
    pass?.resize(w, h);
    destination.resize(w, h);
  };
  window.frame = (f) => (pass && f < 90 ? pass : destination).render(f);
  return pass ? [pass.stats, destination.stats] : destination.stats;
};
