"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { devSignIn } from "@/lib/server/dev-switch";

/** Development only: sign in as the account and go to the page. */
export async function switchTo(userId: string, next: string) {
  await devSignIn(userId);
  redirect(safeNext(next));
}
