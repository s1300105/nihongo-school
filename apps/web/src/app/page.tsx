import { Flame, Mountain, Phone, Zap } from "lucide-react";
import Link from "next/link";
import { btn, Cucumber } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { APP_NAME, APP_SUBTITLE } from "@/lib/brand";

const FEATURES = [
  { icon: Zap, color: "bg-gold", title: "5-minute lessons", text: "Tap, match, listen and build sentences. Short enough for every day." },
  { icon: Phone, color: "bg-sky", title: "Calls from yokai", text: "Finish a place and its yokai calls you. Listen, and answer in Japanese." },
  { icon: Flame, color: "bg-flame", title: "A daily streak", text: "One lesson a day keeps your lantern lit." },
  { icon: Mountain, color: "bg-violet-500", title: "Towns to explore", text: "Walk from town to town, and face the tengu's test at the gate." },
];

export default function Landing() {
  return (
    <div className="game washi min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="jp flex size-9 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">日</span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold leading-tight tracking-tight">{APP_NAME}</span>
            <span className="block text-xs font-semibold text-stone-500">{APP_SUBTITLE}</span>
          </span>
        </Link>
        <Link href="/login" className={btn.white}>
          Sign in
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pt-8 pb-20 lg:grid-cols-2 lg:pt-16">
          <div className="flex min-w-0 justify-center">
            <Mascot action="wave" once then="fun" size={340} />
          </div>
          <div className="min-w-0 text-center lg:text-left">
            <h1 className="text-4xl font-black leading-tight text-stone-800 sm:text-5xl">
              The fun way to learn <span className="text-kappa">Japanese</span>.
            </h1>
            <p className="mt-5 text-lg font-bold text-stone-500">Bite-size lessons on a walk through a land of yokai, with Kappa by your side.</p>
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

        <section className="border-t-2 border-stone-200 py-20">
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
              <Cucumber className="size-6" /> Earn cucumbers and keep your streak alive.
            </p>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm font-bold text-stone-400">
        <span>© {APP_NAME}</span>
        <Link href="/legal" className="hover:text-stone-700">
          Terms and privacy
        </Link>
      </footer>
    </div>
  );
}
