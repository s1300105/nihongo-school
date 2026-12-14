import { Flame, Search, ShieldCheck, Zap } from "lucide-react";
import Link from "next/link";
import { RankTile } from "@/components/game/rank";
import { Tile } from "@/components/game/ui";
import { ago } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { loadStudents } from "@/lib/server/admin-pages";

const SHOW = [
  { id: "all", label: "すべて" },
  { id: "students", label: "生徒" },
  { id: "admins", label: "管理者" },
] as const;

/** Every account: where each student is, how much they study, and what is waiting in their memory. */
export default async function AdminStudents({ searchParams }: { searchParams: Promise<{ q?: string; show?: string }> }) {
  const { q = "", show = "all" } = await searchParams;
  const s = await requireAdmin();
  const all = await loadStudents(s);
  const week = Date.now() - 7 * 86400000;
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (r) =>
      (show === "admins" ? r.is_admin : show === "students" ? !r.is_admin : true) &&
      (!needle || (r.name ?? "").toLowerCase().includes(needle) || (r.email ?? "").toLowerCase().includes(needle)),
  );
  const summary = [
    { label: "アカウント", value: all.length },
    { label: "7日以内に学習", value: all.filter((r) => r.last_active && new Date(r.last_active).getTime() >= week).length },
    { label: "今週のXP（全員）", value: all.reduce((n, r) => n + r.xp_week, 0) },
    { label: "終えたレッスン（全員）", value: all.reduce((n, r) => n + r.lessons_done, 0) },
  ];

  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summary.map((x) => (
          <li key={x.label}>
            <Tile className="p-4">
              <p className="text-2xl font-black">{x.value}</p>
              <p className="text-sm font-bold text-stone-400">{x.label}</p>
            </Tile>
          </li>
        ))}
      </ul>

      <form className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-2xl border-2 border-stone-200 bg-white px-3 py-2">
          <Search className="size-4 text-stone-400" aria-hidden />
          <input name="q" defaultValue={q} placeholder="名前かメールで探す" className="w-full bg-transparent font-bold outline-none" />
        </label>
        <select name="show" defaultValue={show} className="rounded-2xl border-2 border-stone-200 bg-white px-3 py-2 font-bold">
          {SHOW.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <button className="rounded-2xl bg-stone-800 px-4 py-2 font-extrabold text-white">表示</button>
      </form>

      <Tile className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b-2 border-stone-100 text-left text-xs font-extrabold tracking-wide text-stone-400">
              <th className="px-4 py-3">名前</th>
              <th className="px-2 py-3">ランク</th>
              <th className="px-2 py-3">レッスン</th>
              <th className="px-2 py-3">場所</th>
              <th className="px-2 py-3">XP（今週）</th>
              <th className="px-2 py-3">連続</th>
              <th className="px-2 py-3">復習待ち</th>
              <th className="px-4 py-3">最後の学習</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                <td className="px-4 py-2.5">
                  <Link href={`/admin/students/${r.id}`} className="block font-extrabold text-stone-800 hover:text-kappa-strong">
                    {r.name || "（名前なし）"}
                    {r.is_admin ? <ShieldCheck className="ml-1 inline size-4 text-sky" aria-label="管理者" /> : null}
                  </Link>
                  <span className="block text-xs font-bold text-stone-400">{r.email ?? ""}</span>
                </td>
                <td className="px-2 py-2.5">{r.level ? <RankTile rank={r.level} size="sm" /> : <span className="font-bold text-stone-400">未判定</span>}</td>
                <td className="px-2 py-2.5 font-bold">{r.lessons_done}</td>
                <td className="px-2 py-2.5 font-bold">{r.places_done}</td>
                <td className="px-2 py-2.5 font-bold">
                  <Zap className="mr-0.5 inline size-3.5 text-xp" fill="currentColor" aria-hidden />
                  {r.xp_total}
                  <span className="text-stone-400">（{r.xp_week}）</span>
                </td>
                <td className="px-2 py-2.5 font-bold">
                  <Flame className="mr-0.5 inline size-3.5 text-flame" aria-hidden />
                  {r.streak}
                </td>
                <td className="px-2 py-2.5 font-bold">{r.items_due ? <span className="text-flame">{r.items_due}</span> : <span className="text-stone-400">0</span>}</td>
                <td className="px-4 py-2.5 font-bold text-stone-500">{ago(r.last_active)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length ? null : <p className="p-6 text-center font-bold text-stone-400">見つかりません</p>}
      </Tile>
    </div>
  );
}
