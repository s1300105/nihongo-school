import { BookOpen, CalendarRange, GraduationCap, Layers } from "lucide-react";
import Link from "next/link";
import { Badge, Card, inputClass, PageHeader, secondaryButtonClass, buttonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { RANKS, rankName } from "@/lib/rank";
import { bulkCreateSets, saveRequirements } from "./actions";

type Req = { rank: string; min_weeks: number; min_sets: number; min_acquired: number; needs_teacher_ok: boolean; pass_score: number; retake_days: number };

export default async function RanksPage({ searchParams }: { searchParams: Promise<{ created?: string; rank?: string; error?: string }> }) {
  const sp = await searchParams;
  const s = await requireArea("studio");
  const isAdmin = s.roles.includes("admin");
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: reqs }, { data: sets }, { data: schedule }, { data: tests }, { data: students }] = await Promise.all([
    s.supabase.from("rank_requirements").select("*"),
    s.supabase.from("sets").select("level, status").limit(5000),
    s.supabase.from("set_schedule").select("level, week_start").gte("week_start", today),
    s.supabase.from("rank_tests").select("id, rank, title, status, questions"),
    s.supabase.from("students").select("level").not("level", "is", null).limit(5000),
  ]);
  const req = new Map(((reqs ?? []) as Req[]).map((r) => [r.rank, r]));
  const count = (rank: string, st: string[]) => (sets ?? []).filter((x) => x.level === rank && st.includes(x.status)).length;

  return (
    <>
      <PageHeader
        title="ランク"
        description="N5〜N1のランクごとに、教材の在庫、最終テスト、最終テストを受ける条件を管理します。一つのランクに半年〜2年いる前提なので、ランクごとに多くのセットが要ります。"
      />
      {sp.created ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {rankName(sp.rank)}のセットを{sp.created}件作りました。AIが順に下書きを作ります（教材の一覧で確認できます）。
        </p>
      ) : null}

      <Card title="ランクごとの教材と最終テスト" description="「必要な週数」は、そのランクに最低いる週数です。公開・承認済みのセットがこれに届くまで作り足してください。" padded={false}>
        <div className="overflow-x-auto px-5 pb-4 sm:px-6">
          <table className="data-table">
            <thead>
              <tr>
                <th>ランク</th>
                <th>生徒</th>
                <th>使えるセット（公開・承認）</th>
                <th>作成中（下書き・レビュー）</th>
                <th>配信予定</th>
                <th>最終テスト</th>
              </tr>
            </thead>
            <tbody>
              {RANKS.map((r) => {
                const ready = count(r, ["published", "approved"]);
                const making = count(r, ["draft", "review"]);
                const need = req.get(r)?.min_weeks ?? 0;
                const pct = need ? Math.min(100, Math.round((ready / need) * 100)) : 100;
                const test = (tests ?? []).find((t) => t.rank === r && t.status === "published") ?? (tests ?? []).find((t) => t.rank === r && t.status === "draft");
                return (
                  <tr key={r}>
                    <td>
                      <Badge tone="blue">{rankName(r)}</Badge>
                    </td>
                    <td className="tabular-nums">{(students ?? []).filter((x) => x.level === r).length}人</td>
                    <td className="min-w-48">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-stone-800">{ready}セット</span>
                        <span className="text-stone-500">必要 {need}週分</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-400" : "bg-rose-400"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="tabular-nums">{making}</td>
                    <td className="tabular-nums">{(schedule ?? []).filter((x) => x.level === r).length}週先まで</td>
                    <td>
                      <Link href={`/studio/ranks/${r}`} className="link">
                        {test ? `${test.status === "published" ? "公開中" : "下書き"}・${(test.questions as unknown[]).length}問` : "作る"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="セットをまとめて作る（対話）" description="場面を1行に1つずつ書くと、その数だけ下書きを作り、AIに生成を頼みます（一度に20件まで）。">
        <form action={bulkCreateSets} className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <label className="space-y-1">
            <span className="text-stone-600">ランク</span>
            <select name="rank" className={inputClass} defaultValue="n5">
              {RANKS.map((r) => (
                <option key={r} value={r}>
                  {rankName(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-stone-600">カテゴリ（任意）</span>
            <input name="category" className={inputClass} placeholder="旅行・仕事・友達・生活" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-stone-600">場面（1行に1つ）</span>
            <textarea name="scenes" rows={6} className={`${inputClass} jp`} placeholder={"コンビニで温めるか聞かれる\n駅で切符の買い方を聞く\n友だちを週末の映画に誘う"} />
          </label>
          <div className="sm:col-span-2">
            <button className={buttonClass}>
              <Layers className="size-4" aria-hidden /> 下書きを作ってAIで生成
            </button>
          </div>
        </form>
      </Card>

      <Card
        title="最終テストを受ける条件"
        description={isAdmin ? "数字は目安です。運用しながら調整してください。" : "変更できるのは管理者だけです。"}
      >
        <div className="space-y-3">
          {RANKS.map((r) => {
            const q = req.get(r);
            if (!q) return null;
            return (
              <form key={r} action={saveRequirements} className="grid items-end gap-2 rounded-xl border border-stone-100 bg-stone-50/60 p-3 text-sm sm:grid-cols-[4rem_repeat(5,minmax(0,1fr))_auto_auto]">
                <input type="hidden" name="rank" value={r} />
                <span className="pb-2.5">
                  <Badge tone="blue">{rankName(r)}</Badge>
                </span>
                {(
                  [
                    ["min_weeks", "最低の週数", CalendarRange],
                    ["min_sets", "完了セット", BookOpen],
                    ["min_acquired", "覚えた語・文法", GraduationCap],
                    ["pass_score", "合格点（%）", null],
                    ["retake_days", "再受験まで（日）", null],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="space-y-1">
                    <span className="text-xs text-stone-500">{label}</span>
                    <input name={k} type="number" defaultValue={q[k]} disabled={!isAdmin} className={inputClass} />
                  </label>
                ))}
                <label className="flex items-center gap-2 pb-2 text-xs text-stone-600">
                  <input type="checkbox" name="needs_teacher_ok" defaultChecked={q.needs_teacher_ok} disabled={!isAdmin} /> 講師の推薦
                </label>
                {isAdmin ? <button className={secondaryButtonClass}>保存</button> : <span />}
              </form>
            );
          })}
        </div>
      </Card>
    </>
  );
}
