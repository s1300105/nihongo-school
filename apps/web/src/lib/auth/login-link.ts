/** Helpers for signing in on one device from an email link opened on another. */

export const LINK_COOKIE = "nls_link";
export const LINK_TTL_SECONDS = 15 * 60;
export const MAX_ATTEMPTS = 5;

/** Two digits the asking device shows and the phone types in (10-99, so it never starts with 0). */
export function newCode(random: () => number = Math.random): string {
  return String(10 + Math.floor(random() * 90));
}

/** "id.secret" from the cookie, or null. */
export function parseLinkCookie(value: string | undefined): { id: string; secret: string } | null {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,})$/.exec(value ?? "");
  return m ? { id: m[1], secret: m[2] } : null;
}

/** A short, human description of a browser ("Chrome on Windows") from its user agent. */
export function describeDevice(ua: string | null): string {
  if (!ua) return "Unknown browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone/iPad"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : "another device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "a browser";
  return `${browser} on ${os}`;
}

export const sameEmail = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
