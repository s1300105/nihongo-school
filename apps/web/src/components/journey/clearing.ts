import * as THREE from "three";

/** Where the kappa stands on the map (the middle of it), and how much the mist thins out in front of it (0 to 1). */
export const clearing = { at: { value: new THREE.Vector3() }, on: { value: 0 } };

/**
 * Mist drifts in big flat puffs, and one that cuts through the kappa hides its face but for the beak. These thin out
 * softly over the kappa, and only in front of it, so that its face is always plain to see and the town keeps its air.
 */
export function keepClear(m: THREE.SpriteMaterial) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uClearAt = clearing.at;
    shader.uniforms.uClearOn = clearing.on;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uClearAt; varying vec3 vPuff; varying vec3 vClear;")
      .replace("#include <logdepthbuf_vertex>", "#include <logdepthbuf_vertex>\nvPuff = mvPosition.xyz; vClear = (viewMatrix * vec4(uClearAt, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uClearOn; varying vec3 vPuff; varying vec3 vClear;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        {
          // how far from the kappa's middle this is on the screen, in metres where the kappa stands
          float d = distance(vPuff.xy * (vClear.z / vPuff.z), vClear.xy);
          float front = smoothstep(-2.5, -0.5, vPuff.z - vClear.z);
          diffuseColor.a *= 1.0 - 0.85 * uClearOn * front * (1.0 - smoothstep(1.1, 3.2, d));
        }`,
      );
  };
  m.customProgramCacheKey = () => "keep-clear";
  return m;
}
