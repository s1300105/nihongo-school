import { Lock } from "lucide-react";
import { Furigana } from "@/components/furigana";
import { GlossaryProvider } from "@/components/word-card";
import { requireSession } from "@/lib/auth";
import { grammarPoints, myWords } from "@/lib/server/dictionary";
import { GrammarPoint } from "./point";

/** Words → Grammar: every grammar point met in lessons, explained in full, to read again any time. */
export default async function GrammarList() {
  const s = await requireSession();
  const [points, words] = await Promise.all([grammarPoints(s), myWords(s)]);
  const met = points.filter((g) => g.met);
  const ahead = points.filter((g) => !g.met);
  return (
    <GlossaryProvider entries={words}>
      <div className="space-y-4">
        <p className="font-bold text-stone-500">
          {met.length ? `${met.length} grammar point${met.length === 1 ? "" : "s"} from your lessons. Tap one to read it again.` : "Grammar from your lessons shows up here."}
        </p>
        <ul className="space-y-3">
          {met.map((g) => (
            <li key={g.code}>
              <GrammarPoint detail={g.detail ?? { form: [], points: [], examples: g.examples, mistakes: [] }}>
                <span className="jp block text-xl font-bold"><Furigana text={g.label} /></span>
                <span className="mt-0.5 block text-sm font-semibold text-stone-600"><Furigana text={g.explain} /></span>
                <span className="mt-1 block text-xs font-bold text-stone-400">{g.where}</span>
              </GrammarPoint>
            </li>
          ))}
        </ul>
        {ahead.length ? (
          <div className="space-y-2 pt-2">
            <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">Coming up</p>
            <ul className="space-y-2">
              {ahead.map((g) => (
                <li key={g.code} className="flex items-center gap-3 rounded-2xl bg-stone-100/70 px-4 py-3 text-stone-400">
                  <Lock className="size-4 shrink-0" aria-hidden />
                  <span className="jp font-bold"><Furigana text={g.label} /></span>
                  <span className="ml-auto truncate text-xs font-bold">{g.where}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </GlossaryProvider>
  );
}
