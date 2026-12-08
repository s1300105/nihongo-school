/** Character diff for short Japanese sentences (longest common subsequence). Pure. */
export type Piece = { text: string; kind: "same" | "add" | "del" };

export function diffChars(from: string, to: string): Piece[] {
  const a = [...from];
  const b = [...to];
  const n = a.length;
  const m = b.length;
  // lcs[i][j]: length of the common subsequence of a[i..] and b[j..]
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: Piece[] = [];
  const push = (text: string, kind: Piece["kind"]) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(a[i], "same");
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push(a[i++], "del");
    else push(b[j++], "add");
  }
  while (i < n) push(a[i++], "del");
  while (j < m) push(b[j++], "add");
  return out;
}

/** For comparing a typed answer: no spaces or sentence punctuation. */
export const normalizeJa = (s: string) => s.replace(/[\s　。、，,．.！!？?「」]/g, "");

export const sameAnswer = (typed: string, answer: string) => normalizeJa(typed) !== "" && normalizeJa(typed) === normalizeJa(answer);
