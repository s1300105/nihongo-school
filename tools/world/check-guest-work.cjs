const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const THREE = require("three");
const { GLTFLoader } = require("three/addons/loaders/GLTFLoader.js");
const {
  MeshoptDecoder,
} = require("three/addons/libs/meshopt_decoder.module.js");
async function read(dir, id) {
  const b = fs.readFileSync(path.join(dir, id + ".glb"));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), "");
}
async function check(id) {
  const [a, b] = await Promise.all(
    process.argv.slice(2).map((d) => read(d, id)),
  );
  for (const k of ["nodes", "meshes", "materials", "skins", "scenes"])
    assert.deepEqual(a.parser.json[k], b.parser.json[k]);
  assert.deepEqual(
    b.animations.map((c) => c.name),
    ["idle", "appear", "talk", "work"],
  );
  let tracks = 0;
  for (const [i, clip] of a.animations.entries()) {
    const other = b.animations[i];
    assert.equal(clip.tracks.length, other.tracks.length);
    for (const [j, t] of clip.tracks.entries()) {
      const u = other.tracks[j];
      assert.equal(t.name, u.name);
      assert.equal(t.getInterpolation(), u.getInterpolation());
      assert.deepEqual(t.times, u.times);
      assert.deepEqual(t.values, u.values);
      tracks++;
    }
  }
  const work = b.animations[3];
  assert.equal(work.duration, 4);
  for (const t of work.tracks) {
    const n = t.getValueSize();
    assert.deepEqual(t.values.slice(0, n), t.values.slice(-n));
  }
  const mixer = new THREE.AnimationMixer(b.scene);
  const box = new THREE.Box3().setFromObject(b.scene, true);
  const rest = box.min.y;
  mixer.clipAction(work).play();
  let min = Infinity,
    max = -Infinity;
  for (let j = 0; j <= 120; j++) {
    mixer.setTime(j / 30);
    b.scene.updateMatrixWorld(true);
    box.setFromObject(b.scene, true);
    min = Math.min(min, box.min.y);
    max = Math.max(max, box.min.y);
  }
  console.log(id, tracks, rest.toFixed(5), min.toFixed(5), max.toFixed(5));
  assert(min >= rest - 0.002, id);
}
(async () => {
  for (const id of "ittan karakasa zashiki amabie ningyo oni nekomata baku".split(
    " ",
  ))
    await check(id);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
