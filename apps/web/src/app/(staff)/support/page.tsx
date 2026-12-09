import { Pencil, Plus } from "lucide-react";
import { InfoPop } from "@/components/pop";
import { Badge, Card, fieldClass, inputClass, PageHeader, Reveal, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA } from "@/lib/labels";
import { addMember, createGroup, createLessons, removeMember, updateGroup, updateStudent } from "./actions";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const s = await requireArea("support");
  let profileQuery = s.supabase.from("profiles").select("id, display_name, timezone").order("created_at", { ascending: false }).limit(100);
  if (q) profileQuery = profileQuery.ilike("display_name", `%${q}%`);
  const [{ data: profiles }, { data: students }, { data: groups }, { data: members }, { data: teachers }, { data: placements }] = await Promise.all([
    profileQuery,
    s.supabase.from("students").select("id, level, status, goal, recording_consent_at"),
    s.supabase.from("groups").select("*").neq("status", "closed").order("weekday"),
    s.supabase.from("group_members").select("group_id, student_id, left_on").is("left_on", null),
    s.supabase.from("teachers").select("id, status, levels"),
    s.supabase.from("placement_tests").select("student_id, score, suggested_level, created_at").order("created_at", { ascending: false }),
  ]);
  const studentById = new Map((students ?? []).map((x) => [x.id, x]));
  const rows = (profiles ?? []).filter((p) => studentById.has(p.id));
  const teacherIds = new Set((teachers ?? []).map((t) => t.id));
  const allNames = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  const { data: teacherProfiles } = teacherIds.size
    ? await s.supabase.from("profiles").select("id, display_name").in("id", [...teacherIds])
    : { data: [] as { id: string; display_name: string }[] };
  const teacherName = (id: string | null) => teacherProfiles?.find((t) => t.id === id)?.display_name ?? "未定";
  const memberIds = [...new Set((members ?? []).map((m) => m.student_id))];
  const { data: memberProfiles } = memberIds.length
    ? await s.supabase.from("profiles").select("id, display_name").in("id", memberIds)
    : { data: [] as { id: string; display_name: string }[] };
  memberProfiles?.forEach((m) => allNames.set(m.id, m.display_name));
  const placementOf = (id: string) => placements?.find((p) => p.student_id === id);

  return (
    <>
      <PageHeader title="生徒・クラス" />

      <Card title="クラス">
        <div className="space-y-4">
          {(groups ?? []).map((g) => {
            const gm = (members ?? []).filter((m) => m.group_id === g.id);
            return (
              <div key={g.id} className="rounded-xl border border-stone-200 bg-stone-50/40 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{g.name}</span>
                  <Badge tone="blue">{LEVEL_JA[g.level]}</Badge>
                  <span>
                    毎週{WEEKDAYS[g.weekday]} {g.start_time.slice(0, 5)}（{g.timezone}）
                  </span>
                  <Badge tone={g.status === "active" ? "green" : "amber"}>{g.status === "active" ? "開講中" : "募集中"}</Badge>
                  <span className="text-stone-500">
                    {gm.length}/{g.capacity}名 · 講師：{teacherName(g.teacher_id)}
                  </span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {gm.map((m) => (
                    <li key={m.student_id} className="flex items-center gap-1 rounded bg-stone-100 px-2 py-0.5">
                      {allNames.get(m.student_id) ?? m.student_id.slice(0, 8)}
                      <form action={removeMember}>
                        <input type="hidden" name="groupId" value={g.id} />
                        <input type="hidden" name="studentId" value={m.student_id} />
                        <button className="text-xs text-red-600">×</button>
                      </form>
                    </li>
                  ))}
                </ul>
                <Reveal label="編集" icon={Pencil} tone="ghost" className="mt-1">
                <div className="flex flex-wrap gap-4">
                  <form action={addMember} className="flex items-center gap-2">
                    <input type="hidden" name="groupId" value={g.id} />
                    <select name="studentId" className={`${fieldClass} w-48`}>
                      {rows
                        .filter((p) => studentById.get(p.id)?.level === g.level)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name || p.id.slice(0, 8)}
                          </option>
                        ))}
                    </select>
                    <button className={secondaryButtonClass}>追加</button>
                  </form>
                  <form action={updateGroup} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={g.id} />
                    <select name="teacherId" defaultValue={g.teacher_id ?? ""} className={`${fieldClass} w-36`}>
                      <option value="">講師未定</option>
                      {(teacherProfiles ?? []).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.display_name}
                        </option>
                      ))}
                    </select>
                    <select name="status" defaultValue={g.status} className={`${fieldClass} w-28`}>
                      <option value="forming">募集中</option>
                      <option value="active">開講中</option>
                      <option value="closed">終了</option>
                    </select>
                    <input name="zoom" defaultValue={g.zoom_url ?? ""} placeholder="Zoom URL" className={`${fieldClass} w-48`} />
                    <button className={secondaryButtonClass}>更新</button>
                  </form>
                </div>
                </Reveal>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2">
        <Reveal label="クラスを作る" icon={Plus}>
          <form action={createGroup} className="grid gap-2 text-sm md:grid-cols-4">
            <input name="name" required placeholder="クラス名（例：水曜20時 初級A）" className={`${inputClass} md:col-span-2`} />
            <select name="level" className={inputClass}>
              {Object.entries(LEVEL_JA).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select name="teacherId" className={inputClass}>
              <option value="">講師未定</option>
              {(teacherProfiles ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.display_name}
                </option>
              ))}
            </select>
            <select name="weekday" className={inputClass}>
              {WEEKDAYS.map((w, i) => (
                <option key={i} value={i}>
                  {w}曜
                </option>
              ))}
            </select>
            <input type="time" name="start" required className={inputClass} />
            <input name="timezone" defaultValue="Asia/Tokyo" className={inputClass} />
            <input name="zoom" placeholder="Zoom URL" className={inputClass} />
            <div>
              <button className={secondaryButtonClass}>作成</button>
            </div>
          </form>
        </Reveal>
        <form action={createLessons} className="flex items-center gap-2">
          <button className={secondaryButtonClass}>授業を8週間分作る</button>
          <InfoPop label="授業の作成">開講中クラスの授業を8週間分作ります。毎週自動でも作られます。</InfoPop>
        </form>
        </div>
      </Card>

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
              <th>録音同意</th>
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
                  <td>{st.recording_consent_at ? "✓" : "—"}</td>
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
