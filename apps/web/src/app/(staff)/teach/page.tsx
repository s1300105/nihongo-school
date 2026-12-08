import { CalendarClock, ClipboardCheck, HandHelping, Wallet, X } from "lucide-react";
import Link from "next/link";
import { Badge, Card, Empty, IconChip, inputClass, PageHeader, Stat, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { STATUS_JA } from "@/lib/labels";
import { fitsAvailability, type OpenSubstitution } from "@/lib/substitutions";
import { formatDateTime } from "@/lib/week";
import { acceptSubstitute, addAvailability, cancelSubstitute, removeAvailability, requestSubstitute } from "./actions";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export default async function TeachPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const s = await requireArea("teach");
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const until = new Date(Date.now() + 14 * 86_400_000).toISOString();
  const [{ data: mine }, { data: availability }, { data: payouts }, { data: me }, { data: openSubs }, { data: myGroups }] = await Promise.all([
    s.supabase
      .from("lessons")
      .select("id, starts_at, status, is_substitute, groups(name, level), sets(code, title)")
      .eq("teacher_id", s.userId)
      .gte("starts_at", since)
      .lte("starts_at", until)
      .order("starts_at"),
    s.supabase.from("teacher_availability").select("*").eq("teacher_id", s.userId).order("weekday"),
    s.supabase.from("teacher_payouts").select("month, lessons_count, amount_jpy, status").eq("teacher_id", s.userId).order("month", { ascending: false }).limit(6),
    s.supabase.from("teachers").select("timezone").eq("id", s.userId).maybeSingle(),
    s.supabase.rpc("open_substitutions"),
    s.supabase.from("groups").select("id").eq("teacher_id", s.userId),
  ]);
  // Lessons of my own classes that another teacher is covering.
  const groupIds = (myGroups ?? []).map((g) => g.id);
  const { data: covered } = groupIds.length
    ? await s.supabase
        .from("lessons")
        .select("id, starts_at, status, is_substitute, teacher_id, groups(name, level), sets(code, title)")
        .in("group_id", groupIds)
        .neq("teacher_id", s.userId)
        .gte("starts_at", since)
        .lte("starts_at", until)
    : { data: [] };
  const coveredIds = new Set((covered ?? []).map((l) => l.id));
  const lessons = [...(mine ?? []), ...(covered ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const open = (openSubs ?? []) as OpenSubstitution[];
  const myRequest = new Map(open.filter((o) => o.requested_by === s.userId).map((o) => [o.lesson_id, o.id]));
  const coverNeeded = open.filter((o) => o.requested_by !== s.userId);
  const tz = me?.timezone ?? "Asia/Tokyo";
  const waiting = (mine ?? []).filter((l) => l.status === "awaiting_approval");

  const nextLesson = (mine ?? []).find((l) => l.status === "scheduled" && new Date(l.starts_at) > new Date());
  const nextGroup = nextLesson ? (nextLesson.groups as unknown as { name: string } | null)?.name : null;
  const latestPay = (payouts ?? [])[0];

  return (
    <>
      <PageHeader title="授業" description="担当する授業、承認待ちの分析、代講の募集をまとめて見られます。" />
      {error ? <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="次の授業"
          value={<span className="text-lg">{nextLesson ? formatDateTime(nextLesson.starts_at, tz, "ja-JP") : "なし"}</span>}
          hint={nextGroup ?? "前後2週間に予定はありません"}
          icon={CalendarClock}
          tone="blue"
          href={nextLesson ? `/teach/lessons/${nextLesson.id}` : undefined}
        />
        <Stat label="承認待ち" value={waiting.length} hint="授業後24時間以内に" icon={ClipboardCheck} tone={waiting.length ? "amber" : "green"} />
        <Stat label="代講の募集" value={coverNeeded.length} hint="引き受けられる授業" icon={HandHelping} tone={coverNeeded.length ? "blue" : "stone"} />
        <Stat
          label="報酬（最新月）"
          value={latestPay ? `¥${latestPay.amount_jpy.toLocaleString()}` : "—"}
          hint={latestPay ? `${latestPay.month.slice(0, 7)}・${latestPay.lessons_count}回` : "まだありません"}
          icon={Wallet}
        />
      </div>

      {waiting.length ? (
        <ActionCard icon={ClipboardCheck} tone="amber" title={`承認待ちの分析が${waiting.length}件あります`} text="授業後24時間以内に確認して承認してください。承認すると生徒に復習カードが届きます。">
          <ul className="divide-y divide-amber-200/70">
            {waiting.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{formatDateTime(l.starts_at, tz, "ja-JP")}</span>　{(l.groups as unknown as { name: string })?.name}
                </span>
                <Link href={`/teach/lessons/${l.id}`} className={secondaryButtonClass}>
                  確認する
                </Link>
              </li>
            ))}
          </ul>
        </ActionCard>
      ) : null}

      {coverNeeded.length ? (
        <ActionCard icon={HandHelping} tone="blue" title={`代講の募集が${coverNeeded.length}件あります`} text="引き受けると、その授業の担当があなたに移り、生徒の情報と今日の注意点が見られるようになります。">
          <ul className="divide-y divide-sky-200/70">
            {coverNeeded.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{formatDateTime(o.starts_at, tz, "ja-JP")}</span>
                    <span>
                      {o.group_name}（{o.level}・{o.duration_minutes}分）
                    </span>
                    {fitsAvailability(o.starts_at, o.duration_minutes, availability ?? []) ? <Badge tone="green">担当できる時間内</Badge> : null}
                  </div>
                  <div className="text-xs text-stone-500">
                    {o.set_code ? `${o.set_code} ${o.set_title}・` : ""}依頼：{o.requested_by_name ?? "—"}
                  </div>
                </div>
                <form action={acceptSubstitute}>
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="lessonId" value={o.lesson_id} />
                  <button className={secondaryButtonClass}>引き受ける</button>
                </form>
              </li>
            ))}
          </ul>
        </ActionCard>
      ) : null}

      <Card title="前後2週間の授業" description="日時を押すと、今日の注意点・録音・分析の画面が開きます。">
        {lessons.length === 0 ? (
          <Empty icon={CalendarClock}>授業はありません。</Empty>
        ) : (
          <div className="-mx-1 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>日時</th>
                  <th>クラス</th>
                  <th>教材</th>
                  <th>状態</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lessons.map((l) => {
                  const g = l.groups as unknown as { name: string; level: string } | null;
                  const set = l.sets as unknown as { code: string; title: string } | null;
                  const st = STATUS_JA[l.status] ?? { label: l.status, tone: "stone" as const };
                  return (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap">
                        <Link href={`/teach/lessons/${l.id}`} className="link">
                          {formatDateTime(l.starts_at, tz, "ja-JP")}
                        </Link>
                      </td>
                      <td>
                        {g?.name} <span className="text-xs text-stone-400">{g?.level}</span>
                      </td>
                      <td className="text-stone-600">{set ? `${set.code} ${set.title}` : "—"}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={st.tone}>{st.label}</Badge>
                          {coveredIds.has(l.id) ? <Badge tone="blue">他の講師が代講</Badge> : l.is_substitute ? <Badge tone="blue">代講</Badge> : null}
                          {myRequest.has(l.id) ? <Badge tone="amber">代講を募集中</Badge> : null}
                        </div>
                      </td>
                      <td className="text-right">
                        {coveredIds.has(l.id) ? null : myRequest.has(l.id) ? (
                          <form action={cancelSubstitute}>
                            <input type="hidden" name="id" value={myRequest.get(l.id)} />
                            <button className="text-xs font-medium text-stone-500 hover:text-stone-800">募集を取り消す</button>
                          </form>
                        ) : l.status === "scheduled" && new Date(l.starts_at) > new Date() ? (
                          <form action={requestSubstitute}>
                            <input type="hidden" name="lessonId" value={l.id} />
                            <button className="text-xs font-medium text-stone-500 hover:text-stone-800">代講を依頼</button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="担当できる時間" description="代講の募集で、この時間に合う授業に印が付きます。">
          {(availability ?? []).length ? (
            <ul className="mb-4 flex flex-wrap gap-2 text-sm">
              {(availability ?? []).map((a) => (
                <li key={a.id} className="inline-flex items-center gap-1 rounded-full bg-stone-100 py-1 pr-1 pl-3 text-stone-700">
                  {WEEKDAYS[a.weekday]} {a.start_time.slice(0, 5)}–{a.end_time.slice(0, 5)}
                  <span className="text-xs text-stone-400">{a.timezone}</span>
                  <form action={removeAvailability}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="rounded-full p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700" aria-label="削除">
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-stone-500">まだ登録していません。</p>
          )}
          <form action={addAvailability} className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-[5rem_1fr_1fr]">
            <select name="weekday" className={inputClass} aria-label="曜日">
              {WEEKDAYS.map((w, i) => (
                <option key={i} value={i}>
                  {w}
                </option>
              ))}
            </select>
            <input type="time" name="start" required className={inputClass} aria-label="開始" />
            <input type="time" name="end" required className={inputClass} aria-label="終了" />
            <input name="timezone" defaultValue={tz} className={`${inputClass} sm:col-span-2`} aria-label="タイムゾーン" />
            <button className={secondaryButtonClass}>追加</button>
          </form>
        </Card>
        <Card title="報酬">
          {(payouts ?? []).length === 0 ? (
            <Empty icon={Wallet}>まだありません。</Empty>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {(payouts ?? []).map((p) => (
                <li key={p.month} className="flex items-center justify-between py-2.5">
                  <span>
                    <span className="font-medium">{p.month.slice(0, 7)}</span>
                    <span className="ml-2 text-stone-500">{p.lessons_count}回</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">¥{p.amount_jpy.toLocaleString()}</span>
                    <Badge tone={p.status === "paid" ? "green" : p.status === "approved" ? "blue" : "stone"}>
                      {p.status === "paid" ? "支払済" : p.status === "approved" ? "確定" : "計算済"}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function ActionCard({
  icon,
  tone,
  title,
  text,
  children,
}: {
  icon: typeof ClipboardCheck;
  tone: "amber" | "blue";
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  const box = tone === "amber" ? "border-amber-200 bg-amber-50/70" : "border-sky-200 bg-sky-50/70";
  return (
    <section className={`rounded-[var(--radius-card)] border p-5 ${box}`}>
      <div className="flex gap-3">
        <IconChip icon={icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-stone-900">{title}</h2>
          <p className="mt-0.5 text-sm text-stone-600">{text}</p>
          <div className="mt-3">{children}</div>
        </div>
      </div>
    </section>
  );
}
