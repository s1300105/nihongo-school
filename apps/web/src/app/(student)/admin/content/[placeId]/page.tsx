import { ArrowLeft, Play, RefreshCw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn, Tile } from "@/components/game/ui";
import { exerciseSummary } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { picturePath } from "@/lib/syllabus/content";
import { speechLines } from "@/lib/speech";
import { loadPlacePreview } from "@/lib/server/admin-pages";
import { AudioCheck } from "./audio-check";

const LESSONS = [1, 2, 3] as const;

/**
 * One place's content (words, grammar, sentences, the scene), one of its lessons as a newcomer would get it
 * (another seed remakes the questions), and its recordings.
 */
export default async function AdminPlace({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<{ lesson?: string; seed?: string }> }) {
  const { placeId } = await params;
  const q = await searchParams;
  const lesson = (LESSONS as readonly number[]).includes(Number(q.lesson)) ? (Number(q.lesson) as 1 | 2 | 3) : 1;
  const seed = Math.max(1, Math.floor(Number(q.seed) || 1));
  const s = await requireAdmin();
  const d = await loadPlacePreview(s, placeId, lesson, seed);
  if (!d) notFound();
  const { place, content } = d;
  const town = place.syllabus_towns;
  const at = (l: number, sd: number) => `/admin/content/${placeId}?lesson=${l}&seed=${sd}`;

  return (
    <div className="space-y-6">
      <Link href="/admin/content" className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 教材の一覧
      </Link>
      <div>
        <p className="text-xs font-extrabold tracking-wider text-[#b83b66]">
          町{town.number} {town.name_ja}・場所 {place.number}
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
          <Tile className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-black">レッスンの見本</h3>
              <div className="flex flex-wrap gap-2">
                {LESSONS.map((l) => (
                  <Link key={l} href={at(l, 1)} className={`rounded-xl px-3 py-1.5 text-sm font-extrabold ${l === lesson ? "bg-kappa text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>
                    レッスン{l}
                  </Link>
                ))}
              </div>
            </div>
            <p className="text-sm font-bold text-stone-500">はじめてこの場所に来た生徒が受ける問題です（{d.exercises.length} 問・見本 {seed}）。</p>
            <div className="flex flex-wrap gap-2">
              <Link href={at(lesson, seed + 1)} className={`${btn.white} h-auto px-4 py-2 text-sm`}>
                <RefreshCw className="size-4" aria-hidden /> 問題を作り直す
              </Link>
              <Link href={`/place/${placeId}?lesson=${lesson}`} className={`${btn.green} h-auto px-4 py-2 text-sm`}>
                <Play className="size-4" aria-hidden /> 実際に遊ぶ
              </Link>
            </div>
            <p className="text-xs font-bold text-stone-400">「実際に遊ぶ」は自分のアカウントで遊ぶので、終えると自分の進み具合に入ります。</p>
            <ol className="divide-y divide-stone-100 rounded-2xl border-2 border-stone-100">
              {d.exercises.map((e, i) => {
                const x = exerciseSummary(e);
                return (
                  <li key={i} className="flex gap-3 px-3 py-2 text-sm">
                    <span className="w-6 shrink-0 text-right font-bold text-stone-400">{i + 1}</span>
                    <span className="w-24 shrink-0 font-extrabold text-stone-600">{x.kind}</span>
                    <span className="min-w-0 flex-1">
                      <span className="jp block font-bold">{x.prompt}</span>
                      {x.answer ? <span className="jp block text-kappa-strong">→ {x.answer}</span> : null}
                    </span>
                  </li>
                );
              })}
            </ol>
          </Tile>

          <Tile>
            <h3 className="font-black">語（{content.words.length}）</h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {content.words.map((w) => (
                <li key={w.code} className="flex items-start gap-3 rounded-2xl bg-stone-50 px-3 py-2">
                  {w.picture ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={picturePath(w.code)} alt="" className="size-10 shrink-0 rounded-lg object-contain" />
                  ) : null}
                  <div className="min-w-0">
                    <p className="jp font-black">
                      {w.label} <span className="font-bold text-stone-400">{w.reading !== w.label ? w.reading : ""}</span>
                    </p>
                    <p className="text-sm font-bold text-stone-600">{w.meaning}</p>
                    <p className="text-xs font-bold text-stone-400">
                      レッスン{w.lesson}・{w.tier === "use" ? "使う語" : "知っていればよい語"}
                      {w.pos ? `・${w.pos}` : ""}
                    </p>
                    <p className="jp mt-1 text-sm">{w.ja}</p>
                    <p className="text-xs text-stone-500">{w.en}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Tile>

          {content.kana?.length ? (
            <Tile>
              <h3 className="font-black">かな（{content.kana.length}）</h3>
              <p className="jp mt-2 text-lg font-bold">
                {content.kana.map((k) => (
                  <span key={k.code} className="mr-3 inline-block" title={k.romaji}>
                    {k.label}
                    <span className="ml-0.5 text-xs text-stone-400">{k.romaji}</span>
                  </span>
                ))}
              </p>
            </Tile>
          ) : null}

          <Tile>
            <h3 className="font-black">文法（{content.grammar.length}）</h3>
            <ul className="mt-3 space-y-3">
              {content.grammar.map((g) => (
                <li key={g.code} className="rounded-2xl bg-stone-50 px-4 py-3">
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
                </li>
              ))}
            </ul>
          </Tile>

          <Tile>
            <h3 className="font-black">会話（{content.dialogue.length}）</h3>
            <ul className="mt-3 space-y-1 text-sm">
              {content.dialogue.map((l, i) => (
                <li key={i}>
                  <span className="mr-2 font-extrabold text-stone-500">{l.who}</span>
                  <span className="jp font-bold">{l.ja}</span> <span className="text-stone-400">{l.en}</span>
                </li>
              ))}
            </ul>
          </Tile>

          <Tile>
            <h3 className="font-black">文（{content.sentences.length}）</h3>
            <ol className="mt-3 space-y-1 text-sm">
              {content.sentences.map((x, i) => (
                <li key={i}>
                  <span className="jp font-bold">{x.ja}</span> <span className="text-stone-400">{x.en}</span>
                </li>
              ))}
            </ol>
          </Tile>

          <Tile>
            <h3 className="mb-3 font-black">音声</h3>
            <AudioCheck lines={speechLines([content])} />
          </Tile>
        </>
      )}
    </div>
  );
}
