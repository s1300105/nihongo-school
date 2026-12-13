import { AppShell, type NavItem } from "@/components/app-shell";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { StatsBar } from "@/components/game/stats-bar";
import { requireSession } from "@/lib/auth";
import { canOpen, isStaff } from "@/lib/roles";
import { loadGame } from "@/lib/server/game";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const [{ count: due }, { g, week }] = await Promise.all([
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId).lte("due_at", new Date().toISOString()),
    loadGame(s),
  ]);
  const nav: NavItem[] = [
    { href: "/home", label: "Learn", icon: "home" },
    { href: "/practice", label: "Practice", icon: "practice", badge: due ?? 0 },
    { href: "/leagues", label: "Leagues", icon: "leagues" },
    { href: "/vocabulary", label: "Words", icon: "words" },
    { href: "/profile", label: "Profile", icon: "account" },
  ];
  const staffHome = canOpen("studio", s.roles) ? "/studio" : canOpen("support", s.roles) ? "/support" : "/admin";
  const footerNav: NavItem[] = isStaff(s.roles) ? [{ href: staffHome, label: "スタッフ画面", icon: "switch" }] : [];
  return (
    <AppShell nav={nav} footerNav={footerNav} mobileTabs game top={<StatsBar g={g} week={week} />}>
      {children}
      <DevSwitchSlot userId={s.userId} />
    </AppShell>
  );
}
