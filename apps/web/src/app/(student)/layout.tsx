import { AppShell, type NavItem } from "@/components/app-shell";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { requireSession } from "@/lib/auth";
import { isStaff } from "@/lib/roles";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const { count: due } = await s.supabase
    .from("cards")
    .select("id", { count: "exact", head: true })
    .eq("student_id", s.userId)
    .lte("due_at", new Date().toISOString());
  const nav: NavItem[] = [
    { href: "/home", label: "Home", icon: "home" },
    { href: "/review", label: "Review", icon: "review", badge: due ?? 0 },
    { href: "/progress", label: "Progress", icon: "progress" },
    { href: "/account", label: "Account", icon: "account" },
  ];
  const footerNav: NavItem[] = isStaff(s.roles) ? [{ href: "/teach", label: "スタッフ画面", icon: "switch" }] : [];
  return (
    <AppShell nav={nav} footerNav={footerNav} mobileTabs>
      {children}
      <DevSwitchSlot userId={s.userId} />
    </AppShell>
  );
}
