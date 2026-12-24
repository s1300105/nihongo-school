import type { Pitch } from "@/lib/town-audio";

const COL = 40;
const LOW = 92;

/** How high the voice is on each mora (dots and line), over the ones that should be high (green bars); the ones
 * where the two disagree are marked. */
export function PitchGraph({ pitch }: { pitch: Pitch }) {
  const heard = pitch.st.filter((s) => s !== null);
  if (!heard.length) return null;
  const lo = Math.min(...heard);
  const hi = Math.max(...heard, lo + 6);
  const points = pitch.st.flatMap((s, i) => (s === null ? [] : [{ x: (i + 0.5) * COL, y: LOW - ((s - lo) / (hi - lo)) * 78 }]));
  const width = pitch.m.length * COL;
  return (
    <figure>
      <svg viewBox={`0 0 ${width} 144`} className="mx-auto block h-auto w-full" style={{ maxWidth: width * 1.2 }} role="img" aria-label="声の高さの図">
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" className="stroke-stone-700" strokeWidth={2.5} />
        {points.map((p) => (
          <circle key={p.x} cx={p.x} cy={p.y} r={4.5} className="fill-stone-700" />
        ))}
        {pitch.m.map((kana, i) => (
          <g key={i}>
            {pitch.hi[i] ? <rect x={i * COL + 1} y={108} width={COL - 2} height={6} className="fill-kappa" /> : null}
            {pitch.hot[i] ? <rect x={i * COL + 1} y={118} width={COL - 2} height={24} rx={4} className="fill-amber-200" /> : null}
            <text x={(i + 0.5) * COL} y={136} textAnchor="middle" fontSize={16} className="fill-stone-800 font-bold">{kana}</text>
          </g>
        ))}
      </svg>
      <figcaption className="text-xs font-bold text-stone-500">点と線は測った声の高さ、緑の帯は辞書などから考えた高い所、黄色は食いちがう所</figcaption>
    </figure>
  );
}
