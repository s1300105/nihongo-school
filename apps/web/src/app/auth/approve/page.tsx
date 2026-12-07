import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { pendingFor } from "@/lib/server/login-links";
import { createClient } from "@/lib/supabase/server";
import { ApproveForm } from "./approve-form";

export const dynamic = "force-dynamic";

/** After signing in from an email link: offer to sign in the browser that asked for the link too. */
export default async function ApprovePage({ searchParams }: { searchParams: Promise<{ id?: string; next?: string }> }) {
  const { id, next: rawNext } = await searchParams;
  const next = safeNext(rawNext ?? null);
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user?.email) redirect("/login");
  const pending = await pendingFor(data.user.email);
  if (!pending || pending.id !== id) redirect(next);
  const asked = new Date(pending.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });
  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <h1 className="text-2xl font-bold">You are signed in</h1>
      <p className="mt-3 text-sm text-stone-700">
        A sign-in link for your email was also requested from <strong>{pending.device ?? "another browser"}</strong> at {asked} (Japan time).
        If that was you, type the number shown on that screen to sign it in too.
      </p>
      <ApproveForm id={pending.id} next={next} />
    </main>
  );
}
