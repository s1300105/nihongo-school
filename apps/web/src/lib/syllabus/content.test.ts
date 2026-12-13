import { describe, expect, it } from "vitest";
import { buildPlace } from "./content";
import { offlineTagger, pictureCodes, placeFiles } from "./offline";

// Every place file in content/syllabus/n5/places must pass the syllabus check before it can be loaded.
describe("N5 place content", async () => {
  const files = placeFiles("n5");
  const { tag, places } = files.length ? await offlineTagger("n5") : { tag: null, places: [] };
  it.each(files.map(([town, place, file]) => [`${town}-${place}`, town, place, file] as const))("%s", async (_, town, number, file) => {
    const place = places.find((p) => p.town === town && p.number === number);
    expect(place, `no syllabus place ${town}-${number}`).toBeTruthy();
    const { errors } = await buildPlace(place!, file, tag!, { pictures: pictureCodes() });
    expect(errors).toEqual([]);
  }, 60000);
  it("has files or nothing to check", () => expect(files.length).toBeGreaterThanOrEqual(0));
});
