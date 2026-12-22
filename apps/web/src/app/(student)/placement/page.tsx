import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { inNativeAppRequest } from "@/lib/server/native";
import { PlacementForm } from "./placement-form";

const LEVELS: Record<string, { name: string; about: string }> = {
  n5: { name: "N5", about: "You start at the very beginning, at Kappa's Pond." },
  n4: { name: "N4", about: "You know the basics, so you start one region further on. N5's towns are open too." },
  n3: { name: "N3", about: "N3's towns are still being made, so you start in N4's. N5's towns are open too." },
};

export default async function Placement({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  if (done && Object.hasOwn(LEVELS, done)) {
    const s = await requireSession();
    const [native, { data: student }] = await Promise.all([
      inNativeAppRequest(),
      s.supabase.from("students").select("status").eq("id", s.userId).single(),
    ]);
    const canLearn = native || student?.status === "trial" || student?.status === "active";
    return (
      <div className="flex flex-col items-center gap-5 py-8 text-center">
        <Mascot action="joy" once size={170} />
        <div>
          <p className="text-xs font-extrabold tracking-[0.14em] text-kappa-strong uppercase">Your level</p>
          <h1 className="mt-1 text-4xl font-black">{LEVELS[done].name}</h1>
          <p className="mx-auto mt-3 max-w-xs font-bold text-stone-500">{LEVELS[done].about}</p>
        </div>
        {/* The iOS app sells nothing outside Apple's in-app purchase (App Review 3.1.1). */}
        {canLearn ? (
          <Link href="/home" className={btn.green}>
            Start learning <ArrowRight className="size-5" aria-hidden />
          </Link>
        ) : null}
        {native ? null : (
          <Link href="/account" className={canLearn ? btn.ghost : btn.green}>
            Choose a plan
          </Link>
        )}
      </div>
    );
  }
  return (
    <>
      <h1 className="sr-only">Level check</h1>
      <PlacementForm />
    </>
  );
}
