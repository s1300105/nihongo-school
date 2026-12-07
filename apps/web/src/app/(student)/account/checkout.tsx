"use client";

import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui";

type PaddleGlobal = {
  Environment: { set(env: "sandbox" | "production"): void };
  Initialize(opts: { token: string }): void;
  Checkout: { open(opts: { items: { priceId: string; quantity: number }[]; customData: Record<string, string> }): void };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

let loading: Promise<void> | null = null;
function loadPaddle(token: string, sandbox: boolean) {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.onload = () => {
      if (sandbox) window.Paddle!.Environment.set("sandbox");
      window.Paddle!.Initialize({ token });
      resolve();
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return loading;
}

/** Opens Paddle's overlay checkout. The webhook links the subscription to the student via customData. */
export function Checkout({ priceId, studentId, clientToken, sandbox }: { priceId: string; studentId: string; clientToken: string; sandbox: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!clientToken) return;
    loadPaddle(clientToken, sandbox).then(() => setReady(true), () => setReady(false));
  }, [clientToken, sandbox]);
  if (!priceId || !clientToken) return <p className="text-xs text-stone-400">Checkout not configured</p>;
  return (
    <button
      className={buttonClass}
      disabled={!ready}
      onClick={() => window.Paddle?.Checkout.open({ items: [{ priceId, quantity: 1 }], customData: { student_id: studentId } })}
    >
      Choose
    </button>
  );
}
