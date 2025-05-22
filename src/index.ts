/**
 * Core domain module for the Kookmin University festival lineup notes.
 *
 * Everything here is pure: no I/O, no globals, no hidden state. The module is
 * written with erasable TypeScript syntax only, so it runs directly on Node.js
 * (>=22.18) through native type stripping as well as through `tsc --noEmit`.
 */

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
