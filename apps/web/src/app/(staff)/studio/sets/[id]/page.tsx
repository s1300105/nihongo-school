import { AlertTriangle, ArrowLeft, CalendarDays, Check, FileDown, ListTree, Loader2, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InfoPop } from "@/components/pop";
import { Badge, Card, Empty, buttonClass, inputClass, PageHeader, Reveal, secondaryButtonClass, fieldClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { LEVEL_JA, SET_STATUS_JA } from "@/lib/labels";
import type { Level } from "@/lib/levels/analyze";
import { LEVEL_ATTRIBUTION } from "@/lib/levels/sources";
import { sanitizeFurigana } from "@/lib/sanitize";
import { adminClient } from "@/lib/server/admin";
import { LevelAnalyzer } from "../../levels/analyzer";
import { recheck, regenerate, saveContentJson, saveExpression, schedule, setStatus } from "../../actions";
import { placeSet } from "../../curriculum/actions";
import { syllabusPlaces } from "@/lib/server/syllabus";
import { SyllabusPanel } from "./syllabus";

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

const STEPS = [
  { id: "draft", label: "下書き", hint: "AI生成・修正" },
  { id: "review", label: "レビュー", hint: "主任が確認" },
  { id: "approved", label: "承認", hint: "音声とPDFを作成" },
  { id: "published", label: "公開", hint: "生徒に配信" },
];

/** Where the set is in its life: draft → review → approved → published. */
function StatusSteps({ status }: { status: string }) {
  const at = status === "archived" ? STEPS.length : STEPS.findIndex((s) => s.id === status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <li key={s.id} className="flex flex-col gap-2">
            <span className={`h-1.5 rounded-full ${done ? "bg-emerald-500" : current ? "bg-brand" : "bg-stone-200"}`} />
            <span className="flex items-center gap-1.5 text-sm font-medium">
              {done ? <Check className="size-4 text-emerald-600" aria-hidden /> : null}
              <span className={current ? "text-brand-strong" : done ? "text-stone-800" : "text-stone-400"}>{s.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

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
  const [{ data: content }, { data: expressions }, { data: grammar }, { data: audio }, { data: weeks }, { data: units }, { data: placed }] = await Promise.all([
    s.supabase.from("set_contents").select("*").eq("set_id", id).maybeSingle(),
    s.supabase.from("set_expressions").select("*").eq("set_id", id).order("position"),
    s.supabase.from("set_grammar").select("*").eq("set_id", id).maybeSingle(),
    s.supabase.from("set_audio").select("kind").eq("set_id", id),
    s.supabase.from("set_schedule").select("week_start, level").eq("set_id", id),
    s.supabase.from("units").select("id, position, title, lessons").eq("rank", set.level).order("position"),
    s.supabase.from("sets").select("id, code, unit_id, unit_lesson").eq("level", set.level).not("unit_id", "is", null).neq("status", "archived"),
  ]);
  const places = await syllabusPlaces(s, set.level);
  const syllabusCheck = set.syllabus_check as Parameters<typeof SyllabusPanel>[0]["check"];
  const syllabusBlocked = !!set.syllabus_place_id && !syllabusCheck?.ok;
  const unitOf = (units ?? []).find((u) => u.id === set.unit_id);
  const takenBy = new Map((placed ?? []).map((x) => [`${x.unit_id}:${x.unit_lesson}`, x]));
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
      <Link href="/studio" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 教材一覧
      </Link>
      <PageHeader
        eyebrow={set.code}
        title={set.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{LEVEL_JA[set.level]}</Badge>
            <Badge>{set.material_type === "news" ? "ニュース記事" : "対話"}</Badge>
            <span>
              音声 {audio?.length ?? 0}件・公開予定 {set.publish_at ? new Date(set.publish_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short" }) : "未定"}
            </span>
          </span>
        }
        actions={
          pdfUrl ? (
            <a href={pdfUrl} className={secondaryButtonClass} target="_blank" rel="noreferrer">
              <FileDown className="size-4" aria-hidden /> 予習PDF
            </a>
          ) : null
        }
      />

      <Card>
        <StatusSteps status={set.status} />
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-5">
          {set.status === "draft" ? (
            <>
              <StatusButton id={id} status="review" label="レビューに出す" primary />
              <form action={regenerate}>
                <input type="hidden" name="id" value={id} />
                <button className={secondaryButtonClass}>
                  <Sparkles className="size-4" aria-hidden /> AIで作り直す
                </button>
              </form>
              <form action={recheck}>
                <input type="hidden" name="id" value={id} />
                <button className={secondaryButtonClass}>
                  <RefreshCw className="size-4" aria-hidden /> レベルチェックを再実行
                </button>
              </form>
            </>
          ) : null}
          {set.status === "review" ? (
            <>
              {canApprove ? <StatusButton id={id} status="approved" label="承認する（音声とPDFを作成）" primary /> : <span className="text-sm text-stone-500">教材の承認者か管理者の承認を待っています。</span>}
              {canApprove && syllabusBlocked ? <span className="text-sm text-amber-700">承認するときにシラバスの検査をします。未習のものがあると承認できません。</span> : null}
              <StatusButton id={id} status="draft" label="下書きに戻す" />
            </>
          ) : null}
          {set.status === "approved" && canApprove ? <StatusButton id={id} status="draft" label="下書きに戻す" /> : null}
          {set.status === "published" && canApprove ? <StatusButton id={id} status="archived" label="アーカイブ" /> : null}
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-stone-100 pt-4 text-sm">
          <Reveal label={<>配信週 <span className="font-normal text-stone-500">{(weeks ?? []).map((w) => w.week_start).join("、") || "なし"}</span></>} icon={CalendarDays}>
            <form action={schedule} className="flex items-center gap-2">
              <input type="hidden" name="id" value={id} />
              <input type="date" name="week" className={`${fieldClass} w-44`} aria-label="配信する週" />
              <button className={buttonClass}>割り当て</button>
              <InfoPop label="配信週" side="end">日付はその週の月曜に揃え、前の金曜に公開します。</InfoPop>
            </form>
          </Reveal>
          <Reveal label={<>カリキュラム <span className="font-normal text-stone-500">{unitOf ? `ユニット${unitOf.position}-${set.unit_lesson}` : "なし"}</span></>} icon={ListTree}>
            <form action={placeSet} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={id} />
              <select name="slot" defaultValue={set.unit_id ? `${set.unit_id}:${set.unit_lesson}` : ""} className={`${fieldClass} w-auto min-w-72`} aria-label="ユニットとコマ">
                <option value="">どのユニットにも入れない</option>
                {(units ?? []).map((u) => (
                  <optgroup key={u.id} label={`ユニット${u.position}：${u.title}`}>
                    {Array.from({ length: u.lessons }, (_, i) => {
                      const other = takenBy.get(`${u.id}:${i + 1}`);
                      const mine = other?.id === id;
                      return (
                        <option key={i} value={`${u.id}:${i + 1}`} disabled={!!other && !mine}>
                          {u.position}-{i + 1}
                          {mine ? "（このセット）" : other ? `（${other.code}）` : "（空き）"}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
              <button className={buttonClass}>ここに置く</button>
              <Link href={`/studio/curriculum?rank=${set.level}`} className="link">
                カリキュラムを見る
              </Link>
            </form>
          </Reveal>
        </div>
      </Card>

      <SyllabusPanel id={id} placeId={set.syllabus_place_id} places={places} check={syllabusCheck} />

      {!content ? (
        <Card>
          <Empty icon={Loader2}>AIが生成中です。1〜2分後に再読み込みしてください。</Empty>
        </Card>
      ) : (
        <>
          <Card
            title="チェック結果"
            action={warnings ? <Badge tone="amber"><AlertTriangle className="size-3" aria-hidden />要確認 {warnings}件</Badge> : <Badge tone="green"><Check className="size-3" aria-hidden />問題なし</Badge>}
          >
            <div className="grid gap-3 text-sm md:grid-cols-2 [&>div]:rounded-xl [&>div]:border [&>div]:border-stone-100 [&>div]:bg-stone-50/60 [&>div]:p-4 [&_h3]:mb-1.5 [&_h3]:text-stone-900">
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
            {(["body", "practice", "comprehension"] as const).map((field) => (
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
