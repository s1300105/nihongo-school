import Link from "next/link";
import { buttonClass, Card, inputClass, PageHeader } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { createSet } from "../actions";
import { TypeFields } from "./type-fields";

export default async function NewSetPage() {
  await requireArea("studio");
  return (
    <>
      <PageHeader
        title="新しいセット"
        description={
          <>
            場面や事実を入れると、AIがセット一式の下書きを作ります。使いたい語・文法のレベルは
            <Link href="/studio/levels" className="link" target="_blank">
              レベル調査
            </Link>
            で先に確かめられます（「まだ教材で使っていない語」が8つの表現選びに使えます）。
          </>
        }
      />
      <Card>
        <form action={createSet} className="space-y-4 text-sm">
          <div className="grid gap-3 md:grid-cols-3">
            <label>
              ランク
              <select name="level" className={inputClass} defaultValue="n4">
                <option value="n5">N5</option>
                <option value="n4">N4</option>
                <option value="n3">N3</option>
                <option value="n2">N2</option>
                <option value="n1">N1</option>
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
