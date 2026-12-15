import { Lock, PenLine, Phone, Play, Timer } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/game/ui";
import { requireSession } from "@/lib/auth";
import { aboutLine, listCalls, type CallEntry } from "@/lib/server/calls";
import { reviewDue } from "@/lib/server/review";
import { CHARACTERS } from "@/lib/mascot";

/** A big scene: words and buttons on the left, a character standing on the right (in the top corner on a phone). */
const scene = "relative overflow-hidden rounded-[32px] sm:min-h-[340px]";
const words = "relative z-10 flex flex-col p-7 sm:absolute sm:inset-y-0 sm:left-0 sm:max-w-[60%] sm:p-11";
const figure = "absolute top-4 right-3 z-0 w-32 sm:top-auto sm:right-14 sm:bottom-[-36px] sm:w-[300px]";
/** The lines beside the character on a phone keep clear of it. */
const clear = "pr-28 sm:pr-0";
const outline =
  "inline-flex h-14 items-center justify-center gap-2 rounded-2xl border-2 border-white/60 px-5 text-base font-black text-white transition hover:bg-white/10 sm:text-[17px]";
const big = "h-14 px-7 text-lg";
const soft = "inline-flex h-14 items-center justify-center rounded-2xl border-2 px-5 text-base font-black transition sm:text-[17px]";

/** Day at Kappa's pond: the memory review, which ends with Kappa's homework; a minute of speed review beside it. */
function ReviewScene({ review }: { review: Awaited<ReturnType<typeof reviewDue>> }) {
  return (
    <section className={`${scene} bg-[#2d4a2f] shadow-[0_24px_48px_-32px_rgba(20,30,20,0.8)]`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a still of the town */}
      <img src="/scenes/village.jpg" alt="" className="absolute inset-0 size-full object-cover" />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,42,26,0.85)_0,rgba(14,42,26,0.45)_100%)] sm:bg-[linear-gradient(90deg,rgba(14,42,26,0.82)_0,rgba(14,42,26,0.4)_48%,rgba(14,42,26,0)_75%)]"
      />
      <div className={`${words} text-white`}>
        <p className={`${clear} text-lg font-black text-[#c9f0d6]`}>Kappa&apos;s pond</p>
        {!review ? (
          <>
            <h1 className={`${clear} mt-2 text-3xl font-black sm:text-5xl`}>Nothing to review yet</h1>
            <p className="mt-3 max-w-sm font-bold text-[#e6f2e9]">What you learn in town comes back here, just before you forget it.</p>
          </>
        ) : review.due ? (
          <>
            <h1 className={`${clear} mt-1 flex flex-wrap items-baseline gap-x-3`}>
              <span className="text-6xl leading-none font-black sm:text-[88px]">{review.due}</span>
              <span className="text-xl font-black sm:text-2xl">due today</span>
            </h1>
            {review.homework ? (
              <p className="mt-3 flex items-center gap-2 font-extrabold text-[#e6f2e9]">
                <PenLine className="size-[18px]" strokeWidth={2.4} aria-hidden /> Ends with Kappa&apos;s homework
              </p>
            ) : null}
          </>
        ) : (
          <>
            <h1 className={`${clear} mt-2 text-3xl font-black sm:text-5xl`}>All caught up!</h1>
            <p className="mt-3 font-bold text-[#e6f2e9]">Nothing is due. You can still practice.</p>
          </>
        )}
        <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-auto">
          {review ? (
            <>
              <Link href="/practice/review" className={`${btn.green} ${big}`}>
                <Play className="size-5 fill-current" aria-hidden /> {review.due ? "Start review" : "Practice anyway"}
              </Link>
              <Link href="/practice/speed" className={outline}>
                <Timer className="size-5" strokeWidth={2.4} aria-hidden /> 60s speed round
              </Link>
            </>
          ) : (
            <Link href="/home" className={`${btn.green} ${big}`}>
              Go to a lesson
            </Link>
          )}
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
      <img src={CHARACTERS.kappa.still} alt="" className={figure} />
    </section>
  );
}

/** Each caller's scene in a soft color of their own, with dark ink: Kitsune peach, Tanuki sand, Kappa young leaf. */
const CALLER_LOOK: Record<CallEntry["from"], { bg: string; eyebrow: string; ink: string; sub: string; ring: string }> = {
  kitsune: { bg: "bg-[linear-gradient(135deg,#ffeee6_0,#ffdcd2_100%)]", eyebrow: "text-[#c2410c]", ink: "text-[#3f2a22]", sub: "text-[#7c5a4c]", ring: "border-[#7c5a4c]/35 hover:bg-[#7c5a4c]/10" },
  tanuki: { bg: "bg-[linear-gradient(135deg,#fbf1df_0,#f3e1c2_100%)]", eyebrow: "text-[#a16207]", ink: "text-[#3d2f1c]", sub: "text-[#7a6446]", ring: "border-[#7a6446]/35 hover:bg-[#7a6446]/10" },
  kappa: { bg: "bg-[linear-gradient(135deg,#f0f9ea_0,#d9f0d0_100%)]", eyebrow: "text-[#15803d]", ink: "text-[#1f3a24]", sub: "text-[#4d6b52]", ring: "border-[#4d6b52]/35 hover:bg-[#4d6b52]/10" },
  chochin: { bg: "bg-[linear-gradient(135deg,#fff7e0_0,#ffe9b8_100%)]", eyebrow: "text-[#b45309]", ink: "text-[#40301a]", sub: "text-[#7d6440]", ring: "border-[#7d6440]/35 hover:bg-[#7d6440]/10" },
  tengu: { bg: "bg-[linear-gradient(135deg,#fdeeee_0,#f8d9d6_100%)]", eyebrow: "text-[#b91c1c]", ink: "text-[#3f2224]", sub: "text-[#7d5054]", ring: "border-[#7d5054]/35 hover:bg-[#7d5054]/10" },
};

/** One phone call — the newest not made yet, else the newest (calls open as places are done); the
 * others are a tap away. */
function CallScene({ calls }: { calls: CallEntry[] }) {
  const open = calls.filter((c) => c.open);
  const latest = open.filter((c) => !c.done).at(-1) ?? open.at(-1);
  const next = calls.find((c) => !c.open);
  const who = latest?.from ?? next?.from;
  if (!who) return null;
  const name = CHARACTERS[who].name;
  const look = CALLER_LOOK[who];
  return (
    <section className={`${scene} ${look.bg} shadow-[0_24px_48px_-34px_rgba(120,80,40,0.55)]`}>
      {/* a soft light behind the caller */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_82%_30%,rgba(255,255,255,0.85)_0,rgba(255,255,255,0)_160px)] sm:bg-[radial-gradient(circle_at_76%_62%,rgba(255,255,255,0.85)_0,rgba(255,255,255,0)_220px)]" />
      <div className={`${words} ${look.ink}`}>
        <p className={`${clear} flex items-center gap-2.5 text-lg font-black ${look.eyebrow}`}>
          Phone call
          {latest && !latest.done ? <span className="rounded-full bg-[#22a565] px-2.5 py-0.5 text-xs tracking-[0.08em] text-white">NEW</span> : null}
        </p>
        <h2 className={`${clear} mt-2 text-4xl leading-none font-black sm:text-5xl`}>{name}</h2>
        <p className={`mt-4 max-w-sm text-[17px] leading-snug font-extrabold ${look.sub}`}>
          {latest ? aboutLine(latest) : `Finish ${next!.place} and ${name} will call you.`}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-auto">
          {latest ? (
            <Link href={`/call/${latest.placeId}?from=practice`} className={`${btn.green} ${big}`}>
              <Phone className="size-5" strokeWidth={2.4} aria-hidden /> Call
            </Link>
          ) : (
            <span className={`inline-flex h-14 items-center gap-2 rounded-2xl bg-white/60 px-6 text-lg font-black ${look.sub}`}>
              <Lock className="size-5" aria-hidden /> Not yet
            </span>
          )}
          {open.length > 1 ? (
            <Link href="/practice/calls" className={`${soft} ${look.ring}`}>
              Earlier calls
            </Link>
          ) : null}
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the character's still picture */}
      <img src={CHARACTERS[who].still} alt="" className={`${figure} ${latest ? "" : "opacity-60 grayscale"}`} />
    </section>
  );
}

/** Practice: two scenes — the review at Kappa's pond (with Kappa's homework at the end) and the newest phone call. */
export default async function PracticeHub() {
  const s = await requireSession();
  const [review, calls] = await Promise.all([reviewDue(s), listCalls(s)]);
  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <h1 className="text-3xl font-black sm:text-4xl">Practice</h1>
      <ReviewScene review={review} />
      <CallScene calls={calls} />
    </div>
  );
}
