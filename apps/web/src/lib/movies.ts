// The clips played on the way from one town to the next ("inserts"; docs/町の移動の動画.md). They play when the
// student goes on to a town they have just opened: from the town's way out ("Go to …"), or from the region's map.
// Going back to a town already reached plays nothing.

export type Movie = {
  /** The clip: a file under public/movies/ (an H.264/AAC mp4, see tools/movies/prepare.sh), or a full URL. */
  src: string;
  /** A still shown while the clip loads (its first frame). */
  poster?: string;
};

/** By the town arrived at: TOWN_MOVIES[2] is the trip from town 1 into town 2. A town with no clip has no entry. */
export const TOWN_MOVIES: Partial<Record<number, Movie>> = {};

/** The clip for arriving in a town, if it has one. */
export const townMovie = (town: number | undefined): Movie | undefined => (town ? TOWN_MOVIES[town] : undefined);
