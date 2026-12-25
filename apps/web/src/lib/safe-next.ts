/** A same-site path to go to after sign-in; anything else falls back to /home. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";
}

/** What an address may keep of its query when a signed-out student is sent to sign in and back: which lesson, which
 * rank, which result, which town. Never what would start something new by itself (the gate's `start`). */
const KEPT: [path: RegExp, name: string, value: RegExp][] = [
  [/^\/place\/[^/]+$/, "lesson", /^\d{1,2}$/],
  [/^\/practice\/review$/, "rank", /^n[1-5]$/],
  [/^\/gate\/[^/]+$/, "run", /^[0-9a-f-]{36}$/],
  [/^\/home$/, "town", /^[a-z0-9-]{1,40}$/],
];

/** The address to come back to after signing in. */
export function comeBackTo(path: string, query: URLSearchParams): string {
  const kept = new URLSearchParams();
  for (const [at, name, value] of KEPT) {
    const v = query.get(name);
    if (v && at.test(path) && value.test(v)) kept.set(name, v);
  }
  return kept.size ? `${path}?${kept}` : path;
}
