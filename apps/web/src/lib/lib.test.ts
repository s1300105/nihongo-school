import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { planForPrice, studentStatusFor, subscriptionStatus, verifyPaddleSignature } from "./paddle";
import { isAdmin, rolesFromClaims } from "./roles";
import { isWeekend, weekStart } from "./week";

describe("paddle", () => {
  const secret = "pdl_ntfset_test";
  const body = JSON.stringify({ event_id: "evt_1" });
  const sign = (ts: number) => `ts=${ts};h1=${createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex")}`;
  it("accepts a valid signature and rejects others", () => {
    const now = 1_800_000_000;
    expect(verifyPaddleSignature(body, sign(now), secret, now)).toBe(true);
    expect(verifyPaddleSignature(body + " ", sign(now), secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, sign(now - 1000), secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, null, secret, now)).toBe(false);
    expect(verifyPaddleSignature(body, "ts=1;h1=zz", secret, 1)).toBe(false);
  });
  it("maps prices and statuses", () => {
    const env = { PADDLE_PRICE_STANDARD_FOUNDING: "pri_f", PADDLE_PRICE_SELF_STUDY: "pri_s" };
    expect(planForPrice("pri_f", env)).toEqual({ plan: "standard", tier: "founding" });
    expect(planForPrice("pri_x", env)).toBeNull();
    expect(subscriptionStatus("canceled")).toBe("cancelled");
    expect(studentStatusFor("past_due")).toBe("active");
  });
});

describe("misc", () => {
  it("finds the local Monday", () => {
    // Sunday 23:30 UTC is already Monday in Tokyo.
    expect(weekStart(new Date("2026-12-13T23:30:00Z"), "Asia/Tokyo")).toBe("2026-12-14");
    expect(weekStart(new Date("2026-12-13T23:30:00Z"), "America/New_York")).toBe("2026-12-07");
    expect(isWeekend(new Date("2026-12-12T12:00:00Z"), "UTC")).toBe(true);
  });
  it("reads roles from claims", () => {
    expect(rolesFromClaims({ app_roles: ["admin", "support", "hacker"] })).toEqual(["admin"]);
    expect(isAdmin(["student", "admin"])).toBe(true);
    expect(isAdmin(["student"])).toBe(false);
  });
});

describe("game", () => {
  it("words achievement goals for one and for many", async () => {
    const { describe: say } = await import("./game");
    expect(say({ description: "Finish {n} lessons", levels: [1, 5], level: 0 })).toBe("Finish 1 lesson");
    expect(say({ description: "Finish {n} lessons", levels: [1, 5], level: 1 })).toBe("Finish 5 lessons");
    expect(say({ description: "Finish a league week in the top 3 {n} times", levels: [1, 3], level: 0 })).toBe("Finish a league week in the top 3 once");
  });
});
