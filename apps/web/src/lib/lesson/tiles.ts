/**
 * Word tiles for "build the sentence": a Japanese sentence cut into the pieces a learner moves around.
 * Endings stay on their word (書い+て → 書いて, あり+ます → あります, 痛い+です → 痛いです); particles,
 * nouns and helper verbs like ください stand alone. Punctuation is left out (the answer adds it back).
 */
export type TileToken = { surface: string; pos: string; pos1: string; reading?: string };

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

const KATA = /^[\u30a0-\u30ffー]+$/;
const toHira = (s: string) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/**
 * How each tile is read, in kana (hiragana; katakana where the word is written in katakana): the same cuts as
 * toTiles. A learner who cannot read the kanji or some kana yet sees the reading, or its romaji.
 */
export function toTileReadings(tokens: TileToken[]): string[] {
  const out: string[] = [];
  let prev: TileToken | undefined;
  for (const [i, t] of tokens.entries()) {
    if (t.pos === "記号" || !t.surface.trim()) continue;
    let r = KATA.test(t.surface) ? t.surface : toHira(t.reading && t.reading !== "*" ? t.reading : t.surface);
    // 日本 is taught as にほん (the dictionary often reads it にっぽん).
    if (t.surface.startsWith("日本")) r = r.replace(/^にっぽん/, "にほん");
    // 何 is なに in 何語 (which language; なんご is "how many words") and なん before です: the dictionary swaps them.
    if (t.surface.startsWith("何語")) r = r.replace(/^なん(?=ご)/, "なに");
    else if (t.surface === "何") {
      const next = tokens[i + 1]?.surface ?? "";
      if (next.startsWith("語")) r = "なに";
      else if (next.startsWith("です")) r = "なん";
    }
    if ((glues(t, prev) || prev?.pos === "接頭詞") && out.length) out[out.length - 1] += r;
    else out.push(r);
    prev = t;
  }
  return out;
}

/** For comparing answers: no spaces or punctuation. */
export const plain = (s: string) => {
  let p = plains.get(s);
  if (p === undefined) {
    p = s.replace(/[\s　。、，,．.！!？?「」『』…・]/g, "");
    if (plains.size >= 10000) plains.clear();
    plains.set(s, p);
  }
  return p;
};
/** (the same sentences are compared over and over while a lesson is made) */
const plains = new Map<string, string>();
