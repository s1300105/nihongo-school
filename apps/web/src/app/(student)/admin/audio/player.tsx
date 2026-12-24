"use client";

import { Gauge, Minus, Pause, Play, Plus, RotateCcw, SkipBack } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { btn } from "@/components/game/ui";
import { createListening, createOutbox, type Player, type Sound } from "@/lib/listening";
import { AUDIO_ISSUES, type CheckItem, clampRate, RATES, VOICE_LABEL } from "@/lib/town-audio";
import { saveAudioCheck } from "./actions";
import { PitchGraph } from "./pitch-graph";

const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/speech/`;
const RATE_KEY = "admin-audio-rate";
const SHOWN_ROWS = 100;

/** The browser's sound: one element for all (a phone lets only the one that was tapped play on), one to load ahead. */
function browserSound(onEnded: () => void): Sound {
  // Recordings are kept a day by the browser; one made again must be heard as it is now.
  const url = (path: string) => `${BASE}${path}?v=${stamp}`;
  const stamp = Date.now();
  const it = new Audio();
  const ahead = new Audio();
  ahead.preload = "auto";
  it.addEventListener("ended", onEnded);
  return {
    play: (path, rate) => {
      if (it.src !== url(path)) it.src = url(path);
      else if (it.error) it.load(); // (it could not be fetched before: once more)
      it.currentTime = 0;
      it.defaultPlaybackRate = rate;
      it.playbackRate = rate;
      return it.play();
    },
    pause: () => it.pause(),
    setRate: (rate) => {
      it.defaultPlaybackRate = rate;
      it.playbackRate = rate;
    },
    preload: (path) => {
      ahead.src = url(path);
    },
  };
}

/** The answers on their way, kept over the towns and ways of listening opened while the app stays open. */
const outbox = createOutbox((x, a) => saveAudioCheck({ text: x.text, voice: x.voice, verdict: a?.verdict ?? null, issues: a?.issues ?? [], comment: a?.comment ?? "" }));
if (typeof window !== "undefined")
  window.addEventListener("beforeunload", (e) => {
    if (outbox.get().unsaved) e.preventDefault();
  });

/** The recordings, one large at a time, with the list of all below. */
export function ListenPlayer({ items, all = false }: { items: CheckItem[]; /** Through every one, those answered too. */ all?: boolean }) {
  const [player] = useState<Player>(() => {
    let sound: Sound | null = null; // (made at the first sound: there is no Audio on the server)
    const get = (): Sound => (sound ??= browserSound(() => made.ended()));
    const made: Player = createListening(
      items,
      { play: (p, r) => get().play(p, r), pause: () => sound?.pause(), setRate: (r) => sound?.setRate(r), preload: (p) => get().preload(p) },
      outbox,
      { all },
    );
    return made;
  });
  const st = useSyncExternalStore(player.subscribe, player.get, player.get);
  const out = useSyncExternalStore(outbox.subscribe, outbox.get, outbox.get);
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    const kept = Number(localStorage.getItem(RATE_KEY));
    if (kept) player.setRate(kept);
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest("input, textarea"))) return;
      const act = { " ": player.again, j: player.ok, f: player.fix, d: player.fixBefore, a: player.alt, ArrowLeft: player.prev }[e.key];
      if (!act) return;
      e.preventDefault();
      if (!e.repeat) act(); // (a key held down answers once)
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      player.leave();
    };
  }, [player]);

  const setRate = (r: number) => {
    player.setRate(r);
    localStorage.setItem(RATE_KEY, String(clampRate(r)));
  };
  const toggleRun = () => {
    if (st.run === "off") top.current?.scrollIntoView({ block: "start" }); // (the buttons clear of a phone's menu)
    player.toggleRun();
  };
  const x = st.items[st.cur];
  const n = st.items.length;
  const ok = st.items.filter((i) => i.answer?.verdict === "ok").length;
  const fix = st.items.filter((i) => i.answer?.verdict === "fix").length;
  const running = st.run !== "off";
  const wrong = x.answer?.verdict === "fix";
  const before = st.before === null ? null : st.items[st.before];
  const small = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-extrabold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-40";
  return (
    <div className="space-y-6">
      <section ref={top} className="scroll-mt-4 space-y-4 rounded-3xl border-2 border-stone-200 bg-white p-4 sm:p-6" aria-label="今の録音">
        <div>
          <p className="text-sm font-extrabold text-stone-600">
            全 {n} 本のうち {ok + fix} 本が済み（OK {ok}・直す {fix}）
          </p>
          <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden>
            <span className="bg-kappa" style={{ width: `${(ok / n) * 100}%` }} />
            <span className="bg-rose-500" style={{ width: `${(fix / n) * 100}%` }} />
          </div>
        </div>
        {/* (as tall for a short line as for a long one, so the buttons stay under the hand while it runs) */}
        <div className={x.doubt ? "min-h-48 sm:min-h-40" : "min-h-28"}>
          <p className="jp text-3xl leading-snug font-black break-words sm:text-4xl" lang="ja">{x.text}</p>
          <p className="mt-1 text-sm font-bold text-stone-500">
            {[`${st.cur + 1} / ${n}`, x.where, VOICE_LABEL[x.voice], x.say ? `読み：${x.say}` : "", x.doubt?.label ?? ""].filter(Boolean).join("・")}
          </p>
          {x.doubt ? <p className="mt-2 font-bold text-stone-700">{x.doubt.why}</p> : null}
          {x.doubt?.same.length ? <p className="mt-1 text-sm font-bold text-stone-500">同じ形の録音：{x.doubt.same.join("、")}</p> : null}
        </div>
        <button type="button" onClick={toggleRun} aria-pressed={running} className={`${running ? btn.gold : btn.white} w-full`}>
          {running ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
          {running ? "止める" : !all && ok + fix === n ? "もう一度、続けて聞く" : "続けて聞く（変な物だけ「直す」）"}
        </button>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-stone-50 p-2">
          <Gauge className="ml-1 size-5 shrink-0 text-stone-500" aria-hidden />
          <span className="shrink-0 text-sm max-sm:w-[calc(100%-2.5rem)] sm:w-20 font-extrabold text-stone-700">速さ {st.rate.toFixed(1)}倍</span>
          <button type="button" onClick={() => setRate(st.rate - RATES.step)} disabled={st.rate <= RATES.min} className={small} aria-label="遅くする"><Minus className="size-4" aria-hidden /></button>
          <input type="range" min={RATES.min} max={RATES.max} step={RATES.step} value={st.rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="再生の速さ" className="h-11 min-w-0 flex-1 accent-kappa" />
          <button type="button" onClick={() => setRate(st.rate + RATES.step)} disabled={st.rate >= RATES.max} className={small} aria-label="速くする"><Plus className="size-4" aria-hidden /></button>
          <button type="button" onClick={() => setRate(1)} disabled={st.rate === 1} className={`${small} max-sm:hidden`}>1倍</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={player.fix} className={`${btn.red} min-h-16 text-lg`}>直す</button>
          <button type="button" onClick={player.ok} className={`${btn.green} min-h-16 text-lg`}>{x.answer ? "次へ" : st.waiting ? "最後まで鳴ったら OK" : "OK"}</button>
        </div>
        {running ? (
          <button type="button" onClick={player.fixBefore} disabled={!before || before.answer?.verdict === "fix"} className={`${small} w-full`}>
            <span className="truncate">{before ? (before.answer?.verdict === "fix" ? `「${before.text}」を「直す」にしました` : `ひとつ前の「${before.text}」を「直す」にする`) : "ひとつ前を「直す」にする"}</span>
          </button>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={player.prev} className={small}><SkipBack className="size-4" aria-hidden /> 前へ</button>
          <button type="button" onClick={player.again} className={small}><RotateCcw className="size-4" aria-hidden /> もう一度</button>
          {x.doubt?.altPath ? <button type="button" onClick={player.alt} className={small}><Play className="size-4" aria-hidden /> 直した案を聞く</button> : null}
        </div>
        {wrong ? (
          <div className="space-y-2">
            <p className="text-sm font-extrabold text-stone-600">どこがおかしいですか（書かなくてもかまいません）</p>
            <div className="flex flex-wrap gap-2">
              {AUDIO_ISSUES.map(([code, label]) => {
                const on = x.answer!.issues.includes(code);
                return (
                  <button key={code} type="button" aria-pressed={on} onClick={() => player.issue(code)} className={`min-h-11 rounded-xl px-3 text-sm font-extrabold ring-1 ${on ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-700 ring-stone-200 hover:bg-stone-50"}`}>
                    {label}
                  </button>
                );
              })}
              <button type="button" onClick={player.toOk} className={small}>{st.waiting ? "最後まで鳴ったら OK" : "OK に変える"}</button>
            </div>
            <input value={x.answer!.comment} onChange={(e) => player.comment(e.target.value)} maxLength={2000} aria-label="メモ" placeholder="メモ" autoComplete="off" className="min-h-11 w-full rounded-xl border-2 border-stone-200 px-3 font-bold" />
          </div>
        ) : null}
        {x.doubt?.pitch ? <PitchGraph pitch={x.doubt.pitch} /> : null}
        <p role="status" className="flex min-h-6 flex-wrap items-center gap-2 text-sm font-extrabold text-rose-700">
          {st.message}
          {out.slow && !out.failed ? <span>保存を待っている答えが {out.unsaved} 件あります。通信が戻ると保存されます。このページを閉じないでください。</span> : null}
          {out.failed ? (
            <>
              <span>保存できていない答えが {out.unsaved} 件あります（{out.failed}）。このページを閉じないでください。</span>
              <button type="button" onClick={outbox.retry} className={small}>もう一度保存する</button>
            </>
          ) : null}
        </p>
        <p className="hidden text-xs font-bold text-stone-500 sm:block">
          キー：スペース＝もう一度、J＝OK・次へ、F＝直す、D＝ひとつ前を直す、A＝直した案、←＝前へ。「続けて聞く」の間は、最後まで鳴って何も押さなかった録音が OK になります。OK は、最後まで鳴った録音にだけ付きます。答えはあとから変えられます。
        </p>
      </section>
      <RecordingList
        items={st.items}
        first={all ? "all" : "todo"}
        cur={st.cur}
        onOpen={(i) => {
          player.open(i);
          top.current?.scrollIntoView({ block: "start" });
        }}
      />
    </div>
  );
}

const FILTERS = [
  ["todo", "まだ"],
  ["fix", "直す"],
  ["ok", "OK"],
  ["all", "全部"],
] as const;

type Filter = (typeof FILTERS)[number][0];
function RecordingList({ items, first, cur, onOpen }: { items: readonly CheckItem[]; first: Filter; cur: number; onOpen: (i: number) => void }) {
  const [filter, setFilter] = useState<Filter>(first);
  const [rows, setRows] = useState(SHOWN_ROWS);
  const shown = items.map((x, i) => ({ x, i })).filter(({ x }) => filter === "all" || (filter === "todo" ? !x.answer : x.answer?.verdict === filter));
  return (
    <section aria-label="一覧" className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([code, label]) => (
          <button
            key={code}
            type="button"
            aria-pressed={filter === code}
            onClick={() => {
              setFilter(code);
              setRows(SHOWN_ROWS);
            }}
            className={`min-h-11 rounded-xl px-4 text-sm font-extrabold ring-1 ${filter === code ? "bg-stone-800 text-white ring-stone-800" : "bg-white text-stone-600 ring-stone-200 hover:bg-stone-50"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-stone-100 rounded-3xl border-2 border-stone-200 bg-white">
        {shown.slice(0, rows).map(({ x, i }) => (
          <li key={x.path}>
            <button type="button" onClick={() => onOpen(i)} aria-current={i === cur ? "true" : undefined} className={`flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left hover:bg-stone-50 ${i === cur ? "bg-stone-100" : ""}`}>
              <span className="min-w-0 flex-1">
                <span className="jp block font-bold break-words">{x.text}</span>
                <span className="block text-xs font-bold text-stone-500">{[x.where, VOICE_LABEL[x.voice], x.doubt?.label ?? ""].filter(Boolean).join("・")}</span>
              </span>
              {x.answer ? <span className={`shrink-0 text-sm font-extrabold ${x.answer.verdict === "ok" ? "text-kappa-strong" : "text-rose-700"}`}>{x.answer.verdict === "ok" ? "OK" : "直す"}</span> : null}
            </button>
          </li>
        ))}
        {shown.length ? null : <li className="px-4 py-3 text-sm font-bold text-stone-500">{filter === "todo" ? "まだ聞いていない録音はありません。" : "ここに入る録音はありません。"}</li>}
      </ul>
      {shown.length > rows ? (
        <button type="button" onClick={() => setRows(rows + SHOWN_ROWS * 3)} className="min-h-11 w-full rounded-xl bg-white text-sm font-extrabold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50">
          もっと見る（あと {shown.length - rows} 本）
        </button>
      ) : null}
    </section>
  );
}
