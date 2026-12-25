import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { isNativeUserAgent } from "@/lib/native-ua";
import { comeBackTo } from "@/lib/safe-next";

const PUBLIC = ["/", "/login", "/auth", "/api/auth", "/api/webhooks", "/legal", "/manifest.webmanifest"];
// Development only: no sign-in form; /dev offers the accounts instead (see lib/server/dev-switch.ts).
const DEV_SWITCH = process.env.DEV_SWITCH === "1";

/** Refreshes the Supabase session cookie on every request and sends signed-out visitors to /login. */
export async function proxy(request: NextRequest) {
  // The iOS app never shows the development switcher (App Review signs in like a real student).
  const devSwitch = DEV_SWITCH && !isNativeUserAgent(request.headers.get("user-agent"));
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (devSwitch && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dev";
    return NextResponse.redirect(url);
  }
  const isPublic = PUBLIC.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/"))) || (devSwitch && path === "/dev");
  if (!data?.claims && !isPublic) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "not signed in" }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = devSwitch ? "/dev" : "/login";
    url.search = "";
    url.searchParams.set("next", comeBackTo(path, request.nextUrl.searchParams));
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|riv|wasm|glb|mp4|webm)$).*)"],
};
