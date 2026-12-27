import { notFound } from "next/navigation";
import { ScreenCode } from "@/components/lesson-code";
import { CallScreen } from "@/components/play/call";
import { requireSession } from "@/lib/auth";
import { loadCall } from "@/lib/server/calls";
import { finishMeet } from "./actions";

/**
 * A yokai met on the road (docs/ゲームと学び方.md): the town's map stops a walk halfway and the yokai talks to you face to
 * face. Open once its place is done; again later from Practice (`?from=calls`).
 */
export default async function MeetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await requireSession();
  const loaded = await loadCall(s, id, "meet");
  if (!loaded) notFound();
  const exit = sp.from === "practice" ? "/practice" : sp.from === "calls" ? "/practice/calls" : loaded.exit;
  return (
    <>
      <ScreenCode code={loaded.code} />
      <CallScreen
        mode="meet"
        call={loaded.call}
        first={loaded.first}
        incoming={false}
        exitHref={exit}
        gate={loaded.gate}
        glossary={loaded.glossary}
        finish={finishMeet.bind(null, id)}
      />
    </>
  );
}
