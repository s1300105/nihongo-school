import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { sanitizeFurigana } from "@/lib/sanitize";
import { audioUrls, loadSet } from "@/lib/sets";
import { PrepFlow } from "./prep-flow";

export default async function PrepPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const s = await requireSession();
  const bundle = await loadSet(s, code);
  if (!bundle || !bundle.content) notFound();
  const [urls, { data: progress }] = await Promise.all([
    audioUrls(bundle.audio),
    s.supabase.from("prep_progress").select("*").eq("student_id", s.userId).eq("set_id", bundle.set.id).maybeSingle(),
  ]);
  const c = bundle.content;
  return (
    <PrepFlow
      setId={bundle.set.id}
      title={bundle.set.title}
      materialType={bundle.set.material_type}
      intro={c.intro_en ?? ""}
      body={c.body}
      furigana={c.body_furigana_html ? sanitizeFurigana(c.body_furigana_html) : null}
      translation={c.translation_en ?? ""}
      expressions={bundle.expressions}
      grammar={bundle.grammar}
      comprehension={c.comprehension ?? []}
      audio={urls}
      initialKnown={progress?.known_positions ?? []}
      alreadyDone={!!progress?.completed_at}
    />
  );
}
