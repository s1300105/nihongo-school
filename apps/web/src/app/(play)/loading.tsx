import { Bone, Outline } from "@/components/skeleton";

/** A lesson, a review, a call…: the bar at the top and the question, on the full screen. */
export default function Loading() {
  return (
    <Outline className="mx-auto max-w-2xl space-y-8 px-4 pt-6">
      <Bone className="h-4 rounded-full" />
      <Bone className="h-8 w-2/3 rounded-xl" />
      <Bone className="h-64" />
    </Outline>
  );
}
