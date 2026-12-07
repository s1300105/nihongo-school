import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies a Paddle Billing webhook. Header format: "ts=1671552777;h1=<hex hmac>".
 * The signed payload is `${ts}:${rawBody}`, HMAC-SHA256 with the notification secret.
 */
export function verifyPaddleSignature(rawBody: string, header: string | null, secret: string, nowSec = Date.now() / 1000,
  toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(";").map((p) => p.split("=", 2) as [string, string]));
  const ts = parts.ts;
  const signatures = header.split(";").filter((p) => p.startsWith("h1=")).map((p) => p.slice(3));
  if (!ts || signatures.length === 0) return false;
  if (Math.abs(nowSec - Number(ts)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest();
  return signatures.some((sig) => {
    const got = Buffer.from(sig, "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

export type Plan = "self_study" | "standard" | "premium";
export type PriceTier = "regular" | "founding";

export function planForPrice(priceId: string, env: Record<string, string | undefined> = process.env): { plan: Plan; tier: PriceTier } | null {
  const map: Record<string, { plan: Plan; tier: PriceTier }> = {};
  const add = (key: string, plan: Plan, tier: PriceTier) => {
    const id = env[key];
    if (id) map[id] = { plan, tier };
  };
  add("PADDLE_PRICE_SELF_STUDY", "self_study", "regular");
  add("PADDLE_PRICE_STANDARD", "standard", "regular");
  add("PADDLE_PRICE_STANDARD_FOUNDING", "standard", "founding");
  add("PADDLE_PRICE_PREMIUM", "premium", "regular");
  return map[priceId] ?? null;
}

const STATUS: Record<string, "trialing" | "active" | "past_due" | "paused" | "cancelled"> = {
  trialing: "trialing",
  active: "active",
  past_due: "past_due",
  paused: "paused",
  canceled: "cancelled",
};

export function subscriptionStatus(paddleStatus: string) {
  return STATUS[paddleStatus] ?? null;
}

export function studentStatusFor(sub: string): "trial" | "active" | "paused" | "cancelled" {
  if (sub === "trialing") return "trial";
  if (sub === "active" || sub === "past_due") return "active";
  if (sub === "paused") return "paused";
  return "cancelled";
}
