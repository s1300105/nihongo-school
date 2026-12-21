import { describe, expect, it } from "vitest";
import { isNativeUserAgent } from "./native-ua";

describe("isNativeUserAgent", () => {
  it("knows the iOS app by the mark it adds", () => {
    expect(isNativeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NihongoSchoolApp/1")).toBe(true);
    expect(isNativeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isNativeUserAgent(null)).toBe(false);
  });
});
