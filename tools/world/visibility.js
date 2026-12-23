// Offline only. Count the avatar's pixels with and without the map in the depth buffer.
import { MeshBasicMaterial, WebGLRenderTarget, Color } from "three";

export function visibility(
  renderer,
  scene,
  camera,
  kappa,
  openOver,
  capture = false,
) {
  const root = scene.getObjectByName("world");
  if (!root || !kappa) throw Error("Missing world or kappa");
  const { width, height } = renderer.domElement;
  const target = new WebGLRenderTarget(width, height);
  const black = new MeshBasicMaterial({ color: 0 });
  // Keep the app's actual aperture on foreground meshes, never on the road.
  const opened = openOver?.(new MeshBasicMaterial({ color: 0 }));
  const white = new MeshBasicMaterial({ color: 0xffffff });
  const saved = new Map();
  const background = scene.background;
  const previous = renderer.getRenderTarget();
  const shadows = renderer.shadowMap.enabled;
  const pixels = new Uint8Array(width * height * 4);
  const count = () => {
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    let n = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 127) n++;
    return n;
  };
  try {
    renderer.setRenderTarget(target);
    renderer.shadowMap.enabled = false;
    scene.background = new Color(0);
    for (const item of scene.children) {
      saved.set(item, { visible: item.visible });
      if (item !== root && item !== kappa) item.visible = false;
    }
    for (const [group, mat] of [
      [root, black],
      [kappa, white],
    ])
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        saved.set(obj, { material: obj.material, visible: obj.visible });
        if (!obj.material.depthWrite) obj.visible = false;
        obj.material =
          group === root &&
          opened &&
          obj.material.customProgramCacheKey().startsWith("open-")
            ? opened
            : mat;
      });
    const visible = count();
    if (capture) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d"),
        data = ctx.createImageData(width, height);
      for (let y = 0; y < height; y++)
        data.data.set(
          pixels.subarray(y * width * 4, (y + 1) * width * 4),
          (height - 1 - y) * width * 4,
        );
      ctx.putImageData(data, 0, 0);
      window.edgeMask = canvas.toDataURL();
    }
    root.visible = false;
    const full = count();
    if (!full) throw Error("Empty silhouette");
    return { visible, full };
  } finally {
    for (const [obj, state] of saved) Object.assign(obj, state);
    scene.background = background;
    renderer.shadowMap.enabled = shadows;
    renderer.setRenderTarget(previous);
    target.dispose();
    black.dispose();
    opened?.dispose();
    white.dispose();
  }
}
