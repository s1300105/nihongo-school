import { Plus, Receipt } from "lucide-react";
import { InfoPop } from "@/components/pop";
import { Badge, Card, Empty, fieldClass, PageHeader, Reveal, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { limits } from "@/lib/env";
import { LEVEL_ATTRIBUTION } from "@/lib/levels/sources";
import { grantRole, importLevels, retryJob, revokeRole, updatePayout, updateTeacher } from "./actions";

const ROLES = ["teacher", "lead_teacher", "content_creator", "support", "admin"] as const;
const ROLE_JA: Record<string, string> = { student: "生徒", teacher: "講師", lead_teacher: "主任講師", content_creator: "教材作成", support: "サポート", admin: "管理者" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const s = await requireArea("admin");
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [{ data: calls }, { data: failed }, { data: queued }, { data: roles }, { data: payouts }, { data: teachers }, { data: billing }] = await Promise.all([
    s.supabase.from("ai_calls").select("job_type, cost_usd, created_at").gte("created_at", monthStart.toISOString()).limit(20000),
    s.supabase.from("jobs").select("id, type, attempts, last_error, finished_at, payload").eq("status", "failed").order("finished_at", { ascending: false }).limit(30),
    s.supabase.from("jobs").select("type, status").in("status", ["queued", "running"]).limit(1000),
    s.supabase.from("user_roles").select("user_id, role").neq("role", "student"),
    s.supabase.from("teacher_payouts").select("id, teacher_id, month, lessons_count, amount_jpy, status").neq("status", "paid").order("month"),
    s.supabase.from("teachers").select("id, status, rate_group_jpy, rate_private_jpy"),
    s.supabase.from("billing_events").select("provider_event_id, type, error, received_at").not("error", "is", null).order("received_at", { ascending: false }).limit(10),
  ]);
  const levelCount = async (table: string, source: string) =>
    (await s.supabase.from(table).select("*", { count: "exact", head: true }).eq("source", source)).count ?? 0;
  const [vocabN, kanjiN, grammarN] = await Promise.all([
    levelCount("vocab", "jlpt-waller"),
    levelCount("kanji", "jlpt-waller"),
    levelCount("grammar", "wikibooks-jlpt"),
  ]);
  const peopleIds = [...new Set([...(roles ?? []).map((r) => r.user_id), ...(teachers ?? []).map((t) => t.id)])];
  const { data: people } = peopleIds.length ? await s.supabase.from("profiles").select("id, display_name").in("id", peopleIds) : { data: [] };
  const name = (id: string) => people?.find((p) => p.id === id)?.display_name || id.slice(0, 8);
  const { data: found } = q
    ? await s.supabase.from("profiles").select("id, display_name").ilike("display_name", `%${q}%`).limit(10)
    : { data: [] as { id: string; display_name: string }[] };

  const today = (calls ?? []).filter((c) => c.created_at >= dayStart.toISOString()).reduce((a, c) => a + Number(c.cost_usd), 0);
  const month = (calls ?? []).reduce((a, c) => a + Number(c.cost_usd), 0);
  const byType = new Map<string, { n: number; cost: number }>();
  for (const c of calls ?? []) {
    const v = byType.get(c.job_type) ?? { n: 0, cost: 0 };
    v.n++;
    v.cost += Number(c.cost_usd);
    byType.set(c.job_type, v);
  }
  const staff = new Map<string, string[]>();
  for (const r of roles ?? []) staff.set(r.user_id, [...(staff.get(r.user_id) ?? []), r.role]);
  const dailyCap = limits.budgetTotalUsd();

  return (
    <>
      <PageHeader title="管理" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card title="AI費用（今日・UTC）">
          <div className={`text-3xl font-bold ${today > dailyCap * 0.8 ? "text-red-700" : ""}`}>${today.toFixed(2)}</div>
          <p className="text-xs text-stone-500">上限 ${dailyCap}</p>
        </Card>
        <Card title="AI費用（今月）">
          <div className="text-3xl font-bold">${month.toFixed(2)}</div>
        </Card>
        <Card title="待ちジョブ">
          <div className="text-3xl font-bold">{(queued ?? []).length}</div>
        </Card>
        <Card title="失敗ジョブ">
          <div className={`text-3xl font-bold ${(failed ?? []).length ? "text-red-700" : ""}`}>{(failed ?? []).length}</div>
        </Card>
      </div>

      <Card
        title={
          <span className="inline-flex items-center gap-2">
            語彙・文法のレベルデータ
            <InfoPop label="レベルデータ">
              <p>アプリに入っている data/levels のデータをDBに入れます（30秒ほど）。データを更新したときにも使います。教材で使った語の記録や、手で入れた文法は消えません。</p>
              <p className="mt-2 text-xs text-stone-500">{LEVEL_ATTRIBUTION}</p>
            </InfoPop>
          </span>
        }
      >
        <p className="text-sm">
          取り込み済み：語彙 {vocabN.toLocaleString()}語 · 漢字 {kanjiN.toLocaleString()}字 · 文法 {grammarN.toLocaleString()}項目
          {vocabN === 0 ? <Badge tone="red">未取り込み</Badge> : null}
        </p>
        <form action={importLevels} className="mt-2">
          <button className={secondaryButtonClass}>{vocabN === 0 ? "レベルデータを取り込む" : "レベルデータを取り込み直す"}</button>
        </form>
      </Card>

      <Reveal label="AI費用の内訳（今月）" icon={Receipt}>
        <Card>
          <table className="data-table">
            <tbody>
              {[...byType.entries()]
                .sort((a, b) => b[1].cost - a[1].cost)
                .map(([t, v]) => (
                  <tr key={t}>
                    <td className="py-1 font-mono">{t}</td>
                    <td>{v.n}回</td>
                    <td>${v.cost.toFixed(2)}</td>
                    <td className="text-stone-500">平均 ${(v.cost / v.n).toFixed(4)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Card>
      </Reveal>

      <Card title="失敗したジョブ">
        {(failed ?? []).length === 0 ? (
          <Empty>なし</Empty>
        ) : (
          <ul className="space-y-2 text-sm">
            {(failed ?? []).map((j) => (
              <li key={j.id} className="rounded border border-red-200 p-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono">{j.type}</span>
                  <span className="text-stone-500">試行 {j.attempts}回</span>
                  <InfoPop label="ジョブの中身">
                    <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs">{JSON.stringify(j.payload, null, 2)}</pre>
                  </InfoPop>
                  <form action={retryJob} className="ml-auto">
                    <input type="hidden" name="id" value={j.id} />
                    <button className={secondaryButtonClass}>再実行</button>
                  </form>
                </div>
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs text-red-700">{j.last_error}</pre>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title={
          <span className="inline-flex items-center gap-2">
            スタッフと権限
            <InfoPop label="権限">反映は次回ログイン時です。</InfoPop>
          </span>
        }
      >
        <table className="mb-4 w-full text-sm">
          <tbody>
            {[...staff.entries()].map(([uid, rs]) => (
              <tr key={uid}>
                <td className="py-1">{name(uid)}</td>
                <td className="flex flex-wrap gap-1 py-1">
                  {rs.map((r) => (
                    <form key={r} action={revokeRole} className="inline">
                      <input type="hidden" name="userId" value={uid} />
                      <input type="hidden" name="role" value={r} />
                      <button title="外す">
                        <Badge tone="blue">{ROLE_JA[r]} ×</Badge>
                      </button>
                    </form>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Reveal label="権限を付ける" icon={Plus} open={!!q}>
          <form className="mb-2 flex gap-2">
            <input name="q" defaultValue={q} placeholder="名前" className={`${fieldClass} w-64`} />
            <button className={secondaryButtonClass}>検索</button>
          </form>
          {(found ?? []).map((p) => (
            <form key={p.id} action={grantRole} className="flex items-center gap-2 text-sm">
              <input type="hidden" name="userId" value={p.id} />
              <span className="w-48">{p.display_name}</span>
              <select name="role" className={`${fieldClass} w-36`}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_JA[r]}
                  </option>
                ))}
              </select>
              <button className={secondaryButtonClass}>付与</button>
            </form>
          ))}
        </Reveal>
      </Card>

      <Card title="講師の契約">
        <ul className="divide-y divide-stone-100">
          {(teachers ?? []).map((t) => (
            <li key={t.id}>
              <form action={updateTeacher} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <input type="hidden" name="id" value={t.id} />
                <span className="w-36 font-medium">{name(t.id)}</span>
                <select name="status" defaultValue={t.status} className={`${fieldClass} w-28`} aria-label="状態">
                  <option value="training">研修中</option>
                  <option value="active">稼働中</option>
                  <option value="inactive">停止</option>
                </select>
                <label className="flex items-center gap-1.5 whitespace-nowrap text-stone-500">
                  グループ ¥
                  <input name="rateGroup" type="number" defaultValue={t.rate_group_jpy} className={`${fieldClass} w-24`} />
                </label>
                <label className="flex items-center gap-1.5 whitespace-nowrap text-stone-500">
                  個人 ¥
                  <input name="ratePrivate" type="number" defaultValue={t.rate_private_jpy} className={`${fieldClass} w-24`} />
                </label>
                <button className={secondaryButtonClass}>保存</button>
              </form>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="講師への支払い">
        {(payouts ?? []).length === 0 ? (
          <Empty>未払いはありません。</Empty>
        ) : (
          <table className="data-table">
            <tbody>
              {(payouts ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="py-1">{p.month.slice(0, 7)}</td>
                  <td>{name(p.teacher_id)}</td>
                  <td>{p.lessons_count}回</td>
                  <td>¥{p.amount_jpy.toLocaleString()}</td>
                  <td>
                    <form action={updatePayout}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="status" value={p.status === "calculated" ? "approved" : "paid"} />
                      <button className={secondaryButtonClass}>{p.status === "calculated" ? "確定する" : "支払済みにする"}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {(billing ?? []).length ? (
        <Card title="処理に失敗した決済イベント">
          <ul className="space-y-1 text-sm">
            {(billing ?? []).map((b) => (
              <li key={b.provider_event_id}>
                <span className="font-mono">{b.type}</span> — <span className="text-red-700">{b.error}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
