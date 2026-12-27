import { notFound } from "next/navigation";
import { ScreenCode } from "@/components/lesson-code";
import { CallScreen } from "@/components/play/call";
import { requireSession } from "@/lib/auth";
import { loadCall } from "@/lib/server/calls";
import { finishCall } from "./actions";

/**
 * A phone call from one of the town's characters (docs/ゲームと学び方.md), open once its place is done. `?ring=1`: the
 * phone rings as the place ends (answer or later); otherwise the student is the one calling, from Practice.
 */
export default async function CallPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ring?: string; from?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await requireSession();
  const loaded = await loadCall(s, id);
  if (!loaded) notFound();
  const exit = sp.from === "practice" ? "/practice" : sp.from === "calls" ? "/practice/calls" : loaded.exit;
  return (
    <>
      <ScreenCode code={loaded.code} />
      <CallScreen
        call={loaded.call}
        first={loaded.first}
        incoming={sp.ring === "1"}
        exitHref={exit}
        gate={loaded.gate}
        glossary={loaded.glossary}
        finish={finishCall.bind(null, id)}
      />
    </>
  );
}
