import { Card, buttonClass, inputClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { createSet } from "../actions";
import { TypeFields } from "./type-fields";

export default async function NewSetPage() {
  await requireArea("studio");
  return (
    <>
      <h1 className="text-2xl font-bold">新しいセット</h1>
      <Card>
        <form action={createSet} className="space-y-4 text-sm">
          <div className="grid gap-3 md:grid-cols-3">
            <label>
              レベル
              <select name="level" className={inputClass} defaultValue="beginner">
                <option value="intro">入門</option>
                <option value="beginner">初級</option>
                <option value="intermediate">中級</option>
              </select>
            </label>
            <label className="md:col-span-2">
              仮タイトル
              <input name="title" required className={inputClass} placeholder="旅館のチェックイン" />
            </label>
          </div>
          <TypeFields />
          <label className="block">
            AIへの補足（任意）
            <textarea name="notes" rows={2} className={inputClass} />
          </label>
          <button className={buttonClass}>作成してAIで生成</button>
          <p className="text-xs text-stone-500">生成には1〜2分かかります。終わると自動で語彙・文法レベルのチェックが走ります。</p>
        </form>
      </Card>
    </>
  );
}
