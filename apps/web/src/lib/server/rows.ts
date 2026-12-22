import "server-only";

/** The most rows Supabase answers with at once, whatever range is asked for (the project's "max rows"). */
export const MAX_ROWS = 1000;

/**
 * Every row of a list that can be longer than one answer (a student's items over two ranks are about 1,600), page
 * by page. The query must have a fixed order (`.order(…)` down to a unique row), or pages could repeat or skip rows.
 */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error?: unknown }>): Promise<{ data: T[] | null; error?: unknown }> {
  const out: T[] = [];
  for (let from = 0; ; from += MAX_ROWS) {
    const { data, error } = await page(from, from + MAX_ROWS - 1);
    if (error || !data) return { data: null, error };
    out.push(...data);
    if (data.length < MAX_ROWS) return { data: out };
  }
}
