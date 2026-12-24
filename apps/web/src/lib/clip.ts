/**
 * A recording made ready to start at once. Every recording begins with about 0.2 s of silence (Azure's voices do),
 * heard as a delay after a tap: it is cut off here, in the browser, and the stored file stays as it is.
 */

/** The recordings' own rate, so that decoding does not resample them. */
export const CLIP_RATE = 24000;
const QUIET = 10 ** (-50 / 20); // well under any speech sound's start, over the silence of the file
const KEEP = 0.04; // seconds kept before the first sound: a soft は or さ rises out of it

/** Where to start, in samples: just before the first sound (0 when there is none, or it comes at once). */
export function soundStart(pcm: Float32Array, rate = CLIP_RATE): number {
  const first = pcm.findIndex((v) => Math.abs(v) > QUIET);
  return first < 0 ? 0 : Math.max(0, first - Math.round(KEEP * rate));
}

/** One channel as a WAV file, from the sample `from` on. */
export function wavFile(pcm: Float32Array, from = 0, rate = CLIP_RATE): ArrayBuffer {
  const n = pcm.length - from;
  const out = new ArrayBuffer(44 + n * 2);
  const v = new DataView(out);
  const word = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  word(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  word(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, pcm[from + i])) * 32767), true);
  return out;
}

/** The recording without the silence at its start; as it came when the browser cannot decode it here. */
export async function readyClip(mp3: ArrayBuffer): Promise<Blob> {
  try {
    const sound = await new OfflineAudioContext(1, 1, CLIP_RATE).decodeAudioData(mp3.slice(0)); // (decoding takes the buffer away)
    const pcm = sound.getChannelData(0);
    return new Blob([wavFile(pcm, soundStart(pcm, sound.sampleRate), sound.sampleRate)], { type: "audio/wav" });
  } catch {
    return new Blob([mp3], { type: "audio/mpeg" });
  }
}
