import Link from "next/link";
import { Badge, Card, Empty, inputClass, secondaryButtonClass } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { type Level, LEVEL_JLPT, toHiragana } from "@/lib/levels/analyze";
import { LEVEL_ATTRIBUTION } from "@/lib/levels/sources";
import { LevelAnalyzer } from "./analyzer";

type Search = { tab?: string; q?: string; n?: string; unused?: string; common?: string; page?: string; kind?: string; level?: string };
const TABS = [
  { id: "text", label: "文章を調べる" },
  { id: "search", label: "語・文法を調べる" },
  { id: "list", label: "レベル別一覧" },
];
const PAGE = 100;

/** Characters that would break a PostgREST filter expression. */
const clean = (q: string) => q.replace(/[,()*%\\:"'.]/g, " ").trim().slice(0, 50);

export default async function LevelsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const s = await requireArea("studio");
  const tab = TABS.some((t) => t.id === sp.tab) ? sp.tab! : "text";
  const { count: listed } = await s.supabase.from("vocab").select("*", { count: "exact", head: true }).eq("source", "jlpt-waller");
  const level = (["intro", "beginner", "intermediate"].includes(sp.level ?? "") ? sp.level : "beginner") as Level;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">レベル調査</h1>
        <Link href="/studio" className="text-sm text-brand underline">
          教材に戻る
        </Link>
      </div>
      <p className="text-sm text-stone-600">
        教材の文章・語・文法が、どのレベル（JLPTの目安）かを調べます。入門はN5、初級はN4まで、中級はN3までを「レベル内」とします。
      </p>
      {!listed ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          レベルデータがまだ取り込まれていません。管理者が「管理」画面の「語彙・文法のレベルデータ」から取り込んでください。
        </p>
      ) : null}
      <nav className="flex gap-2 border-b border-stone-200">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/studio/levels?tab=${t.id}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.id ? "border-brand font-medium text-brand" : "border-transparent text-stone-600"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "text" ? (
        <Card>
          <LevelAnalyzer initialLevel={level} />
        </Card>
      ) : tab === "search" ? (
        <SearchTab s={s} q={sp.q ?? ""} />
      ) : (
        <ListTab s={s} sp={sp} />
      )}
      <p className="text-xs text-stone-500">{LEVEL_ATTRIBUTION}</p>
    </>
  );
}

type S = Awaited<ReturnType<typeof requireArea>>;

async function SearchTab({ s, q }: { s: S; q: string }) {
  const term = clean(q);
  const hira = toHiragana(term);
  const [vocab, grammar] = term
    ? await Promise.all([
        s.supabase
          .from("vocab")
          .select("id, lemma, reading, variants, jlpt, pos, meaning_en, common, frequency_rank, first_set_id, sets:first_set_id(code)")
          .or(`lemma.ilike.*${term}*,reading.ilike.*${hira}*,meaning_en.ilike.*${term}*,variants.cs.{${term}}`)
          .order("jlpt", { ascending: false, nullsFirst: false })
          .order("frequency_rank", { nullsFirst: false })
          .limit(60),
        s.supabase
          .from("grammar")
          .select("id, pattern, jlpt, meaning_en, connection, example_ja, example_en")
          .or(`pattern.ilike.*${term}*,meaning_en.ilike.*${term}*`)
          .order("jlpt", { ascending: false, nullsFirst: false })
          .limit(40),
      ])
    : [{ data: null }, { data: null }];
  return (
    <>
      <Card>
        <form className="flex gap-2">
          <input type="hidden" name="tab" value="search" />
          <input name="q" defaultValue={q} placeholder="語・読み・英語の意味・文法項目（例：食べる、たべる、eat、〜ながら）" className={`${inputClass} jp`} />
          <button className={`${secondaryButtonClass} shrink-0 whitespace-nowrap`}>検索</button>
        </form>
      </Card>
      {term ? (
        <>
          <Card title={`語彙（${vocab.data?.length ?? 0}件${(vocab.data?.length ?? 0) >= 60 ? "以上" : ""}）`}>
            <VocabTable rows={(vocab.data ?? []) as unknown as VocabRow[]} />
          </Card>
          <Card title={`文法（${grammar.data?.length ?? 0}件）`}>
            <GrammarTable rows={(grammar.data ?? []) as GrammarRow[]} />
          </Card>
        </>
      ) : null}
    </>
  );
}

async function ListTab({ s, sp }: { s: S; sp: Search }) {
  const n = Math.min(5, Math.max(1, Number(sp.n) || 5));
  const kind = sp.kind === "grammar" ? "grammar" : sp.kind === "kanji" ? "kanji" : "vocab";
  const page = Math.max(0, Number(sp.page) || 0);
  const unused = sp.unused === "1";
  const common = sp.common === "1";
  const link = (over: Partial<Search>) => {
    const p = new URLSearchParams({ tab: "list", n: String(n), kind, ...(unused ? { unused: "1" } : {}), ...(common ? { common: "1" } : {}) });
    for (const [k, v] of Object.entries(over)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return `/studio/levels?${p}`;
  };

  let body: React.ReactNode;
  let total = 0;
  if (kind === "vocab") {
    let query = s.supabase
      .from("vocab")
      .select("id, lemma, reading, variants, jlpt, pos, meaning_en, common, frequency_rank, first_set_id, sets:first_set_id(code)", { count: "exact" })
      .eq("jlpt", n);
    if (unused) query = query.is("first_set_id", null);
    if (common) query = query.eq("common", true);
    const { data, count } = await query
      .order("frequency_rank", { nullsFirst: false })
      .order("reading")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    total = count ?? 0;
    body = <VocabTable rows={(data ?? []) as unknown as VocabRow[]} />;
  } else if (kind === "grammar") {
    const { data, count } = await s.supabase
      .from("grammar")
      .select("id, pattern, jlpt, meaning_en, connection, example_ja, example_en", { count: "exact" })
      .eq("jlpt", n)
      .order("pattern")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    total = count ?? 0;
    body = n === 1 ? <Empty>N1の文法リストはまだありません（公開データにN1の項目がないため）。</Empty> : <GrammarTable rows={(data ?? []) as GrammarRow[]} />;
  } else {
    const { data, count } = await s.supabase.from("kanji").select("kanji", { count: "exact" }).eq("jlpt", n).order("kanji").limit(2000);
    total = count ?? 0;
    body = <p className="jp text-xl leading-loose tracking-wider">{(data ?? []).map((k) => k.kanji).join(" ")}</p>;
  }

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        {[5, 4, 3, 2, 1].map((x) => (
          <Link key={x} href={link({ n: String(x), page: undefined })} className={`rounded px-2 py-1 ${x === n ? "bg-brand text-white" : "bg-stone-100"}`}>
            N{x}
          </Link>
        ))}
        <span className="mx-2 text-stone-300">|</span>
        {(
          [
            ["vocab", "語彙"],
            ["grammar", "文法"],
            ["kanji", "漢字"],
          ] as const
        ).map(([k, label]) => (
          <Link key={k} href={link({ kind: k, page: undefined })} className={`rounded px-2 py-1 ${k === kind ? "bg-brand text-white" : "bg-stone-100"}`}>
            {label}
          </Link>
        ))}
        {kind === "vocab" ? (
          <>
            <span className="mx-2 text-stone-300">|</span>
            <Link href={link({ unused: unused ? undefined : "1", page: undefined })} className={`rounded px-2 py-1 ${unused ? "bg-brand text-white" : "bg-stone-100"}`}>
              まだ教材で使っていない語
            </Link>
            <Link href={link({ common: common ? undefined : "1", page: undefined })} className={`rounded px-2 py-1 ${common ? "bg-brand text-white" : "bg-stone-100"}`}>
              よく使う語だけ
            </Link>
          </>
        ) : null}
      </div>
      <p className="mb-2 text-xs text-stone-500">
        N{n}・{total.toLocaleString()}件{kind === "vocab" ? "（新聞でよく使われる順）" : ""}。{LEVEL_JLPT.intro === n ? "入門" : LEVEL_JLPT.beginner === n ? "初級" : LEVEL_JLPT.intermediate === n ? "中級" : ""}
        {[3, 4, 5].includes(n) ? "で新しく出てくる目安のレベルです。" : "は中級より上です。"}
      </p>
      {body}
      {kind !== "kanji" && total > PAGE ? (
        <div className="mt-3 flex gap-2 text-sm">
          {page > 0 ? (
            <Link href={link({ page: String(page - 1) })} className="text-brand underline">
              前へ
            </Link>
          ) : null}
          <span className="text-stone-500">
            {page + 1} / {Math.ceil(total / PAGE)}
          </span>
          {(page + 1) * PAGE < total ? (
            <Link href={link({ page: String(page + 1) })} className="text-brand underline">
              次へ
            </Link>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

type VocabRow = {
  id: string;
  lemma: string;
  reading: string;
  variants: string[];
  jlpt: number | null;
  pos: string | null;
  meaning_en: string | null;
  common: boolean;
  frequency_rank: number | null;
  sets: { code: string } | null;
};
type GrammarRow = {
  id: string;
  pattern: string;
  jlpt: number | null;
  meaning_en: string;
  connection: string | null;
  example_ja: string | null;
  example_en: string | null;
};

const POS_JA: Record<string, string> = {
  verb: "動詞",
  "i-adjective": "い形容詞",
  "na-adjective": "な形容詞",
  adverb: "副詞",
  noun: "名詞",
  pronoun: "代名詞",
  particle: "助詞",
  conjunction: "接続詞",
  interjection: "感動詞",
  expression: "表現",
  counter: "助数詞",
  suffix: "接尾辞",
  prefix: "接頭辞",
  "pre-noun adjectival": "連体詞",
  auxiliary: "助動詞",
  copula: "コピュラ",
  numeric: "数詞",
};

function VocabTable({ rows }: { rows: VocabRow[] }) {
  if (rows.length === 0) return <Empty>見つかりませんでした。</Empty>;
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-stone-500">
        <tr>
          <th>語</th>
          <th>レベル</th>
          <th>品詞</th>
          <th>意味</th>
          <th>頻度</th>
          <th>初出のセット</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((v) => (
          <tr key={v.id} className="border-t border-stone-100 align-top">
            <td className="jp py-1">
              {v.lemma}
              <span className="ml-1 text-xs text-stone-500">{v.reading}</span>
              {v.variants.some((x) => x !== v.reading) ? (
                <div className="text-xs text-stone-400">{v.variants.filter((x) => x !== v.reading).join("・")}</div>
              ) : null}
            </td>
            <td>{v.jlpt ? <Badge tone="blue">N{v.jlpt}</Badge> : null}</td>
            <td className="text-xs">{v.pos ? (POS_JA[v.pos] ?? v.pos) : ""}</td>
            <td className="text-xs text-stone-600">{v.meaning_en}</td>
            <td className="text-xs">
              {v.common ? "よく使う" : ""}
              {v.frequency_rank ? ` 約${v.frequency_rank.toLocaleString()}位` : ""}
            </td>
            <td className="text-xs">{v.sets?.code ?? "未使用"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function GrammarTable({ rows }: { rows: GrammarRow[] }) {
  if (rows.length === 0) return <Empty>見つかりませんでした。</Empty>;
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-stone-500">
        <tr>
          <th>文法項目</th>
          <th>レベル</th>
          <th>意味・接続</th>
          <th>例文</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((g) => (
          <tr key={g.id} className="border-t border-stone-100 align-top">
            <td className="jp py-1">{g.pattern}</td>
            <td>{g.jlpt ? <Badge tone="blue">N{g.jlpt}</Badge> : null}</td>
            <td className="text-xs text-stone-600">
              {g.meaning_en}
              {g.connection ? <div className="jp text-stone-500">接続：{g.connection}</div> : null}
            </td>
            <td className="text-xs">
              {g.example_ja ? <div className="jp">{g.example_ja}</div> : null}
              {g.example_en ? <div className="text-stone-500">{g.example_en}</div> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
