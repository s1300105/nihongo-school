"use client";

import { BookOpen, Headphones, ListChecks, Tags, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "生徒", icon: Users, match: (p: string) => p === "/admin" || p.startsWith("/admin/students") },
  { href: "/admin/content", label: "教材", icon: BookOpen, match: (p: string) => p.startsWith("/admin/content") },
  { href: "/admin/sentences", label: "例文", icon: ListChecks, match: (p: string) => p.startsWith("/admin/sentences") },
  { href: "/admin/audio", label: "録音", icon: Headphones, match: (p: string) => p.startsWith("/admin/audio") },
  { href: "/admin/names", label: "呼び名", icon: Tags, match: (p: string) => p.startsWith("/admin/names") },
];

export function AdminTabs() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 rounded-2xl bg-stone-100 p-1" aria-label="管理">
      {TABS.map((t) => {
        const on = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-extrabold whitespace-nowrap sm:px-4 ${on ? "bg-white text-kappa-strong shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
          >
            <t.icon className="hidden size-4 sm:block" aria-hidden /> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
