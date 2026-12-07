import { redirect } from "next/navigation";
import { Shell } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { canOpen, isStaff } from "@/lib/roles";

const AREAS = [
  { area: "teach", href: "/teach", label: "授業" },
  { area: "studio", href: "/studio", label: "教材" },
  { area: "lead", href: "/lead", label: "品質" },
  { area: "support", href: "/support", label: "生徒・クラス" },
  { area: "admin", href: "/admin", label: "管理" },
];

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  if (!isStaff(s.roles)) redirect("/home");
  const nav = AREAS.filter((a) => canOpen(a.area, s.roles)).map(({ href, label }) => ({ href, label }));
  nav.push({ href: "/home", label: "生徒画面" });
  return (
    <div lang="ja">
      <Shell nav={nav}>{children}</Shell>
    </div>
  );
}
