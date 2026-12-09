import { redirect } from "next/navigation";
import { AppShell, type NavItem } from "@/components/app-shell";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { requireSession } from "@/lib/auth";
import { canOpen, isStaff } from "@/lib/roles";

const AREAS: (NavItem & { area: string })[] = [
  { area: "teach", href: "/teach", label: "授業", icon: "teach" },
  { area: "studio", href: "/studio", label: "教材", icon: "studio" },
  { area: "studio", href: "/studio/curriculum", label: "カリキュラム", icon: "roadmap" },
  { area: "studio", href: "/studio/ranks", label: "ランク", icon: "ranks" },
  { area: "studio", href: "/studio/levels", label: "レベル調査", icon: "levels" },
  { area: "lead", href: "/lead", label: "品質", icon: "lead" },
  { area: "support", href: "/support", label: "生徒・クラス", icon: "support" },
  { area: "admin", href: "/admin", label: "管理", icon: "admin" },
];

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  if (!isStaff(s.roles)) redirect("/home");
  const nav = AREAS.filter((a) => canOpen(a.area, s.roles)).map(({ area: _, ...n }) => n);
  return (
    <div lang="ja">
      <AppShell nav={nav} footerNav={[{ href: "/home", label: "生徒画面", icon: "switch" }]} subtitle="スタッフ" signOutLabel="ログアウト">
        {children}
        <DevSwitchSlot userId={s.userId} />
      </AppShell>
    </div>
  );
}
