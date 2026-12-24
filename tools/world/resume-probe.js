// Compare the same frame, including water and shadows, without advancing any animations.
export async function resumeProbe({ world, focus, draw, gl }) {
  const w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight;
  const read = () => {
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  const loaded = world.ring(focus);
  if (!loaded.length || loaded.length !== world.stats().tiles)
    throw Error("Incomplete map");
  const baseline = read();
  const trials = [];
  let last = loaded.length;
  for (const radius of [25, 30, 35, 40, 45, 50]) {
    const keep = new Set(
      loaded.filter((t) => t.distance <= radius).map((t) => t.id),
    );
    if (radius !== 50 && (keep.size === last || keep.size === loaded.length))
      continue;
    last = keep.size;
    await world.selectTiles((id) => keep.has(id));
    draw();
    const px = read();
    let diff = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (
        px[i] !== baseline[i] ||
        px[i + 1] !== baseline[i + 1] ||
        px[i + 2] !== baseline[i + 2]
      )
        diff++;
    }
    trials.push({
      radius,
      diff,
      later: loaded.filter((t) => !keep.has(t.id)).map((t) => t.id),
    });
  }
  return { loaded, trials };
}
