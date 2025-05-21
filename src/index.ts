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
