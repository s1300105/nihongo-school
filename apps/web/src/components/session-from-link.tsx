"use client";

import { useEffect } from "react";

/**
 * If Supabase sends an email-link sign-in back to a page other than /auth/callback (it falls back to
 * the site's top page when it does not accept the requested return address), the session is in the
 * URL fragment of that page. Hand it to /auth/finish so the sign-in still completes.
 */
export function SessionFromLink() {
  useEffect(() => {
    const { hash, pathname } = window.location;
    if (pathname === "/auth/finish") return;
    if (/[#&](access_token|error_code)=/.test(hash)) window.location.replace(`/auth/finish?next=%2Fhome${hash}`);
  }, []);
  return null;
}
