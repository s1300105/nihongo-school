import type { Recognizer } from "@/lib/listen";
import { nativePlugin } from "@/lib/native";

// How long to wait after the last word before taking the answer, and the most a turn may last.
// (a learner stops to think in the middle of a sentence: 1.2 seconds cut them short. The screens give up at 10 seconds.)
const QUIET_MS = 2000;
const MAX_MS = 9500;

/**
 * Speech recognition through iOS's own recognizer (SFSpeechRecognizer) in the iOS app, where the
 * web's webkitSpeechRecognition may not work inside the app's web view. Same shape as the browser's
 * recognizer, so the lesson and call screens use either one.
 * iOS gives running guesses; the answer is the last guess once the student has been quiet a moment.
 */
export class NativeRecognizer implements Recognizer {
  lang = "ja-JP";
  interimResults = false;
  maxAlternatives = 5;
  onaudiostart: Recognizer["onaudiostart"] = null;
  onresult: Recognizer["onresult"] = null;
  onerror: Recognizer["onerror"] = null;
  onend: Recognizer["onend"] = null;
  private matches: string[] = [];
  private quiet: ReturnType<typeof setTimeout> | null = null;
  private limit: ReturnType<typeof setTimeout> | null = null;
  private done = false;

  start() {
    void this.run();
  }

  abort() {
    this.finish(false);
  }

  private async run() {
    const sr = nativePlugin("SpeechRecognition");
    if (!sr) return this.fail("not-allowed");
    try {
      const perm = await sr.requestPermissions();
      if (perm.speechRecognition !== "granted") return this.fail("not-allowed");
      await sr.removeAllListeners();
      await sr.addListener("partialResults", ({ matches }) => {
        if (this.done || !matches?.length) return;
        this.matches = matches;
        if (this.quiet) clearTimeout(this.quiet);
        this.quiet = setTimeout(() => this.finish(true), QUIET_MS);
      });
      await sr.start({ language: this.lang, maxResults: this.maxAlternatives, partialResults: true, popup: false });
      if (this.done) return void sr.stop().catch(() => {}); // (given up while the microphone opened)
      this.limit = setTimeout(() => this.finish(true), MAX_MS);
      this.onaudiostart?.(); // (only now is the student heard)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.fail(/denied|permission|microphone/i.test(msg) ? "not-allowed" : "network");
    }
  }

  private fail(error: string) {
    if (this.done) return;
    this.onerror?.({ error });
    this.finish(false);
  }

  private finish(deliver: boolean) {
    if (this.done) return;
    this.done = true;
    if (this.quiet) clearTimeout(this.quiet);
    if (this.limit) clearTimeout(this.limit);
    const sr = nativePlugin("SpeechRecognition");
    void sr?.stop().catch(() => {});
    void sr?.removeAllListeners().catch(() => {});
    if (deliver) {
      if (this.matches.length) this.onresult?.({ results: [this.matches.map((transcript) => ({ transcript }))] });
      else this.onerror?.({ error: "no-speech" });
    }
    this.onend?.();
  }
}
