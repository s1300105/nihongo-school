import { alignRuby, type RubyPiece, rubyOf } from "@/lib/furigana";

/** Pieces of a text, each kanji with its reading above it. The readings are for the eye: a screen reader reads the
 * kanji themselves, and they are not copied with the text. */
export function RubyText({ pieces }: { pieces: readonly RubyPiece[] }) {
  // (one box: in a row with gaps, a word's kanji and kana must not come apart)
  return (
    <span>
      {pieces.map((p, i) =>
        p.ruby ? (
          <ruby key={i}>
            {p.text}
            <rt aria-hidden>{p.ruby}</rt>
          </ruby>
        ) : (
          p.text
        ),
      )}
    </span>
  );
}

/** Japanese with furigana on its kanji (docs/ゲームと学び方.md, ふりがな). `reading`: how the whole text is read,
 * when the caller knows it (a word on its own: 開く is あく or ひらく). In lessons use useRuby, which also minds the
 * kana the learner has not learned yet. */
export function Furigana({ text, reading }: { text: string; reading?: string }) {
  return <RubyText pieces={reading ? alignRuby(text, reading) : rubyOf(text)} />;
}
