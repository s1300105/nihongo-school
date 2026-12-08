import { BookOpen, Bot, Layers, Video } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "./login-form";

const WEEK = [
  { icon: BookOpen, title: "Prepare", text: "15 minutes with this week's set" },
  { icon: Bot, title: "Practise with AI", text: "Rehearse before you speak" },
  { icon: Video, title: "Small-group lesson", text: "50 minutes with a teacher" },
  { icon: Layers, title: "Review", text: "Your own mistakes, a few minutes a day" },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <span aria-hidden className="jp pointer-events-none absolute -right-10 -bottom-24 select-none text-[22rem] font-bold leading-none text-white/10">
          話
        </span>
        <Link href="/" className="relative flex items-center gap-2.5">
          <span className="jp flex size-9 items-center justify-center rounded-xl bg-white text-base font-bold text-brand">日</span>
          <span className="text-lg font-semibold tracking-tight">Nihongo School</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Speak Japanese a little better every week.</h2>
          <ul className="mt-8 space-y-4">
            {WEEK.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-white/80">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/70">© Nihongo School</p>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="jp flex size-9 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">日</span>
            <span className="text-lg font-semibold tracking-tight">Nihongo School</span>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-stone-500">We&apos;ll email you a sign-in link. No password needed.</p>
          {error ? <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">Sign-in failed. Please try again.</p> : null}
          <LoginForm next={next?.startsWith("/") ? next : "/home"} />
          <p className="mt-8 text-xs text-stone-400">
            By signing in you agree to our{" "}
            <Link href="/legal" className="underline underline-offset-2 hover:text-stone-600">
              terms and privacy policy
            </Link>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
