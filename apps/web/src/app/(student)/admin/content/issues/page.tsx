import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Tile } from "@/components/game/ui";
import { issuesText } from "@/lib/admin-review";
import { requireAdmin } from "@/lib/auth";
import { loadContentIssues } from "@/lib/server/admin-pages";
import { IssueRows } from "./rows";

/** Every problem the admins have marked in the lesson content: open ones first, and a copy of them as text. */
export default async function AdminContentIssues() {
  const s = await requireAdmin();
  const rows = await loadContentIssues(s);
  const open = rows.filter((r) => !r.review.resolved);
  return (
    <div className="space-y-6">
      <Link href="/admin/content" className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 教材の一覧
      </Link>
      <div>
        <h2 className="text-2xl font-black">教材の問題の一覧</h2>
        <p className="mt-1 text-sm font-bold text-stone-500">
          未対応 {open.length} 件・対応済み {rows.length - open.length} 件。未対応の分は、下の「文章でコピー」でまとめて渡せます（教材を直すときに使います）。
        </p>
      </div>
      {rows.length ? (
        <IssueRows rows={rows} text={issuesText(open)} />
      ) : (
        <Tile>
          <p className="font-bold text-stone-500">まだ問題は記録されていません。</p>
        </Tile>
      )}
    </div>
  );
}
