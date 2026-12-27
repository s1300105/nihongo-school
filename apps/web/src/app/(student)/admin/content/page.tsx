import { AlertTriangle, Check, ChevronRight, Film, Image as ImageIcon, ListChecks, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { squaresLabel } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";
import { placeCode, townCode } from "@/lib/lesson/code";
import { lessonOrder } from "@/lib/lesson/order";
import { ARRIVALS } from "@/lib/speech";
import { CHARACTERS } from "@/lib/mascot";
import { BUILT_RANKS, isBuiltRank } from "@/lib/journey";
import { townMovie } from "@/lib/movies";
import { loadContentOverview } from "@/lib/server/admin-pages";
import { ScrollTo } from "./scroll-to";

/** A rank's towns and places (N5, or N4 with ?rank=n4; ?town=2 opens at that town): which have their lessons written, and what each holds. */
export default async function AdminContent({ searchParams }: { searchParams: Promise<{ rank?: string; town?: string }> }) {
  const { rank: asked, town } = await searchParams;
  const rank = asked && isBuiltRank(asked) ? asked : "n5";
  const s = await requireAdmin();
  const towns = await loadContentOverview(s, rank);
  const open = towns.flatMap((t) => t.places).reduce((n, p) => n + p.review.open, 0);
  return (
    <div className="space-y-6">
      {town ? <ScrollTo id={townCode(rank, Number(town))} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm font-bold text-stone-500">Chapter（か Lesson の記号）を開くと、生徒が見る順に 1 Screen ずつ確認でき、Screen ごとに「問題なし／問題あり（種類とコメント）」を記録できます。音声の確認や、実際に遊ぶこともできます。町に着くまでの動画と、着いたときのあいさつも、町ごとに見られます。</p>
        <Link href="/admin/content/issues" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-extrabold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50">
          <ListChecks className="size-4" aria-hidden /> 問題の一覧{open ? <span className="rounded-full bg-rose-500 px-2 text-xs text-white">{open}</span> : null}
        </Link>
      </div>
      <nav className="flex gap-2" aria-label="Rank">
        {BUILT_RANKS.map((r) => (
          <Link
            key={r}
            href={r === "n5" ? "/admin/content" : `/admin/content?rank=${r}`}
            aria-current={r === rank ? "page" : undefined}
            className={`rounded-xl px-4 py-1.5 text-sm font-extrabold ring-1 ${r === rank ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`}
          >
            {r.toUpperCase()}
          </Link>
        ))}
      </nav>
      {towns.length ? null : <p className="text-sm font-bold text-stone-500">{rank.toUpperCase()} の Town と Chapter は、まだデータベースに入っていません。</p>}
      {towns.map((t) => {
        const made = t.places.filter((p) => p.made).length;
        // the clip of the trip into this town (lib/movies.ts)
        const movie = townMovie(rank, t.number);
        const welcome = ARRIVALS[rank][t.number];
        return (
          <Tile key={t.number} id={townCode(rank, t.number)} className="scroll-mt-20 p-0">
            <div className="flex items-center justify-between border-b-2 border-stone-100 px-5 py-3">
              <h2 className="font-black">
                <span className="font-mono">{townCode(rank, t.number)}</span> {t.name_ja} <span className="text-sm font-bold text-stone-400">{t.name_en}</span>
              </h2>
              <span className={`text-sm font-extrabold ${made ? "text-kappa-strong" : "text-stone-400"}`}>
                {made}/{t.places.length} Chapter{t.map ? "" : "・地図はまだ"}
              </span>
            </div>
            {t.number > 1 || movie ? (
              // The clip of the trip from the town before (docs/町の移動の動画.md).
              <details className="group border-b-2 border-stone-100 px-5 py-2.5 text-sm">
                <summary className={`flex cursor-pointer list-none items-center gap-2 font-extrabold ${movie ? "text-stone-700" : "text-stone-400"}`}>
                  <Film className="size-4" aria-hidden />
                  {t.number > 1 ? `Town ${t.number - 1} から来るときの動画：` : "前の地方の関所から来るときの動画："}
                  {movie ? `あり（横長${movie.portrait ? "・縦長" : "だけ"}。押すと再生）` : "なし（届いたら入れる）"}
                </summary>
                {movie ? (
                  <div className="mt-3 flex flex-wrap items-start gap-3">
                    <figure className="w-full max-w-xl">
                      <video src={movie.src} poster={movie.poster} controls playsInline preload="none" className="aspect-video w-full rounded-2xl bg-black" />
                      <figcaption className="mt-1 text-xs font-bold text-stone-400">横長（パソコン・横向きの画面）</figcaption>
                    </figure>
                    {movie.portrait ? (
                      <figure className="w-40">
                        <video src={movie.portrait.src} poster={movie.portrait.poster} controls playsInline preload="none" className="aspect-[9/16] w-full rounded-2xl bg-black" />
                        <figcaption className="mt-1 text-xs font-bold text-stone-400">縦長（縦向きのスマホ）</figcaption>
                      </figure>
                    ) : null}
                  </div>
                ) : null}
              </details>
            ) : null}
            {welcome ? (
              <details className="border-b-2 border-stone-100 px-5 py-2.5 text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-extrabold text-stone-700">
                  <MessageCircle className="size-4" aria-hidden />
                  町に着いたときのあいさつ：{CHARACTERS[welcome.who].name}（押すと表示）
                </summary>
                <ul className="mt-2 space-y-1">
                  {welcome.lines.map(([ja, en]) => (
                    <li key={ja}>
                      <span className="jp font-bold">{ja}</span> <span className="text-stone-500">{en}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            <ul className="divide-y divide-stone-100">
              {t.places.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/content/${p.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-stone-50">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${p.made ? "bg-kappa text-white" : "bg-stone-100 text-stone-400"}`}>{p.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">{p.canDo}</span>
                      <span className="block text-xs font-bold text-stone-400">
                        <span className="font-mono text-stone-600">{placeCode(rank, t.number, p.number)}</span>・{squaresLabel(p.square, p.practice)}
                        {p.made ? `・Lesson ${lessonOrder(p.practice).length} 回` : ""}
                        {p.call ? "・電話" : ""}
                        {p.meet ? "・出会い" : ""}
                      </span>
                    </span>
                    {p.review.ok || p.review.open || p.review.fixed ? (
                      <span className="flex shrink-0 items-center gap-2 text-xs font-extrabold">
                        {p.review.ok ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600" title="問題なし">
                            <Check className="size-3.5" aria-hidden />
                            {p.review.ok}
                          </span>
                        ) : null}
                        {p.review.open ? (
                          <span className="inline-flex items-center gap-0.5 text-rose-600" title="問題あり（未対応）">
                            <AlertTriangle className="size-3.5" aria-hidden />
                            {p.review.open}
                          </span>
                        ) : null}
                        {p.review.fixed ? <span className="text-amber-600" title="対応済み">済{p.review.fixed}</span> : null}
                      </span>
                    ) : null}
                    {p.counts ? (
                      <span className="hidden shrink-0 text-xs font-bold text-stone-500 sm:block">
                        語 {p.counts.words}・文法 {p.counts.grammar}・文 {p.counts.sentences}・会話 {p.counts.dialogue}
                        {p.counts.kana ? `・かな ${p.counts.kana}` : ""}
                        <ImageIcon className="mr-0.5 ml-2 inline size-3.5" aria-hidden />
                        {p.counts.pictures}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-lg bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-400">準備中</span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-stone-300" aria-hidden />
                  </Link>
                  {p.made ? (
                    // each lesson alone
                    <p className="flex flex-wrap gap-1.5 px-5 pb-3 sm:pl-16">
                      {lessonOrder(p.practice).map((lesson, i) => (
                        <Link key={lesson} href={`/admin/content/${p.id}?n=${i + 1}`} prefetch={false} className="rounded-lg bg-white px-2 py-1 font-mono text-xs font-extrabold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100">
                          {placeCode(rank, t.number, p.number)}-{i + 1}
                        </Link>
                      ))}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Tile>
        );
      })}
    </div>
  );
}
