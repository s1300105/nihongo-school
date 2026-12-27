/**
 * The short name of a town, a place or a lesson, the same everywhere: screens for admins, scripts, documents and
 * requests (docs/やり取りの決まり.md, 7 節). n5-2-1-2 is N5, town 2, place 1, the second lesson played there; n5-2-1 is
 * the place and n5-2 the town. The last number counts lessons in the order they are played, from 1, over all of a
 * place's squares. It is not the number a lesson is kept under (place_runs.lesson, /place/<id>?lesson=), where the
 * lesson that ends a place is always 3 (./order.ts): go through lessonCode and lessonOfCode to change one into the other.
 */
import { lessonOrder, MAX_PRACTICE } from "@/lib/lesson/order";

export const townCode = (rank: string, town: number) => `${rank.toLowerCase()}-${town}`;
export const placeCode = (rank: string, town: number, place: number) => `${townCode(rank, town)}-${place}`;

/** A lesson's code, from its place's and the number it is kept under; the place's own where it has no such lesson. */
export function lessonCode(place: string, lesson: number, practice = 0): string {
  const n = lessonOrder(practice).indexOf(lesson) + 1;
  return n ? `${place}-${n}` : place;
}

/** The code of a lesson a student played. One its place has no more (a place of ten lessons that has eight now) says
 * which it was then, in the order of that time. */
export function playedCode(place: string, lesson: number, practice = 0): string {
  if (lessonOrder(practice).includes(lesson)) return lessonCode(place, lesson, practice);
  const n = lessonOrder(MAX_PRACTICE).indexOf(lesson) + 1;
  return n ? `${place}（旧 ${n} 回目）` : place;
}

/** The number the `n`th lesson of a place is kept under; null where it has no such lesson. */
export const lessonOfCode = (n: number, practice = 0): number | null => lessonOrder(practice)[n - 1] ?? null;

export type Code = { rank: string; town: number; place?: number; n?: number };

/** Reads a code as people type it (N5-2-1-2, ｎ５－２－１－２); null for anything else. */
export function parseCode(text: string): Code | null {
  const m = /^(n[1-5])-([1-9]\d?)(?:-([1-9]\d?)(?:-([1-9]\d?))?)?$/.exec(text.normalize("NFKC").trim().toLowerCase().replace(/[‐‑–—−ー]/g, "-"));
  return m && { rank: m[1], town: Number(m[2]), ...(m[3] ? { place: Number(m[3]) } : {}), ...(m[4] ? { n: Number(m[4]) } : {}) };
}
