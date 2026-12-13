import { redirect } from "next/navigation";
import { Player } from "@/components/play/player";
import { requireSession } from "@/lib/auth";
import { quizExercises } from "@/lib/lesson/quiz";
import { loadQuizWords, QUIZ_SOURCES, type QuizSource } from "@/lib/server/dictionary";
import { finishWordQuiz } from "./actions";

/** A word quiz, played full screen: ten four-choice questions on met words or a level's words. */
export default async function WordQuiz({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const { source = "met" } = await searchParams;
  if (!QUIZ_SOURCES.includes(source as QuizSource)) redirect("/vocabulary/quiz");
  const s = await requireSession();
  const { rank, words } = await loadQuizWords(s, source as QuizSource);
  const { exercises, items } = quizExercises(words, Math.floor(Date.now() / 1000));
  if (!exercises.length) redirect("/vocabulary/quiz");
  return (
    <Player
      exercises={exercises}
      finish={finishWordQuiz.bind(null, rank, items)}
      exitHref="/vocabulary/quiz"
      title={source === "met" ? "Quiz complete!" : `${source.toUpperCase()} quiz complete!`}
      glossary={words}
    />
  );
}
