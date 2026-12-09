"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Upload } from "lucide-react";
import { buttonClass, secondaryButtonClass, fieldClass } from "@/components/ui";

type Row = { file: File; studentId: string | null; label: string };

/**
 * Zoom's "separate audio file per participant" recordings: one file per person.
 * Files go straight to storage with signed upload URLs; the server never streams the audio.
 */
export function RecordingUpload({ lessonId, students }: { lessonId: string; students: { id: string; name: string }[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("");

  function pick(files: FileList | null) {
    if (!files) return;
    setRows(
      Array.from(files).map((file) => {
        const guess = students.find((s) => file.name.toLowerCase().includes(s.name.toLowerCase()));
        return { file, studentId: guess?.id ?? null, label: guess?.name ?? file.name.replace(/\.[^.]+$/, "") };
      }),
    );
  }

  async function upload() {
    setStatus("アップロード中…");
    const files = rows.map((r) => ({ name: r.file.name, participantLabel: r.label, studentId: r.studentId }));
    const start = await fetch("/api/uploads/recordings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", lessonId, files }),
    });
    if (!start.ok) return setStatus(`失敗：${(await start.json()).error}`);
    const { uploads } = (await start.json()) as { uploads: { path: string; signedUrl: string; participantLabel: string; studentId: string | null }[] };
    for (let i = 0; i < uploads.length; i++) {
      setStatus(`アップロード中… ${i + 1}/${uploads.length}`);
      const res = await fetch(uploads[i].signedUrl, {
        method: "PUT",
        headers: { "Content-Type": rows[i].file.type || "application/octet-stream" },
        body: rows[i].file,
      });
      if (!res.ok) return setStatus(`失敗：${rows[i].file.name}`);
    }
    const done = await fetch("/api/uploads/recordings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        lessonId,
        files: uploads.map((u) => ({ path: u.path, participantLabel: u.participantLabel, studentId: u.studentId })),
      }),
    });
    if (!done.ok) return setStatus(`失敗：${(await done.json()).error}`);
    setStatus("完了。解析が終わると承認待ちになります。");
    setRows([]);
    router.refresh();
  }

  return (
    <div className="space-y-3 text-sm">
      <label className={`${secondaryButtonClass} cursor-pointer`}>
        <Upload className="size-4" aria-hidden /> ファイルを選ぶ
        <input type="file" accept="audio/*,.m4a" multiple onChange={(e) => pick(e.target.files)} className="sr-only" />
      </label>
      {rows.map((r, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <span className="w-56 truncate">{r.file.name}</span>
          <select
            className={`${fieldClass} w-48`}
            value={r.studentId ?? ""}
            onChange={(e) => {
              const id = e.target.value || null;
              const name = students.find((s) => s.id === id)?.name ?? "講師";
              setRows((rs) => rs.map((x, k) => (k === i ? { ...x, studentId: id, label: name } : x)));
            }}
          >
            <option value="">講師</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ))}
      {rows.length ? (
        <button className={buttonClass} onClick={upload}>
          アップロード
        </button>
      ) : null}
      {status ? <p>{status}</p> : null}
    </div>
  );
}
