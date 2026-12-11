import { Card, fieldClass, PageHeader, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA } from "@/lib/labels";
import { updateStudent } from "./actions";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const s = await requireArea("support");
  let profileQuery = s.supabase.from("profiles").select("id, display_name, timezone").order("created_at", { ascending: false }).limit(100);
  if (q) profileQuery = profileQuery.ilike("display_name", `%${q}%`);
  const [{ data: profiles }, { data: students }, { data: placements }] = await Promise.all([
    profileQuery,
    s.supabase.from("students").select("id, level, status, goal"),
    s.supabase.from("placement_tests").select("student_id, score, suggested_level, created_at").order("created_at", { ascending: false }),
  ]);
  const studentById = new Map((students ?? []).map((x) => [x.id, x]));
  const rows = (profiles ?? []).filter((p) => studentById.has(p.id));
  const placementOf = (id: string) => placements?.find((p) => p.student_id === id);

  return (
    <>
      <PageHeader title="生徒" />

      <Card title="生徒">
        <form className="mb-3 flex gap-2">
          <input name="q" defaultValue={q} placeholder="名前で検索" className={`${fieldClass} w-64`} />
          <button className={secondaryButtonClass}>検索</button>
        </form>
        <table className="data-table">
          <thead>
            <tr>
              <th>名前</th>
              <th>レベル判定</th>
              <th>レベル / 状態</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const st = studentById.get(p.id)!;
              const pl = placementOf(p.id);
              return (
                <tr key={p.id}>
                  <td className="py-1">
                    {p.display_name || "（未設定）"}
                    <div className="text-xs text-stone-500">{st.goal}</div>
                  </td>
                  <td>{pl ? `${pl.score}点 → ${LEVEL_JA[pl.suggested_level] ?? pl.suggested_level}` : "—"}</td>
                  <td>
                    <form action={updateStudent} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={p.id} />
                      <select name="level" defaultValue={st.level ?? ""} className={`${fieldClass} w-24`}>
                        <option value="">未定</option>
                        {Object.entries(LEVEL_JA).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <select name="status" defaultValue={st.status} className={`${fieldClass} w-28`}>
                        <option value="trial">体験</option>
                        <option value="active">受講中</option>
                        <option value="paused">休会</option>
                        <option value="cancelled">退会</option>
                      </select>
                      <button className={secondaryButtonClass}>保存</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
