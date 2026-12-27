"use client";

import {
  BookA,
  ArrowLeftRight,
  Dumbbell,
  House,
  LogOut,
  type LucideIcon,
  Settings,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { APP_NAME } from "@/lib/brand";

// Icons are named here because server layouts cannot pass components to a client component.
const ICONS = {
  home: House,
  account: UserRound,
  practice: Dumbbell,
  words: BookA,
  admin: Settings,
  switch: ArrowLeftRight,
} satisfies Record<string, LucideIcon>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

/** The nav item for the current page: the longest href the path starts with. */
function activeHref(path: string, items: NavItem[]) {
  return items
    .filter((n) => path === n.href || path.startsWith(`${n.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function Brand({ subtitle, small = false }: { subtitle?: string; small?: boolean }) {
  return (
    <Link href="/home" aria-label={`${APP_NAME}, home`} className="flex items-center gap-2.5">
      <span className="jp flex size-8 items-center justify-center rounded-xl bg-brand text-sm font-bold leading-none text-white shadow-sm">日</span>
      <span className={`leading-tight ${small ? "hidden sm:block" : ""}`}>
        <span className="block text-[15px] font-semibold tracking-tight text-stone-900">{APP_NAME}</span>
        {subtitle ? <span className="block text-[11px] font-medium text-stone-500">{subtitle}</span> : null}
      </span>
    </Link>
  );
}

function NavLink({ item, active, onGo, compact = false, game = false }: { item: NavItem; active: boolean; onGo: (href: string) => void; compact?: boolean; game?: boolean }) {
  const Icon = ICONS[item.icon];
  if (game && compact) {
    return (
      <Link
        href={item.href}
        onNavigate={() => onGo(item.href)}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        className="relative flex flex-1 justify-center py-2 flat:py-0.5"
      >
        <span className={`flex size-11 flat:size-10 items-center justify-center rounded-2xl ${active ? "border-2 border-kappa/50 bg-kappa-soft text-kappa-strong" : "text-stone-400"}`}>
          <Icon className="size-6" strokeWidth={2.4} aria-hidden />
        </span>
        {item.badge ? (
          <span className="absolute top-1 left-1/2 ml-2 min-w-5 rounded-full bg-flame px-1 text-center text-[11px] font-extrabold leading-5 text-white">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        ) : null}
      </Link>
    );
  }
  if (game) {
    return (
      <Link
        href={item.href}
        onNavigate={() => onGo(item.href)}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-4 rounded-2xl border-2 px-4 py-2.5 text-[15px] font-extrabold tracking-wide uppercase transition ${
          active ? "border-kappa/50 bg-kappa-soft text-kappa-strong" : "border-transparent text-stone-500 hover:bg-stone-100"
        }`}
      >
        <Icon className="size-6" strokeWidth={2.4} aria-hidden />
        <span className="flex-1">{item.label}</span>
        {item.badge ? <span className="rounded-full bg-flame px-2 text-xs leading-5 text-white">{item.badge}</span> : null}
      </Link>
    );
  }
  if (compact) {
    return (
      <Link
        href={item.href}
        onNavigate={() => onGo(item.href)}
        aria-current={active ? "page" : undefined}
        className={`relative flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium ${active ? "text-brand" : "text-stone-500"}`}
      >
        <Icon className="size-5" aria-hidden />
        {item.label}
        {item.badge ? (
          <span className="absolute top-1 left-1/2 ml-2 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] font-semibold leading-4 text-white">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        ) : null}
      </Link>
    );
  }
  return (
    <Link
      href={item.href}
      onNavigate={() => onGo(item.href)}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
        active ? "bg-brand-soft text-brand-strong" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
      }`}
    >
      <Icon className={`size-[18px] ${active ? "text-brand" : "text-stone-400 group-hover:text-stone-600"}`} aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.badge ? (
        <span className={`rounded-full px-1.5 text-xs font-semibold ${active ? "bg-brand text-white" : "bg-stone-200 text-stone-700"}`}>{item.badge}</span>
      ) : null}
    </Link>
  );
}

/**
 * Page frame: a sidebar on wide screens; on phones a top bar, plus (for students) a bottom tab bar.
 */
export function AppShell({
  nav,
  footerNav = [],
  subtitle,
  signOutLabel = "Sign out",
  mobileTabs = false,
  top,
  game = false,
  children,
}: {
  nav: NavItem[];
  footerNav?: NavItem[];
  subtitle?: string;
  signOutLabel?: string;
  mobileTabs?: boolean;
  /** Shown at the top of every page (on phones, in the top bar instead of the sign-out button). */
  top?: React.ReactNode;
  /** The student game look: rounder type. */
  game?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  // The student pages are on washi paper; the admin pages, in the same frame, stay plain (globals.css).
  const paper = game && !/^\/admin(\/|$)/.test(path);
  // The tab pressed is lit at once, before its page is in; once the path changes, the path decides again.
  const [pressed, setPressed] = useState<{ href: string; from: string } | null>(null);
  if (pressed && pressed.from !== path) setPressed(null);
  const go = (href: string) => setPressed({ href, from: path });
  const current = pressed?.from === path ? pressed.href : activeHref(path, [...nav, ...footerNav]);
  const signOut = (
    <form action="/auth/signout" method="post">
      <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-900">
        <LogOut className="size-[18px] text-stone-400" aria-hidden />
        {signOutLabel}
      </button>
    </form>
  );

  return (
    <div className={`min-h-screen lg:pl-64 ${game ? "game" : ""} ${paper ? "washi" : ""}`}>
      {/* Sidebar (wide screens) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-stone-200/80 bg-white/80 px-4 py-5 backdrop-blur lg:flex">
        <div className="px-2">
          <Brand subtitle={subtitle} />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Main">
          {nav.map((n) => (
            <NavLink key={n.href} item={n} active={n.href === current} onGo={go} game={game} />
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t border-stone-100 pt-4">
          {footerNav.map((n) => (
            <NavLink key={n.href} item={n} active={n.href === current} onGo={go} />
          ))}
          {signOut}
        </div>
      </aside>

      {/* Top bar (phones and tablets) */}
      <header className="@container sticky top-0 z-30 border-b border-stone-200/80 bg-white/85 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3 flat:py-1">
          <Brand subtitle={subtitle} small={!!top} />
          {top ? (
            top
          ) : (
          <div className="flex items-center gap-1">
            {footerNav.map((n) => {
              const Icon = ICONS[n.icon];
              return (
                <Link key={n.href} href={n.href} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label={n.label}>
                  <Icon className="size-5" aria-hidden />
                </Link>
              );
            })}
            <form action="/auth/signout" method="post">
              <button className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label={signOutLabel}>
                <LogOut className="size-5" aria-hidden />
              </button>
            </form>
          </div>
          )}
        </div>
        {!mobileTabs ? (
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Main">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onNavigate={() => go(n.href)}
                aria-current={n.href === current ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${
                  n.href === current ? "bg-brand-soft text-brand-strong" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {top ? <div className="sticky top-0 z-20 hidden justify-end px-10 pt-4 lg:flex">{top}</div> : null}
      <main className={`mx-auto max-w-5xl has-[[data-wide]]:max-w-[144rem] space-y-6 px-4 py-6 flat:pt-2 sm:px-6 lg:px-10 ${top ? "lg:pt-2 lg:pb-10 xl:has-[[data-wide]]:pb-6" : "lg:py-10"} ${mobileTabs ? "pb-28 lg:pb-10 xl:has-[[data-wide]]:pb-6" : ""}`}>{children}</main>

      {/* Bottom tabs (phones, students) */}
      {mobileTabs ? (
        <nav
          data-tabs
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Main"
        >
          {nav.map((n) => (
            <NavLink key={n.href} item={n} active={n.href === current} onGo={go} compact game={game} />
          ))}
        </nav>
      ) : null}
    </div>
  );
}
