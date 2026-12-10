"use client";

/**
 * Sounds and speech for the lesson player, made in the browser (no audio files): a bright chime for a right
 * answer, a soft low note for a wrong one, a fanfare at the end. Japanese is read aloud by the browser's
 * speech engine. Sound can be turned off (kept in localStorage).
 */
const KEY = "sound-off";
export const soundOn = () => typeof window !== "undefined" && localStorage.getItem(KEY) !== "1";
export const setSound = (on: boolean) => localStorage.setItem(KEY, on ? "0" : "1");

let ctx: AudioContext | null = null;
function audio() {
  if (typeof window === "undefined") return null;
  ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}

function tone(freq: number, start: number, length: number, type: OscillatorType = "sine", gain = 0.12) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + length);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + length + 0.05);
}

export function play(kind: "right" | "wrong" | "done" | "tap") {
  if (!soundOn()) return;
  try {
    if (kind === "right") {
      tone(784, 0, 0.12, "triangle");
      tone(1175, 0.09, 0.22, "triangle");
    } else if (kind === "wrong") {
      tone(220, 0, 0.25, "sine", 0.1);
      tone(196, 0.12, 0.3, "sine", 0.08);
    } else if (kind === "tap") {
      tone(660, 0, 0.05, "triangle", 0.05);
    } else {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.1));
    }
  } catch {
    // Sound is a nicety; never let it break the lesson.
  }
}

/** Reads Japanese aloud. Returns false when the browser cannot. */
export function speak(text: string, slow = false): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = slow ? 0.6 : 0.95;
  const voice = synth.getVoices().find((v) => v.lang.startsWith("ja"));
  if (voice) u.voice = voice;
  synth.speak(u);
  return true;
}
