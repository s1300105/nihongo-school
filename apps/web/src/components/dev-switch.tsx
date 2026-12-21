"use client";

import { Check, LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { switchTo } from "@/app/dev/actions";
import { type DevAccount, type DevAccounts, type Seat, SEATS, seatOf } from "@/lib/dev-switch";

/**
 * Development only: a pill in the corner to switch between the student and admin pages.
 * A seat with one account switches at once; one with several opens a list.
 */
export function DevSwitch({ accounts, userId }: { accounts: DevAccounts; userId: string }) {
  const path = usePathname();
  const router = useRouter();
  const here = seatOf(path);
  const [open, setOpen] = useState<Seat | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  // It rests during a call or a meeting (full screen, or on the road: body[data-talk]), where it would sit on the
  // answer buttons and the answers (review of N4's calls).
  const [talk, setTalk] = useState(false);
  useEffect(() => {
    const look = () => setTalk(document.body.dataset.talk === "1");
    look();
    const watch = new MutationObserver(look);
    watch.observe(document.body, { attributes: true, attributeFilter: ["data-talk"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function go(a: DevAccount, home: string) {
    setOpen(null);
    if (a.id === userId) router.push(home);
    else start(() => switchTo(a.id, home));
  }

  if (talk || /^\/(call|meet)\//.test(path)) return null;
  return (
    <div ref={box} className="fixed right-4 bottom-20 z-50 lg:bottom-4" lang="ja">
      {open ? (
        <ul className="absolute right-0 bottom-full mb-2 max-h-80 w-56 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-1.5 text-sm shadow-xl">
          {accounts[open].map((a) => (
            <li key={a.id}>
              <button onClick={() => go(a, SEATS.find((s) => s.seat === open)!.home)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-stone-100">
                <span className="flex-1 truncate font-medium text-stone-800">{a.name}</span>
                {a.rank && open === "student" ? <span className="rounded-md bg-stone-100 px-1.5 text-xs font-semibold text-stone-500 uppercase">{a.rank}</span> : null}
                {a.id === userId ? <Check className="size-4 text-brand" aria-label="今の" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-center gap-0.5 rounded-full bg-stone-900/90 p-1 text-xs font-semibold text-white shadow-lg backdrop-blur">
        {pending ? <LoaderCircle className="mx-1.5 size-4 animate-spin text-white/70" aria-label="切り替え中" /> : null}
        {SEATS.filter((s) => accounts[s.seat].length).map((s) => {
          const list = accounts[s.seat];
          const active = s.seat === here;
          return (
            <button
              key={s.seat}
              disabled={pending}
              aria-pressed={active}
              onClick={() => (list.length > 1 ? setOpen(open === s.seat ? null : s.seat) : go(list[0], s.home))}
              className={`rounded-full px-3 py-1.5 transition ${active ? "bg-white text-stone-900" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
