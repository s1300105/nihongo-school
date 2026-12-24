/** Word card entries from place content (pure: used by the lesson pages and by the content audit). */
import { formsNotYet, type GlossEntry } from "@/lib/glossary";
import type { PlaceData } from "@/lib/lesson/place";
import type { BuiltPlace } from "./content";

/** The words of a rank (its whole content) that are not taught yet, as cards name them; `taught`: by this item's place
 * and lesson, or met already. */
export function notTaughtYet(content: readonly PlaceData[], taught: (w: BuiltPlace["words"][number], seq: number) => boolean): Set<string> {
  const later = new Set<string>();
  const known = new Set<string>();
  for (const p of content) for (const w of p.content.words ?? []) (taught(w, p.seq) ? known : later).add(w.label);
  for (const label of known) later.delete(label);
  return later;
}

/** Glossary entries for the words of some places (newest place wins for a word taught twice).
 * `grammar`: the grammar taught by now, where a card should leave off forms not taught yet (a place's lesson).
 * `later`: words not taught yet (notTaughtYet), which a card leaves out of its opposites and "See also". */
export function glossaryOf(places: PlaceData[], rank: string, seen: Map<string, number>, grammar?: Set<string>, later?: ReadonlySet<string>): GlossEntry[] {
  const out = new Map<string, GlossEntry>();
  for (const p of [...places].sort((a, b) => a.seq - b.seq))
    for (const w of p.content.words ?? [])
      out.set(w.code, {
        code: w.code,
        label: w.label,
        reading: w.reading,
        meaning: w.meaning,
        ...(w.picture ? { picture: w.picture } : {}),
        ...(w.ja ? { example: { ja: w.ja, en: w.en } } : {}),
        level: rank.toUpperCase(),
        ...(seen.get(w.code) ? { seen: seen.get(w.code) } : {}),
        ...noteFields(later?.size ? { ...w, opposite: w.opposite?.filter((o) => !later.has(o)), related: w.related?.filter((o) => !later.has(o)) } : w),
        ...(w.forms?.length || out.get(w.code)?.forms?.length ? { forms: [...new Set([...(out.get(w.code)?.forms ?? []), ...(w.forms ?? [])])] } : {}),
      });
  if (grammar)
    for (const e of out.values()) {
      const hide = formsNotYet(e, grammar);
      if (hide.length) e.formsNotYet = hide;
    }
  return [...out.values()];
}

/** The explaining parts of a word for its card. */
export function noteFields(w: BuiltPlace["words"][number]): Partial<GlossEntry> {
  return {
    ...(w.pos ? { pos: w.pos } : {}),
    ...(w.note ? { note: w.note } : {}),
    ...(w.opposite?.length ? { opposite: w.opposite } : {}),
    ...(w.related?.length ? { related: w.related } : {}),
    ...(w.group ? { group: w.group } : {}),
    ...(w.more?.length ? { more: w.more } : {}),
  };
}
