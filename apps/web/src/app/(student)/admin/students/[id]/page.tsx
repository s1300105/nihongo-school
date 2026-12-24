import { ArrowLeft, Brain, Check, Flame, MapPin, ShieldCheck, Timer, Zap } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RankTile } from "@/components/game/rank";
import { Bar, Tile } from "@/components/game/ui";
import { ago } from "@/lib/admin";
import { placeLabel } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";
import { lessonOrder } from "@/lib/lesson/order";
import { loadStudent } from "@/lib/server/admin-pages";
import { AdminRoleForm, LevelForm, ResetForm } from "./forms";

const XP_KIND: Record<string, string> = { lesson: "レッスン", review: "復習", chat: "会話（旧）" };
const KIND: Record<string, string> = { vocab: "語", grammar: "文法", kana: "かな" };
const dateTime = (at: string) => new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** One student: where they are on the journey, their memory, what they did lately, and the account operations. */
export default async function AdminStudent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireAdmin();
  const d = await loadStudent(s, id);
  if (!d) notFound();
  const { row } = d;
  const name = row.name || "（名前なし）";
  const stats = [
    { icon: Zap, color: "text-xp", value: row.xp_total, label: `XP（今週 ${row.xp_week}）` },
    { icon: Flame, color: "text-flame", value: row.streak, label: "連続日数" },
    { icon: Check, color: "text-kappa", value: row.lessons_done, label: "終えたレッスン" },
    { icon: Brain, color: "text-sky", value: d.memory.due, label: `復習待ち（記憶 ${d.memory.total}）` },
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 生徒の一覧
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-16 items-center justify-center rounded-full bg-kappa text-2xl font-black text-white shadow-[0_4px_0_var(--color-kappa-strong)]">{name.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 truncate text-2xl font-black">
            {name} {row.is_admin ? <ShieldCheck className="size-5 text-sky" aria-label="管理者" /> : null}
          </h2>
          <p className="text-sm font-bold text-stone-400">
            {row.email ?? ""} ・ 登録 {new Date(row.joined).toLocaleDateString("ja-JP")} ・ 最後の学習 {ago(row.last_active)}
          </p>
        </div>
        {row.level ? <RankTile rank={row.level} /> : <span className="rounded-xl bg-stone-100 px-3 py-1 text-sm font-bold text-stone-500">ランク未判定</span>}
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((x) => (
          <li key={x.label}>
            <Tile className="flex items-center gap-3 p-4">
              <x.icon className={`size-6 shrink-0 ${x.color}`} aria-hidden />
              <div>
                <p className="text-xl font-black">{x.value}</p>
                <p className="text-xs font-bold text-stone-400">{x.label}</p>
              </div>
            </Tile>
          </li>
        ))}
      </ul>

      <Tile>
        <h3 className="flex items-center gap-2 font-black">
          <MapPin className="size-5 text-[#b83b66]" aria-hidden /> 旅の進み具合
        </h3>
        <p className="mt-1 text-sm font-bold text-stone-500">今いる場所：{d.current ?? "（教材のある場所をすべて終えた）"}</p>
        <div className="mt-4 space-y-4">
          {d.towns
            .filter((t) => t.places.some((p) => p.hasContent))
            .map((t) => {
              const done = t.places.reduce((n, p) => n + p.done.length, 0);
              const total = t.places.filter((p) => p.hasContent).reduce((n, p) => n + lessonOrder(p.practice).length, 0);
              return (
                <div key={`${t.rank}-${t.number}`}>
                  <div className="flex items-center justify-between text-sm font-extrabold">
                    <span>
                      {t.rank.toUpperCase()} 町{t.number} {t.name_ja}
                    </span>
                    <span className="text-stone-400">
                      {done}/{total} レッスン
                    </span>
                  </div>
                  <Bar value={done} max={total} className="mt-1 h-2.5" />
                  <ol className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-9">
                    {t.places.map((p) => (
                      <li key={p.id} title={placeLabel(t.number, p.number)} className="rounded-xl bg-stone-50 px-2 py-1.5 text-center">
                        <span className="block text-[11px] font-bold text-stone-400">{p.number}</span>
                        <span className="flex flex-wrap justify-center gap-0.5">
                          {lessonOrder(p.practice).map((n) => (
                            <span key={n} className={`size-2.5 rounded-full ${!p.hasContent ? "bg-stone-200" : p.done.includes(n) ? "bg-kappa" : "border-2 border-stone-300"}`} />
                          ))}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
        </div>
      </Tile>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tile>
          <h3 className="flex items-center gap-2 font-black">
            <Brain className="size-5 text-sky" aria-hidden /> 記憶
          </h3>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {(
              [
                ["weak", "弱い", "text-flame"],
                ["mid", "中くらい", "text-xp"],
                ["strong", "強い", "text-kappa-strong"],
              ] as const
            ).map(([k, label, color]) => (
              <div key={k} className="rounded-2xl bg-stone-50 py-2">
                <p className={`text-xl font-black ${color}`}>{d.memory.strength[k]}</p>
                <p className="text-xs font-bold text-stone-400">{label}</p>
              </div>
            ))}
          </div>
          {d.memory.weakest.length ? (
            <>
              <p className="mt-4 text-xs font-extrabold text-stone-400">忘れやすい項目</p>
              <ul className="mt-1 divide-y divide-stone-100">
                {d.memory.weakest.map((m) => (
                  <li key={m.code} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className="w-10 shrink-0 text-xs font-bold text-stone-400">{KIND[m.kind] ?? m.kind}</span>
                    <span className="jp font-bold">{m.label}</span>
                    <span className="min-w-0 flex-1 truncate text-stone-400">{m.meaning}</span>
                    <span className="shrink-0 text-xs font-bold text-stone-500">
                      忘れ {m.lapses}・安定 {m.stability.toFixed(1)}日
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-sm font-bold text-stone-400">まだ記憶はありません</p>
          )}
        </Tile>

        <Tile>
          <h3 className="flex items-center gap-2 font-black">
            <Timer className="size-5 text-xp" aria-hidden /> 最近の学習
          </h3>
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {d.runs.map((r, i) => (
              <li key={i} className="flex items-center gap-2 py-1.5">
                <span className="w-24 shrink-0 text-xs font-bold text-stone-400">{dateTime(r.started_at as string)}</span>
                <span className="min-w-0 flex-1 truncate font-bold">
                  {r.place}・レッスン{r.n || r.lesson}
                </span>
                <span className="shrink-0 font-bold text-stone-500">{r.finished_at ? `${r.correct}/${r.total}` : "途中"}</span>
              </li>
            ))}
            {d.reviews.map((r, i) => (
              <li key={`r${i}`} className="flex items-center gap-2 py-1.5">
                <span className="w-24 shrink-0 text-xs font-bold text-stone-400">{dateTime(r.created_at as string)}</span>
                <span className="min-w-0 flex-1 font-bold">記憶の復習{r.homework_total ? `（宿題 ${r.homework_fixed}/${r.homework_total}）` : ""}</span>
                <span className="shrink-0 font-bold text-stone-500">
                  {r.correct}/{r.total}
                </span>
              </li>
            ))}
            {d.speeds.map((r, i) => (
              <li key={`s${i}`} className="flex items-center gap-2 py-1.5">
                <span className="w-24 shrink-0 text-xs font-bold text-stone-400">{dateTime(r.created_at as string)}</span>
                <span className="min-w-0 flex-1 font-bold">{r.kind === "quiz" ? "単語クイズ" : "早押しの復習"}</span>
                <span className="shrink-0 font-bold text-stone-500">
                  {r.correct}/{r.total}
                </span>
              </li>
            ))}
          </ul>
          {d.runs.length + d.reviews.length + d.speeds.length ? null : <p className="mt-3 text-sm font-bold text-stone-400">まだ学習していません</p>}
          {d.xp.length ? (
            <>
              <p className="mt-4 text-xs font-extrabold text-stone-400">最近のXP</p>
              <p className="mt-1 text-sm font-bold text-stone-600">
                {d.xp.map((x) => `${XP_KIND[x.kind as string] ?? x.kind} +${x.amount}`).join("、")}
              </p>
            </>
          ) : null}
        </Tile>
      </div>

      <Tile className="space-y-5">
        <h3 className="font-black">アカウントの操作</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-sm font-extrabold">ランク</p>
            <LevelForm id={row.id} level={row.level} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-extrabold">権限</p>
            <AdminRoleForm id={row.id} isAdmin={row.is_admin} self={row.id === s.userId} />
            <p className="text-xs font-bold text-stone-400">変更は、その人のログインが次に更新されたときに効きます。</p>
          </div>
        </div>
        <div className="space-y-1 border-t border-stone-100 pt-4">
          <p className="text-sm font-extrabold">進み具合のリセット</p>
          <p className="text-xs font-bold text-stone-400">アカウント、ランク、保存した単語は残ります。</p>
          <ResetForm id={row.id} name={name} />
        </div>
      </Tile>
    </div>
  );
}
