import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";

describe("parseCsv", () => {
  it("reads quoted fields, doubled quotes and CRLF", () => {
    const rows = parseCsv('lemma,meaning_en\r\n分かる,"to understand, to know"\r\n"言う","to say ""hi"""\r\n');
    expect(rows).toEqual([
      { lemma: "分かる", meaning_en: "to understand, to know" },
      { lemma: "言う", meaning_en: 'to say "hi"' },
    ]);
  });
});
