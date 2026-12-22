import { ArrowLeft, ListChecks, Play, RefreshCw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn, Tile } from "@/components/game/ui";
import { stepsOf } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";
import { picturePath } from "@/lib/syllabus/content";
import { speechLines } from "@/lib/speech";
import { loadPlaceReview } from "@/lib/server/admin-pages";
import { AudioCheck } from "./audio-check";
import { MaterialList } from "./review-panel";
import { ReviewWalk } from "./review-walk";

/**
 * One place for review, in the order a student meets it: its lessons screen by screen (shown with the lesson's own
 * parts), the phone call, and Kappa's notebook pages it adds to reviews. Each screen, and each word, grammar point
 * and sentence below, can be marked fine or as a problem (what kind, and a comment). Another seed remakes the
 * questions.
 */
export default async function AdminPlace({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<{ seed?: string }> }) {
  const { placeId } = await params;
  const q = await searchParams;
  const seed = Math.max(1, Math.floor(Number(q.seed) || 1));
  const s = await requireAdmin();
  const d = await loadPlaceReview(s, placeId, seed);
  if (!d) notFound();
  const { place, content } = d;
  const town = place.syllabus_towns;
  const steps = content ? stepsOf(d.lessons, !!content.call, d.notebook, !!content.meet) : [];
  const byItem = (prefix: string) => d.reviews.filter((r) => r.item.startsWith(prefix));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={place.rank === "n5" ? "/admin/content" : `/admin/content?rank=${place.rank}`} className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
          <ArrowLeft className="size-4" aria-hidden /> 教材の一覧
        </Link>
        <Link href="/admin/content/issues" className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
          <ListChecks className="size-4" aria-hidden /> 問題の一覧
        </Link>
      </div>
      <div>
        <p className="text-xs font-extrabold tracking-wider text-[#b83b66]">
          {place.rank.toUpperCase()} 町{town.number} {town.name_ja}・場所 {place.number}
        </p>
        <h2 className="text-2xl font-black">
          {place.scene_ja} <span className="text-base font-bold text-stone-400">{place.scene_en}</span>
        </h2>
        <p className="mt-1 text-sm font-bold text-stone-500">{place.can_do_en}</p>
      </div>

      {!content ? (
        <Tile>
          <p className="font-bold text-stone-500">この場所の教材はまだありません（準備中）。</p>
        </Tile>
      ) : (
        <>
          <Tile className="space-y-2">
            <p className="text-sm font-bold text-stone-600">
              はじめてこの場所に来た生徒が見る順に、1画面ずつ並べています（レッスン1 → {d.lessons.length}{content.call ? " → 電話" : ""}{content.meet ? " → 次に町を歩くときの出会い" : ""} → 復習で出る河童のノート）。答えて Check を押すと生徒と同じ表示になります。各画面の下で「問題なし／問題あり」を記録できます（記録は管理者だけが見られます）。
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/content/${placeId}?seed=${seed + 1}`} className={`${btn.white} h-auto px-4 py-2 text-sm`}>
                <RefreshCw className="size-4" aria-hidden /> 問題を作り直す（見本 {seed} → {seed + 1}）
              </Link>
              <Link href={`/place/${placeId}?lesson=1`} className={`${btn.green} h-auto px-4 py-2 text-sm`}>
                <Play className="size-4" aria-hidden /> 実際に遊ぶ
              </Link>
            </div>
            <p className="text-xs font-bold text-stone-400">問題は生徒ごとに少しずつ変わります（見本の番号で作り直せます）。「実際に遊ぶ」は自分のアカウントで遊ぶので、終えると自分の進み具合に入ります。</p>
          </Tile>

          <ReviewWalk placeId={placeId} steps={steps} call={content.call ?? null} meet={content.meet ?? null} glossary={d.glossary} gates={d.gates} reviews={d.reviews} />

          <h3 className="pt-4 text-lg font-black">素材（この場所で教えるもの）</h3>
          <MaterialList
            placeId={placeId}
            title="語"
            reviews={byItem("word:")}
            rows={content.words.map((w) => ({
              item: `word:${w.code}`,
              shown: { where: "語", kind: "語", text: `${w.label}（${w.reading}）${w.meaning}`, answer: `${w.ja} ${w.en}` },
              body: (
                <div className="flex items-start gap-3">
                  {w.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picturePath(w.code)} alt="" className="size-10 shrink-0 rounded-lg object-contain" />
                  ) : null}
                  <div className="min-w-0">
                    <p className="jp font-black">
                      {w.label} <span className="font-bold text-stone-400">{w.reading !== w.label ? w.reading : ""}</span>
                      <span className="ml-2 text-sm font-bold text-stone-600">{w.meaning}</span>
                    </p>
                    <p className="text-xs font-bold text-stone-400">
                      レッスン{w.lesson}・{w.tier === "use" ? "使う語" : "知っていればよい語"}
                      {w.pos ? `・${w.pos}` : ""}
                    </p>
                    <p className="jp text-sm">{w.ja}</p>
                    <p className="text-xs text-stone-500">{w.en}</p>
                  </div>
                </div>
              ),
            }))}
          />
          <MaterialList
            placeId={placeId}
            title="文法"
            reviews={byItem("grammar:")}
            rows={content.grammar.map((g) => ({
              item: `grammar:${g.code}`,
              shown: { where: "文法", kind: "文法", text: `${g.label}：${g.explain}` },
              body: (
                <div>
                  <p className="jp font-black">
                    {g.label} <span className="text-xs font-bold text-stone-400">レッスン{g.lesson}</span>
                  </p>
                  <p className="text-sm font-bold text-stone-600">{g.explain}</p>
                  <ul className="mt-1 text-sm">
                    {g.examples.map((e, i) => (
                      <li key={i}>
                        <span className="jp">{e.ja}</span> <span className="text-stone-400">{e.en}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            }))}
          />
          <MaterialList
            placeId={placeId}
            title="例文"
            reviews={byItem("sentence:")}
            rows={content.sentences.map((x) => ({
              item: `sentence:${x.ja}`.slice(0, 600),
              shown: { where: "例文", kind: "例文", text: x.ja, answer: x.en },
              body: (
                <p className="text-sm">
                  <span className="jp font-bold">{x.ja}</span> <span className="text-stone-500">{x.en}</span>
                  {x.accepted.length ? <span className="jp block text-xs text-stone-400">ほかの正解：{x.accepted.join(" ／ ")}</span> : null}
                </p>
              ),
            }))}
          />

          <Tile>
            <h3 className="mb-3 font-black">音声</h3>
            <AudioCheck lines={speechLines([content])} />
          </Tile>
        </>
      )}
    </div>
  );
}
