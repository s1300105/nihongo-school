// Benchmark only. Run the same scene with one sun-shadow update per frame,
// and no planar reflection if every water surface is outside the camera.
import { Box3, Frustum, Matrix4 } from "three";

const clip = new Matrix4(),
  transform = new Matrix4(),
  bounds = new Box3(),
  frustum = new Frustum();
function waterInView(scene, camera) {
  const root = scene.getObjectByName("world");
  if (!root) return true;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  for (const water of root.children) {
    if (water.name !== "water") continue;
    if (!water.isBatchedMesh) return true;
    water.updateWorldMatrix(true, false);
    // The map batches are freshly built with dense instance IDs.
    for (let i = 0; i < water.instanceCount; i++) {
      const id = water.getGeometryIdAt(i);
      if (id === undefined || id === null || id < 0) return true;
      water.getMatrixAt(i, transform);
      water.getBoundingBoxAt(id, bounds);
      bounds
        .applyMatrix4(transform.premultiply(water.matrixWorld))
        .expandByScalar(0.15);
      if (frustum.intersectsBox(bounds)) return true;
    }
  }
  return false;
}

export function measureFrame(
  renderer,
  scene,
  camera,
  nature,
  finish,
  scale,
  opening,
) {
  const accelerated = location.search.endsWith(",reuse");
  const visible = !accelerated || waterInView(scene, camera);
  window.mirrorSkipped = scale > 0 && !visible;
  const open = opening?.value;
  if (opening) opening.value = 0;
  try {
    nature.mirror(renderer, scene, camera, visible ? scale : 0);
  } finally {
    if (opening) opening.value = open;
  }
  const shadows = renderer.shadowMap;
  if (!accelerated || !shadows.enabled || !shadows.autoUpdate)
    return finish.render();
  shadows.autoUpdate = false;
  shadows.needsUpdate = true;
  try {
    finish.render();
  } finally {
    shadows.autoUpdate = true;
    shadows.needsUpdate = false;
  }
}
