import { beforeAll, describe, expect, it } from "vitest";
import type { PlaceData } from "@/lib/lesson/place";
import { buildPlace } from "./content";
import { glossaryOf, notTaughtYet } from "./gloss";
import { notesFor, offlineTagger, placeFiles } from "./offline";

// The wardrobe street (n5 town 6), built as the database stores it: コート at 6-1, 着る at 6-5.
let town: PlaceData[] = [];
beforeAll(async () => {
  const { tag, places } = await offlineTagger("n5");
  for (const [t, n, f] of placeFiles("n5").filter(([t]) => t === 6)) {
    const p = places.find((x) => x.town === t && x.number === n)!;
    town.push({ seq: p.seq, content: (await buildPlace(p, f, tag, { notes: notesFor("n5").notes })).built });
  }
  town = town.sort((a, b) => a.seq - b.seq);
}, 60000);

describe("what a word's card names besides the word (docs/依頼/app/2026-12-24_contentからapp_カードの関連語は習ってから出す.md)", () => {
  const links = (later: ReadonlySet<string> | undefined, label: string) => {
    const e = glossaryOf(town, "n5", new Map(), undefined, later).find((x) => x.label === label)!;
    return [...(e.related ?? []), ...(e.opposite ?? [])];
  };
  it("leaves out words taught later, and has them once they are taught or met", () => {
    const [first] = town;
    const code = (label: string) => town.flatMap((p) => p.content.words).find((w) => w.label === label)!.code;
    expect(links(undefined, "コート")).toContain("着る");
    const at = notTaughtYet(town, (_, seq) => seq <= first.seq);
    expect(at.has("着る")).toBe(true);
    expect(at.has("コート")).toBe(false);
    expect(links(at, "コート")).not.toContain("着る");
    expect(links(at, "スカート")).not.toContain("履く");
    // met already (a lesson played again), or everything taught
    expect(links(notTaughtYet(town, (w, seq) => seq <= first.seq || w.code === code("着る")), "コート")).toContain("着る");
    expect(links(notTaughtYet(town, () => true), "コート")).toContain("着る");
  });
});
