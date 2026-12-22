"use client";

import { useActionState } from "react";
import { btn, Cucumber } from "@/components/game/ui";
import { buy } from "./actions";

export function BuyButton({ item, name, price, disabled }: { item: string; name: string; price: number; disabled: boolean }) {
  const [state, action, pending] = useActionState(buy, null);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="item" value={item} />
      <button className={`${btn.white} min-w-28`} disabled={disabled || pending} aria-label={`Buy ${name} for ${price} cucumbers`}>
        <Cucumber className="size-5" /> {price}
      </button>
      {state ? <p role="status" className={`text-sm font-bold ${state.ok ? "text-kappa-strong" : "text-rose-500"}`}>{state.message}</p> : null}
    </form>
  );
}
