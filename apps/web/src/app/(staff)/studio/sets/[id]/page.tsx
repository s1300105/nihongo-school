import { notFound } from "next/navigation";
import { Badge, Card, Empty, buttonClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA, SET_STATUS_JA } from "@/lib/labels";
import type { Level } from "@/lib/levels/analyze";
import { LEVEL_ATTRIBUTION } from "@/lib/levels/sources";
import { sanitizeFurigana } from "@/lib/sanitize";
import { adminClient } from "@/lib/server/admin";
import { LevelAnalyzer } from "../../levels/analyzer";
import { recheck, regenerate, saveContentJson, saveExpression, schedule, setStatus } from "../../actions";

type Checks = {
  uncertain?: string[];
  vocab?: { total_content_words: number; unknown: string[]; above_level: { lemma: string; reading: string; jlpt: number }[] };
  grammar?: { items: { pattern: string; in_list: boolean; jlpt: number | null; example_from_text: string; above_level: boolean }[]; notes: string };
  overlap?: { expression: string; set: string }[];
  kanji_lines?: number;
  furigana_is_machine_made?: boolean;
};
type Body = {
  lines?: { speaker: string; name: string; ja: string; en: string }[];
  paragraphs?: string[];
  culture_en?: string;
  news_words?: { word: string; reading: string; gloss_en: string }[];
};

function StatusButton({ id, status, label, primary }: { id: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={primary ? buttonClass : secondaryButtonClass}>{label}</button>
    </form>
  );
}

export default async function SetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireArea("studio");
  const { data: set } = await s.supabase.from("sets").select("*").eq("id", id).maybeSingle();
  if (!set) notFound();
  const [{ data: content }, { data: expressions }, { data: grammar }, { data: audio }, { data: weeks }] = await Promise.all([
    s.supabase.from("set_contents").select("*").eq("set_id", id).maybeSingle(),
    s.supabase.from("set_expressions").select("*").eq("set_id", id).order("position"),
    s.supabase.from("set_grammar").select("*").eq("set_id", id).maybeSingle(),
    s.supabase.from("set_audio").select("kind").eq("set_id", id),
    s.supabase.from("set_schedule").select("week_start, level").eq("set_id", id),
  ]);
  const canApprove = s.roles.includes("lead_teacher") || s.roles.includes("admin");
  const checks = (content?.checks ?? {}) as Checks;
  const body = (content?.body ?? {}) as Body;
  let pdfUrl: string | null = null;
  if (set.status === "approved" || set.status === "published") {
    const { data } = await adminClient().storage.from("set-pdf").createSignedUrl(`${set.code}.pdf`, 600);
    pdfUrl = data?.signedUrl ?? null;
  }
  const bodyText = [...(body.lines ?? []).map((l) => l.ja), ...(body.paragraphs ?? [])].join("\n");
  const warnings =
    (checks.vocab?.above_level.length ?? 0) + (checks.grammar?.items.filter((g) => g.above_level).length ?? 0) + (checks.overlap?.length ?? 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">
          {set.code} {set.title}
        </h1>
        <Badge>{SET_STATUS_JA[set.status]}</Badge>
        <Badge tone="blue">{LEVEL_JA[set.level]}</Badge>
        <Badge>{set.material_type === "news" ? "ニュース" : "対話"}</Badge>
      </div>

      <Card title="操作">
        <div className="flex flex-wrap gap-2">
          {set.status === "draft" ? (
            <>
              <StatusButton id={id} status="review" label="レビューに出す" primary />
              <form action={regenerate}>
                <input type="hidden" name="id" value={id} />
                <button className={secondaryButtonClass}>AIで作り直す</button>
              </form>
              <form action={recheck}>
                <input type="hidden" name="id" value={id} />
                <button className={secondaryButtonClass}>レベルチェックを再実行</button>
              </form>
            </>
          ) : null}
          {set.status === "review" ? (
            <>
              {canApprove ? <StatusButton id={id} status="approved" label="承認（音声とPDFを作成）" primary /> : null}
              <StatusButton id={id} status="draft" label="下書きに戻す" />
            </>
          ) : null}
          {set.status === "approved" && canApprove ? <StatusButton id={id} status="draft" label="下書きに戻す" /> : null}
          {set.status === "published" && canApprove ? <StatusButton id={id} status="archived" label="アーカイブ" /> : null}
          {pdfUrl ? (
            <a href={pdfUrl} className={secondaryButtonClass} target="_blank" rel="noreferrer">
              PDF
            </a>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-stone-500">
          音声ファイル：{audio?.length ?? 0}件 · 公開予定：{set.publish_at ? new Date(set.publish_at).toLocaleString("ja-JP") : "未定"} · 割り当て：
          {(weeks ?? []).map((w) => `${w.week_start}の週`).join("、") || "なし"}
        </p>
        <form action={schedule} className="mt-2 flex items-center gap-2 text-sm">
          <input type="hidden" name="id" value={id} />
          <input type="date" name="week" className={`${inputClass} w-44`} />
          <button className={secondaryButtonClass}>この週に割り当て</button>
          <span className="text-xs text-stone-500">（その週の月曜に揃えます。前の金曜に公開）</span>
        </form>
      </Card>

      {!content ? (
        <Card>
          <Empty>AIが生成中です。1〜2分後に再読み込みしてください。</Empty>
        </Card>
      ) : (
        <>
          <Card title={`チェック結果${warnings ? `（要確認 ${warnings}件）` : ""}`}>
            <div className="grid gap-4 text-sm md:grid-cols-2">
              <div>
                <h3 className="font-medium">レベルより上の語彙</h3>
                {checks.vocab ? (
                  checks.vocab.above_level.length ? (
                    <ul className="jp">
                      {checks.vocab.above_level.map((v) => (
                        <li key={v.lemma}>
                          {v.lemma}（{v.reading}）N{v.jlpt}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-green-700">なし</p>
                  )
                ) : (
                  <p className="text-stone-500">チェック待ち</p>
                )}
                {checks.vocab?.unknown.length ? <p className="jp mt-1 text-stone-600">辞書にない語：{checks.vocab.unknown.join("、")}</p> : null}
              </div>
              <div>
                <h3 className="font-medium">文法</h3>
                <ul className="jp">
                  {(checks.grammar?.items ?? []).map((g, i) => (
                    <li key={i} className={g.above_level ? "text-red-700" : ""}>
                      {g.pattern} {g.jlpt ? `N${g.jlpt}` : ""} {g.in_list ? "" : "（リスト外）"}
                    </li>
                  ))}
                </ul>
                {checks.grammar?.notes ? <p className="mt-1 text-stone-600">{checks.grammar.notes}</p> : null}
              </div>
              <div>
                <h3 className="font-medium">他のセットと重複する表現</h3>
                {checks.overlap?.length ? (
                  <ul className="jp">
                    {checks.overlap.map((o, i) => (
                      <li key={i}>
                        {o.expression}（{o.set}）
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-green-700">なし</p>
                )}
              </div>
              <div>
                <h3 className="font-medium">AIが自信のない点</h3>
                {checks.uncertain?.length ? (
                  <ul className="list-disc pl-5">
                    {checks.uncertain.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-stone-500">なし</p>
                )}
              </div>
            </div>
            {checks.furigana_is_machine_made ? <p className="mt-3 text-xs text-amber-700">ふりがなは機械で付けています。読みを確認してください。</p> : null}
          </Card>

          <Card title="本文">
            {content.intro_en ? <p className="mb-2 text-sm text-stone-600">{content.intro_en}</p> : null}
            {body.lines ? (
              <ul className="jp space-y-1">
                {body.lines.map((l, i) => (
                  <li key={i}>
                    <span className="font-medium">{l.name}：</span>
                    {l.ja}
                    <div className="text-xs text-stone-500">{l.en}</div>
                  </li>
                ))}
              </ul>
            ) : null}
            {body.paragraphs ? (
              <div className="jp space-y-2">
                {body.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            ) : null}
            {content.body_furigana_html ? (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-brand">ふりがな付きプレビュー</summary>
                <div className="jp mt-2 leading-loose" dangerouslySetInnerHTML={{ __html: sanitizeFurigana(content.body_furigana_html) }} />
              </details>
            ) : null}
            {body.culture_en ? <p className="mt-3 text-sm text-stone-600">Culture: {body.culture_en}</p> : null}
          </Card>

          <Card title="レベル調査（本文）">
            <p className="mb-3 text-sm text-stone-600">
              本文を直したら、ここで語彙・漢字・文法のレベルをもう一度確かめられます。文章を書き換えて試すこともできます（保存はされません）。
            </p>
            <LevelAnalyzer initialText={bodyText} initialLevel={set.level as Level} ownPattern={grammar?.pattern} setId={id} compact />
            <p className="mt-3 text-xs text-stone-500">{LEVEL_ATTRIBUTION}</p>
          </Card>

          <Card title="8つの表現">
            <div className="space-y-3">
              {(expressions ?? []).map((e) => (
                <form key={e.position} action={saveExpression} className="grid gap-2 border-t border-stone-100 pt-3 text-sm md:grid-cols-6">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="position" value={e.position} />
                  <span className="text-stone-500">{e.position}</span>
                  <input name="expression" defaultValue={e.expression} className={`${inputClass} jp`} />
                  <input name="reading" defaultValue={e.reading} className={`${inputClass} jp`} />
                  <input name="meaning_en" defaultValue={e.meaning_en} className={`${inputClass} md:col-span-3`} />
                  <span />
                  <input name="example_ja" defaultValue={e.example_ja} className={`${inputClass} jp md:col-span-2`} />
                  <input name="example_en" defaultValue={e.example_en} className={`${inputClass} md:col-span-2`} />
                  <button className={secondaryButtonClass}>保存</button>
                </form>
              ))}
            </div>
          </Card>

          {grammar ? (
            <Card title="文法ポイント">
              <p className="jp font-medium">{grammar.pattern}</p>
              <p className="text-sm">{grammar.explanation_en}</p>
            </Card>
          ) : null}

          <Card title="JSONで直接編集（上級者向け）">
            {(["body", "practice", "lesson_guide", "comprehension"] as const).map((field) => (
              <details key={field} className="mb-2">
                <summary className="cursor-pointer text-sm">{field}</summary>
                <form action={saveContentJson} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="field" value={field} />
                  <textarea name="json" rows={14} defaultValue={JSON.stringify(content[field], null, 2)} className={`${inputClass} font-mono text-xs`} />
                  <button className={secondaryButtonClass}>保存</button>
                </form>
              </details>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
