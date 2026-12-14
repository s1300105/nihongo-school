import { requireSession } from "@/lib/auth";
import { SPEED_MIN_WORDS, speedQuestions } from "@/lib/lesson/speed";
import { loadMetWords } from "@/lib/server/places";
import { finishSpeedRound } from "./actions";
import { SpeedRound } from "./speed-round";

/** Speed review: a minute of quick questions on the words met in lessons. */
export default async function SpeedReview() {
  const s = await requireSession();
  const met = await loadMetWords(s);
  const questions = met && met.words.length >= SPEED_MIN_WORDS ? speedQuestions(met.words, Math.floor(Date.now() / 1000), 80, met.sentences) : [];
  return <SpeedRound questions={questions} finish={met ? finishSpeedRound.bind(null, met.rank) : null} need={SPEED_MIN_WORDS} />;
}
