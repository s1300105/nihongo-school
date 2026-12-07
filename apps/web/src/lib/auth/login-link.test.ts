import { describe, expect, it } from "vitest";
import { describeDevice, newCode, parseLinkCookie, sameEmail } from "./login-link";

describe("login link helpers", () => {
  it("makes two-digit codes", () => {
    expect(newCode(() => 0)).toBe("10");
    expect(newCode(() => 0.9999)).toBe("99");
  });
  it("parses only well-formed cookies", () => {
    const id = "6f1c2a7e-1234-4abc-8def-0123456789ab";
    expect(parseLinkCookie(`${id}.abcdefghijklmnopqrstuvwxyz012345`)).toEqual({ id, secret: "abcdefghijklmnopqrstuvwxyz012345" });
    expect(parseLinkCookie(`${id}.short`)).toBeNull();
    expect(parseLinkCookie(undefined)).toBeNull();
  });
  it("describes browsers", () => {
    expect(describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe("Chrome on Windows");
    expect(describeDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15")).toBe("Safari on Mac");
  });
  it("compares emails without case", () => {
    expect(sameEmail("A@Example.com ", "a@example.com")).toBe(true);
    expect(sameEmail(null, "a@example.com")).toBe(false);
  });
});
