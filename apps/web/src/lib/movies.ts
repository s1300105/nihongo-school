// The clips played on the way from one town to the next ("inserts"; docs/町の移動の動画.md). They play when the
// student goes on to a town they have just opened: from the town's way out ("Go to …"), or from the region's map.
// Going back to a town already reached plays nothing. Each rank's region has its own clips (N5 under public/movies/,
// N4 under public/movies/n4/), chosen by the rank and the town arrived at.

import type { BuiltRank } from "@/lib/journey";

export type Clip = {
  /** The clip: a file under public/movies/ (an H.264/AAC mp4, see tools/movies/prepare.sh), or a full URL. */
  src: string;
  /** A still shown while the clip loads (its first frame). */
  poster?: string;
};

/** A wide clip (16:9), and a tall one (9:16) for screens taller than wide (phones held upright), if there is one. */
export type Movie = Clip & { portrait?: Clip };

/** Where each rank's clips are, under public/. */
const MOVIE_DIRS: Record<BuiltRank, string> = { n5: "/movies", n4: "/movies/n4" };

const trip = (dir: string, town: number): Movie => ({
  src: `${dir}/town-${town}.mp4`,
  poster: `${dir}/town-${town}.jpg`,
  portrait: { src: `${dir}/town-${town}-portrait.mp4`, poster: `${dir}/town-${town}-portrait.jpg` },
});

/** By rank, then by the town arrived at: TOWN_MOVIES.n4[2] is the trip from N4's town 1 into its town 2. A town with no clip has no entry. */
export const TOWN_MOVIES: Record<BuiltRank, Partial<Record<number, Movie>>> = {
  n5: Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map((n) => [n, trip(MOVIE_DIRS.n5, n)])),
  // (N4's town 1: from the Spring Gate on N5's last pass down to the summer harbor)
  n4: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, trip(MOVIE_DIRS.n4, n)])),
};

/** The clip for a screen of this size: the tall one on a screen taller than wide, where there is one. */
export const clipFor = (movie: Movie, width: number, height: number): Clip =>
  movie.portrait && height > width ? movie.portrait : movie;

/** The clip for arriving in a town of a rank's region, if it has one. */
export const townMovie = (rank: BuiltRank, town: number | undefined): Movie | undefined =>
  town ? TOWN_MOVIES[rank][town] : undefined;
