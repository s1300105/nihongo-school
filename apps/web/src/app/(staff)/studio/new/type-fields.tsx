"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";

function Field({ name, label, placeholder, wide }: { name: string; label: string; placeholder?: string; wide?: boolean }) {
  return (
    <label className={wide ? "md:col-span-2" : ""}>
      {label}
      <input name={name} className={inputClass} placeholder={placeholder} />
    </label>
  );
}

export function TypeFields() {
  const [type, setType] = useState<"dialogue" | "news">("dialogue");
  return (
    <>
      <div className="flex gap-4">
        {(["dialogue", "news"] as const).map((t) => (
          <label key={t} className="flex items-center gap-1">
            <input type="radio" name="material_type" value={t} checked={type === t} onChange={() => setType(t)} />
            {t === "dialogue" ? "対話" : "ニュース記事"}
          </label>
        ))}
      </div>
      {type === "dialogue" ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Field name="category" label="カテゴリ" placeholder="旅行" />
          <Field name="scene" label="場面" placeholder="旅館に着いてチェックインする" />
          <Field name="char_a" label="登場人物A（学習者側）" placeholder="エマ、イギリス人の旅行者" />
          <Field name="char_b" label="登場人物B" placeholder="旅館のスタッフ" />
          <Field name="relationship" label="関係" placeholder="客とスタッフ" />
          <label>
            話し方
            <select name="style" className={inputClass}>
              <option value="polite">丁寧（です・ます）</option>
              <option value="casual">カジュアル</option>
              <option value="mixed">混在</option>
            </select>
          </label>
          <Field name="variation" label="練習用の変化（ロールプレイ）" placeholder="予約がない／部屋を変えたい" wide />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <Field name="scene" label="会話練習の場面" placeholder="同僚とニュースについて話す" wide />
          <Field name="src_media" label="出典メディア" />
          <Field name="src_date" label="日付" placeholder="2026-12-01" />
          <Field name="src_url" label="URL" wide />
          <p className="text-xs text-stone-500 md:col-span-2">事実は下の欄に書いたものだけを使います。記事本文はコピーしないでください。</p>
          <Field name="fact_when" label="いつ" />
          <Field name="fact_where" label="どこで" />
          <Field name="fact_who" label="だれが" />
          <Field name="fact_what" label="何を" />
          <Field name="fact_numbers" label="数字" />
          <Field name="fact_background" label="背景" />
        </div>
      )}
    </>
  );
}
