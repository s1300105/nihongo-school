import { Settings, UserRound, type LucideIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { type Seat, SEATS, seatOf } from "@/lib/dev-switch";
import { safeNext } from "@/lib/safe-next";
import { devAccounts, devSwitchOn } from "@/lib/server/dev-switch";
import { inNativeAppRequest } from "@/lib/server/native";
import { switchTo } from "./actions";
import { APP_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

const ICON: Record<Seat, LucideIcon> = { student: UserRound, admin: Settings };
const TONE: Record<Seat, string> = { student: "bg-brand", admin: "bg-stone-800" };

/** Development only (DEV_SWITCH=1): the sign-in form is replaced by a choice of accounts. */
export default async function DevPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!devSwitchOn() || (await inNativeAppRequest())) notFound();
  const { next } = await searchParams;
  const accounts = await devAccounts();
  return (
    <main lang="ja" className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-4xl">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="jp flex size-9 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">日</span>
          <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
          <span className="ml-2 rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-semibold text-white">開発モード</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {SEATS.map(({ seat, label, home }) => {
            const Icon = ICON[seat];
            const dest = next && seatOf(next) === seat ? safeNext(next) : home;
            return (
              <section key={seat} className="rounded-[var(--radius-card)] border border-stone-200/80 bg-white p-5 shadow-[var(--shadow-card)]">
                <h2 className="mb-4 flex items-center gap-3 text-lg font-bold">
                  <span className={`flex size-10 items-center justify-center rounded-2xl text-white ${TONE[seat]}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {label}
                </h2>
                <ul className="space-y-1.5">
                  {accounts[seat].map((a) => (
                    <li key={a.id}>
                      <form action={switchTo.bind(null, a.id, dest)}>
                        <button className="flex w-full items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-left text-sm font-medium hover:border-stone-300 hover:bg-stone-50">
                          <span className="flex-1 truncate">{a.name}</span>
                          {a.rank && seat === "student" ? <span className="rounded-md bg-stone-100 px-1.5 text-xs font-semibold text-stone-500 uppercase">{a.rank}</span> : null}
                        </button>
                      </form>
                    </li>
                  ))}
                  {accounts[seat].length === 0 ? <li className="text-sm text-stone-400">—</li> : null}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
