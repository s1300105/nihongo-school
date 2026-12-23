import { ArrowLeft, Check, Lock, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { aboutLine, listCalls, type CallEntry } from "@/lib/server/calls";
import { CHARACTERS } from "@/lib/mascot";

function Face({ who, dim = false }: { who: CallEntry["from"]; dim?: boolean }) {
  return (
    <span className={`block size-16 shrink-0 overflow-hidden rounded-full bg-[#f3e8d8] ring-4 ring-white ${dim ? "opacity-50 grayscale" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
      <img src={CHARACTERS[who].still} alt="" className="size-full scale-125 object-cover object-[50%_20%]" />
    </span>
  );
}

/** Every phone call opened so far, newest first, to call again as often as the student likes; then the next to open.
 * Below, the yokai met on the road so far, to talk to again (the ones not met yet stay a surprise). */
export default async function CallsPage() {
  const s = await requireSession();
  const [calls, meets] = await Promise.all([listCalls(s), listCalls(s, "meet")]);
  const met = meets.filter((m) => m.done).reverse();
  const open = calls.filter((c) => c.open).reverse();
  const next = calls.find((c) => !c.open);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/practice" aria-label="Back to Practice" className="flex size-11 items-center justify-center rounded-2xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-800">
          <ArrowLeft className="size-6" strokeWidth={2.4} />
        </Link>
        <h1 className="text-3xl font-black">Phone calls</h1>
      </div>
      <ul className="space-y-3">
        {open.map((c) => (
          <li key={c.placeId}>
            <Link
              href={`/call/${c.placeId}?from=calls`}
              className="flex items-center gap-4 rounded-3xl bg-white p-4 pr-5 shadow-[0_14px_30px_-22px_rgba(28,25,23,0.6)] ring-1 ring-stone-900/[0.06] transition hover:-translate-y-0.5"
            >
              <Face who={c.from} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-lg font-black text-stone-800">
                  {CHARACTERS[c.from].name}
                  {c.done ? (
                    <Check className="size-5 text-emerald-500" strokeWidth={3} aria-label="Done before" />
                  ) : (
                    <span className="rounded-full bg-[#22a565] px-2 py-0.5 text-[11px] tracking-[0.08em] text-white">NEW</span>
                  )}
                </p>
                <p className="font-semibold text-stone-500">{aboutLine(c)}</p>
              </div>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] text-white" aria-hidden>
                <Phone className="size-5" strokeWidth={2.4} />
              </span>
            </Link>
          </li>
        ))}
        {next ? (
          <li className="flex items-center gap-4 rounded-3xl border-2 border-dashed border-stone-300 p-4 pr-5 text-stone-400">
            <Face who={next.from} dim />
            <p className="min-w-0 flex-1 font-bold">
              Keep going in {next.town} and {CHARACTERS[next.from].name} will call you.
            </p>
            <Lock className="size-5 shrink-0" aria-hidden />
          </li>
        ) : null}
      </ul>
      {!open.length && !next ? <p className="font-bold text-stone-500">No phone calls yet.</p> : null}
      {met.length ? (
        <>
          <h2 className="pt-2 text-xl font-black">Met on the road</h2>
          <ul className="space-y-3">
            {met.map((m) => (
              <li key={m.placeId}>
                <Link
                  href={`/meet/${m.placeId}?from=calls`}
                  className="flex items-center gap-4 rounded-3xl bg-white p-4 pr-5 shadow-[0_14px_30px_-22px_rgba(28,25,23,0.6)] ring-1 ring-stone-900/[0.06] transition hover:-translate-y-0.5"
                >
                  <Face who={m.from} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-black text-stone-800">{CHARACTERS[m.from].name}</p>
                    <p className="font-semibold text-stone-500">{m.about}</p>
                  </div>
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#f59e0b] to-[#d97706] text-white" aria-hidden>
                    <MessageCircle className="size-5" strokeWidth={2.4} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
