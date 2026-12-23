/** The middle of the mark and of its stroke, in the 48 units of its picture. */
const C = 24;
const R = 17.8;
/** Where the brush comes down: lower left, as a circle is written (degrees from the top, clockwise). */
const FROM = -150;

const at = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(C + r * Math.sin(a)).toFixed(2)} ${(C - r * Math.cos(a)).toFixed(2)}`;
};

/**
 * One stroke of the brush round a circle, `sweep` degrees long: thick where it comes down, thinner on the way, its edges
 * a little uneven and its end lifted off. `ink` is its outline; `dry`, the lines the paper leaves where the ink runs out
 * (none on a short stroke). Always the same for the same sweep.
 */
export function brushStroke(sweep: number): { ink: string; dry: string | null } {
  const steps = Math.max(4, Math.round(sweep / 7));
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const deg = FROM + sweep * t;
    const lift = t > 0.94 ? 0.55 : 1;
    const half = ((6.4 - 2.6 * (t * sweep) / 342) / 2) * lift;
    outer.push(at(R + half + 0.28 * Math.sin(deg / 7) + 0.18 * Math.sin(deg / 2.3), deg));
    inner.push(at(R - half + 0.26 * Math.sin(deg / 9 + 2) + 0.16 * Math.sin(deg / 2.9), deg));
  }
  const ink = `M${outer.join("L")}L${inner.reverse().join("L")}A3 3 0 0 1 ${outer[0]}z`;
  if (sweep < 60) return { ink, dry: null };
  const line = (r: number, from: number, to: number) => `M${at(r, FROM + sweep * from)}A${r} ${r} 0 0 1 ${at(r, FROM + sweep * to)}`;
  return { ink, dry: line(R + 0.8, 0.66, 0.99) + line(R - 0.6, 0.8, 1) };
}
