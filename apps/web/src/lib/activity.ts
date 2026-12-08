/** Review activity by day, for the progress page. Pure. */
/** The day `n` days after `day` (YYYY-MM-DD). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type Day = { day: string; count: number; future: boolean };

/** Weeks (Mon–Sun) ending with the current one, oldest first, each with the cards reviewed per day. */
export function activityWeeks(counts: Map<string, number>, today: string, currentWeek: string, weeks: number): Day[][] {
  return Array.from({ length: weeks }, (_, w) => {
    const monday = addDays(currentWeek, -7 * (weeks - 1 - w));
    return Array.from({ length: 7 }, (_, d) => {
      const day = addDays(monday, d);
      return { day, count: counts.get(day) ?? 0, future: day > today };
    });
  });
}

/** Days in a row with at least one review, ending today (or yesterday, if today has none yet). */
export function streak(counts: Map<string, number>, today: string): number {
  let day = (counts.get(today) ?? 0) > 0 ? today : addDays(today, -1);
  let n = 0;
  while ((counts.get(day) ?? 0) > 0) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Four steps of darkness for a day's count (0 = none). */
export function level(count: number): 0 | 1 | 2 | 3 | 4 {
  return count === 0 ? 0 : count < 5 ? 1 : count < 10 ? 2 : count < 20 ? 3 : 4;
}
