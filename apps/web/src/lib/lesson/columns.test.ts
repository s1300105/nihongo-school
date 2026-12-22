import { describe, expect, it } from "vitest";
import { optionColumns } from "./columns";

describe("optionColumns", () => {
  it("puts single kana two to a row on every low screen", () => {
    expect(optionColumns(["き", "う", "い", "く"])).toContain("8.2rem");
    expect(optionColumns(["hana", "ie", "neko", "aka"])).toContain("8.2rem");
  });
  it("needs a wider phone for four kana", () => {
    expect(optionColumns(["ともだち", "いえ"])).toContain("9.4rem");
  });
  it("keeps a row each when any option is long", () => {
    expect(optionColumns(["き", "おはようございます"])).toBe("");
  });
});
