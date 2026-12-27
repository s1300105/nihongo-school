/** The search of the list of names (/admin/names), apart from the list so that the page sends no more code than this. */
import type { NameGroup } from "@/lib/admin-names";

/** The groups with the names that hold every word asked for (full width and capitals make no difference); empty groups left out. */
export function findNames(groups: readonly NameGroup[], q: string): NameGroup[] {
  const flat = (s: string) => s.normalize("NFKC").toLowerCase();
  const words = flat(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [...groups];
  return groups.flatMap((g) => {
    const names = g.names.filter((n) => {
      const text = flat([n.name, n.what, n.was, n.code, n.example].filter(Boolean).join("\n"));
      return words.every((w) => text.includes(w));
    });
    return names.length ? [{ ...g, names }] : [];
  });
}
