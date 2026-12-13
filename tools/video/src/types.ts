/** An episode as make.mjs hands it over: the script in episodes/<id>.json with every time worked out, in frames. */
export type Block = { emoji?: string; ja?: string; romaji?: string; en?: string };
export type Say = { voice: string; src: string; from: number; frames: number };
export type Scene = {
  from: number;
  frames: number;
  title?: string;
  sub?: string;
  card?: Block;
  cast?: Record<string, string>;
  bubble?: Block & { ja: string; who: string };
  /** What the storyteller says, shown as it is spoken. */
  caption?: string;
  /** Where the camera goes: in on the first character's head, or a little closer to it. */
  focus?: "head" | "close";
  /** An emoji that falls from the sky behind the characters. */
  rain?: string;
  timer?: boolean;
  sfx?: string;
  says: Say[];
};
export type EpisodeProps = { id: string; series: string; durationInFrames: number; scenes: Scene[] };
