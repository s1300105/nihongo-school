import { Shell } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { isStaff } from "@/lib/roles";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const nav = [
    { href: "/home", label: "This week" },
    { href: "/review", label: "Review" },
    { href: "/progress", label: "Progress" },
    { href: "/account", label: "Account" },
  ];
  if (isStaff(s.roles)) nav.push({ href: "/teach", label: "スタッフ" });
  return <Shell nav={nav}>{children}</Shell>;
}
