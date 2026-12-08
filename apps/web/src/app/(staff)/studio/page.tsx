import { BookOpen, CalendarDays, FilePen, Plus, Search, Send, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Badge, ButtonLink, Card, Empty, PageHeader, Stat, type Tone } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA, SET_STATUS_JA } from "@/lib/labels";

const STATUS_TONE: Record<string, Tone> = { draft: "stone", review: "amber", approved: "blue", published: "green", archived: "stone" };

export default async function StudioPage() {
  const s = await requireArea("studio");
  const [{ data: sets }, { data: schedule }] = await Promise.all([
    s.supabase.from("sets").select("id, code, title, level, material_type, status, publish_at, updated_at").order("code", { ascending: false }).limit(100),
    s.supabase
      .from("set_schedule")
      .select("level, week_start, sets(id, code, title, status)")
      .gte("week_start", new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10))
      .order("week_start")
      .limit(30),
  ]);
  const count = (st: string) => (sets ?? []).filter((x) => x.status === st).length;

  return (
    <>
      <PageHeader
        title="教材"
        description="セットを作り、確認して、配信する週に割り当てます。"
        actions={
          <>
            <ButtonLink href="/studio/levels" secondary icon={Search}>
              レベル調査
            </ButtonLink>
            <ButtonLink href="/studio/new" icon={Plus}>
              新しいセット
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="下書き" value={count("draft")} icon={FilePen} hint="AI生成・修正中" />
        <Stat label="レビュー待ち" value={count("review")} icon={Send} tone={count("review") ? "amber" : "stone"} hint="主任・管理者の承認待ち" />
        <Stat label="承認済み" value={count("approved")} icon={ShieldCheck} tone="blue" hint="音声とPDFを作成済み" />
        <Stat label="公開中" value={count("published")} icon={BookOpen} tone="green" hint="生徒に配信中" />
      </div>

      <Card title="これからの配信予定" description="週の前の金曜18時（日本時間）に公開されます。">
        {(schedule ?? []).length === 0 ? (
          <Empty icon={CalendarDays}>予定がありません。セットを承認して、週に割り当ててください。</Empty>
        ) : (
          <ol className="divide-y divide-stone-100">
            {(schedule ?? []).map((r) => {
              const set = r.sets as unknown as { id: string; code: string; title: string; status: string } | null;
              const d = new Date(`${r.week_start}T12:00:00Z`);
              return (
                <li key={`${r.level}-${r.week_start}`} className="flex items-center gap-4 py-3">
                  <div className="w-14 shrink-0 rounded-xl bg-stone-100 py-1.5 text-center leading-tight">
                    <div className="text-[11px] text-stone-500">{d.getUTCMonth() + 1}月</div>
                    <div className="text-lg font-bold tabular-nums">{d.getUTCDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {set ? (
                        <Link href={`/studio/sets/${set.id}`} className="hover:text-brand">
                          <span className="text-stone-400">{set.code}</span> {set.title}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </div>
                    <div className="text-xs text-stone-500">{LEVEL_JA[r.level]}・{r.week_start}の週</div>
                  </div>
                  <Badge tone={STATUS_TONE[set?.status ?? ""] ?? "red"}>{SET_STATUS_JA[set?.status ?? ""] ?? "未設定"}</Badge>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <Card title="セット一覧" padded={false} className="overflow-hidden">
        {(sets ?? []).length === 0 ? (
          <div className="p-6">
            <Empty icon={BookOpen}>まだセットがありません。「新しいセット」から作れます。</Empty>
          </div>
        ) : (
          <div className="overflow-x-auto px-5 pb-3 sm:px-6">
            <table className="data-table">
              <thead>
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
                  <tr key={x.id}>
                    <td className="font-mono text-xs text-stone-500">{x.code}</td>
                    <td>
                      <Link href={`/studio/sets/${x.id}`} className="font-medium text-stone-900 hover:text-brand">
                        {x.title}
                      </Link>
                    </td>
                    <td className="text-stone-600">{x.material_type === "news" ? "ニュース" : "対話"}</td>
                    <td className="text-stone-600">{LEVEL_JA[x.level]}</td>
                    <td>
                      <Badge tone={STATUS_TONE[x.status] ?? "stone"}>{SET_STATUS_JA[x.status]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
