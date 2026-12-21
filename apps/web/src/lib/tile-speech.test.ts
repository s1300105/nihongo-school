import { describe, expect, it } from "vitest";
import { speechLines, tileSpeech } from "@/lib/speech";

// A tile written alike in two sentences is said as its sentence reads it (review, 2026-12-22).
describe("a sentence's tile, said aloud", () => {
  it("reads 空いて, 開きます, 開きました and 一日 by the sentence", () => {
    expect(tileSpeech("空いて", "電車が空いています。").say).toBe("すいて");
    expect(tileSpeech("空いて", "隣の部屋が空いています。").say).toBe("あいて");
    expect(tileSpeech("空いて", "この席は空いていますか。").say).toBe("あいて");
    expect(tileSpeech("開きます", "店は何時に開きますか。").say).toBe("あきます");
    expect(tileSpeech("開きます", "一年に二回、お祭りを開きます。").say).toBe("ひらきます");
    expect(tileSpeech("開きました", "窓が開きました。").say).toBe("あきました");
    expect(tileSpeech("開きました", "学校で、音楽の会を開きました。").say).toBe("ひらきました");
    expect(tileSpeech("一日", "六月一日から五日まで雨でした。").say).toBe("ついたち");
    expect(tileSpeech("一日", "昨日は一日、雨でした。").say).toBe("いちにち");
    expect(tileSpeech("一日", "一日に三回、ご飯を食べます。").say).toBe("いちにち");
  });

  it("gives each reading its own recording, and leaves other tiles as they are", () => {
    expect(tileSpeech("一日", "六月一日から").text).not.toBe(tileSpeech("一日", "昨日は一日").text);
    expect(tileSpeech("電車", "電車が空いています。")).toEqual({ text: "電車", say: "電車" });
  });

  it("makes the tile's recording with the sentence's reading", () => {
    const place = { words: [], grammar: [], dialogue: [], sentences: [{ ja: "六月一日から五日まで雨でした。", tiles: ["六月", "一日", "から"] }] };
    const lines = speechLines([place]);
    const t = tileSpeech("一日", "六月一日から五日まで雨でした。");
    expect(lines).toContainEqual({ text: t.text, voice: "nanami", say: "ついたち" });
  });
});
