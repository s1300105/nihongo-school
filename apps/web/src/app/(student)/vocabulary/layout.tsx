import { VocabularyTabs } from "./tabs";

/** Words: search, the saved word list and quizzes, under one tab. */
export default function VocabularyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-black">Words</h1>
        <p className="font-bold text-stone-500">Look words up, keep the ones you want, read grammar again, and quiz yourself.</p>
      </div>
      <VocabularyTabs />
      {children}
    </div>
  );
}
