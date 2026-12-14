import { ChevronRight, Film, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { requireAdmin } from "@/lib/auth";
import { townMovie } from "@/lib/movies";
import { loadContentOverview } from "@/lib/server/admin-pages";

/** N5's towns and places: which have their lessons written, and what each holds. */
export default async function AdminContent() {
  const s = await requireAdmin();
  const towns = await loadContentOverview(s);
  return (
    <div className="space-y-6">
      <p className="text-sm font-bold text-stone-500">場所を開くと、教材の中身、問題の見本（作り直しも）、音声の確認ができます。レッスンはそこから実際に遊べます。町と町のあいだの動画も、町ごとに再生できます。</p>
      {towns.map((t) => {
        const made = t.places.filter((p) => p.made).length;
        const movie = t.number > 1 ? townMovie(t.number) : undefined;
        return (
          <Tile key={t.number} className="p-0">
            <div className="flex items-center justify-between border-b-2 border-stone-100 px-5 py-3">
              <h2 className="font-black">
                町{t.number} {t.name_ja} <span className="text-sm font-bold text-stone-400">{t.name_en}</span>
              </h2>
              <span className={`text-sm font-extrabold ${made ? "text-kappa-strong" : "text-stone-400"}`}>
                {made}/{t.places.length} か所{t.map ? "" : "・地図はまだ"}
              </span>
            </div>
            {t.number > 1 ? (
              // The clip of the trip from the town before (docs/町の移動の動画.md).
              <details className="group border-b-2 border-stone-100 px-5 py-2.5 text-sm">
                <summary className={`flex cursor-pointer list-none items-center gap-2 font-extrabold ${movie ? "text-stone-700" : "text-stone-400"}`}>
                  <Film className="size-4" aria-hidden />
                  町{t.number - 1}から来るときの動画：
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
            <ul className="divide-y divide-stone-100">
              {t.places.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/content/${p.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-stone-50">
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${p.made ? "bg-kappa text-white" : "bg-stone-100 text-stone-400"}`}>{p.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">
                        {p.nameJa} <span className="font-bold text-stone-400">{p.name}</span>
                      </span>
                      <span className="block truncate text-xs font-bold text-stone-400">{p.canDo}</span>
                    </span>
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
                </li>
              ))}
            </ul>
          </Tile>
        );
      })}
    </div>
  );
}
