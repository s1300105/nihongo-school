import Link from "next/link";

export const metadata = { title: "Terms and privacy" };

/** Placeholder: replace with the real terms, privacy policy and the Act on Specified Commercial Transactions notice. */
export default function LegalPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">Terms and privacy</h1>
      <section>
        <h2 className="text-lg font-semibold">What we collect</h2>
        <p>
          Your name, email, time zone, your study activity (prep, AI practice, reviews) and, only with your consent, audio
          recordings of group lessons. Recordings are deleted after 30 days; transcripts after 180 days.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">AI processing</h2>
        <p>
          Practice conversations and lesson transcripts are processed by an AI provider to give feedback. Names are replaced by
          labels before they are sent. Provider data is not used to train models.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Your rights</h2>
        <p>
          You can download or delete your data at any time from <Link href="/account" className="text-brand underline">Account</Link>.
        </p>
      </section>
      <p className="text-stone-500">This page is a draft and will be replaced before launch.</p>
    </main>
  );
}
