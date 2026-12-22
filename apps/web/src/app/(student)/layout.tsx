import { Suspense } from "react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { StatsBar } from "@/components/game/stats-bar";
import { requireSession, type Session } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { loadGame } from "@/lib/server/game";

/** The numbers at the top come in on their own, so the page (or its outline) does not wait for them. */
async function Stats({ s }: { s: Session }) {
  // (if they cannot be read, the page still can be: it says so itself when it needs them too)
  const game = await loadGame(s).catch(() => null);
  if (!game) return <div className="h-[42px]" />;
  const { g, week } = game;
  return <StatsBar g={g} week={week} />;
}

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const nav: NavItem[] = [
    { href: "/home", label: "Learn", icon: "home" },
    { href: "/practice", label: "Practice", icon: "practice" },
    { href: "/leagues", label: "Leagues", icon: "leagues" },
    { href: "/vocabulary", label: "Words", icon: "words" },
    { href: "/profile", label: "Profile", icon: "account" },
    // An admin has the same screens as a student, and one more: the admin pages.
    ...(isAdmin(s.roles) ? [{ href: "/admin", label: "管理", icon: "admin" } satisfies NavItem] : []),
  ];
  return (
    <AppShell nav={nav} mobileTabs game top={<Suspense fallback={<div className="h-[42px]" />}><Stats s={s} /></Suspense>}>
      {children}
      <Suspense><DevSwitchSlot userId={s.userId} /></Suspense>
    </AppShell>
  );
}
