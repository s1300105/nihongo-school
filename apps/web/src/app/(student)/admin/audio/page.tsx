import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { searchTerms } from "@/lib/admin-search";
import { requireAdmin } from "@/lib/auth";
import { BUILT_RANKS, isBuiltRank, TOWNS } from "@/lib/journey";
import { loadDoubtCounts, loadRecordings, loadWordRecordings, searchRecordings, type Show, SHOWS } from "@/lib/server/admin-audio";
import { ListenPlayer } from "./player";

const SHOW_LABEL: Record<Show, string> = { doubt: "怪しい録音だけ", all: "Town の全部", made: "Lesson が組み立てる文", words: "辞書の単語" };
const SHOW_NOTE: Record<Show, string> = {
  doubt: "AI の点検で、読みや声の高低が怪しいと出た録音です。",
  all: "Town の Lesson・電話・出会い・単語カードで鳴る録音の全部です。かな1文字の録音も入っています。",
  made: "Lesson が語を入れ替えて作る文と、読み方の問題の選択肢の録音です。数が多いので、「Town の全部」とは分けています。",
  words: "辞書と単語クイズで鳴る単語の録音です。町に関係なく、Rank ごとに並べています。Lesson に出る単語も入っています。",
};
const LEVELS = [5, 4, 3, 2, 1];
const pill = (on: boolean) => `rounded-xl px-3 py-1.5 text-sm font-extrabold ring-1 ${on ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`;

/** Hearing a town's recordings one after another, the doubtful ones or all, and marking the ones to make again. */
export default async function AdminAudio({ searchParams }: { searchParams: Promise<{ rank?: string; town?: string; show?: string; level?: string; q?: string | string[] }> }) {
  const asked = await searchParams;
  const s = await requireAdmin();
  const q = ((Array.isArray(asked.q) ? asked.q[0] : asked.q) ?? "").trim();
  if (searchTerms(q).length) return <Found q={q} />;
  const rank = asked.rank && isBuiltRank(asked.rank) ? asked.rank : "n5";
  const towns = TOWNS[rank];
  const town = towns.find((t) => String(t.number) === asked.town) ?? towns[0];
  const doubts = await loadDoubtCounts(s, rank);
  const show = SHOWS.find((x) => x === asked.show) ?? (doubts.get(town.number)?.left ? "doubt" : "all");
  const level = LEVELS.find((n) => String(n) === asked.level) ?? (rank === "n4" ? 4 : 5);
  const items = show === "words" ? await loadWordRecordings(s, level) : await loadRecordings(s, rank, town.number, show);
  const href = (to: { rank?: string; town?: number; show?: Show }) => {
    const q = new URLSearchParams({ rank: to.rank ?? rank, town: String(to.town ?? (to.rank ? 1 : town.number)) });
    if (to.show) q.set("show", to.show);
    return `/admin/audio?${q}`;
  };
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2" aria-label="Rank と Town">
        {BUILT_RANKS.map((r) => (
          <Link key={r} href={href({ rank: r })} aria-current={r === rank ? "true" : undefined} className={pill(r === rank)}>
            {r.toUpperCase()}
          </Link>
        ))}
        <span className="mx-1 w-px self-stretch bg-stone-200" aria-hidden />
        {towns.map((t) => {
          const left = doubts.get(t.number)?.left;
          return (
            <Link key={t.number} href={href({ town: t.number, show: asked.show && show !== "words" ? show : undefined })} aria-current={t === town && show !== "words" ? "page" : undefined} className={pill(t === town && show !== "words")}>
              Town {t.number}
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
      {show === "words" ? (
        <nav className="flex flex-wrap gap-2" aria-label="単語の Rank">
          {LEVELS.map((n) => (
            <Link key={n} href={`${href({ show: "words" })}&level=${n}`} aria-current={n === level ? "page" : undefined} className={pill(n === level)}>
              N{n}
            </Link>
          ))}
        </nav>
      ) : null}
      <p className="text-sm font-bold text-stone-500">{SHOW_NOTE[show]}</p>
      {items.length ? (
        <ListenPlayer key={show === "words" ? `words ${level}` : `${rank} ${town.number} ${show}`} items={items} />
      ) : (
        <Tile>
          <p className="font-bold text-stone-500">{show === "doubt" ? "この町には、怪しいと出た録音はありません（まだ点検していない町もここに入ります）。" : "この町には、まだ録音がありません。"}</p>
        </Tile>
      )}
    </div>
  );
}

/** The most recordings of a search heard in one go: a common word (です) has thousands. */
const MOST_FOUND = 1000;

/** The recordings of what a search found (?q=), one after another. */
async function Found({ q }: { q: string }) {
  const s = await requireAdmin();
  const { items, total } = await searchRecordings(s, searchTerms(q), MOST_FOUND);
  return (
    <div className="space-y-4">
      <Link href={`/admin/content/search?q=${encodeURIComponent(q)}`} className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 検索結果
      </Link>
      <div>
        <h2 className="text-2xl font-black">「{q}」の録音</h2>
        <p className="mt-1 text-sm font-bold text-stone-500">
          検索で見つかった語と文の録音です。前に答えた物も、はじめから順に鳴ります。Lesson が語を入れ替えて作る文は入っていません。
          {total > items.length ? `${total} 本あるので、はじめの ${items.length} 本だけを出しています。言葉を足すと絞れます。` : ""}
        </p>
      </div>
      {items.length ? (
        <ListenPlayer key={q} items={items} all />
      ) : (
        <Tile>
          <p className="font-bold text-stone-500">この言葉の録音はありません。</p>
        </Tile>
      )}
    </div>
  );
}
