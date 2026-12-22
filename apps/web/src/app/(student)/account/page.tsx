import { Trash2 } from "lucide-react";
import { InfoPop } from "@/components/pop";
import { Badge, buttonClass, Card, inputClass, PageHeader, Reveal, secondaryButtonClass, fieldClass } from "@/components/ui";
import { must } from "@/lib/server/rows";
import { requireSession } from "@/lib/auth";
import { adminClient } from "@/lib/server/admin";
import { inNativeAppRequest } from "@/lib/server/native";
import { formatDateTime } from "@/lib/week";
import { requestData, saveProfile } from "./actions";
import { Checkout } from "./checkout";
import { DailyReminder } from "./daily-reminder";

const PLANS = [
  { plan: "self_study", name: "Basic", desc: "Lessons · Practice" },
  { plan: "standard", name: "Plus", desc: "+ Talks with Kappa" },
  { plan: "premium", name: "Max", desc: "+ Unlimited talks" },
] as const;

export default async function AccountPage() {
  const s = await requireSession();
  const [{ data: profile }, { data: student }, { data: subs }, { data: requests }] = await Promise.all([
    must(s.supabase.from("profiles").select("display_name, timezone").eq("id", s.userId).single()),
    must(s.supabase.from("students").select("level, status, goal").eq("id", s.userId).single()),
    must(s.supabase.from("subscriptions").select("plan, status, current_period_end, cancel_at").order("created_at", { ascending: false }).limit(1)),
    s.supabase.from("data_requests").select("id, kind, status, result_path, created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const sub = subs?.[0];
  // In the iOS app nothing is sold or pointed to outside Apple's in-app purchase (App Review 3.1.1):
  // no Paddle checkout, no plan list, no word about paying elsewhere.
  const native = await inNativeAppRequest();
  const tz = profile?.timezone ?? "UTC";
  const exportLinks: Record<string, string> = {};
  for (const r of requests ?? []) {
    if (r.kind === "export" && r.status === "done" && r.result_path) {
      const { data } = await adminClient().storage.from("exports").createSignedUrl(r.result_path, 3600);
      if (data?.signedUrl) exportLinks[r.id] = data.signedUrl;
    }
  }
  const prices = {
    self_study: process.env.PADDLE_PRICE_SELF_STUDY ?? "",
    standard: process.env.PADDLE_PRICE_STANDARD ?? "",
    premium: process.env.PADDLE_PRICE_PREMIUM ?? "",
  };

  return (
    <>
      <PageHeader title="Account" />

      {native && !sub ? null : (
      <Card title="Subscription">
        {sub ? (
          // (not a paragraph: the note opens a panel, which HTML does not allow inside one)
          <div>
            <Badge tone={sub.status === "active" ? "green" : "amber"}>{sub.status}</Badge>{" "}
            {PLANS.find((p) => p.plan === sub.plan)?.name}
            {sub.current_period_end ? ` · renews ${formatDateTime(sub.current_period_end, tz)}` : ""}
            {sub.cancel_at ? ` · ends ${formatDateTime(sub.cancel_at, tz)}` : ""}
            {native ? null : (
              <span className="ml-2">
                <InfoPop label="Change or cancel">To change or cancel, use the link in your Paddle receipt email.</InfoPop>
              </span>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.plan} className="rounded-lg border border-stone-200 p-4">
                <div className="font-semibold">{p.name}</div>
                <p className="mb-3 text-sm text-stone-600">{p.desc}</p>
                <Checkout
                  priceId={prices[p.plan]}
                  studentId={s.userId}
                  clientToken={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? ""}
                  sandbox={process.env.PADDLE_ENVIRONMENT !== "production"}
                />
              </div>
            ))}
          </div>
        )}
      </Card>
      )}

      {native ? <DailyReminder /> : null}

      <Card title="Profile">
        <form action={saveProfile} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Display name
            <input name="displayName" defaultValue={profile?.display_name ?? ""} className={inputClass} />
          </label>
          <label className="text-sm">
            Time zone
            <input name="timezone" defaultValue={tz} className={inputClass} placeholder="Europe/London" />
          </label>
          <label className="text-sm sm:col-span-2">
            Your goal
            <input name="goal" defaultValue={student?.goal ?? ""} className={inputClass} placeholder="Talk with my in-laws" />
          </label>
          <div>
            <button className={buttonClass}>Save</button>
          </div>
        </form>
      </Card>

      <Card title="Your data">
        <div className="flex flex-wrap items-start gap-3">
          <form action={requestData}>
            <input type="hidden" name="kind" value="export" />
            <button className={secondaryButtonClass}>Download my data</button>
          </form>
          <Reveal label="Delete my account" icon={Trash2} tone="danger">
            <form action={requestData} className="flex items-center gap-2">
              <input type="hidden" name="kind" value="delete" />
              <input name="confirm" placeholder="Type DELETE" className={`${fieldClass} w-36`} />
              <button className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">Delete</button>
            </form>
            <p className="mt-2 max-w-sm text-xs text-stone-500">
              {native
                ? "This deletes your account and all your progress right away."
                : "This deletes your account and all your progress right away. It does not cancel a paid plan: cancel it first with the link in your Paddle receipt email."}
            </p>
          </Reveal>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {(requests ?? []).map((r) => (
            <li key={r.id}>
              {r.kind} · {r.status} · {formatDateTime(r.created_at, tz)}{" "}
              {exportLinks[r.id] ? (
                <a href={exportLinks[r.id]} className="link">
                  download
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
