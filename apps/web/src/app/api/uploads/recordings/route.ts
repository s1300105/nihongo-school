import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { adminClient } from "@/lib/server/admin";

const Start = z.object({
  action: z.literal("start"),
  lessonId: z.string().uuid(),
  files: z.array(z.object({ name: z.string().max(200), participantLabel: z.string().max(100), studentId: z.string().uuid().nullable() })).max(12),
});
const Complete = z.object({
  action: z.literal("complete"),
  lessonId: z.string().uuid(),
  files: z.array(z.object({ path: z.string().max(400), participantLabel: z.string().max(100), studentId: z.string().uuid().nullable() })).max(12),
});

/**
 * Recording upload in two steps: "start" returns signed upload URLs (the browser PUTs files straight to storage),
 * "complete" records the files, which enqueues recording.process (trigger on recordings).
 */
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "not signed in" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const action = body?.action;
  const parsed = action === "start" ? Start.safeParse(body) : Complete.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  // RLS: the teacher can read the lesson only if they teach it (or are lead/support).
  const { data: lesson } = await s.supabase.from("lessons").select("id, teacher_id").eq("id", parsed.data.lessonId).maybeSingle();
  if (!lesson || (lesson.teacher_id !== s.userId && !s.roles.includes("admin"))) {
    return NextResponse.json({ error: "not your lesson" }, { status: 403 });
  }
  const db = adminClient();
  if (parsed.data.action === "start") {
    const uploads = [];
    for (const f of parsed.data.files) {
      const ext = (f.name.split(".").pop() ?? "m4a").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "m4a";
      const path = `${lesson.id}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await db.storage.from("recordings").createSignedUploadUrl(path);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      uploads.push({ ...f, path, token: data.token, signedUrl: data.signedUrl });
    }
    return NextResponse.json({ uploads });
  }
  const rows = parsed.data.files
    .filter((f) => f.path.startsWith(`${lesson.id}/`))
    .map((f) => ({ lesson_id: lesson.id, student_id: f.studentId, participant_label: f.participantLabel, storage_path: f.path }));
  const { error } = await db.from("recordings").insert(rows);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await db.from("lessons").update({ status: "processing" }).eq("id", lesson.id).in("status", ["scheduled", "held"]);
  return NextResponse.json({ ok: true, count: rows.length });
}
