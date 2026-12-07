/** A same-site path to go to after sign-in; anything else falls back to /home. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";
}
