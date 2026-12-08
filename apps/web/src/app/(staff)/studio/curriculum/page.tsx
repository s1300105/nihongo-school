import { Layers, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { Badge, buttonClass, Card, inputClass, PageHeader, secondaryButtonClass, Tabs, type Tone } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { SET_STATUS_JA } from "@/lib/labels";
import { RANKS, rankName } from "@/lib/rank";
import { addUnit, createUnitSets, saveUnit } from "./actions";

type Unit = { id: string; position: number; title: string; goal: string; focus: string[]; lessons: number };
type SetRow = { id: string; code: string; title: string; status: string; unit_id: string | null; unit_lesson: number | null };

const STATUS_TONE: Record<string, Tone> = { published: "green", approved: "blue", review: "amber", draft: "stone", archived: "stone" };

export default async function CurriculumPage({
  searchParams,
}: {
  searchParams: Promise<{ rank?: string; saved?: string; created?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const s = await requireArea("studio");
  const rank = (RANKS as readonly string[]).includes(sp.rank ?? "") ? sp.rank! : "n5";
  const [{ data: units }, { data: sets }, { data: req }, { data: allUnits }] = await Promise.all([
    s.supabase.from("units").select("id, position, title, goal, focus, lessons").eq("rank", rank).order("position"),
    s.supabase.from("sets").select("id, code, title, status, unit_id, unit_lesson").eq("level", rank).neq("status", "archived").limit(2000),
    s.supabase.from("rank_requirements").select("min_sets, min_weeks").eq("rank", rank).maybeSingle(),
    s.supabase.from("units").select("rank, lessons"),
  ]);
  const list = (units ?? []) as Unit[];
  const rows = (sets ?? []) as SetRow[];
  const slot = new Map(rows.filter((x) => x.unit_id).map((x) => [`${x.unit_id}:${x.unit_lesson}`, x]));
  const total = list.reduce((a, u) => a + u.lessons, 0);
  const filled = list.reduce((a, u) => a + Array.from({ length: u.lessons }).filter((_, i) => slot.has(`${u.id}:${i + 1}`)).length, 0);
  const published = rows.filter((x) => x.unit_id && x.status === "published").length;
  const outside = rows.filter((x) => !x.unit_id);
  const lessonsOf = (r: string) => (allUnits ?? []).filter((u) => u.rank === r).reduce((a, u) => a + u.lessons, 0);
  let number = 0;

  return (
    <>
      <PageHeader
        title="カリキュラム"
        description="ランクごとの道のりです。ユニット（数コマのまとまり）ごとに学ぶことを決め、1コマに1セットを置きます。生徒のロードマップはこの順に並び、1週に1コマずつ進みます。"
      />
      <Tabs items={RANKS.map((r) => ({ id: r, label: `${rankName(r)}（${lessonsOf(r)}コマ）`, href: `/studio/curriculum?rank=${r}` }))} current={rank} />

      {sp.created ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          セットを{sp.created}件作り、空いていたコマに置きました。AIが順に下書きを作ります。
        </p>
      ) : sp.saved ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">保存しました。</p>
      ) : sp.error === "empty" ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">場面を1行以上書いてください（空いているコマの数まで作れます）。</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4">
        {(
          [
            ["ユニット", `${list.length}`],
            ["コマ", `${total}`],
            ["セットがあるコマ", `${filled} / ${total}`],
            ["公開済み", `${published}`],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-[var(--radius-card)] border border-stone-200/80 bg-white p-4 shadow-[var(--shadow-card)]">
            <p className="text-sm text-stone-500">{k}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{v}</p>
          </div>
        ))}
      </div>
      {req && total < req.min_sets ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          コマの合計（{total}）が、最終テストに必要な完了セット数（{req.min_sets}）より少ないです。ユニットかコマを増やしてください。
        </p>
      ) : null}

      {list.map((u) => {
        const items = Array.from({ length: u.lessons }, (_, i) => ({ n: i + 1, no: ++number, set: slot.get(`${u.id}:${i + 1}`) ?? null }));
        const empty = items.filter((x) => !x.set).length;
        return (
          <Card
            key={u.id}
            title={
              <span id={`unit-${u.id}`} className="scroll-mt-24">
                ユニット{u.position}：{u.title}
              </span>
            }
            description={<>目標：{u.goal}</>}
            action={<Badge tone={empty ? "amber" : "green"}>{u.lessons - empty} / {u.lessons}コマ</Badge>}
          >
            {u.focus.length ? (
              <ul className="-mt-1 mb-4 flex flex-wrap gap-1.5">
                {u.focus.map((f) => (
                  <li key={f} className="jp rounded-full bg-stone-100 px-2 py-0.5 text-xs leading-5 text-stone-700">
                    {f}
                  </li>
                ))}
              </ul>
            ) : null}
            <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((x) => (
                <li key={x.n} className={`rounded-xl p-3 text-sm ${x.set ? "border border-stone-200 bg-white" : "border border-dashed border-stone-300 bg-stone-50/60"}`}>
                  <p className="text-xs text-stone-500">コマ{x.no}（{u.position}-{x.n}）</p>
                  {x.set ? (
                    <>
                      <Link href={`/studio/sets/${x.set.id}`} className="mt-0.5 block truncate font-medium text-stone-900 hover:text-brand">
                        {x.set.code} {x.set.title}
                      </Link>
                      <span className="mt-1 inline-block">
                        <Badge tone={STATUS_TONE[x.set.status] ?? "stone"}>{SET_STATUS_JA[x.set.status as keyof typeof SET_STATUS_JA] ?? x.set.status}</Badge>
                      </span>
                    </>
                  ) : (
                    <p className="mt-0.5 text-stone-400">空き</p>
                  )}
                </li>
              ))}
            </ol>

            <div className="mt-4 flex flex-col gap-3 border-t border-stone-100 pt-4">
              {empty ? (
                <details className="group rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-sm">
                  <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-stone-800 [&::-webkit-details-marker]:hidden">
                    <Layers className="size-4 text-brand" aria-hidden /> 空きコマにセットを作る（{empty}件まで）
                  </summary>
                  <form action={createUnitSets} className="mt-3 grid gap-3 sm:grid-cols-[12rem_1fr]">
                    <input type="hidden" name="unitId" value={u.id} />
                    <label className="space-y-1">
                      <span className="text-stone-600">カテゴリ（任意）</span>
                      <input name="category" className={inputClass} placeholder="旅行・仕事・生活" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-stone-600">場面（1行に1つ。上から空きコマの順に入ります）</span>
                      <textarea name="scenes" rows={Math.min(empty, 6)} className={`${inputClass} jp`} placeholder={"駅で切符の買い方を聞く\n友だちを週末の映画に誘う"} />
                    </label>
                    <p className="text-xs text-stone-500 sm:col-span-2">ユニットの目標と重点はAIに渡され、8つの表現と文法ポイントはそれに沿って選ばれます。</p>
                    <div className="sm:col-span-2">
                      <button className={buttonClass}>
                        <Layers className="size-4" aria-hidden /> 下書きを作ってAIで生成
                      </button>
                    </div>
                  </form>
                </details>
              ) : null}
              <details className="group rounded-xl border border-stone-200 p-3 text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-stone-700 [&::-webkit-details-marker]:hidden">
                  <Pencil className="size-4 text-stone-400" aria-hidden /> ユニットを編集
                </summary>
                <UnitForm action={saveUnit} unit={u} />
              </details>
            </div>
          </Card>
        );
      })}

      <Card title="ユニットを足す" description={`${rankName(rank)}の最後に加わります。`}>
        <UnitForm action={addUnit} rank={rank} />
      </Card>

      {outside.length ? (
        <Card title="どのユニットにも入っていないセット" description="セットの画面で、ユニットとコマを選んで置けます。置かなくても、配信した週には生徒の「More sets」に出ます。">
          <ul className="flex flex-wrap gap-2 text-sm">
            {outside.map((x) => (
              <li key={x.id}>
                <Link href={`/studio/sets/${x.id}`} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 hover:border-stone-300">
                  {x.code} {x.title} <Badge tone={STATUS_TONE[x.status] ?? "stone"}>{SET_STATUS_JA[x.status as keyof typeof SET_STATUS_JA] ?? x.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

function UnitForm({ action, unit, rank }: { action: (f: FormData) => Promise<void>; unit?: Unit; rank?: string }) {
  return (
    <form action={action} className="mt-3 grid gap-3 text-sm sm:grid-cols-[1fr_7rem]">
      {unit ? <input type="hidden" name="id" value={unit.id} /> : <input type="hidden" name="rank" value={rank} />}
      <label className="space-y-1">
        <span className="text-stone-600">タイトル（生徒に英語で表示）</span>
        <input name="title" required maxLength={80} defaultValue={unit?.title} className={inputClass} placeholder="Going out" />
      </label>
      <label className="space-y-1">
        <span className="text-stone-600">コマ数</span>
        <input name="lessons" type="number" min={1} max={12} required defaultValue={unit?.lessons ?? 4} className={inputClass} />
      </label>
      <label className="space-y-1 sm:col-span-2">
        <span className="text-stone-600">目標（できるようになること。生徒に英語で表示）</span>
        <input name="goal" required maxLength={300} defaultValue={unit?.goal} className={inputClass} placeholder="Say where you go and how you get there, and invite someone along." />
      </label>
      <label className="space-y-1 sm:col-span-2">
        <span className="text-stone-600">重点（文法・表現。1行に1つ）</span>
        <textarea name="focus" rows={3} defaultValue={unit?.focus.join("\n")} className={`${inputClass} jp`} placeholder={"〜ませんか\nで（交通手段）"} />
      </label>
      <div className="sm:col-span-2">
        <button className={unit ? secondaryButtonClass : buttonClass}>
          {unit ? "保存" : (
            <>
              <Plus className="size-4" aria-hidden /> ユニットを足す
            </>
          )}
        </button>
      </div>
    </form>
  );
}
