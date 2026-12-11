import { Flame, MessageCircle, Shield, Zap } from "lucide-react";
import Link from "next/link";
import { btn, Cucumber } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { MASCOT_NAME } from "@/lib/mascot";

const FEATURES = [
  { icon: Zap, color: "bg-xp", title: "5-minute lessons", text: "Tap, match, listen and build sentences. Short enough for every day." },
  { icon: MessageCircle, color: "bg-sky", title: `Talk with ${MASCOT_NAME}`, text: "At the end of each unit, use what you learned in a real chat." },
  { icon: Flame, color: "bg-flame", title: "Streaks and goals", text: "A daily goal and a streak that keep you coming back." },
  { icon: Shield, color: "bg-violet-500", title: "Weekly leagues", text: "Earn XP, climb from Puddle to Ocean with learners like you." },
];

export default function Landing() {
  return (
    <div className="game min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="jp flex size-9 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">日</span>
          <span className="text-lg font-extrabold tracking-tight">Nihongo School</span>
        </Link>
        <Link href="/login" className={btn.white}>
          Sign in
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pt-8 pb-20 lg:grid-cols-2 lg:pt-16">
          <div className="flex justify-center">
            <Mascot action="wave" once then="fun" size={340} />
          </div>
          <div className="text-center lg:text-left">
            <h1 className="text-4xl font-black leading-tight text-stone-800 sm:text-5xl">
              The fun way to learn <span className="text-kappa">Japanese</span>.
            </h1>
            <p className="mt-5 text-lg font-bold text-stone-500">Bite-size lessons, a friend who cheers you on, and real conversations from day one.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:justify-start">
              <Link href="/login" className={`${btn.green} px-8 py-4 text-lg`}>
                Get started
              </Link>
              <Link href="/login" className={`${btn.white} px-8 py-4 text-lg`}>
                I already have an account
              </Link>
            </div>
          </div>
        </section>

        <section className="border-t-2 border-stone-100 bg-stone-50 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, color, title, text }) => (
                <li key={title} className="rounded-3xl border-2 border-stone-200 bg-white p-6">
                  <span className={`flex size-14 items-center justify-center rounded-2xl ${color} text-white`}>
                    <Icon className="size-7" aria-hidden />
                  </span>
                  <h2 className="mt-5 text-lg font-black">{title}</h2>
                  <p className="mt-1 font-bold text-stone-500">{text}</p>
                </li>
              ))}
            </ul>
            <p className="mt-10 flex items-center justify-center gap-2 text-center font-bold text-stone-500">
              <Cucumber className="size-6" /> Earn cucumbers, unlock achievements, keep your streak alive.
            </p>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm font-bold text-stone-400">
        <span>© Nihongo School</span>
        <Link href="/legal" className="hover:text-stone-700">
          Terms and privacy
        </Link>
      </footer>
    </div>
  );
}
