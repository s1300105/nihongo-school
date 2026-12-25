import * as THREE from "three";
import { keepClear } from "./clearing";

/**
 * Low mist: soft puffs of one colour that always face the camera, all drawn at once. (As sprites, each puff cost a
 * draw of its own, and another in the water's mirror: a third of what a town in the steam took.) Of one colour and
 * thickness, they look the same in whatever order they are drawn, so they need no sorting among themselves. Mist lies
 * over the water it drifts on, and birds fly over it (`OVER_MIST`).
 */
export const OVER_MIST = 0.6;

export function buildPuffs(map: THREE.Texture, color: string, opacity: number, sizes: [w: number, h: number][]) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  const at = new THREE.InstancedBufferAttribute(new Float32Array(sizes.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("puffAt", at);
  geo.setAttribute("puffSize", new THREE.InstancedBufferAttribute(new Float32Array(sizes.flat()), 2));
  geo.instanceCount = sizes.length;

  const material = keepClear(new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, fog: false }));
  const clear = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    clear.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 puffAt; attribute vec2 puffSize;")
      .replace("vec4 mvPosition = modelViewMatrix[ 3 ];", "vec4 mvPosition = modelViewMatrix * vec4( puffAt, 1.0 );")
      .replace(/vec2 scale = [^;]+;/, "vec2 scale = puffSize;");
  };
  material.customProgramCacheKey = () => "puffs";

  // (the renderer asks whatever is drawn with a sprite's material where its middle is)
  const mesh = Object.assign(new THREE.Mesh(geo, material), { center: new THREE.Vector2(0.5, 0.5) });
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.5;
  mesh.raycast = () => {}; // (nothing to bump into)
  // (a pass that draws everything in a material of its own, such as the depth for the blur, knows nothing of the
  // puffs' places: they are left out of it)
  mesh.onBeforeRender = (_renderer, scene) => {
    geo.instanceCount = scene.overrideMaterial ? 0 : sizes.length;
  };

  return {
    mesh,
    /** How thick they are (0 to 1). */
    set opacity(v: number) {
      material.opacity = v;
    },
    /** Moves puff `i`. */
    put(i: number, x: number, y: number, z: number) {
      at.setXYZ(i, x, y, z);
      at.needsUpdate = true;
    },
  };
}
