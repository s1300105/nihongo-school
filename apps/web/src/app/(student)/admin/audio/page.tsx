import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { requireAdmin } from "@/lib/auth";
import { BUILT_RANKS, isBuiltRank, TOWNS } from "@/lib/journey";
import { loadDoubtCounts, loadRecordings, type Show, SHOWS } from "@/lib/server/admin-audio";
import { ListenPlayer } from "./player";

const SHOW_LABEL: Record<Show, string> = { doubt: "怪しい録音だけ", all: "町の全部", made: "レッスンが組み立てる文" };
const SHOW_NOTE: Record<Show, string> = {
  doubt: "AI の点検で、読みや声の高低が怪しいと出た録音です。",
  all: "町のレッスン・電話・出会い・単語カードで鳴る録音の全部です。かな1文字の録音も入っています。",
  made: "レッスンが語を入れ替えて作る文と、読み方の問題の選択肢の録音です。数が多いので、「町の全部」とは分けています。",
};
const pill = (on: boolean) => `rounded-xl px-3 py-1.5 text-sm font-extrabold ring-1 ${on ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`;

/** Hearing a town's recordings one after another, the doubtful ones or all, and marking the ones to make again. */
export default async function AdminAudio({ searchParams }: { searchParams: Promise<{ rank?: string; town?: string; show?: string }> }) {
  const asked = await searchParams;
  const s = await requireAdmin();
  const rank = asked.rank && isBuiltRank(asked.rank) ? asked.rank : "n5";
  const towns = TOWNS[rank];
  const town = towns.find((t) => String(t.number) === asked.town) ?? towns[0];
  const doubts = await loadDoubtCounts(s, rank);
  const show = SHOWS.find((x) => x === asked.show) ?? (doubts.get(town.number)?.left ? "doubt" : "all");
  const items = await loadRecordings(s, rank, town.number, show);
  const href = (to: { rank?: string; town?: number; show?: Show }) => {
    const q = new URLSearchParams({ rank: to.rank ?? rank, town: String(to.town ?? (to.rank ? 1 : town.number)) });
    if (to.show) q.set("show", to.show);
    return `/admin/audio?${q}`;
  };
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2" aria-label="級と町">
        {BUILT_RANKS.map((r) => (
          <Link key={r} href={href({ rank: r })} aria-current={r === rank ? "true" : undefined} className={pill(r === rank)}>
            {r.toUpperCase()}
          </Link>
        ))}
        <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
        {towns.map((t) => {
          const left = doubts.get(t.number)?.left;
          return (
            <Link key={t.number} href={href({ town: t.number, show: asked.show ? show : undefined })} aria-current={t === town ? "page" : undefined} className={pill(t === town)}>
              町{t.number}
              {left ? <span className="ml-1 rounded-full bg-rose-600 px-1.5 text-xs text-white" title="まだ聞いていない怪しい録音">{left}</span> : null}
            </Link>
          );
        })}
      </nav>
      <nav className="flex flex-wrap gap-2" aria-label="聞く録音">
        {SHOWS.map((x) => (
          <Link key={x} href={href({ show: x })} aria-current={x === show ? "page" : undefined} className={pill(x === show)}>
            {SHOW_LABEL[x]}
          </Link>
        ))}
      </nav>
      <p className="text-sm font-bold text-stone-500">{SHOW_NOTE[show]}</p>
      {items.length ? (
        <ListenPlayer key={`${rank} ${town.number} ${show}`} items={items} />
      ) : (
        <Tile>
          <p className="font-bold text-stone-500">{show === "doubt" ? "この町には、怪しいと出た録音はありません（まだ点検していない町もここに入ります）。" : "この町には、まだ録音がありません。"}</p>
        </Tile>
      )}
    </div>
  );
}
