import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { requireAdmin } from "@/lib/auth";
import { BUILT_RANKS, isBuiltRank } from "@/lib/journey";
import { parseCode, placeCode } from "@/lib/lesson/code";
import { type SentenceSet, SETS } from "@/lib/sentence-check";
import { loadDrafts, loadPlaceSentences } from "@/lib/server/admin-sentences";
import { syllabusPlaces } from "@/lib/server/syllabus";
import { SentenceList } from "./list";

const pill = (on: boolean) => `rounded-xl px-3 py-1.5 text-sm font-extrabold ring-1 ${on ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`;
const SET_LABEL: Record<SentenceSet, string> = { draft: "新しい例文（教材に入れる前）", talk: "新しい会話（教材に入れる前）", now: "今の教材の例文" };

/** The last check of example sentences: a Chapter's (?at=n5-2-7), word by word, to tick the odd ones. */
export default async function AdminSentences({ searchParams }: { searchParams: Promise<{ set?: string; at?: string }> }) {
  const asked = await searchParams;
  const s = await requireAdmin();
  const set: SentenceSet = asked.set === "now" || asked.set === "talk" ? asked.set : "draft";
  const codeOf = (p: { rank: string; number: number; town: { number: number } }) => placeCode(p.rank, p.town.number, p.number);
  const href = (at?: string, to: SentenceSet = set) => `/admin/sentences?${new URLSearchParams({ ...(to !== "draft" ? { set: to } : {}), ...(at ? { at } : {}) })}`;

  const drafts = set !== "now" ? await loadDrafts(s, set) : [];
  const written = set === "now" ? (await syllabusPlaces(s)).filter((p) => p.hasContent && isBuiltRank(p.rank)) : [];
  // The Chapter asked for; else, of the drafts, the first with some left. A Town or Rank alone opens its first Chapter.
  const code = parseCode(asked.at ?? "");
  const rank = code && isBuiltRank(code.rank) ? code.rank : "n5";
  const inRank = written.filter((p) => p.rank === rank);
  const inTown = inRank.filter((p) => p.town.number === (code?.town ?? inRank[0]?.town.number));
  const place = inTown.find((p) => p.number === code?.place) ?? inTown[0];
  const open = set !== "now" ? (drafts.find((d) => codeOf(d.place) === asked.at) ?? drafts.find((d) => d.tally.left) ?? drafts[0]) : place ? await loadPlaceSentences(s, place) : null;

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2" aria-label="例文の種類">
        {SETS.map((x) => (
          <Link key={x} href={href(open ? codeOf(open.place) : undefined, x)} aria-current={x === set ? "page" : undefined} className={pill(x === set)}>
            {SET_LABEL[x]}
          </Link>
        ))}
      </nav>
      {set !== "now" ? (
        drafts.length ? (
          <nav className="flex flex-wrap gap-2" aria-label="Chapter">
            {drafts.map((d) => (
              <Link key={d.place.id} href={href(codeOf(d.place))} aria-current={d === open ? "page" : undefined} className={pill(d === open)}>
                <span className="font-mono">{codeOf(d.place)}</span>
                <span className={`ml-1.5 text-xs ${d === open ? "text-stone-300" : "text-stone-400"}`}>{d.tally.left ? `残り ${d.tally.left}` : "点検済み"}</span>
              </Link>
            ))}
          </nav>
        ) : null
      ) : (
        <nav className="space-y-2" aria-label="Chapter">
          <div className="flex flex-wrap gap-2">
            {BUILT_RANKS.map((r) => (
              <Link key={r} href={href(`${r}-1`)} aria-current={r === rank ? "true" : undefined} className={pill(r === rank)}>
                {r.toUpperCase()}
              </Link>
            ))}
            <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
            {[...new Set(inRank.map((p) => p.town.number))].map((t) => (
              <Link key={t} href={href(`${rank}-${t}`)} aria-current={t === place?.town.number ? "true" : undefined} className={pill(t === place?.town.number)}>
                Town {t}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {inTown.map((p) => (
              <Link key={p.id} href={href(codeOf(p))} aria-current={p === place ? "page" : undefined} className={`${pill(p === place)} font-mono`}>
                {codeOf(p)}
              </Link>
            ))}
          </div>
        </nav>
      )}
      {open ? (
        <SentenceList key={`${set} ${open.place.id}`} placeId={open.place.id} code={codeOf(open.place)} words={open.words} answers={open.answers} set={set} />
      ) : (
        <Tile>
          <p className="font-bold text-stone-500">{set !== "now" ? `点検を待っている新しい${set === "talk" ? "会話" : "例文"}は、まだありません。` : "まだ教材がありません。"}</p>
        </Tile>
      )}
    </div>
  );
}
