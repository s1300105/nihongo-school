import { AppShell, type NavItem } from "@/components/app-shell";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { StatsBar } from "@/components/game/stats-bar";
import { requireSession } from "@/lib/auth";
import { isAdmin } from "@/lib/roles";
import { loadGame } from "@/lib/server/game";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const { g, week } = await loadGame(s);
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
    <AppShell nav={nav} mobileTabs game top={<StatsBar g={g} week={week} />}>
      {children}
      <DevSwitchSlot userId={s.userId} />
    </AppShell>
  );
}
