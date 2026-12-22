import { describe, expect, it } from "vitest";
import { optionColumns } from "./columns";

describe("optionColumns", () => {
  it("puts single kana two to a row on every low screen", () => {
    expect(optionColumns(["き", "う", "い", "く"])).toBe("low:grid-cols-2");
    expect(optionColumns(["hana", "ie", "neko", "aka"])).toBe("low:grid-cols-2");
  });
  it("needs a wider phone for four kana", () => {
    expect(optionColumns(["ともだち", "いえ"])).toBe("low:min-[360px]:grid-cols-2");
  });
  it("keeps a row each when any option is long", () => {
    expect(optionColumns(["き", "おはようございます"])).toBe("");
  });
});
