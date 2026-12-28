import * as THREE from "three";
import { overLand } from "./clearing";

/** The picture of the land's heights: so many points a side, over the town and this much round it (metres). */
const POINTS = 256;
const ROUND = 24;
/** The heights it tells apart (metres): from under the lowest ground to over the highest peak a cloud passes. */
const LOW = -10;
const HIGH = 54;
/** How long the town must have stayed as it is before it is drawn anew (ms): its batches come one after another. */
const SETTLED = 300;
/** The town's materials that a cloud's edge would show on: the ground, rock, water and roofs. Not the thousands of
 * plants and small things, which break the edge up; what has no name is the land round the town (scenery.ts). */
const LAND = /^(|ground|rock.*|(.+_)?stone(_.+)?|water|paddy|cascade|thatch.*|tile.*|plaster)$/;

/**
 * How high the land lies under the clouds that drift through a town, for them to fade into it (clearing.ts
 * `overLand`) where there are no contact shadows whose depth would tell (medium and low quality). The town is drawn
 * from straight above, small and in one plain material, once when it is in and again only when tiles come or go: a
 * frame costs no more than before.
 */
export function createLand(renderer: THREE.WebGLRenderer, scene: THREE.Scene, [w, d]: [number, number]) {
  const [x, z] = [w / 2 + ROUND, d / 2 + ROUND];
  const camera = new THREE.OrthographicCamera(-x, x, z, -z, 0, HIGH - LOW);
  camera.position.y = HIGH;
  camera.rotation.x = -Math.PI / 2; // (straight down, north up)
  camera.updateMatrixWorld();
  const heights = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); // (white near the camera, black far)
  let target: THREE.WebGLRenderTarget | null = null;
  let changedAt: number | null = null;

  const draw = (skip: readonly THREE.Object3D[]) => {
    target ??= new THREE.WebGLRenderTarget(POINTS, POINTS, { type: THREE.HalfFloatType });
    const hidden: THREE.Object3D[] = [];
    const hide = (o: THREE.Object3D) => {
      if (!o.visible) return;
      const mesh = o as THREE.Mesh;
      const other = mesh.isMesh ? [mesh.material].flat().some((m) => !LAND.test(m.name)) : (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints;
      if (other || skip.includes(o)) {
        o.visible = false;
        hidden.push(o);
      } else o.children.forEach(hide);
    };
    hide(scene);
    const { background, overrideMaterial } = scene;
    const was = renderer.getRenderTarget();
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    const shadows = renderer.shadowMap.autoUpdate;
    try {
      scene.background = null;
      scene.overrideMaterial = heights;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(was);
      renderer.setClearColor(color, alpha);
      renderer.shadowMap.autoUpdate = shadows;
      scene.background = background;
      scene.overrideMaterial = overrideMaterial;
      for (const o of hidden) o.visible = true;
    }
    overLand.heights.value = target.texture;
    overLand.reach.value.set(x, z);
    overLand.span.value.set(LOW, HIGH - LOW);
    overLand.on.value = 1;
  };

  return {
    /** The town changed (a batch came or went). */
    changed(now: number) {
      changedAt = now;
    },
    /** Each frame the clouds need it: draws it anew once the town has settled. `skip`: what is not land. */
    update(now: number, skip: readonly THREE.Object3D[]) {
      if (changedAt === null || now - changedAt < SETTLED) return;
      changedAt = null;
      draw(skip);
    },
    dispose() {
      // (the next town's may be in already)
      if (target && overLand.heights.value === target.texture) {
        overLand.on.value = 0;
        overLand.heights.value = null;
      }
      target?.dispose();
      heights.dispose();
    },
  };
}
