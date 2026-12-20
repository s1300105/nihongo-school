/**
 * The iOS app (apps/ios) opens this site inside a Capacitor shell. There, window.Capacitor is set and
 * the native plugins listed in apps/ios/package.json can be called. On the web none of this exists,
 * so every helper here falls back to doing nothing (or to the browser's own way).
 * No @capacitor package is imported: the shell injects the bridge into the page.
 */

type Listener = { remove(): Promise<void> };
// addListener: the native bridge returns the handle directly, @capacitor/core returns a promise of it.
type Plugins = {
  Haptics?: { notification(o: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void>; impact(o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void> };
  LocalNotifications?: {
    requestPermissions(): Promise<{ display: string }>;
    schedule(o: { notifications: { id: number; title: string; body: string; schedule: { on: { hour: number; minute: number }; allowWhileIdle?: boolean } }[] }): Promise<unknown>;
    cancel(o: { notifications: { id: number }[] }): Promise<void>;
  };
  Browser?: { open(o: { url: string; presentationStyle?: "fullscreen" | "popover" }): Promise<void>; close(): Promise<void> };
  App?: { addListener(event: "appUrlOpen", fn: (e: { url: string }) => void): Listener | Promise<Listener> };
  SpeechRecognition?: {
    available(): Promise<{ available: boolean }>;
    requestPermissions(): Promise<{ speechRecognition: string }>;
    start(o: { language: string; maxResults: number; partialResults: boolean; popup: boolean }): Promise<unknown>;
    stop(): Promise<void>;
    addListener(event: "partialResults", fn: (d: { matches: string[] }) => void): Listener | Promise<Listener>;
    removeAllListeners(): Promise<void>;
  };
};
type CapacitorGlobal = { isNativePlatform(): boolean; getPlatform(): string; Plugins: Plugins };

function capacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return c?.isNativePlatform?.() ? c : null;
}

/** True inside the iOS app. */
export const inNativeApp = () => capacitor() !== null;

export const nativePlugin = <K extends keyof Plugins>(name: K): Plugins[K] | undefined => capacitor()?.Plugins[name];

/** The URL scheme the iOS app answers to (apps/ios/ios/App/App/Info.plist, CFBundleURLSchemes). */
export const APP_SCHEME = "nihongoschool";

/** A small tap on the phone for a right or wrong answer (iOS app only). */
export function buzz(kind: "right" | "wrong") {
  void nativePlugin("Haptics")
    ?.notification({ type: kind === "right" ? "SUCCESS" : "ERROR" })
    .catch(() => {});
}
