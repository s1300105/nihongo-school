import { devAccounts, devSwitchOn } from "@/lib/server/dev-switch";
import { DevSwitch } from "./dev-switch";

/** The development account switcher, only when DEV_SWITCH=1. */
export async function DevSwitchSlot({ userId }: { userId: string }) {
  if (!devSwitchOn()) return null;
  return <DevSwitch accounts={await devAccounts()} userId={userId} />;
}
