import { NextResponse } from "next/server";
import { planForPrice, studentStatusFor, subscriptionStatus, verifyPaddleSignature } from "@/lib/paddle";
import { adminClient } from "@/lib/server/admin";

type PaddleEvent = {
  event_id: string;
  event_type: string;
  data: {
    id: string;
    status: string;
    customer_id?: string;
    custom_data?: { student_id?: string } | null;
    items?: { price?: { id: string } }[];
    current_billing_period?: { ends_at: string } | null;
    scheduled_change?: { action: string; effective_at: string } | null;
  };
};

/** Paddle Billing webhook: records every event once, then mirrors subscription state onto the student. */
export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.PADDLE_WEBHOOK_SECRET ?? "";
  if (!verifyPaddleSignature(raw, request.headers.get("paddle-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  const event = JSON.parse(raw) as PaddleEvent;
  const db = adminClient();
  const { error: dup } = await db
    .from("billing_events")
    .insert({ provider_event_id: event.event_id, type: event.event_type, payload: event });
  if (dup) {
    if (dup.code === "23505") return NextResponse.json({ ok: true, duplicate: true });
    return NextResponse.json({ error: dup.message }, { status: 500 });
  }

  let error: string | null = null;
  try {
    if (event.event_type.startsWith("subscription.")) await applySubscription(event);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  await db
    .from("billing_events")
    .update({ processed_at: new Date().toISOString(), error })
    .eq("provider_event_id", event.event_id);
  // Paddle retries non-2xx; a processing error is recorded for staff instead of looping.
  return NextResponse.json({ ok: !error });
}

async function applySubscription(event: PaddleEvent) {
  const db = adminClient();
  const d = event.data;
  const status = subscriptionStatus(d.status);
  if (!status) return;
  let studentId = d.custom_data?.student_id ?? null;
  if (!studentId) {
    const { data } = await db.from("subscriptions").select("student_id").eq("paddle_subscription_id", d.id).maybeSingle();
    studentId = data?.student_id ?? null;
  }
  if (!studentId) throw new Error("subscription has no student_id in custom_data");
  const priceId = d.items?.[0]?.price?.id ?? "";
  const plan = planForPrice(priceId);
  if (!plan) throw new Error(`unknown price ${priceId}`);
  const cancelAt = d.scheduled_change?.action === "cancel" ? d.scheduled_change.effective_at : null;
  const { error } = await db.from("subscriptions").upsert(
    {
      student_id: studentId,
      plan: plan.plan,
      price_tier: plan.tier,
      status,
      paddle_subscription_id: d.id,
      paddle_customer_id: d.customer_id ?? null,
      current_period_end: d.current_billing_period?.ends_at ?? null,
      cancel_at: cancelAt,
    },
    { onConflict: "paddle_subscription_id" },
  );
  if (error) throw new Error(error.message);
  const { error: e2 } = await db.from("students").update({ status: studentStatusFor(status) }).eq("id", studentId);
  if (e2) throw new Error(e2.message);
}
