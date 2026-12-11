/**
 * Word tiles for "build the sentence": a Japanese sentence cut into the pieces a learner moves around.
 * Endings stay on their word (書い+て → 書いて, あり+ます → あります, 痛い+です → 痛いです); particles,
 * nouns and helper verbs like ください stand alone. Punctuation is left out (the answer adds it back).
 */
export type TileToken = { surface: string; pos: string; pos1: string };

const GLUE_POS = new Set(["助動詞"]);
const GLUE_PARTICLES = new Set(["て", "で", "ば", "たら", "ちゃ", "じゃ"]);

function glues(t: TileToken, prev: TileToken | undefined): boolean {
  if (!prev) return false;
  if (GLUE_POS.has(t.pos)) return true;
  if (t.pos === "助詞" && t.pos1 === "接続助詞" && GLUE_PARTICLES.has(t.surface)) return true;
  return t.pos1 === "接尾";
}

export function toTiles(tokens: TileToken[]): string[] {
  const tiles: string[] = [];
  let prev: TileToken | undefined;
  for (const t of tokens) {
    if (t.pos === "記号" || !t.surface.trim()) continue;
    // A prefix (大+浴場, お+茶) joins the word after it.
    if ((glues(t, prev) || prev?.pos === "接頭詞") && tiles.length) tiles[tiles.length - 1] += t.surface;
    else tiles.push(t.surface);
    prev = t;
  }
  return tiles;
}

/** For comparing answers: no spaces or punctuation. */
export const plain = (s: string) => s.replace(/[\s　。、，,．.！!？?「」『』…・]/g, "");
