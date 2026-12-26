import { Flame, Shield, Zap } from "lucide-react";
import Link from "next/link";
import { preload } from "react-dom";
import { JourneyMap } from "@/components/journey/map";
import { btn, Ring, Tile } from "@/components/game/ui";
import { Mascot, MascotSays } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { tierOf } from "@/lib/game";
import { BUILT_RANKS, currentPlace, placeStops, reachedTown, townOfMap, TOWNS, walkingRank } from "@/lib/journey";
import { introductionOf } from "@/lib/friends";
import { loadGame } from "@/lib/server/game";
import { isAdmin } from "@/lib/roles";
import { openAllFor } from "@/lib/server/path";
import { startFromZero } from "../placement/actions";
import { Submit } from "../placement/submit";
import { finishMeet } from "@/app/(play)/meet/[id]/actions";
import { listCalls, loadCall, pendingMeet } from "@/lib/server/calls";
import { loadPlaceProgress } from "@/lib/server/places";
import { must } from "@/lib/server/rows";
import type { YokaiId } from "@/lib/mascot";

type LeagueRow = { tier: number; place: number; name: string; xp: number; is_me: boolean };

export default async function Home({ searchParams }: { searchParams: Promise<{ town?: string; arrive?: string; meet?: string; journey?: string }> }) {
  const { town: townParam, arrive, meet: meetParam, journey } = await searchParams;
  const s = await requireSession();
  // (all at once: a student without a level yet, for whom only the first is needed, comes here once)
  const [{ data: student }, { g }, { data: league }, all, { data: gates }, meets] = await Promise.all([
    must(s.supabase.from("students").select("level").eq("id", s.userId).single()),
    loadGame(s),
    s.supabase.rpc("my_league"),
    loadPlaceProgress(s, BUILT_RANKS),
    // the gates passed, for the journey's overview
    must(s.supabase.from("gate_runs").select("rank").eq("student_id", s.userId).eq("passed", true)),
    listCalls(s, "meet"),
  ]);
  // An admin needs no placement: without a level of their own they see N5's journey, every place open.
  const openAll = openAllFor(s);
  const level = student?.level ?? (openAll ? "n5" : null);
  if (!level) {
    return (
      <div className="flex flex-col items-center gap-6 py-10 text-center">
        <Mascot action="wave" once size={190} />
        <div>
          <h1 className="text-3xl font-black">Are you new to Japanese?</h1>
          <p className="mt-2 font-bold text-stone-500">Your journey starts where it suits you.</p>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <form action={startFromZero}>
            <Submit className={`${btn.green} w-full`}>
              Yes, start from the beginning
            </Submit>
          </form>
          <Link href="/placement" className={`${btn.white} w-full`}>
            I know some: find my level
          </Link>
          <p className="text-sm font-bold text-stone-500">Up to 15 short questions, about 3 minutes.</p>
        </div>
      </div>
    );
  }

  const board = (league ?? []) as LeagueRow[];
  const me = board.find((r) => r.is_me);
  const tier = tierOf(g.league_tier);
  const goalMet = g.today_xp >= g.daily_goal;

  // The journey through the regions' towns, each a 3D map whose places hold three lessons each (docs/世界観.md,
  // docs/ゲームと学び方.md). A student walks their rank's region once its lessons are in (lib/journey.ts walkingRank).
  // The town shown is the one where the student is now, or one picked from the region's map: a town reached, any
  // town of a region behind, or any for an admin. Students unlock the next place, and the next town, by finishing
  // what comes before; an admin can go anywhere at once (to check everything).
  const open = BUILT_RANKS.filter((r) => all.some((p) => p.rank === r && p.hasContent));
  const walking = walkingRank(level, open);
  const progressOf = (r: string) => all.filter((p) => p.rank === r);
  const reachedIn = (r: (typeof BUILT_RANKS)[number]) => {
    const towns = TOWNS[r];
    // (once every place is done, the last town: its way out is the region's gate)
    return towns.find((t) => t.number === reachedTown(progressOf(r))) ?? towns[0];
  };
  const pickedTown = townParam ? townOfMap(townParam) : undefined;
  const behind = (r: string) => BUILT_RANKS.indexOf(r as never) < BUILT_RANKS.indexOf(walking);
  const picked =
    pickedTown && (openAll || behind(pickedTown.rank) || (pickedTown.rank === walking && pickedTown.number <= reachedIn(walking).number))
      ? pickedTown
      : undefined;
  const town = picked ?? reachedIn(walking);
  const rank = town.rank;
  // (the map asks for its description first of all: it comes along with the page, not after the page's scripts)
  preload(`/world/${town.map}/region.json`, { as: "fetch", crossOrigin: "anonymous" });
  const towns = TOWNS[rank];
  const progress = progressOf(rank);
  const nowPlace = currentPlace(progress);
  const stops = placeStops(
    progress.filter((p) => p.town === town.number),
    nowPlace,
    { openAll, codes: isAdmin(s.roles) },
  );
  // A yokai waiting on the road in this town (a place done, its meeting not had yet): the next walk stops for it.
  // An admin can try it with ?meet=1.
  const waiting = pendingMeet(
    meets,
    progress.filter((p) => p.town === town.number).map((p) => p.id),
    { any: openAll && meetParam === "1" },
  );
  // The town's yokai is introduced before its first lesson (an admin: in any town, to check it); the map shows it once.
  const fresh = !all.some((p) => p.rank === "n5" && p.done.length);
  const begun = progress.some((p) => p.town === town.number && p.done.length);
  const intro = openAll || !begun ? introductionOf(rank, town.number, fresh) : null;
  const talk = waiting ? await loadCall(s, waiting.placeId, "meet", { open: true }) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="w-full min-w-0 space-y-6 flat:space-y-2">
        <div className="flex items-center gap-3">
          <p className={`text-xs font-extrabold tracking-wider uppercase ${rank === "n4" ? "text-[#2f8fc4]" : "text-[#b83b66]"}`}>{rank.toUpperCase()} · Town {town.number} of {towns.length}</p>
          <h1 className="text-xl font-black">{town.name}</h1>
        </div>
        <JourneyMap
          key={town.map}
          region={town.map!}
          stops={stops}
          exitOpen={openAll || stops.every((x) => x.state === "done")}
          openAll={openAll}
          linkBase="/home?town="
          openRanks={open}
          walkingRank={walking}
          walkingAt={reachedIn(walking).number}
          passed={[...new Set((gates ?? []).map((x) => x.rank))]}
          arrive={arrive === "1"}
          showJourney={journey === "1"}
          intro={intro}
          meet={
            waiting && talk
              ? { who: waiting.from as YokaiId, call: talk.call, href: `/meet/${waiting.placeId}`, gate: talk.gate, glossary: talk.glossary, finish: finishMeet.bind(null, waiting.placeId) }
              : null
          }
        />
      </div>

      <aside className="hidden space-y-4 lg:block">
        <Tile className="flex items-center gap-4">
          <Ring value={g.today_xp} max={g.daily_goal} size={64}>
            <Zap className="size-6 text-xp" fill="currentColor" aria-hidden />
          </Ring>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">Daily goal</p>
            <p className="text-xl font-black">
              {g.today_xp}
              <span className="text-stone-400">/{g.daily_goal} XP</span>
            </p>
            {goalMet ? <p className="text-sm font-bold text-kappa-strong">Done for today!</p> : null}
          </div>
        </Tile>

        <Tile>
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-extrabold">
              <span className={`size-6 rounded-lg bg-gradient-to-br ${tier.color}`} aria-hidden /> {tier.name} league
            </p>
            <Link href="/leagues" className="text-sm font-extrabold text-sky uppercase">
              View
            </Link>
          </div>
          {board.length ? (
            <ol className="mt-3 space-y-1.5">
              {board.slice(0, 3).map((r) => (
                <li key={r.place} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-bold ${r.is_me ? "bg-kappa-soft text-kappa-strong" : ""}`}>
                  <span className="w-4 text-stone-400">{r.place}</span>
                  <span className="flex-1 truncate">{r.name}</span>
                  <span className="text-stone-500">{r.xp} XP</span>
                </li>
              ))}
              {me && me.place > 3 ? (
                <li className="flex items-center gap-3 rounded-xl bg-kappa-soft px-2 py-1.5 text-sm font-bold text-kappa-strong">
                  <span className="w-4">{me.place}</span>
                  <span className="flex-1 truncate">{me.name}</span>
                  <span>{me.xp} XP</span>
                </li>
              ) : null}
            </ol>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm font-bold text-stone-500">
              <Shield className="size-4" aria-hidden /> Earn XP to join this week&apos;s league.
            </p>
          )}
        </Tile>

        <Tile className="flex items-center gap-3">
          <Mascot character="chochin" action={g.practiced_today ? "fun" : "sleep"} size={76} />
          <div>
            <p className="flex items-center gap-1.5 text-lg font-black text-flame">
              <Flame className="size-5" fill={g.practiced_today ? "currentColor" : "none"} aria-hidden /> {g.streak} day streak
            </p>
            <p className="text-sm font-bold text-stone-500">{g.practiced_today ? "See you tomorrow!" : "One lesson keeps it going."}</p>
          </div>
        </Tile>
      </aside>
    </div>
  );
}
