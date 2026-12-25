/**
 * Other right answers a "build the sentence" question may be missing (docs/教材の書き方.md, 4): the sentence's own tiles
 * in another order, or without a 私は or a よ・ね that its English does not show. These are candidates for a person to
 * read, not answers: the rules know the shape of a sentence and not what it means. Pure; scripts/orders.ts lists them.
 */
import type { IpadicFeatures } from "kuromoji";
import { plain } from "@/lib/lesson/tiles";

type Token = Pick<IpadicFeatures, "surface_form" | "pos" | "pos_detail_1" | "pos_detail_2" | "basic_form" | "conjugated_form">;
/** A piece that moves as one: a word (or a group of words that belong together) with what follows it. */
type Piece = { text: string; kind: "open" | "topic" | "time" | "count" | "adverb" | "arg"; particle: string };

/** Adverbs of degree, which belong to the word after them. */
const DEGREE = new Set(["とても", "もっと", "あまり", "一番", "いちばん", "ずっと", "たいへん", "大変", "かなり", "ちょっと", "そんなに", "こんなに", "なかなか", "何か", "誰か", "だれか"]);
/** Adverbs that open a sentence and stay there. */
const OPENS = new Set(["多分", "たぶん", "もし", "ぜひ", "どうぞ", "まるで", "例えば", "たとえば", "特に", "やっと", "どうして", "なぜ", "やはり", "やっぱり", "もちろん", "どうも", "まず", "次に", "では", "じゃ", "じゃあ"]);
/** The words that say when. (the dictionary files 近く and 全部 with them) */
const WHEN = /^(今|今日|明日|昨日|昨夜|今朝|今晩|今夜|今度|今年|今週|今月|来週|来月|来年|先週|先月|去年|毎.+|おととい|あさって|朝|昼|夜|晩|夕方|午前|午後|.曜日|週末|春|夏|秋|冬|最近|昔|いつ|いつも|時々)$/;

/** Words that go on with the one before: 来るか+どうか, …と+いう, 上手だ+そう. */
const JOINS = [["か", "どう"], ["と", "いう"], ["と", "言う"], ["だ", "そう"]] as const;

const isWord = (t: Token) => ["名詞", "動詞", "形容詞", "副詞", "連体詞", "接続詞", "感動詞", "接頭詞"].includes(t.pos);

/** The tokens in chunks: a word, and what hangs on it. Null where a comma (a clause ends, or something is set apart) was. */
function chunksOf(tokens: readonly Token[]): (Token[] | null)[] {
  const out: (Token[] | null)[] = [];
  for (const t of tokens) {
    if (t.pos === "記号") {
      out.push(null);
      continue;
    }
    const chunk = out.at(-1);
    const last = chunk?.at(-1);
    // (朝ご飯, 夜十時, さ来週 are one; 毎日魚を… is two)
    const compound = t.pos === "名詞" && last?.pos === "名詞" && (!WHEN.test(textOf(chunk!)) || t.pos_detail_1 === "接尾" || t.pos_detail_1 === "数" || t.surface_form === "ご飯");
    const hangs = !isWord(t) || t.pos_detail_1 === "非自立" || t.pos_detail_1 === "接尾" || last?.pos === "接頭詞" || compound || (["する", "できる"].includes(t.basic_form) && last?.pos_detail_1 === "サ変接続") || last?.surface_form === "さ" || JOINS.some(([a, b]) => last?.surface_form === a && t.surface_form.startsWith(b));
    if (chunk && hangs) chunk.push(t);
    else out.push([t]);
  }
  return out;
}

const textOf = (ts: readonly Token[]) => ts.map((t) => t.surface_form).join("");
const isTime = (ts: readonly Token[]) => ts.some((t) => WHEN.test(t.surface_form)) || /^[一二三四五六七八九十]+(時|月|日)/.test(textOf(ts));

/** A number of things: 三つ, 二人, 何分, ふたり. */
const COUNT = /^([一二三四五六七八九十百千何]+[^曜日]|ひとり|ふたり)/;

/** Where the pieces after the last topic begin. */
const afterTopic = (pieces: readonly Piece[]) => pieces.reduce((n, p, i) => (p.kind === "topic" || p.kind === "open" ? i + 1 : n), 0);

/** What moves before the verb of each clause: null when the clause has a shape the rules do not read. */
function clausesOf(tokens: readonly Token[]): { pieces: Piece[]; end: string }[] {
  const chunks = chunksOf(tokens);
  const clauses: { pieces: Piece[]; end: string }[] = [];
  let pieces: Piece[] = [];
  let held = ""; // what belongs to the chunk after it (a の, an adjective, この: it moves with its noun)
  chunks.forEach((c, i) => {
    if (!c) return;
    const text = held + textOf(c);
    const [first] = c;
    const last = c.at(-1)!;
    const next = chunks[i + 1];
    const verb = first.pos === "動詞" || c.some((t) => t.basic_form === "する" && t.pos === "動詞");
    const rest = chunks.slice(i + 1).some(Boolean);
    if (!rest || (last.pos === "助詞" && last.pos_detail_1 === "接続助詞") || ((verb || first.pos === "形容詞") && next === null)) {
      clauses.push({ pieces, end: text });
      pieces = [];
      held = "";
      return;
    }
    const counted = COUNT.test(textOf(c));
    const sticks = first.pos === "連体詞" || last.conjugated_form === "体言接続" || (counted && last.surface_form === "に" && next && COUNT.test(textOf(next))) || (last.pos === "助詞" && ["連体化", "並立助詞"].includes(last.pos_detail_1)) || DEGREE.has(textOf(c)) || text.endsWith("という");
    if (sticks) {
      // (お祭りが盛んな町: the が belongs to 盛んな)
      const its = last.conjugated_form === "体言接続" && pieces.at(-1)?.particle === "が" ? pieces.pop()!.text : "";
      held = its + text;
      return;
    }
    // (a clause that describes a noun: all that came before it but the topic may belong to it, so it moves as one)
    // (登ったことが, 見たか, 広いと: the same, and it goes on as a piece; 帰る前に, 食べたあとで stay where they are)
    let whole = text;
    if (verb || first.pos === "形容詞" || last.pos_detail_2 === "引用") {
      whole = pieces.splice(afterTopic(pieces)).map((p) => p.text).join("") + text;
      if (last.pos !== "助詞" && last.pos !== "名詞") {
        held = whole;
        return;
      }
    }
    held = "";
    const when = whole !== textOf(c) && /(前|まえ|後|あと|時|とき|間|あいだ|うち|ため|よう)(に|で|は)?$/.test(whole);
    const particle = last.pos === "助詞" ? last.surface_form : "";
    const opens = first.pos === "接続詞" || first.pos === "感動詞" || OPENS.has(text) || when || (!particle && next === null && !isTime(c) && first.pos !== "副詞");
    const kind = opens
      ? "open"
      : ["は", "も"].includes(particle)
      ? "topic"
      : isTime(c) && ["", "に"].includes(particle)
        ? "time"
        : first.pos === "副詞"
          ? "adverb"
          : !particle && counted
            ? "count"
            : "arg";
    pieces.push({ text: whole, kind, particle });
  });
  return clauses;
}

function permutations<T>(xs: readonly T[]): T[][] {
  return xs.length < 2 ? [[...xs]] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

/** Whether a clause may stand in this order: what docs/教材の書き方.md leaves out is left out here. */
function may(order: readonly Piece[], was: readonly Piece[], end: string): boolean {
  const at = (p: Piece) => order.indexOf(p);
  const kept = (kind: Piece["kind"]) => {
    const own = was.filter((p) => p.kind === kind);
    return own.every((p, i) => !i || at(own[i - 1]) < at(p));
  };
  if (!kept("topic") || !kept("time") || was.some((p, i) => p.kind === "open" && order[i] !== p)) return false;
  const topic = afterTopic(order) - 1;
  for (const [i, p] of order.entries()) {
    // only a time goes before the topic, or what was there already
    if (i < topic && p.kind !== "topic" && p.kind !== "open" && p.kind !== "time" && was.indexOf(p) > afterTopic(was) - 1) return false;
    if (p.kind === "count" && order[i + 1]?.kind === "arg" && was[was.indexOf(p) + 1] !== order[i + 1]) return false;
    if (p.particle === "を" && order.slice(i + 1).some((x) => x.particle === "が")) return false;
  }
  // (an object kept beside する or なる: 怪我を, きれいに)
  const beside = was.at(-1);
  if (/^(し|する|なり|なる|なっ)/.test(end) && beside && order.at(-1) !== beside) return false;
  // (島に駐車場はありません is not 駐車場は島にありません: there is none, or it is elsewhere)
  return !(/^(ありません|ない|いません)/.test(end) && was.some((p) => p.particle === "に"));
}

/** Orders of the same tiles, and the sentence without a word its English does not show, that are not accepted. `near`:
 * whether one piece alone has moved (the surest). */
export function missingAnswers(s: { ja: string; en: string; accepted: readonly string[] }, tokenize: (ja: string) => readonly Token[]): { ja: string; near: boolean }[] {
  const known = new Set([s.ja, ...s.accepted].map(plain));
  const out = new Map<string, boolean>();
  const offer = (ja: string, near: boolean) => {
    if (!known.has(plain(ja))) out.set(ja, near || (out.get(ja) ?? false));
  };
  const stop = /[。？！?!]$/.exec(s.ja)?.[0] ?? "";
  if (!/[。？！?!]./.test(s.ja) && !s.ja.includes("「")) {
    const clauses = clausesOf(tokenize(s.ja.replace(/[。？！?!]$/, "")));
    clauses.forEach(({ pieces, end }, i) => {
      if (pieces.length < 2 || pieces.length > 5 || pieces.some((p, k) => k > 0 && /^(または|それとも|そして)$/.test(p.text))) return;
      for (const order of permutations(pieces)) {
        if (!may(order, pieces, end)) continue;
        const moved = pieces.filter((p) => plain([...order.filter((x) => x !== p)].map((x) => x.text).join("")) === plain(pieces.filter((x) => x !== p).map((x) => x.text).join("")));
        offer(clauses.map((c, j) => (j === i ? order : c.pieces).map((p) => p.text).join("") + c.end).join("、") + stop, moved.length > 0);
      }
    });
  }
  const me = /^(私|僕|私たち)は、?/.exec(s.ja);
  if (me && /\b(I|we|me|us|my|our)\b/i.test(s.en)) offer(s.ja.slice(me[0].length), true);
  if (/(です|ます|ません|でした|ました|ましょう)[よね]。/.test(s.ja) && !/^what an? |^how |isn't|aren't|right\?|you know|,? (do|does|did|is|are)n't/i.test(s.en)) offer(s.ja.replace(/(です|ます|ません|でした|ました|ましょう)[よね]。/g, "$1。"), true);
  return [...out].map(([ja, near]) => ({ ja, near }));
}
