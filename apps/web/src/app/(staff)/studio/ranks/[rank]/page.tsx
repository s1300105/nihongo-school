import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, inputClass, PageHeader, buttonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { RANKS, rankName } from "@/lib/rank";
import { saveRankTest } from "../actions";

const EXAMPLE = [
  { id: "q1", section: "grammar", prompt: "わたし（　）がくせいです。", choices: ["は", "を", "に", "で"] },
  { id: "q2", section: "reading", passage: "田中さんは 毎朝 コーヒーを 飲みます。", prompt: "田中さんは あさ なにを のみますか。", choices: ["おちゃ", "コーヒー"] },
];

export default async function RankTestEditor({ params, searchParams }: { params: Promise<{ rank: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { rank } = await params;
  const sp = await searchParams;
  if (!(RANKS as readonly string[]).includes(rank)) notFound();
  const s = await requireArea("studio");
  const { data: tests } = await s.supabase.from("rank_tests").select("id, title, status, questions, updated_at").eq("rank", rank).neq("status", "archived").order("updated_at", { ascending: false });
  const test = (tests ?? []).find((t) => t.status === "published") ?? (tests ?? [])[0] ?? null;
  const { data: key } = test ? await s.supabase.from("rank_test_keys").select("answers").eq("test_id", test.id).maybeSingle() : { data: null };
  const questions = (test?.questions as unknown[] | undefined) ?? EXAMPLE;
  const answers = (key?.answers as Record<string, number> | undefined) ?? (test ? {} : { q1: 0, q2: 1 });

  return (
    <>
      <Link href="/studio/ranks" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> ランク
      </Link>
      <PageHeader
        eyebrow={`${rankName(rank)} 最終テスト`}
        title={test?.title ?? `${rankName(rank)} final test`}
        description="問題（生徒に見える）と答え（スタッフだけが見える）を分けて保存します。採点はデータベースの中で行うので、生徒は答えを見られません。"
        actions={test ? <Badge tone={test.status === "published" ? "green" : "stone"}>{test.status === "published" ? "公開中" : "下書き"}</Badge> : <Badge>未作成</Badge>}
      />
      {sp.error ? <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{sp.error}</p> : null}
      {sp.saved ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">保存しました。</p> : null}
      <Card>
        <form action={saveRankTest} className="space-y-4 text-sm">
          <input type="hidden" name="rank" value={rank} />
          <input type="hidden" name="testId" value={test?.id ?? ""} />
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <label className="space-y-1">
              <span className="text-stone-600">タイトル（生徒に見える）</span>
              <input name="title" defaultValue={test?.title ?? `${rankName(rank)} final test`} className={inputClass} />
            </label>
            <label className="space-y-1">
              <span className="text-stone-600">状態</span>
              <select name="status" defaultValue={test?.status === "published" ? "published" : "draft"} className={inputClass}>
                <option value="draft">下書き</option>
                <option value="published">公開（受験できる）</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-stone-600">問題（JSON）：id、section（vocabulary / grammar / reading / listening）、prompt、passage（任意）、choices</span>
            <textarea name="questions" rows={18} defaultValue={JSON.stringify(questions, null, 2)} className={`${inputClass} jp font-mono text-xs`} />
          </label>
          <label className="block space-y-1">
            <span className="text-stone-600">答え（JSON）：問題のidごとに、正しい選択肢の番号（0から数える）</span>
            <textarea name="key" rows={5} defaultValue={JSON.stringify(answers, null, 2)} className={`${inputClass} font-mono text-xs`} />
          </label>
          <button className={buttonClass}>保存</button>
          <p className="text-xs text-stone-500">公開すると、そのランクで条件を満たした生徒が受験できます。公開中のテストを置き換えると、前のテストは保管されます。</p>
        </form>
      </Card>
    </>
  );
}
