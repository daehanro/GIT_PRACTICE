/**
 * Core domain module for the Kookmin University festival lineup notes.
 *
 * Everything here is pure: no I/O, no globals, no hidden state. The module is
 * written with erasable TypeScript syntax only, so it runs directly on Node.js
 * (>=22.18) through native type stripping as well as through `tsc --noEmit`.
 *
 * The human-facing Korean copy from `README.md` lives in typed modules under
 * `src/content/` and is re-exported here so consumers only need one entry point.
 */

import { LINEUP_ENTRIES, favoriteStatement, lineupStatement } from './content/lineup.ts';
import { PROFILE, profileLines } from './content/profile.ts';
import type { FestivalContent, LineupEntry } from './content/types.ts';

export type { FestivalContent, LineupEntry, Profile } from './content/types.ts';
export {
  DAY_SUFFIX,
  LINEUP_ENTRIES,
  LINEUP_PREFIX,
  favoriteStatement,
  findLineupEntry,
  lineupStatement,
} from './content/lineup.ts';
export { PROFILE, profileLines } from './content/profile.ts';

/** A single act in a festival lineup, together with a personal favourite flag. */
export type Artist = {
  readonly name: string;
  readonly favorite: boolean;
};

/** A festival day and the artists performing on that day. */
export type Lineup = {
  readonly day: number;
  readonly artists: readonly Artist[];
};

/** Lowest festival day that can be described by a {@link Lineup}. */
export const MIN_DAY = 1;

/** Highest festival day that can be described by a {@link Lineup}. */
export const MAX_DAY = 5;

/**
 * Collapses internal whitespace and trims the edges of an artist name.
 *
 * @param raw - Artist name as typed by a human.
 * @returns The canonical, single-spaced form of the name.
 */
export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Builds a validated {@link Lineup} for one festival day.
 *
 * @param day - Festival day number, an integer between {@link MIN_DAY} and {@link MAX_DAY}.
 * @param artists - Artist names for that day; blank entries are ignored.
 * @param favoriteName - Optional name of the favourite act (matched after normalisation).
 * @throws {RangeError} If `day` is out of range or no artist name survives normalisation.
 * @throws {TypeError} If an argument has the wrong type.
 * @throws {Error} If two artists normalise to the same name.
 */
export function createLineup(
  day: number,
  artists: readonly string[],
  favoriteName?: string,
): Lineup {
  if (!Number.isInteger(day)) {
    throw new TypeError(`day must be an integer, received ${describe(day)}`);
  }
  if (day < MIN_DAY || day > MAX_DAY) {
    throw new RangeError(
      `day must be between ${MIN_DAY} and ${MAX_DAY}, received ${day}`,
    );
  }
  if (!Array.isArray(artists)) {
    throw new TypeError(`artists must be an array, received ${describe(artists)}`);
  }

  const names = artists
    .map((artist) => {
      if (typeof artist !== 'string') {
        throw new TypeError(`artist names must be strings, received ${describe(artist)}`);
      }
      return normalizeName(artist);
    })
    .filter((name) => name.length > 0);

  if (names.length === 0) {
    throw new RangeError('lineup must contain at least one artist');
  }

  const seen = new Set<string>();
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) {
      throw new Error(`duplicate artist in lineup: ${name}`);
    }
    seen.add(key);
  }

  const favorite = favoriteName === undefined ? undefined : normalizeName(favoriteName);

  return {
    day,
    artists: names.map((name) => ({
      name,
      favorite: favorite !== undefined && favorite.toLowerCase() === name.toLowerCase(),
    })),
  };
}

/**
 * Returns the favourite act of a lineup, if one was marked.
 *
 * @param lineup - A lineup produced by {@link createLineup}.
 * @returns The favourite artist, or `undefined` when none is marked.
 */
export function findFavorite(lineup: Lineup): Artist | undefined {
  return lineup.artists.find((artist) => artist.favorite);
}

/**
 * Renders a lineup as a single human-readable line.
 *
 * @param lineup - A lineup produced by {@link createLineup}.
 * @returns A summary such as `Day 1: 빈지노, 키스오브라이프, 최예나 (favourite: 최예나)`.
 */
export function formatLineup(lineup: Lineup): string {
  const names = lineup.artists
    .map((artist) => (artist.favorite ? `${artist.name}*` : artist.name))
    .join(', ');
  const favorite = findFavorite(lineup);
  const suffix = favorite === undefined ? '' : ` (favourite: ${favorite.name})`;
  return `Day ${lineup.day}: ${names}${suffix}`;
}

/** Produces a short, safe description of an unexpected value for error messages. */
function describe(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'an array';
  }
  return `${typeof value} (${String(value)})`;
}
