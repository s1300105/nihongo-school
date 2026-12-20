import "server-only";
import { headers } from "next/headers";
import { isNativeUserAgent } from "@/lib/native-ua";

/**
 * True when the page is being drawn for the iOS app. Used to leave out what App Review does not
 * allow inside an app: buying through Paddle (guideline 3.1.1), the development switcher, and Google
 * sign-in while Sign in with Apple is not set up (guideline 4.8).
 */
export async function inNativeAppRequest(): Promise<boolean> {
  return isNativeUserAgent((await headers()).get("user-agent"));
}
