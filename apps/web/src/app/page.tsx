import { ButtonLink } from "@/components/ui";

export default function Landing() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-sm font-medium text-brand">Online Japanese, taught in English</p>
      <h1 className="mt-2 text-4xl font-bold leading-tight">One set a week. Real conversations. Japanese that sticks.</h1>
      <p className="mt-6 text-lg text-stone-600">
        Every week: prepare with a short dialogue or news story, rehearse with an AI partner, speak in a small group
        lesson with a teacher, then review your own mistakes until they are gone.
      </p>
      <ol className="mt-10 grid gap-4 sm:grid-cols-4">
        {[
          ["Prepare", "15 min: text, audio and 8 expressions"],
          ["Practise", "15 min with an AI partner"],
          ["Talk", "50 min group lesson"],
          ["Review", "5–10 min a day"],
        ].map(([t, d], i) => (
          <li key={t} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="text-xs text-stone-500">Step {i + 1}</div>
            <div className="font-semibold">{t}</div>
            <div className="mt-1 text-sm text-stone-600">{d}</div>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex gap-3">
        <ButtonLink href="/login">Start</ButtonLink>
        <ButtonLink href="/login" secondary>
          Sign in
        </ButtonLink>
      </div>
    </main>
  );
}
