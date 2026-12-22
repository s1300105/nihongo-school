import { alignRuby, type RubyPiece, rubyOf } from "@/lib/furigana";

const JAPANESE = /[ぁ-んァ-ヶ一-鿿]/;
const ENGLISH = /[A-Za-z]{2}/;

/** Pieces of a text, each kanji with its reading above it. The readings are for the eye. A screen reader gets the text
 * in one piece and as Japanese (cut at each kanji, 朝ご飯 would be read as three words, by an English voice); that copy
 * is not selected with the text. */
export function RubyText({ pieces }: { pieces: readonly RubyPiece[] }) {
  const text = pieces.map((p) => p.text).join("");
  const lang = JAPANESE.test(text) && !ENGLISH.test(text) ? "ja" : undefined;
  if (!pieces.some((p) => p.ruby)) return <span lang={lang}>{text}</span>;
  // (one box: in a row with gaps, a word's kanji and kana must not come apart)
  return (
    <span lang={lang}>
      <span className="sr-only select-none">{text}</span>
      <span aria-hidden>
        {pieces.map((p, i) =>
          p.ruby ? (
            <ruby key={i}>
              {p.text}
              <rt>{p.ruby}</rt>
            </ruby>
          ) : (
            p.text
          ),
        )}
      </span>
    </span>
  );
}

/** Japanese with furigana on its kanji (docs/ゲームと学び方.md, ふりがな). `reading`: how the whole text is read,
 * when the caller knows it (a word on its own: 開く is あく or ひらく). In lessons use useRuby, which also minds the
 * kana the learner has not learned yet. */
export function Furigana({ text, reading }: { text: string; reading?: string }) {
  return <RubyText pieces={reading ? alignRuby(text, reading) : rubyOf(text)} />;
}
