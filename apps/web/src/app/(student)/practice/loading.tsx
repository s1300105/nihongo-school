import { Bone, Outline } from "@/components/skeleton";

/** The two scenes: the review and the phone call. */
export default function Loading() {
  return (
    <Outline className="mx-auto max-w-4xl space-y-7">
      <h1 className="text-3xl font-black sm:text-4xl">Practice</h1>
      <Bone className="h-[340px] rounded-[32px]" />
      <Bone className="h-[340px] rounded-[32px]" />
    </Outline>
  );
}
