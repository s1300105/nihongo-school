"use client";

import { useActionState } from "react";
import { RANKS } from "@/lib/rank";
import { type ActionResult, resetProgress, setAdmin, setLevel } from "./actions";

function Result({ state }: { state: ActionResult }) {
  if (!state) return null;
  return <p className={`text-sm font-bold ${state.error ? "text-rose-600" : "text-kappa-strong"}`}>{state.error ?? state.ok}</p>;
}

const button = "rounded-2xl border-2 px-4 py-2 text-sm font-extrabold disabled:opacity-50";

/** Resetting asks first: it cannot be undone. */
export function ResetForm({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(resetProgress, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const game = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "1";
        const what = game ? "学習の記録と、XP・きゅうり・連続日数・実績・リーグ" : "学習の記録（レッスン、出会った語、記憶、復習）";
        if (!confirm(`${name} の${what}を消します。元に戻せません。よろしいですか？`)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        <button name="game" value="0" disabled={pending} className={`${button} border-amber-300 text-amber-800 hover:bg-amber-50`}>
          学習の記録をリセット
        </button>
        <button name="game" value="1" disabled={pending} className={`${button} border-rose-300 text-rose-700 hover:bg-rose-50`}>
          ゲームの記録も含めてリセット
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}

export function AdminRoleForm({ id, isAdmin, self }: { id: string; isAdmin: boolean; self: boolean }) {
  const [state, action, pending] = useActionState(setAdmin, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="on" value={isAdmin ? "0" : "1"} />
      <button disabled={pending || (isAdmin && self)} className={`${button} border-stone-300 text-stone-700 hover:bg-stone-50`}>
        {isAdmin ? "管理者を外す" : "管理者にする"}
      </button>
      {isAdmin && self ? <p className="text-xs font-bold text-stone-400">自分の管理者は外せません</p> : null}
      <Result state={state} />
    </form>
  );
}

export function LevelForm({ id, level }: { id: string; level: string | null }) {
  const [state, action, pending] = useActionState(setLevel, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-2">
        <select name="level" defaultValue={level ?? ""} className="rounded-2xl border-2 border-stone-200 bg-white px-3 py-2 font-bold">
          <option value="">なし（レベル判定から）</option>
          {RANKS.map((r) => (
            <option key={r} value={r}>
              {r.toUpperCase()}
            </option>
          ))}
        </select>
        <button disabled={pending} className={`${button} border-stone-300 text-stone-700 hover:bg-stone-50`}>
          変更
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}
