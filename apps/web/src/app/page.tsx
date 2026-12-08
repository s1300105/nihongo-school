import { ArrowRight, BookOpen, Bot, Check, Layers, Video } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";

const STEPS = [
  { icon: BookOpen, title: "Prepare", time: "15 min", text: "A short dialogue or news story with audio, 8 useful expressions and one grammar point." },
  { icon: Bot, title: "Practise with AI", time: "15–20 min", text: "Quick-fire translation and a role-play, so you have said it before you need it." },
  { icon: Video, title: "Talk", time: "50 min", text: "A small-group lesson with a teacher who knows where you got stuck." },
  { icon: Layers, title: "Review", time: "5–10 min a day", text: "Flashcards of this week's expressions and your own mistakes, timed so they stick." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="jp flex size-9 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">日</span>
          <span className="text-lg font-semibold tracking-tight">Nihongo School</span>
        </Link>
        <Link href="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
          Sign in
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-10 pb-20 lg:grid-cols-2 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong ring-1 ring-brand-muted">
              Online Japanese, taught in English
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-stone-900 sm:text-5xl">
              One set a week.
              <br />
              Real conversations.
              <br />
              <span className="text-brand">Japanese that sticks.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-stone-600">
              Prepare with a short story, rehearse with an AI partner, speak in a small group with a teacher, then review your own mistakes
              until they are gone.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/login" className="px-5 py-3">
                Get started <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <ButtonLink href="/login" secondary className="px-5 py-3">
                Sign in
              </ButtonLink>
            </div>
          </div>

          {/* A picture of the week, as the app shows it. */}
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-soft via-orange-50 to-white" aria-hidden />
            <div className="rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 p-6 text-white shadow-[var(--shadow-lift)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">This week · Travel</p>
              <p className="mt-2 text-2xl font-bold tracking-tight">Checking in at a ryokan</p>
              <p className="jp mt-3 rounded-2xl bg-white/15 p-4 text-sm leading-7 ring-1 ring-white/20">
                すみません、予約している〇〇です。
                <br />
                荷物を<span className="rounded bg-white/25 px-1">預けても</span>いいですか。
              </p>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {STEPS.map(({ icon: Icon, title }, i) => (
                <li key={title} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-[var(--shadow-card)]">
                  <span
                    className={`flex size-9 items-center justify-center rounded-xl ${i < 2 ? "bg-emerald-50 text-emerald-600" : "bg-stone-100 text-stone-500"}`}
                  >
                    {i < 2 ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
                  </span>
                  <span className="text-sm font-medium">{title}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-stone-100 bg-stone-50 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-3xl font-bold tracking-tight">How a week works</h2>
            <p className="mt-2 max-w-xl text-stone-600">About two hours a week, in four steps that build on each other.</p>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ icon: Icon, title, time, text }, i) => (
                <li key={title} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-[var(--shadow-card)]">
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-soft text-brand ring-1 ring-brand-muted">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-xs font-medium text-stone-400">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-5 font-semibold">{title}</h3>
                  <p className="text-xs font-medium text-brand">{time}</p>
                  <p className="mt-2 text-sm leading-6 text-stone-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm text-stone-500">
        <span>© Nihongo School</span>
        <Link href="/legal" className="hover:text-stone-800">
          Terms and privacy
        </Link>
      </footer>
    </div>
  );
}
