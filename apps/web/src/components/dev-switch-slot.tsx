import { devAccounts, devSwitchOn } from "@/lib/server/dev-switch";
import { inNativeAppRequest } from "@/lib/server/native";
import { DevSwitch } from "./dev-switch";

/** The development account switcher, only when DEV_SWITCH=1, and never in the iOS app. */
export async function DevSwitchSlot({ userId }: { userId: string }) {
  if (!devSwitchOn() || (await inNativeAppRequest())) return null;
  return <DevSwitch accounts={await devAccounts()} userId={userId} />;
}
