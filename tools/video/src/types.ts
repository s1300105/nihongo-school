/** An episode as make.mjs hands it over: the script in episodes/<id>.json with every time worked out, in frames. */
export type Block = { emoji?: string; ja: string; romaji?: string; en?: string };
export type Say = { voice: string; src: string; from: number; frames: number };
export type Scene = {
  from: number;
  frames: number;
  title?: string;
  sub?: string;
  card?: Block;
  cast?: Record<string, string>;
  bubble?: Block & { who: string };
  timer?: boolean;
  sfx?: string;
  says: Say[];
};
export type EpisodeProps = { id: string; series: string; durationInFrames: number; scenes: Scene[] };
