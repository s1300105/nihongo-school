import { ArrowLeft, ListChecks, Play, RefreshCw } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btn, Tile } from "@/components/game/ui";
import { LessonCode } from "@/components/lesson-code";
import { squaresLabel, stepsOf } from "@/lib/admin-review";
import { holds, searchTerms, stepHits } from "@/lib/admin-search";
import { requireAdmin } from "@/lib/auth";
import { lessonCode, placeCode } from "@/lib/lesson/code";
import { picturePath } from "@/lib/syllabus/content";
import { speechLines } from "@/lib/speech";
import { loadPlaceReview, loadStudents } from "@/lib/server/admin-pages";
import { newcomerOf } from "@/lib/server/places";
import { AudioCheck } from "./audio-check";
import { MaterialList } from "./review-panel";
import { ReviewWalk } from "./review-walk";

/**
 * One place for review, in the order a student meets it: its lessons screen by screen (shown with the lesson's own
 * parts), the phone call, and Kappa's notebook pages it adds to reviews. Each screen, and each word, grammar point
 * and sentence below, can be marked fine or as a problem (what kind, and a comment). The first
 * time through, a lesson is the same for everyone but for its review of earlier words: that is what the page shows
 * unless asked for the same played again, or for a student's (or your own) as it opens now.
 */
export default async function AdminPlace({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<{ as?: string; seed?: string; n?: string; q?: string | string[] }> }) {
  const { placeId } = await params;
  const q = await searchParams;
  const seed = Math.max(1, Math.floor(Number(q.seed) || 1));
  const s = await requireAdmin();
  // Whose lessons: the first time through (a newcomer's), the same played again, or as they open now for you or for a student.
  const students = await loadStudents(s);
  const student = students.find((x) => x.id === q.as) ?? null;
  const as = student ? (student.id === s.userId ? "me" : student.id) : q.as === "me" || q.as === "again" ? q.as : "new";
  const d = await loadPlaceReview(s, placeId, newcomerOf(as, seed - 1) ?? { student: as === "me" ? s.userId : as });
  if (!d) notFound();
  const { place, content } = d;
  const town = place.syllabus_towns;
  const code = placeCode(place.rank, town.number, place.number);
  // One lesson alone (?n=2: the second, as in its code), or all that the place has.
  const one = d.squares.flatMap((x) => x.lessons).find((l) => String(l.n) === q.n);
  const all = content ? stepsOf(d.squares, d.lessons, !!content.call, d.notebook, !!content.meet) : [];
  const steps = one ? all.filter((x) => x.kind === "exercise" && x.nth === one.n) : all;
  // Come from the search (?q=): the walk starts at the first screen with what was looked for, and the lists mark it.
  const looked = ((Array.isArray(q.q) ? q.q[0] : q.q) ?? "").trim();
  const terms = searchTerms(looked);
  const hits = content && terms.length ? stepHits(steps, content, terms) : [];
  const here = (o: { as?: string; seed?: number; n?: number | null }) => {
    const n = o.n === undefined ? one?.n : o.n;
    const p = new URLSearchParams({ ...(o.as ? { as: o.as } : {}), ...(o.seed ? { seed: String(o.seed) } : {}), ...(n ? { n: String(n) } : {}), ...(terms.length ? { q: looked } : {}) }).toString();
    return `/admin/content/${placeId}${p ? `?${p}` : ""}`;
  };
  const view = { ...(as === "new" ? {} : { as }), ...(seed > 1 ? { seed } : {}) };
  const playHref = (lesson: number) => `/place/${placeId}?lesson=${lesson}${as === "new" || as === "again" ? `&as=${as}${seed > 1 ? `&seed=${seed}` : ""}` : ""}`;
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
          {town.name_ja}
        </p>
        <h2 className="text-2xl font-black">
          <LessonCode code={one ? `${code}-${one.n}` : code} className="align-middle text-lg! leading-6!" />
          {d.squares.length ? <span className="ml-2 text-base font-bold text-stone-400">{one ? `Square ${d.squares.find((x) => x.lessons.includes(one))!.square}${one.name ? `・${one.name}` : ""}` : squaresLabel(d.squares[0].square, content?.practice)}</span> : null}
        </h2>
        <p className="mt-1 text-sm font-bold text-stone-500">{place.can_do_en}</p>
      </div>

      {!content ? (
        <Tile>
          <p className="font-bold text-stone-500">この Chapter の教材はまだありません（準備中）。</p>
        </Tile>
      ) : (
        <>
          <Tile className="space-y-3">
            <nav aria-label="Lesson を選ぶ" className="space-y-1.5">
              <p className="text-xs font-extrabold text-stone-500">Lesson を選ぶ（記号を押すと、その回だけを見る。▶ は実際に遊ぶ）</p>
              <ul className="flex flex-wrap gap-2">
                <li className="flex">
                  <Link href={here({ ...view, n: null })} scroll={false} aria-current={one ? undefined : "page"} className={`inline-flex items-center rounded-2xl px-3 py-2 text-xs font-extrabold ring-1 ${one ? "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50" : "bg-stone-800 text-white ring-stone-800"}`}>
                    全部の回
                  </Link>
                </li>
                {d.squares.map(({ square, lessons }) => (
                  <li key={square} className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
                    <span className="text-xs font-black text-stone-500">Square {square}</span>
                    {lessons.map((l) => (
                      <span key={l.lesson} className={`inline-flex overflow-hidden rounded-lg text-xs font-extrabold ring-1 ${l === one ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-700 ring-stone-200"}`}>
                        <Link href={here({ ...view, n: l.n })} scroll={false} aria-current={l === one ? "page" : undefined} className={`px-2 py-1.5 ${l === one ? "" : "hover:bg-stone-100"}`}>
                          <span className="font-mono">{code}-{l.n}</span>
                          {l.name ? <span className="ml-1 font-bold opacity-60">{l.name}</span> : null}
                        </Link>
                        <Link href={playHref(l.lesson)} aria-label={`${code}-${l.n} を実際に遊ぶ`} className={`flex items-center border-l px-2 ${l === one ? "border-stone-600" : "border-stone-200 text-kappa-strong hover:bg-stone-100"}`}>
                          <Play className="size-3" aria-hidden />
                        </Link>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
              <p className="text-xs font-bold text-stone-400">
                遊ぶときは「{as === "again" ? "もう一度やるとき" : as === "new" ? "初めての Lesson" : "自分のアカウント"}」の形で始まります。
                {as === "new" || as === "again" ? "お試しなので、終えても記録は残りません。" : "自分のアカウントで遊ぶので、終えると自分の進み具合に入ります。"}
              </p>
            </nav>
            <details open={!one} key={one ? "one" : "all"} className="space-y-2 border-t-2 border-stone-100 pt-3">
            <summary className="cursor-pointer text-xs font-extrabold text-stone-500">見かたと、だれの Lesson を見るか（今は「{as === "again" ? "もう一度やるとき" : as === "new" ? "初めての Lesson" : as === "me" ? "自分のアカウント" : student?.name || "この生徒"}」）</summary>
            <p className="text-sm font-bold text-stone-600">
              生徒が見る順に、1 Screen ずつ並べています（Lesson 1 → {d.lessons.size}{content.call ? " → 電話" : ""}{content.meet ? " → 次に町を歩くときの出会い" : ""} → 復習で出る河童のノート）。答えて Check を押すと生徒と同じ表示になります。各画面の下で「問題なし／問題あり」を記録できます（記録は管理者だけが見られます）。
            </p>
            <div>
              <p className="text-xs font-extrabold text-stone-500">だれの Lesson を見るか</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {(
                  [
                    ["new", "初めての Lesson"],
                    ["again", "もう一度やるとき"],
                    ["me", "自分のアカウント"],
                  ] as const
                ).map(([k, label]) => (
                  <Link
                    key={k}
                    href={here(k === "new" ? {} : { as: k })}
                    aria-current={as === k ? "page" : undefined}
                    className={`rounded-xl px-4 py-1.5 text-sm font-extrabold ring-1 ${as === k ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`}
                  >
                    {label}
                  </Link>
                ))}
                <form action={`/admin/content/${placeId}`} className="flex max-w-full items-center gap-2">
                  {one ? <input type="hidden" name="n" value={one.n} /> : null}
                  {terms.length ? <input type="hidden" name="q" value={looked} /> : null}
                  <select
                    name="as"
                    aria-label="生徒を選ぶ"
                    key={as}
                    defaultValue={student && as !== "me" ? as : ""}
                    required
                    className="min-w-0 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-bold"
                  >
                    <option value="" disabled>
                      生徒を選ぶ
                    </option>
                    {students
                      .filter((x) => x.id !== s.userId)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name || "（名前なし）"}
                        </option>
                      ))}
                  </select>
                  <button type="submit" className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50">
                    見る
                  </button>
                </form>
              </div>
              <p className="mt-1.5 text-xs font-bold text-stone-500">
                {as === "new"
                  ? "「全員共通」の画面は、初めての Lesson でどの生徒にも同じ物が出ます。ここを確認すれば、全員の分を確認したことになります。「生徒ごとの復習」は、前に習った語をもう一度出す所で、生徒によって変わります（ここに出るのは見本）。使う文は前の Chapter の教材にある物なので、その Chapter の「例文」で確認できます。"
                  : as === "again"
                    ? "一度終えた Lesson を、もう一度開いたときの形です（見本）。だれの記録も使わないので、いつでも同じように確かめられます。実際には、選ぶ文や並びが生徒の記録と回数で変わります。"
                    : `${as === "me" ? "自分" : student?.name || "この生徒"}が今 Lesson を開くと出る問題と、同じ問題です。まだ終えていない Lesson は、復習のほかは全員共通です。終えた Lesson は2回目からの形になり、全体が生徒ごとに変わります。`}
              </p>
              {as === "new" || as === "again" ? (
                <Link href={here({ ...(as === "again" ? { as } : {}), seed: seed + 1 })} className={`${btn.white} mt-2 h-auto px-4 py-2 text-sm`}>
                  <RefreshCw className="size-4" aria-hidden /> {as === "again" ? "見本" : "復習の見本"}を変える（{seed} → {seed + 1}）
                </Link>
              ) : null}
            </div>
            </details>
          </Tile>

          <ReviewWalk
            key={`${as} ${seed} ${one?.n} ${terms.join(" ")}`}
            placeId={placeId} code={code} steps={steps} call={content.call ?? null} meet={content.meet ?? null} glossary={d.glossary}
            glossaries={Object.fromEntries([...d.lessons].map(([n, l]) => [n, l.glossary]))}
            grammar={Object.fromEntries([...d.lessons].map(([n, l]) => [n, l.points]))}
            gates={Object.fromEntries([...d.lessons].map(([n, l]) => [n, l.gate]))}
            reviews={d.reviews}
            search={terms.length ? { q: looked, hits } : null} />

          <h3 className="pt-4 text-lg font-black">素材（この Chapter で教えるもの）</h3>
          <MaterialList
            placeId={placeId}
            title="語"
            reviews={byItem("word:")}
            rows={content.words.map((w) => ({
              item: `word:${w.code}`,
              hit: holds([w.label, w.reading, w.meaning, w.ja, w.en, w.note ?? ""], terms),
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
                      <span className="font-mono">{lessonCode(code, w.lesson, content.practice)}</span>・{w.tier === "use" ? "使う語" : "知っていればよい語"}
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
              hit: holds([g.label, g.explain, ...g.examples.flatMap((e) => [e.ja, e.en])], terms),
              shown: { where: "文法", kind: "文法", text: `${g.label}：${g.explain}` },
              body: (
                <div>
                  <p className="jp font-black">
                    {g.label} <span className="text-xs font-bold text-stone-400"><span className="font-mono">{lessonCode(code, g.lesson, content.practice)}</span></span>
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
              hit: holds([x.ja, x.en, ...x.accepted], terms),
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
