/**
 * Evens out how loud the recordings are (used by scripts/speech.ts and scripts/speech-levels.ts, not by the app).
 *
 * Azure's voices differ: as they come, Keita is about 3 dB quieter than Nanami, and the kappa (Aoi) about 5 dB. A
 * recording far from TARGET is turned up or down in the MP3 itself, by the "global gain" each frame carries, in steps
 * of 1.5 dB. The sound is not encoded again, so nothing is lost and the opposite steps give back the same file.
 */

export const RATE = 24000;
/** Where the recordings should be, in dBFS: near the middle of Nanami's, which most lines are read by. */
export const TARGET = -16;
/** One step of an MP3 frame's global gain. */
export const STEP_DB = 20 * Math.log10(2 ** 0.25);
const PEAK_MAX = -1;
const FRAME = RATE / 50;

const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -120);

/**
 * loud: the RMS (dBFS) of the parts that are speech, 20 ms frames within 30 dB of the loudest one, so a pause inside a
 * line does not make it look quiet. lead, tail: the silence around it, and length: from first sound to last, in seconds.
 */
export function measure(pcm: Int16Array) {
  const frames: number[] = [];
  let peak = 0;
  for (let i = 0; i < pcm.length; i += FRAME) {
    let sum = 0;
    const end = Math.min(i + FRAME, pcm.length);
    for (let j = i; j < end; j++) {
      const v = pcm[j] / 32768;
      sum += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    frames.push(sum / (end - i));
  }
  const gate = Math.max(...frames) / 1000;
  const on = frames.map((f) => f > 0 && f >= gate);
  const speech = frames.filter((_, i) => on[i]);
  return {
    loud: db(Math.sqrt(speech.reduce((a, b) => a + b, 0) / Math.max(1, speech.length))),
    peak: db(peak),
    lead: Math.max(0, on.indexOf(true)) / 50,
    tail: (on.length - 1 - on.lastIndexOf(true)) / 50,
    length: speech.length ? (on.lastIndexOf(true) - on.indexOf(true) + 1) / 50 : 0,
  };
}

/** How many steps to turn a recording up (or down, below 0): none when it is near enough, never into clipping. */
export function stepsFor({ loud, peak }: { loud: number; peak: number }): number {
  const off = TARGET - loud;
  if (loud <= -100 || Math.abs(off) < STEP_DB) return 0;
  let steps = Math.round(off / STEP_DB);
  while (steps > 0 && peak + steps * STEP_DB > PEAK_MAX) steps--;
  return steps;
}

// MPEG-2 Layer III (what 24 kHz is), kbit/s by the header's index
const BITRATE = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
/** After the 4-byte header: main_data_begin 8, private 1, part2_3_length 12, big_values 9, then global_gain 8. */
const GAIN_BIT = 32 + 30;

/** The same recording, louder or quieter by whole steps. Only for the kind the recordings are: MP3, 24 kHz, mono. */
export function shiftGain(mp3: Uint8Array, steps: number): Uint8Array {
  const out = new Uint8Array(mp3);
  if (!steps) return out;
  let i = 0;
  if (out[0] === 0x49 && out[1] === 0x44 && out[2] === 0x33) i = 10 + ((out[6] << 21) | (out[7] << 14) | (out[8] << 7) | out[9]); // ID3v2
  let frames = 0;
  while (i + 13 <= out.length) {
    if (out[i] === 0x54 && out[i + 1] === 0x41 && out[i + 2] === 0x47) break; // ID3v1 at the end
    const bitrate = BITRATE[out[i + 2] >> 4];
    // sync, MPEG-2, Layer III, no checksum; 24 kHz; mono
    if (out[i] !== 0xff || out[i + 1] !== 0xf3 || !bitrate || ((out[i + 2] >> 2) & 3) !== 1 || out[i + 3] >> 6 !== 3) throw new Error(`not a 24 kHz mono MP3 frame at byte ${i}`);
    const size = Math.floor((72 * bitrate * 1000) / RATE) + ((out[i + 2] >> 1) & 1);
    const tag = String.fromCharCode(...out.subarray(i + 13, i + 17));
    if (tag !== "Info" && tag !== "Xing") {
      const at = i + (GAIN_BIT >> 3);
      const shift = 8 - (GAIN_BIT & 7);
      const two = (out[at] << 8) | out[at + 1];
      const gain = (two >> shift) & 0xff;
      // (a silent frame may carry 0: leave it, and keep the rest in range)
      if (gain) {
        const next = gain + steps;
        if (next < 1 || next > 255) throw new Error(`the gain would leave its range at byte ${i}`);
        const set = (two & ~(0xff << shift)) | (next << shift);
        out[at] = set >> 8;
        out[at + 1] = set & 0xff;
      }
    }
    frames++;
    i += size;
  }
  if (!frames) throw new Error("no MP3 frames");
  return out;
}
