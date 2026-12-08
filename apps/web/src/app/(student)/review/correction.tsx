import { diffChars } from "@/lib/diff";

/** Shared by the review card (client) and the corrections list (server). */
export const TYPE_LABEL: Record<string, string> = {
  particle: "Particle",
  conjugation: "Verb form",
  vocabulary: "Word choice",
  word_order: "Word order",
  unnatural: "Natural phrasing",
  other: "Other",
};
export const sensei = (name: string | null) => (name ? `${name.split(" ")[0]} sensei` : "Your teacher");

/** One side of a correction, with the changed characters marked. */
export function Diff({ from, to, side }: { from: string; to: string; side: "from" | "to" }) {
  return (
    <>
      {diffChars(from, to).map((p, i) =>
        p.kind === "same" ? (
          <span key={i}>{p.text}</span>
        ) : p.kind === "del" && side === "from" ? (
          <span key={i} className="rounded bg-rose-100 text-rose-700 line-through decoration-rose-400">
            {p.text}
          </span>
        ) : p.kind === "add" && side === "to" ? (
          <span key={i} className="rounded bg-emerald-100 px-0.5 font-semibold text-emerald-800">
            {p.text}
          </span>
        ) : null,
      )}
    </>
  );
}
