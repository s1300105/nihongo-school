import { Suspense } from "react";
import { DevSwitchSlot } from "@/components/dev-switch-slot";
import { requireSession } from "@/lib/auth";

/** Lessons, practice and talks fill the screen: no menus, just the game. */
export default async function PlayLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className="game washi min-h-dvh">
      {children}
      <Suspense><DevSwitchSlot userId={s.userId} /></Suspense>
    </div>
  );
}
