import "server-only";
import type { Session } from "@/lib/auth";
import { adminClient } from "@/lib/server/admin";

export type SetBundle = NonNullable<Awaited<ReturnType<typeof loadSet>>>;

/** A set the user may see (RLS decides), with its contents. */
export async function loadSet(s: Session, code: string) {
  const { data: set } = await s.supabase.from("sets").select("*").eq("code", code).maybeSingle();
  if (!set) return null;
  const [{ data: content }, { data: expressions }, { data: grammar }, { data: audio }] = await Promise.all([
    s.supabase.from("set_contents").select("*").eq("set_id", set.id).maybeSingle(),
    s.supabase.from("set_expressions").select("*").eq("set_id", set.id).order("position"),
    s.supabase.from("set_grammar").select("*").eq("set_id", set.id).maybeSingle(),
    s.supabase.from("set_audio").select("kind, ref_position, storage_path").eq("set_id", set.id),
  ]);
  return { set, content, expressions: expressions ?? [], grammar, audio: audio ?? [] };
}

/** Short-lived URLs for a set's audio files (the bucket is private). Call only after loadSet succeeded. */
export async function audioUrls(audio: { kind: string; ref_position: number | null; storage_path: string }[]) {
  if (audio.length === 0) return {} as Record<string, string>;
  const { data } = await adminClient().storage.from("set-audio").createSignedUrls(audio.map((a) => a.storage_path), 3600);
  const out: Record<string, string> = {};
  audio.forEach((a, i) => {
    const url = data?.[i]?.signedUrl;
    if (url) out[`${a.kind}:${a.ref_position ?? ""}`] = url;
  });
  return out;
}
