/**
 * Pure helpers for the admin pages (Japanese, as the staff screens are): how an exercise reads in a lesson preview,
 * and how long ago something happened.
 */
import type { Cue, Exercise } from "@/lib/lesson/build";

/** The name of each kind of exercise, as the preview shows it. */
export const EXERCISE_KIND: Record<Exercise["kind"], string> = {
  intro: "新しい語の紹介",
  kana: "かなの紹介",
  story: "会話",
  tip: "文法の説明",
  choice: "選ぶ",
  listen: "聞いて選ぶ",
  match: "ペア合わせ",
  build: "組み立て",
  fill: "穴埋め",
  type: "書く",
  spot: "間違い探し",
  truefalse: "正誤",
  memory: "神経衰弱",
  comprehend: "聞き取り",
  say: "言ってみる",
  recall: "英語を見て言う",
  picture: "絵を選ぶ",
  fix: "河童の宿題",
  mark: "河童のノート（翻訳・作文）",
};

const x0 = (source?: string) => (source ? `「${source}」→ ` : "");

/** The line a reply answers, and its scene. */
const cued = (cue?: Cue) => (cue ? `${cue.scene ? `${cue.scene} ` : ""}${cue.name}「${cue.ja}」→ ${cue.hint} ` : "");

/** One exercise in a line or two: what is asked, and the answer. */
export function exerciseSummary(e: Exercise): { kind: string; prompt: string; answer: string } {
  const kind = EXERCISE_KIND[e.kind];
  switch (e.kind) {
    case "intro":
      return { kind, prompt: `${e.phrase.expression}（${e.phrase.reading}）— ${e.phrase.meaning}`, answer: e.phrase.exampleJa };
    case "kana":
      return { kind, prompt: e.char, answer: e.romaji };
    case "story":
      return { kind, prompt: e.lines.map((l) => l.ja).join(" / "), answer: "" };
    case "tip":
      return { kind, prompt: e.tip.pattern, answer: e.tip.explanation };
    case "choice":
      return { kind, prompt: `${e.label}：${e.prompt}`, answer: e.options[e.answer] ?? "" };
    case "listen":
      return { kind, prompt: `（音声）${e.say}`, answer: e.options[e.answer] ?? "" };
    case "match":
      return { kind, prompt: e.pairs.map((p) => p.ja).join("・"), answer: e.pairs.map((p) => `${p.ja}=${p.en}`).join("、") };
    case "memory":
      return { kind, prompt: e.pairs.map((p) => p.ja).join("・"), answer: e.pairs.map((p) => `${p.ja}=${p.en}`).join("、") };
    case "build":
      return { kind, prompt: cued(e.cue) + (e.say ? `（音声）${e.en}` : e.en), answer: e.answer };
    case "fill":
      return { kind, prompt: `${e.before}＿＿${e.after}（${e.en}）`, answer: e.options[e.answer] ?? "" };
    case "type":
      return { kind, prompt: e.before !== undefined ? `${e.before}＿＿${e.after ?? ""}（${e.prompt}）` : e.listen ? `（音声）${e.say}` : e.prompt, answer: e.answers.join(" / ") };
    case "spot":
      return { kind, prompt: e.parts.map((p) => p.text).join(""), answer: `${e.parts[e.wrong]?.text ?? ""} → ${e.right}` };
    case "truefalse":
      return { kind, prompt: e.statement, answer: e.answer ? "正しい" : `違う（${e.correct}）` };
    case "comprehend":
      return { kind, prompt: e.question, answer: e.options[e.answer] ?? "" };
    case "say":
      return { kind, prompt: e.items.map((i) => i.text).join(" / "), answer: "" };
    case "recall":
      return { kind, prompt: e.items.map((i) => i.en).join(" / "), answer: e.items.map((i) => i.text).join(" / ") };
    case "picture":
      return { kind, prompt: e.prompt, answer: e.meanings[e.answer] ?? "" };
    case "mark":
      return {
        kind,
        prompt: `${x0(e.source)}${e.lines.map((l) => l.parts.map((p) => p.text).join("")).join(" / ")}`,
        answer: e.lines.filter((l) => l.mistake).map((l) => `${l.parts[l.mistake!.wrong]?.text ?? ""} → ${l.mistake!.fix || "（消す）"}`).join("、") || "（間違いなし）",
      };
    case "fix":
      return { kind, prompt: e.parts.map((p) => p.text).join(""), answer: `${e.parts[e.wrong]?.text ?? ""} → ${e.fix || "（消す）"}（${e.right}）` };
  }
}

/** "3分前", "2日前"…: how long ago, for the student list. */
export function ago(at: string | null | undefined, now = new Date()): string {
  if (!at) return "—";
  const min = Math.floor((now.getTime() - new Date(at).getTime()) / 60000);
  if (min < 1) return "たった今";
  if (min < 60) return `${min}分前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}時間前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}日前`;
  return new Date(at).toLocaleDateString("ja-JP");
}
