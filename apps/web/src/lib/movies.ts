// The clips played on the way from one town to the next ("inserts"; docs/町の移動の動画.md). They play when the
// student goes on to a town they have just opened: from the town's way out ("Go to …"), or from the region's map.
// Going back to a town already reached plays nothing.

export type Clip = {
  /** The clip: a file under public/movies/ (an H.264/AAC mp4, see tools/movies/prepare.sh), or a full URL. */
  src: string;
  /** A still shown while the clip loads (its first frame). */
  poster?: string;
};

/** A wide clip (16:9), and a tall one (9:16) for screens taller than wide (phones held upright), if there is one. */
export type Movie = Clip & { portrait?: Clip };

/** By the town arrived at: TOWN_MOVIES[2] is the trip from town 1 into town 2. A town with no clip has no entry. */
export const TOWN_MOVIES: Partial<Record<number, Movie>> = {
  2: {
    src: "/movies/town-2.mp4",
    poster: "/movies/town-2.jpg",
    portrait: { src: "/movies/town-2-portrait.mp4", poster: "/movies/town-2-portrait.jpg" },
  },
};

/** The clip for a screen of this size: the tall one on a screen taller than wide, where there is one. */
export const clipFor = (movie: Movie, width: number, height: number): Clip =>
  movie.portrait && height > width ? movie.portrait : movie;

/** The clip for arriving in a town, if it has one. */
export const townMovie = (town: number | undefined): Movie | undefined => (town ? TOWN_MOVIES[town] : undefined);
