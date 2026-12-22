// Offline only. Drive the same map frame function after its warm-up.
export function walkProbe({
  region,
  road,
  length,
  speed,
  start,
  step,
  load,
  position,
  capture,
}) {
  let leg = 0,
    index = 0,
    count = 0;
  return async () => {
    if (index === count) {
      if (leg + 1 >= region.places.length) return null;
      const from = region.places[leg].t,
        to = region.places[++leg].t;
      start(from, to);
      count = Math.max(
        2,
        Math.ceil((Math.abs(to - from) * length) / (speed * 0.25)),
      );
      index = 0;
    }
    for (let i = 0; i < 5; i++) step();
    await load();
    const u = position(),
      [x, y, z] = road.getPointAt(u).toArray();
    return { leg, index: ++index, count, x, y, z, ...capture() };
  };
}
