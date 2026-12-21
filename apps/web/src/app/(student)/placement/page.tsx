import { ButtonLink, Card } from "@/components/ui";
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
    return (
      <Card title="Your level">
        <p className="mb-4 text-lg">{LABELS[done]}</p>
        <p className="mb-4 text-sm text-stone-600">
          Your path starts here. You can move up any time by passing the final test.
        </p>
        {/* The iOS app sells nothing outside Apple's in-app purchase (App Review 3.1.1). */}
        {(await inNativeAppRequest()) ? <ButtonLink href="/home">Start learning</ButtonLink> : <ButtonLink href="/account">Choose a plan</ButtonLink>}
      </Card>
    );
  }
  return (
    <Card title="Level check">
      <p className="mb-6 text-sm text-stone-600">Answer what you can. If you don't know, skip it — that's useful too.</p>
      <PlacementForm questions={QUESTIONS.map(({ q, options }) => ({ q, options }))} />
    </Card>
  );
}
