import { ButtonLink, Card } from "@/components/ui";
import { QUESTIONS } from "@/lib/placement";
import { PlacementForm } from "./placement-form";

const LABELS: Record<string, string> = {
  intro: "Intro (absolute beginner)",
  beginner: "Beginner",
  intermediate: "Intermediate",
};

export default async function Placement({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  if (done && LABELS[done]) {
    return (
      <Card title="Your level">
        <p className="mb-4 text-lg">{LABELS[done]}</p>
        <p className="mb-4 text-sm text-stone-600">
          Your teacher can adjust this after your first lessons. Next, choose a plan to join a group.
        </p>
        <ButtonLink href="/account">Choose a plan</ButtonLink>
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
