import Link from "next/link";
import { Badge, ButtonLink, Card, Empty } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA, SET_STATUS_JA } from "@/lib/labels";

export default async function StudioPage() {
  const s = await requireArea("studio");
  const [{ data: sets }, { data: schedule }] = await Promise.all([
    s.supabase.from("sets").select("id, code, title, level, material_type, status, publish_at, updated_at").order("code", { ascending: false }).limit(100),
    s.supabase.from("set_schedule").select("level, week_start, sets(code, title, status)").gte("week_start", new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)).order("week_start").limit(30),
  ]);
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">教材</h1>
        <div className="flex gap-2">
          <ButtonLink href="/studio/levels" secondary>
            レベル調査
          </ButtonLink>
          <ButtonLink href="/studio/new">新しいセット</ButtonLink>
        </div>
      </div>
      <Card title="これからの配信予定">
        {(schedule ?? []).length === 0 ? (
          <Empty>予定がありません。セットを承認して週に割り当ててください。</Empty>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {(schedule ?? []).map((r) => {
                const set = r.sets as unknown as { code: string; title: string; status: string } | null;
                return (
                  <tr key={`${r.level}-${r.week_start}`} className="border-t border-stone-100">
                    <td className="py-1">{r.week_start}の週</td>
                    <td>{LEVEL_JA[r.level]}</td>
                    <td>
                      {set?.code} {set?.title}
                    </td>
                    <td>
                      <Badge tone={set?.status === "published" ? "green" : set?.status === "approved" ? "blue" : "red"}>{SET_STATUS_JA[set?.status ?? ""]}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <Card title="セット一覧">
        <table className="w-full text-sm">
          <thead className="text-left text-stone-500">
            <tr>
              <th>コード</th>
              <th>タイトル</th>
              <th>型</th>
              <th>レベル</th>
              <th>状態</th>
            </tr>
          </thead>
          <tbody>
            {(sets ?? []).map((x) => (
              <tr key={x.id} className="border-t border-stone-100">
                <td className="py-1">
                  <Link href={`/studio/sets/${x.id}`} className="text-brand underline">
                    {x.code}
                  </Link>
                </td>
                <td>{x.title}</td>
                <td>{x.material_type === "news" ? "ニュース" : "対話"}</td>
                <td>{LEVEL_JA[x.level]}</td>
                <td>
                  <Badge tone={x.status === "published" ? "green" : x.status === "review" ? "amber" : "stone"}>{SET_STATUS_JA[x.status]}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
