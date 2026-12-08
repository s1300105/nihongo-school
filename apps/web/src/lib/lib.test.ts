import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isAccepted, normalize, scoreDrill } from "./answers";
import { isNewCard, review } from "./fsrs";
import { planForPrice, studentStatusFor, subscriptionStatus, verifyPaddleSignature } from "./paddle";
import {
  advance,
  buildMessages,
  chooseRecall,
  kickoff,
  RECALL_DONE,
  ROLEPLAY_DONE,
  stepMarker,
  usesExpression,
} from "./practice/session";
import { drillOpen, pickToday } from "./review-queue";
import { canOpen, rolesFromClaims } from "./roles";
import { sanitizeFurigana } from "./sanitize";
import { isWeekend, weekStart } from "./week";

describe("answers", () => {
  it("ignores punctuation, spaces, width and katakana/hiragana", () => {
    expect(normalize("ここに 荷物を預けてもいいですか。")).toBe(normalize("ここに荷物を預けてもいいですか"));
    expect(isAccepted("ＯＫです！", ["okです"])).toBe(true);
    expect(isAccepted("コーヒー", ["こーひー"])).toBe(true);
    expect(isAccepted("コヒ", ["コーヒー"])).toBe(false);
    expect(isAccepted("", [""])).toBe(false);
  });
  it("scores drills", () => {
    const items = [{ accepted: ["預けて"] }, { accepted: ["大浴場はどこですか"] }];
    expect(scoreDrill(["預けて", "大浴場がどこ"], items)).toEqual({ results: [true, false], score: 1 });
  });
});

describe("fsrs", () => {
  it("schedules a new card and round-trips through JSON", async () => {
    const now = new Date("2026-12-07T00:00:00Z");
    const first = await review({}, 3, now);
    expect(isNewCard({})).toBe(true);
    expect(isNewCard(first.fsrs)).toBe(false);
    expect(new Date(first.dueAt).getTime()).toBeGreaterThan(now.getTime());
    const second = await review(JSON.parse(JSON.stringify(first.fsrs)), 3, new Date(first.dueAt));
    expect(second.stability).toBeGreaterThan(first.stability);
    const again = await review(first.fsrs, 1, new Date(first.dueAt));
    expect(again.stability).toBeLessThan(second.stability);
  });
});

describe("review queue", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const card = (id: number, isNew: boolean, due = "2026-12-07T00:00:00Z") => ({
    id: String(id),
    due_at: due,
    fsrs: isNew ? {} : { stability: 2, scheduleStatus: "review" },
  });
  it("caps at 20 cards and 10 new ones, oldest first", () => {
    const cards = [
      ...Array.from({ length: 15 }, (_, i) => card(i, true)),
      ...Array.from({ length: 15 }, (_, i) => card(100 + i, false, "2026-12-06T00:00:00Z")),
      card(999, false, "2026-12-08T00:00:00Z"),
    ];
    const today = pickToday(cards, now);
    expect(today).toHaveLength(20);
    expect(today.filter((c) => Object.keys(c.fsrs).length === 0)).toHaveLength(5);
    expect(today[0].id).toBe("100");
    expect(today.find((c) => c.id === "999")).toBeUndefined();
  });
  it("counts what was already reviewed today", () => {
    expect(pickToday([card(1, true), card(2, false)], now, 19, 0)).toHaveLength(1);
    expect(pickToday([card(1, true)], now, 0, 10)).toHaveLength(0);
  });
  it("puts the teacher's picks first, newest pick first", () => {
    const picked = (id: number, at: string) => ({ ...card(id, false, "2026-12-07T11:00:00Z"), picked_at: at });
    const today = pickToday([card(1, false, "2026-12-01T00:00:00Z"), picked(2, "2026-12-07T10:00:00Z"), picked(3, "2026-12-07T11:00:00Z")], now);
    expect(today.map((c) => c.id)).toEqual(["3", "2", "1"]);
  });
  it("opens drills for two days", () => {
    expect(drillOpen("2026-12-07", "2026-12-06")).toBe(false);
    expect(drillOpen("2026-12-07", "2026-12-07")).toBe(true);
    expect(drillOpen("2026-12-07", "2026-12-08")).toBe(true);
    expect(drillOpen("2026-12-07", "2026-12-09")).toBe(false);
  });
});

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

describe("practice session", () => {
  const recall = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => ({
    en: `s${p}`,
    ja: `j${p}`,
    expression_position: p,
    accepted: [],
    hint_en: "h",
  }));
  it("puts known expressions last", () => {
    expect(chooseRecall(recall, [1, 2])).toEqual([3, 4, 5, 6, 7, 8]);
    expect(chooseRecall(recall, [])).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("moves through the steps", () => {
    expect(advance(1, 0, `Great! ${RECALL_DONE}`, 2)).toEqual({ step: 2, roleplay: 0, phaseDone: true });
    expect(advance(2, 0, ROLEPLAY_DONE, 2)).toEqual({ step: 2, roleplay: 1, phaseDone: true });
    expect(advance(2, 1, ROLEPLAY_DONE, 2)).toEqual({ step: 3, roleplay: 1, phaseDone: true });
    expect(advance(2, 0, "はい、どうぞ。", 2).phaseDone).toBe(false);
    expect(stepMarker(2, 1)).toBe("[STEP 2, ROLE-PLAY 2]");
  });
  it("builds alternating messages with a stable kickoff", () => {
    const k = kickoff({ recall_positions: [1, 2], weak: [{ expression: "預ける", reading: "あずける", meaning_en: "leave" }] });
    expect(k).toContain("預ける");
    const msgs = buildMessages(k, [{ role: "assistant", content: "Hi" }, { role: "user", content: "a" }], {
      content: "b",
      marker: "[STEP 1]",
    });
    expect(msgs.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(msgs[2].content).toBe("a\n\n[STEP 1] b");
    expect(msgs[0].content).toBe(k);
  });
  it("detects expression use", () => {
    expect(usesExpression("荷物を預けてもいいですか", "預ける")).toBe(true);
    expect(usesExpression("カードでお願いします", "〜でお願いします")).toBe(true);
    expect(usesExpression("朝ご飯が付いていますか", "付いている")).toBe(true);
    expect(usesExpression("こんにちは", "預ける")).toBe(false);
  });
});

describe("misc", () => {
  it("finds the local Monday", () => {
    // Sunday 23:30 UTC is already Monday in Tokyo.
    expect(weekStart(new Date("2026-12-13T23:30:00Z"), "Asia/Tokyo")).toBe("2026-12-14");
    expect(weekStart(new Date("2026-12-13T23:30:00Z"), "America/New_York")).toBe("2026-12-07");
    expect(isWeekend(new Date("2026-12-12T12:00:00Z"), "UTC")).toBe(true);
  });
  it("sanitizes furigana html", () => {
    expect(sanitizeFurigana('<p><ruby>荷物<rt>にもつ</rt></ruby><script>x</script><img src=x onerror=1></p>')).toBe(
      "<p><ruby>荷物<rt>にもつ</rt></ruby>x</p>",
    );
    expect(sanitizeFurigana('<p onclick="x">a < b</p>')).toBe("<p>a &lt; b</p>");
  });
  it("reads roles from claims", () => {
    expect(rolesFromClaims({ app_roles: ["teacher", "hacker"] })).toEqual(["teacher"]);
    expect(canOpen("studio", ["content_creator"])).toBe(true);
    expect(canOpen("admin", ["teacher"])).toBe(false);
  });
});
