// Check the decoded animation tracks and the skinned mesh at 30 Hz.
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const THREE = require("three");
global.self = global;
global.createImageBitmap = async () => ({ width: 1, height: 1 });
const { GLTFLoader } = require("three/addons/loaders/GLTFLoader.js");
const {
  MeshoptDecoder,
} = require("three/addons/libs/meshopt_decoder.module.js");
async function read(path) {
  const b = fs.readFileSync(path);
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), "");
}
async function main() {
  const [before, after] = await Promise.all(process.argv.slice(2).map(read));
  for (const k of [
    "meshes",
    "nodes",
    "skins",
    "materials",
    "textures",
    "images",
  ])
    assert.deepEqual(before.parser.json[k], after.parser.json[k]);
  for (const [i, clip] of before.animations.entries()) {
    const other = after.animations[i];
    assert.equal(clip.name, other.name);
    assert.equal(clip.tracks.length, other.tracks.length);
    clip.tracks.forEach((t, j) => {
      const c = other.tracks[j];
      assert.equal(t.name, c.name);
      assert.equal(t.getInterpolation(), c.getInterpolation());
      assert.deepEqual(t.values, c.values);
      assert.deepEqual(t.times, c.times);
    });
    console.log(clip.name, clip.tracks.length, "unchanged");
  }
  const mixer = new THREE.AnimationMixer(after.scene);
  const mesh = after.scene.getObjectByProperty("isSkinnedMesh", true);
  const pos = new THREE.Vector3();
  function bounds() {
    after.scene.updateMatrixWorld(true);
    mesh.skeleton.update();
    const box = new THREE.Box3();
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
      box.expandByPoint(
        mesh.getVertexPosition(i, pos).applyMatrix4(mesh.matrixWorld),
      );
    return box;
  }
  mixer.clipAction(after.animations[0]).play();
  mixer.setTime(0);
  const stand = bounds();
  console.log("idle", stand.min.toArray(), stand.max.toArray());
  const saved = mesh.skeleton.bones.map((b) => b.matrixWorld.clone());
  assert.deepEqual(
    after.animations.slice(2).map((c) => c.name),
    ["joy", "wave", "look"],
  );
  for (const clip of after.animations.slice(2)) {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const frames = Math.round(clip.duration * 30);
    let low = Infinity,
      high = -Infinity;
    for (let j = 0; j <= frames; j++) {
      mixer.setTime((clip.duration * j) / frames);
      const box = bounds();
      low = Math.min(low, box.min.y);
      high = Math.max(high, box.max.y);
      if (!j || j === frames)
        mesh.skeleton.bones.forEach((b, i) =>
          b.matrixWorld.elements.forEach((v, k) =>
            assert(
              Math.abs(v - saved[i].elements[k]) < 1e-5,
              clip.name + " " + b.name + " " + j,
            ),
          ),
        );
    }
    console.log(clip.name, frames + 1, low, high);
    assert(low >= stand.min.y - 1e-5);
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
