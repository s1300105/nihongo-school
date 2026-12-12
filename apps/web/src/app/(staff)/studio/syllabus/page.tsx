import { ListChecks } from "lucide-react";
import Link from "next/link";
import { Badge, Card, Empty, PageHeader, Tabs } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import type { Level } from "@/lib/levels/analyze";
import { RANKS, rankName } from "@/lib/rank";
import { syllabusPlaces } from "@/lib/server/syllabus";
import { SyllabusChecker } from "./checker";

type Item = { kind: string; code: string; label: string; tier: string; place_id: string; position: number };

/** The syllabus of a rank: its towns and places, what each place teaches, and a checker for drafts. */
export default async function SyllabusPage({ searchParams }: { searchParams: Promise<{ rank?: string }> }) {
  const sp = await searchParams;
  const s = await requireArea("studio");
  const rank = ((RANKS as readonly string[]).includes(sp.rank ?? "") ? sp.rank : "n5") as Level;
  const places = await syllabusPlaces(s, rank);
  const items: Item[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await s.supabase
      .from("syllabus_items")
      .select("kind, code, label, tier, place_id, position")
      .eq("rank", rank)
      .order("position")
      .range(from, from + 999);
    items.push(...((data ?? []) as Item[]));
    if ((data ?? []).length < 1000) break;
  }
  const { data: sets } = await s.supabase.from("sets").select("id, code, title, syllabus_place_id, syllabus_check").eq("level", rank).not("syllabus_place_id", "is", null);
  const byPlace = (id: string, kind: string, tier?: string) => items.filter((x) => x.place_id === id && x.kind === kind && (!tier || x.tier === tier));
  const towns = [...new Map(places.map((p) => [p.town, p])).values()];

  return (
    <>
      <PageHeader
        title="シラバス"
        description="町とマスごとに、教える語・文法・かな。教材はマスまでに教えたものだけで書き、未習のものがあると承認できません。"
      />
      <Tabs items={RANKS.map((r) => ({ id: r, label: rankName(r), href: `/studio/syllabus?rank=${r}` }))} current={rank} />
      {places.length === 0 ? (
        <Card>
          <Empty icon={ListChecks}>このランクのシラバスはまだありません。</Empty>
        </Card>
      ) : (
        <>
          <Card title="文章を検査する">
            <SyllabusChecker places={places.map((p) => ({ id: p.id, label: `${p.townJa} ${p.number}：${p.sceneJa}`, town: `${p.town}. ${p.townJa}` }))} />
          </Card>
          <p className="text-sm text-stone-600">
            {towns.length}町・{places.length}マス・使う語 {items.filter((x) => x.kind === "word" && x.tier === "use").length}・わかる語{" "}
            {items.filter((x) => x.kind === "word" && x.tier === "know").length}・文法 {items.filter((x) => x.kind === "grammar").length}
            {items.some((x) => x.kind === "kana") ? `・かな ${items.filter((x) => x.kind === "kana").length}` : ""}
          </p>
          {towns.map((t) => (
            <Card key={t.town} title={`${t.town}. ${t.townJa}（${t.townEn}）`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-stone-500">
                    <tr>
                      <th className="whitespace-nowrap py-1 pr-3">マス</th>
                      <th className="whitespace-nowrap py-1 pr-3">場面</th>
                      <th className="whitespace-nowrap py-1 pr-3">使う語</th>
                      <th className="whitespace-nowrap py-1 pr-3">文法</th>
                      <th className="whitespace-nowrap py-1">教材</th>
                    </tr>
                  </thead>
                  <tbody>
                    {places
                      .filter((p) => p.town === t.town)
                      .map((p) => {
                        const kana = byPlace(p.id, "kana");
                        const mine = (sets ?? []).filter((x) => x.syllabus_place_id === p.id);
                        return (
                          <tr key={p.id} className="border-t border-stone-100 align-top">
                            <td className="py-2 pr-3 font-medium">{p.number}</td>
                            <td className="py-2 pr-3">
                              <div className="jp">{p.sceneJa}</div>
                              <div className="text-xs text-stone-500">{p.canDo}</div>
                            </td>
                            <td className="jp py-2 pr-3">
                              {kana.length ? <div className="text-stone-500">かな：{kana.map((k) => k.label).join(" ")}</div> : null}
                              {byPlace(p.id, "word", "use").map((w) => w.label).join("、")}
                              {byPlace(p.id, "word", "know").length ? (
                                <div className="text-xs text-stone-500">わかる：{byPlace(p.id, "word", "know").map((w) => w.label).join("、")}</div>
                              ) : null}
                            </td>
                            <td className="jp py-2 pr-3">
                              {byPlace(p.id, "grammar").map((g) => (
                                <div key={g.code}>{g.label}</div>
                              ))}
                            </td>
                            <td className="py-2">
                              {mine.map((x) => (
                                <Link key={x.id} href={`/studio/sets/${x.id}`} className="mr-2 inline-flex items-center gap-1">
                                  <span className="link">{x.code}</span>
                                  {(x.syllabus_check as { ok?: boolean } | null)?.ok ? <Badge tone="green">検査済み</Badge> : <Badge tone="amber">未検査</Badge>}
                                </Link>
                              ))}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </>
      )}
    </>
  );
}
