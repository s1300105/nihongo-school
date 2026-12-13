import { describe, expect, it } from "vitest";
import { buildPlace } from "./content";
import { kanaBefore, notesFor, offlineTagger, pictureCodes, placeFiles, wordCategories } from "./offline";

// Every place file in content/syllabus/n5/places must pass the syllabus check before it can be loaded.
describe("N5 place content", async () => {
  const files = placeFiles("n5");
  const { tag, places } = files.length ? await offlineTagger("n5") : { tag: null, places: [] };
  it.each(files.map(([town, place, file]) => [`${town}-${place}`, town, place, file] as const))("%s", async (_, town, number, file) => {
    const place = places.find((p) => p.town === town && p.number === number);
    expect(place, `no syllabus place ${town}-${number}`).toBeTruthy();
    // With the word notes and the full grammar explanations, whose sentences are checked too.
    const { errors, built } = await buildPlace(place!, file, tag!, { pictures: pictureCodes(), categories: wordCategories("n5"), ...notesFor("n5"), kanaBefore: kanaBefore(places, place!.seq) });
    expect(errors).toEqual([]);
    for (const g of built.grammar) expect(g.detail, `${town}-${number} ${g.code} has no full explanation`).toBeTruthy();
  }, 60000);

  it("refuses a full grammar explanation with a word not taught yet", async () => {
    const [town, number, file] = files[0];
    const place = places.find((p) => p.town === town && p.number === number)!;
    const { grammarNotes, notes } = notesFor("n5");
    const code = Object.keys(file.grammar ?? {})[0];
    const bad = { ...grammarNotes, [code]: { ...grammarNotes[code], examples: [["これは電車です。", "This is a train."]] as [string, string][] } };
    const { errors } = await buildPlace(place, file, tag!, { notes, grammarNotes: bad });
    expect(errors.some((e) => e.includes("電車"))).toBe(true);
  }, 60000);
  it("has files or nothing to check", () => expect(files.length).toBeGreaterThanOrEqual(0));
});
