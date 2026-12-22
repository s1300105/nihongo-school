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
          Your name, email, time zone and your study activity (lessons, reviews, calls, saved words, XP and league results). Your first name
          and last initial are shown to the learners in your weekly league.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Answering by voice</h2>
        <p>
          When you answer by speaking, your browser or phone turns your voice into text, which may use its maker&apos;s own service (such as
          Google&apos;s or Apple&apos;s). We get the text to check your answer; we never receive or keep the recording.
        </p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Who helps us run it</h2>
        <p>Supabase keeps the data, Vercel serves the site, and Paddle takes payments. We do not sell your data or show ads.</p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Your rights</h2>
        <p>
          You can download or delete your data at any time from <Link href="/account" className="link">Account</Link>.
        </p>
      </section>
      <p className="text-stone-500">This page is a draft and will be replaced before launch.</p>
    </main>
  );
}
