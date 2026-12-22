import { ButtonLink, Card } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { QUESTIONS } from "@/lib/placement";
import { inNativeAppRequest } from "@/lib/server/native";
import { PlacementForm } from "./placement-form";

const LABELS: Record<string, string> = {
  n5: "N5 (absolute beginner)",
  n4: "N4",
  n3: "N3",
};

export default async function Placement({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  if (done && LABELS[done]) {
    const s = await requireSession();
    const [native, { data: student }] = await Promise.all([
      inNativeAppRequest(),
      s.supabase.from("students").select("status").eq("id", s.userId).single(),
    ]);
    const canLearn = native || student?.status === "trial" || student?.status === "active";
    return (
      <Card title="Your level">
        <p className="mb-4 text-lg">{LABELS[done]}</p>
        <p className="mb-4 text-sm text-stone-600">
          Your path starts here. You can move up any time by passing the final test.
        </p>
        {/* The iOS app sells nothing outside Apple's in-app purchase (App Review 3.1.1). */}
        <div className="flex flex-wrap gap-3">
          {canLearn ? <ButtonLink href="/home">Start learning</ButtonLink> : null}
          {native ? null : (
            <ButtonLink href="/account" secondary={canLearn}>
              Choose a plan
            </ButtonLink>
          )}
        </div>
      </Card>
    );
  }
  return (
    <Card title="Level check">
      <p className="mb-6 text-sm text-stone-600">{QUESTIONS.length} questions. Leave blank any you don&apos;t know: that&apos;s useful too.</p>
      <PlacementForm questions={QUESTIONS.map(({ q, options }) => ({ q, options }))} />
    </Card>
  );
}
