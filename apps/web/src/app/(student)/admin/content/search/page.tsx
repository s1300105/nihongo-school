import { ArrowLeft, ChevronRight, Headphones } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Tile } from "@/components/game/ui";
import { squaresLabel } from "@/lib/admin-review";
import { holds, markTerms, type SearchEntry, searchTerms } from "@/lib/admin-search";
import { requireAdmin } from "@/lib/auth";
import { parseCode, placeCode, townCode } from "@/lib/lesson/code";
import { pageOfCode, searchContent } from "@/lib/server/admin-pages";

/** What a place shows of its own finds, and the page of all of them: a common word (です) is nearly everywhere. */
const IN_PLACE = 8;
const IN_ALL = 200;

/** The places whose content holds what is looked for (?q=), in the order students meet them. Each opens at its first
 * screen with it. */
export default async function AdminContentSearch({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const asked = (await searchParams).q;
  const q = ((Array.isArray(asked) ? asked[0] : asked) ?? "").trim();
  const s = await requireAdmin();
  // A code (n5-2-1-2) opens what it names.
  const code = parseCode(q);
  const page = code && (await pageOfCode(s, code));
  if (page) redirect(page);
  const terms = searchTerms(q);
  const found = terms.length ? await searchContent(s, terms) : [];
  const total = found.reduce((n, p) => n + p.entries.length, 0);
  let left = IN_ALL;
  const shown = found.flatMap((p) => {
    const entries = p.entries.slice(0, Math.min(IN_PLACE, left));
    left -= entries.length;
    return entries.length ? [{ ...p, entries, rest: p.entries.length - entries.length }] : [];
  });
  return (
    <div className="space-y-6">
      <Link href="/admin/content" className="inline-flex items-center gap-1 text-sm font-extrabold text-stone-500 hover:text-stone-800">
        <ArrowLeft className="size-4" aria-hidden /> 教材の一覧
      </Link>
      <div>
        <h2 className="text-2xl font-black">{terms.length ? `「${q}」の検索結果` : "教材の検索"}</h2>
        <p className="mt-1 text-sm font-bold text-stone-500">
          {!terms.length
            ? "上の欄に、日本語・読み方（ひらがな）・英語のどれかを入れてください。空白で区切ると、すべてを含むものを探します。n5-2-1-2 のような記号を入れると、その Lesson を開きます。"
            : total
              ? `${found.length} Chapter に ${total} 件あります。Chapter を開くと、この言葉が出る画面から始まります。${shown.length < found.length ? `多いので、はじめの ${shown.length} Chapter だけを出しています。言葉を足すと絞れます。` : ""}`
              : "見つかりませんでした。短い言葉や、ひらがな・英語でも試してください。"}
        </p>
        {total ? (
          <Link href={`/admin/audio?q=${encodeURIComponent(q)}`} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-stone-800 px-4 text-sm font-extrabold text-white hover:bg-stone-700">
            <Headphones className="size-4" aria-hidden /> 見つかった録音を続けて聞く
          </Link>
        ) : null}
      </div>
      {shown.map((p) => {
        const href = p.placeId ? `/admin/content/${p.placeId}?q=${encodeURIComponent(q)}` : null;
        return (
          <Tile key={p.key} className="p-0">
            <div className="flex items-center gap-3 border-b-2 border-stone-100 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-[#b83b66]">
                  {townCode(p.rank, p.town)} {p.townJa}
                </p>
                <h3 className="font-black">
                  {p.number ? placeCode(p.rank, p.town, p.number) : "町に着いたときのあいさつ"}
                  {p.square ? <span className="ml-2 text-xs font-bold text-stone-400">{squaresLabel(p.square, p.practice)}</span> : null}
                </h3>
                {p.canDo ? <p className="text-xs font-bold text-stone-500">{p.canDo}</p> : null}
              </div>
              {href ? (
                <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 rounded-xl bg-kappa/15 px-3 py-1.5 text-sm font-extrabold text-stone-800 hover:bg-kappa/25">
                  画面を見る <ChevronRight className="size-4" aria-hidden />
                </Link>
              ) : null}
            </div>
            <ul className="divide-y divide-stone-100">
              {p.entries.map((e, i) => (
                <Entry key={i} e={e} terms={terms} />
              ))}
            </ul>
            {p.rest ? <p className="border-t border-stone-100 px-5 py-2 text-xs font-bold text-stone-400">ほか {p.rest} 件</p> : null}
          </Tile>
        );
      })}
    </div>
  );
}

function Entry({ e, terms }: { e: SearchEntry; terms: string[] }) {
  // (the rest of what is written with it, only where it holds a word looked for)
  const more = (e.more ?? []).filter((m) => terms.some((t) => holds([m], [t])));
  return (
    <li className="flex flex-col gap-1 px-5 py-2.5 text-sm sm:flex-row sm:gap-3">
      <span className="shrink-0 text-xs font-extrabold text-stone-400 sm:w-36 sm:pt-0.5">{e.kind}</span>
      <div className="min-w-0 flex-1">
        {e.ja ? (
          <p className="jp font-bold">
            <Marked text={e.ja} terms={terms} />
          </p>
        ) : null}
        {e.en ? (
          <p className="text-stone-500">
            <Marked text={e.en} terms={terms} />
          </p>
        ) : null}
        {more.map((m, i) => (
          <p key={i} className="jp text-xs text-stone-500">
            <Marked text={m} terms={terms} />
          </p>
        ))}
      </div>
    </li>
  );
}

const Marked = ({ text, terms }: { text: string; terms: string[] }) =>
  markTerms(text, terms).map((p, i) =>
    p.hit ? (
      <mark key={i} className="rounded bg-amber-200 text-inherit">
        {p.text}
      </mark>
    ) : (
      p.text
    ),
  );
