import { KappaShow } from "@/components/kappa-show";

/** A lesson, a review, a call…: the longest waits between two pages, so the kappa has a show for them (none for a
 * moment's wait: it comes in after a quarter of a second). */
export default function Loading() {
  return (
    <div role="status" data-loading className="flex min-h-dvh items-center justify-center bg-[#f4ecdb]">
      <span className="sr-only">Loading</span>
      <KappaShow after={250} />
    </div>
  );
}
