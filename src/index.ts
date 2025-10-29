/**
 * Core domain module for the Kookmin University festival lineup notes.
 *
 * Everything here is pure: no I/O, no globals, no hidden state. The module is
 * written with erasable TypeScript syntax only, so it runs directly on Node.js
 * (>=22.18) through native type stripping as well as through `tsc --noEmit`.
 *
 * The human-facing Korean copy from `README.md` lives in typed modules under
 * `src/content/` and is re-exported here so consumers only need one entry point.
 * Validation primitives and typed errors live under `src/core/` and are
 * re-exported here as well.
 */

import { LINEUP_ENTRIES, favoriteStatement, lineupStatement } from './content/lineup.ts';
import { PROFILE, profileLines } from './content/profile.ts';
import type { FestivalContent, LineupEntry } from './content/types.ts';
import {
  DuplicateArtistError,
  DuplicateDayError,
  EmptyValueError,
  InvalidTypeError,
  OutOfRangeError,
  describeValue,
  joinPath,
} from './core/errors.ts';
import {
  MAX_DAY,
  MIN_DAY,
  normalizeName,
  validateContent,
} from './core/validateContent.ts';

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
export {
  ContentValidationError,
  DuplicateArtistError,
  DuplicateDayError,
  EmptyValueError,
  InvalidTypeError,
  OutOfRangeError,
  describeValue,
  isValidationError,
  joinPath,
} from './core/errors.ts';
export type { ValidationError, ValidationErrorCode } from './core/errors.ts';
export {
  MAX_DAY,
  MIN_DAY,
  normalizeName,
  validateArtistName,
  validateContent,
  validateDay,
  validateFavorite,
  validateLineupEntries,
  validateLineupEntry,
  validateProfile,
  validateText,
} from './core/validateContent.ts';
export type {
  NormalizedFestivalContent,
  NormalizedLineupEntry,
} from './core/validateContent.ts';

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

/**
 * Builds a validated {@link Lineup} for one festival day.
 *
 * @param day - Festival day number, an integer between MIN_DAY and MAX_DAY.
 * @param artists - Artist names for that day; blank entries are ignored.
 * @param favoriteName - Optional name of the favourite act (matched after normalisation).
 * @returns The validated lineup with normalised artist names.
 * @throws {InvalidTypeError} If an argument has the wrong type.
 * @throws {OutOfRangeError} If `day` is outside MIN_DAY..MAX_DAY.
 * @throws {EmptyValueError} If no artist name survives normalisation.
 * @throws {DuplicateArtistError} If two artists normalise to the same name.
 */
export function createLineup(
  day: number,
  artists: readonly string[],
  favoriteName?: string,
): Lineup {
  return createLineupAt(day, artists, favoriteName, '');
}

/** Internal lineup builder shared by every domain helper; `basePath` positions error paths. */
function createLineupAt(
  day: unknown,
  artists: unknown,
  favoriteName: unknown,
  basePath: string,
): Lineup {
  const dayPath = joinPath(basePath, 'day');
  if (typeof day !== 'number' || !Number.isInteger(day)) {
    throw new InvalidTypeError(dayPath, `must be an integer, received ${describeValue(day)}`);
  }
  if (day < MIN_DAY || day > MAX_DAY) {
    throw new OutOfRangeError(
      dayPath,
      `must be between ${MIN_DAY} and ${MAX_DAY}, received ${day}`,
    );
  }

  const artistsPath = joinPath(basePath, 'artists');
  if (!Array.isArray(artists)) {
    throw new InvalidTypeError(
      artistsPath,
      `must be an array, received ${describeValue(artists)}`,
    );
  }

  const names: string[] = [];
  const seenNames = new Map<string, number>();
  const artistList: readonly unknown[] = artists;
  artistList.forEach((artist, index) => {
    const artistPath = `${artistsPath}[${index}]`;
    if (typeof artist !== 'string') {
      throw new InvalidTypeError(
        artistPath,
        `artist names must be strings, received ${describeValue(artist)}`,
      );
    }
    const name = normalizeName(artist);
    if (name.length === 0) {
      return;
    }
    const key = name.toLowerCase();
    const firstIndex = seenNames.get(key);
    if (firstIndex !== undefined) {
      throw new DuplicateArtistError(
        artistPath,
        `duplicate artist in lineup: ${name} (first seen at ${artistsPath}[${firstIndex}])`,
      );
    }
    seenNames.set(key, index);
    names.push(name);
  });

  if (names.length === 0) {
    throw new EmptyValueError(artistsPath, 'lineup must contain at least one artist');
  }

  let favorite: string | undefined;
  if (favoriteName !== undefined) {
    const favoritePath = basePath.length === 0 ? 'favoriteName' : joinPath(basePath, 'favorite');
    if (typeof favoriteName !== 'string') {
      throw new InvalidTypeError(
        favoritePath,
        `must be a string, received ${describeValue(favoriteName)}`,
      );
    }
    favorite = normalizeName(favoriteName);
  }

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

/**
 * Structured copy of the README introduction and lineup rows.
 *
 * `README.md` stays the single source of truth for the prose; these modules
 * mirror it so the same text can be validated and rendered programmatically.
 */
export const CONTENT: FestivalContent = {
  profile: PROFILE,
  lineup: LINEUP_ENTRIES,
};

/**
 * Validates one README lineup row and turns it into a domain {@link Lineup}.
 *
 * @param entry - Structured row with `day`, `artists` and an optional `favorite`.
 * @returns A validated lineup produced by {@link createLineup}.
 * @throws {InvalidTypeError} If the row or any of its fields has the wrong type.
 * @throws {OutOfRangeError} If the day is out of range.
 * @throws {EmptyValueError} If no artist name survives normalisation.
 * @throws {DuplicateArtistError} If two artists normalise to the same name.
 */
export function lineupFromEntry(entry: LineupEntry): Lineup {
  return lineupFromEntryAt(entry, 'entry');
}

/** Internal row validator with an explicit error-path base. */
function lineupFromEntryAt(entry: unknown, basePath: string): Lineup {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new InvalidTypeError(basePath, `must be an object, received ${describeValue(entry)}`);
  }
  const record = entry as {
    readonly day?: unknown;
    readonly artists?: unknown;
    readonly favorite?: unknown;
  };
  if (
    record.favorite !== null &&
    record.favorite !== undefined &&
    typeof record.favorite !== 'string'
  ) {
    throw new InvalidTypeError(
      joinPath(basePath, 'favorite'),
      `must be a string or null, received ${describeValue(record.favorite)}`,
    );
  }
  return createLineupAt(record.day, record.artists, record.favorite ?? undefined, basePath);
}

/**
 * Validates every README lineup row and returns the resulting lineups in order.
 *
 * @param entries - Rows to validate; defaults to {@link CONTENT}.lineup.
 * @returns Validated lineups, one per row.
 * @throws {InvalidTypeError} If `entries` is not an array or a row has the wrong type.
 * @throws {OutOfRangeError} If a row describes an unsupported day.
 * @throws {EmptyValueError} If a row lists no usable artist.
 * @throws {DuplicateArtistError} If a row repeats an artist.
 * @throws {DuplicateDayError} If two rows share a festival day.
 */
export function createLineups(entries: readonly LineupEntry[] = CONTENT.lineup): Lineup[] {
  if (!Array.isArray(entries)) {
    throw new InvalidTypeError('entries', `must be an array, received ${describeValue(entries)}`);
  }

  const lineups: Lineup[] = [];
  const seenDays = new Map<number, number>();
  const rowList: readonly unknown[] = entries;
  rowList.forEach((entry, index) => {
    const entryPath = `entries[${index}]`;
    const lineup = lineupFromEntryAt(entry, entryPath);
    const firstIndex = seenDays.get(lineup.day);
    if (firstIndex !== undefined) {
      throw new DuplicateDayError(
        joinPath(entryPath, 'day'),
        `duplicate festival day in content: ${lineup.day} (first listed at entries[${firstIndex}].day)`,
      );
    }
    seenDays.set(lineup.day, index);
    lineups.push(lineup);
  });
  return lineups;
}

/**
 * Renders the structured README copy as the plain-text Korean introduction block.
 *
 * The output mirrors the top of `README.md` (profile lines, a blank line, then
 * one lineup sentence plus the favourite sentence per day) after validating and
 * normalising every field through {@link validateContent}.
 *
 * @param content - Content to render; defaults to {@link CONTENT}.
 * @returns Newline-separated Korean copy matching the README block.
 * @throws {InvalidTypeError} If `content` or any nested field has the wrong type.
 * @throws {OutOfRangeError} If a lineup row uses an unsupported day.
 * @throws {EmptyValueError} If a profile field is blank or a row lists no artists.
 * @throws {DuplicateArtistError} If a row repeats an artist.
 * @throws {DuplicateDayError} If a festival day appears twice.
 */
export function formatContent(content: FestivalContent = CONTENT): string {
  const normalized = validateContent(content);
  const lines: string[] = [...profileLines(normalized.profile)];
  const lineups = normalized.lineup.map((entry) =>
    createLineupAt(entry.day, entry.artists, entry.favorite ?? undefined, ''),
  );

  const lineups = createLineups(content.lineup);
  const lines: string[] = [...profile];
  if (lineups.length > 0) {
    lines.push('');
    for (const lineup of lineups) {
      const favorite = findFavorite(lineup);
      lines.push(
        lineupStatement({
          day: lineup.day,
          artists: lineup.artists.map((artist) => artist.name),
          favorite: favorite === undefined ? null : favorite.name,
        }),
      );
      if (favorite !== undefined) {
        lines.push(favoriteStatement(favorite.name));
      }
    }
  }
  return lines.join('\n');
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
