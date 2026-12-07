/** Answer checking for drills: compare against the accepted answers made when the drill was created. */

const PUNCT = /[\s。、．，.,!?！？「」『』（）()・…〜~\-]/g;

export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)) // katakana -> hiragana
    .replace(PUNCT, "")
    .toLowerCase();
}

export function isAccepted(answer: string, accepted: readonly string[]): boolean {
  const a = normalize(answer);
  if (!a) return false;
  return accepted.some((x) => normalize(x) === a);
}

export function scoreDrill(answers: readonly string[], items: readonly { accepted: readonly string[] }[]) {
  const results = items.map((item, i) => isAccepted(answers[i] ?? "", item.accepted));
  return { results, score: results.filter(Boolean).length };
}
