import "server-only";

/** The most rows Supabase answers with at once, whatever range is asked for (the project's "max rows"). */
export const MAX_ROWS = 1000;

/**
 * A read that a page cannot do without: when it fails, so does the page (app/error.tsx, with a button to try again).
 * Taken for empty, it would show a student their journey as not begun. No row where one was asked for is no failure.
 */
export async function must<R extends { error?: unknown }>(query: PromiseLike<R>): Promise<R> {
  const out = await query;
  const e = out.error as { code?: string; message?: string } | null | undefined;
  if (e && e.code !== NO_ROW) throw new Error(`the database could not be read: ${e.message ?? e.code ?? e}`);
  return out;
}
const NO_ROW = "PGRST116";

/**
 * Every row of a list that can be longer than one answer (a student's items over two ranks are about 1,600), page
 * by page (`must`: a page that fails is an error). The query must have a fixed order (`.order(…)` down to a unique
 * row), or pages could repeat or skip rows.
 */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error?: unknown }>): Promise<{ data: T[] }> {
  const out: T[] = [];
  for (let from = 0; ; from += MAX_ROWS) {
    const { data } = await must(page(from, from + MAX_ROWS - 1));
    if (!data) return { data: out };
    out.push(...data);
    if (data.length < MAX_ROWS) return { data: out };
  }
}
