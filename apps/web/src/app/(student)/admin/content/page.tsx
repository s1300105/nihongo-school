import { ChevronRight, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { requireAdmin } from "@/lib/auth";
import { loadContentOverview } from "@/lib/server/admin-pages";

/** N5's towns and places: which have their lessons written, and what each holds. */
export default async function AdminContent() {
  const s = await requireAdmin();
  const towns = await loadContentOverview(s);
  return (
    <div className="space-y-6">
      <p className="text-sm font-bold text-stone-500">場所を開くと、教材の中身、問題の見本（作り直しも）、音声の確認ができます。レッスンはそこから実際に遊べます。</p>
      {towns.map((t) => {
        const made = t.places.filter((p) => p.made).length;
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
