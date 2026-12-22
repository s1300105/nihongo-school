import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/words", () => ({ isSaved: vi.fn(), setSaved: vi.fn() }));

import { GlossaryProvider, Glossed } from "./word-card";

const entries = [
  { code: "a", label: "息子", reading: "むすこ", meaning: "son" },
  { code: "b", label: "野菜", reading: "やさい", meaning: "vegetable" },
];
const html = (asked: boolean) =>
  renderToStaticMarkup(
    <GlossaryProvider entries={entries}>
      <Glossed text="息子は野菜が好きです。" mark="息子" asked={asked} />
    </GlossaryProvider>,
  );
/** What the eye reads on each button, and what a screen reader does. */
const buttons = (t: string) => [...t.matchAll(/<button.*?<\/button>/g)].map((m) => m[0].replace(/<span class="sr-only.*?<\/span>/g, "").replace(/<[^>]*>/g, ""));
const heard = (t: string) => [...t.matchAll(/<button.*?<\/button>/g)].map((m) => m[0].replace(/<span aria-hidden.*<\/span>/g, "").replace(/<[^>]*>/g, ""));

describe("a sentence that asks how a word is read", () => {
  it("neither shows the word's reading nor opens its card until answered", () => {
    expect(html(true)).not.toContain("むすこ");
    expect(buttons(html(true))).toEqual(["野菜やさい"]);
    expect(html(false)).toContain("むすこ");
    expect(buttons(html(false))).toEqual(["息子むすこ", "野菜やさい"]);
    expect(heard(html(false))).toEqual(["息子", "野菜"]);
  });
});
