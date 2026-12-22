"use client";

import { BookmarkCheck, Brain, GraduationCap, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const TABS = [
  { href: "/vocabulary", label: "Search", icon: Search },
  { href: "/vocabulary/list", label: "My list", icon: BookmarkCheck },
  { href: "/vocabulary/grammar", label: "Grammar", icon: GraduationCap },
  { href: "/vocabulary/quiz", label: "Quiz", icon: Brain },
];

export function VocabularyTabs() {
  const path = usePathname();
  // The tab pressed is lit at once (as in components/app-shell.tsx).
  const [pressed, setPressed] = useState<{ href: string; from: string } | null>(null);
  if (pressed && pressed.from !== path) setPressed(null);
  return (
    <nav className="grid grid-cols-4 gap-1 rounded-2xl bg-stone-900/[0.05] p-1" aria-label="Words">
      {TABS.map((t) => {
        const on = pressed?.from === path ? pressed.href === t.href : t.href === "/vocabulary" ? path === t.href : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            onNavigate={() => setPressed({ href: t.href, from: path })}
            aria-current={on ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-xs font-extrabold sm:flex-row sm:gap-1.5 sm:text-sm transition ${on ? "bg-white text-emerald-700 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
          >
            <t.icon className="size-4" aria-hidden /> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
