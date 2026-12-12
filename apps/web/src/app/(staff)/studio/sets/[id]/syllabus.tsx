import { AlertTriangle, Check, MapPin, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Badge, Card, buttonClass, fieldClass, secondaryButtonClass } from "@/components/ui";
import type { SyllabusPlace } from "@/lib/server/syllabus";
import type { Problem } from "@/lib/syllabus/check";
import { placeInSyllabus, runSyllabusCheck } from "../../actions";

type Stored = { ok: boolean; checked_at: string; problems: Problem[] } | null;

const KIND_JA: Record<Problem["kind"], string> = { word: "語", grammar: "文法", kana: "かな" };

export function ProblemList({ problems }: { problems: Problem[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {problems.map((p, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-2">
          <Badge tone={p.why === "outside" ? "red" : "amber"}>{KIND_JA[p.kind]}</Badge>
          <span className="jp font-medium">{p.text}</span>
          <span className="text-stone-600">
            {p.why === "outside"
              ? "シラバスにない（このランクでは教えない語）"
              : `未習：${p.label ?? ""}（${p.place}で教える）`}
          </span>
          {p.count > 1 ? <span className="text-xs text-stone-500">{p.count}回</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Which syllabus place a set is for, and whether it uses only what is taught by then. */
export function SyllabusPanel({ id, placeId, places, check }: { id: string; placeId: string | null; places: SyllabusPlace[]; check: Stored }) {
  const place = places.find((p) => p.id === placeId);
  const towns = [...new Map(places.map((p) => [p.town, p])).values()];
  return (
    <Card
      title="シラバスの検査"
      action={
        !place ? (
          <Badge>マスなし</Badge>
        ) : !check ? (
          <Badge tone="amber">
            <AlertTriangle className="size-3" aria-hidden />
            未検査
          </Badge>
        ) : check.ok ? (
          <Badge tone="green">
            <Check className="size-3" aria-hidden />
            未習なし
          </Badge>
        ) : (
          <Badge tone="red">
            <AlertTriangle className="size-3" aria-hidden />
            未習 {check.problems.length}件
          </Badge>
        )
      }
    >
      <p className="text-sm text-stone-600">
        マスを選ぶと、そのマスまでに教える語・文法・かなだけで書かれているかを調べます。未習のものがあるあいだは承認できません。
        文章を直すと結果は消え、もう一度調べます。
      </p>
      <form action={placeInSyllabus} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <select name="place" defaultValue={placeId ?? ""} className={`${fieldClass} w-auto min-w-72`} aria-label="シラバスのマス">
          <option value="">どのマスにも入れない（検査しない）</option>
          {towns.map((t) => (
            <optgroup key={t.town} label={`${t.town}. ${t.townJa}`}>
              {places
                .filter((p) => p.town === t.town)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.townJa} {p.number}：{p.sceneJa}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button className={buttonClass}>
          <MapPin className="size-4" aria-hidden /> このマスにする
        </button>
        <Link href="/studio/syllabus" className="link text-sm">
          シラバスを見る
        </Link>
      </form>
      {place ? (
        <div className="mt-4 border-t border-stone-100 pt-4">
          {check && !check.ok ? <ProblemList problems={check.problems} /> : null}
          {check?.ok ? <p className="text-sm text-emerald-700">このマスまでに教える内容だけで書かれています。</p> : null}
          <form action={runSyllabusCheck} className="mt-3 flex items-center gap-3">
            <input type="hidden" name="id" value={id} />
            <button className={secondaryButtonClass}>
              <RefreshCw className="size-4" aria-hidden /> 検査する
            </button>
            {check ? (
              <span className="text-xs text-stone-500">
                最後の検査：{new Date(check.checked_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short" })}
              </span>
            ) : null}
          </form>
        </div>
      ) : null}
    </Card>
  );
}
