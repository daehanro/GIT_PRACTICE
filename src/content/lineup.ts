import type { LineupEntry } from './types.ts';
import { EmptyValueError, InvalidTypeError, describeValue, joinPath } from '../core/errors.ts';
import { normalizeName, validateDay } from '../core/validateContent.ts';

/** Korean label appended to a festival day number, e.g. `1일차`. */
export const DAY_SUFFIX = '일차';

/** Prefix used for every Korean lineup sentence, e.g. `국민대 라인업 1일차 ...`. */
export const LINEUP_PREFIX = '국민대 라인업';

/**
 * Lineup rows mirrored from the top of `README.md`:
 *
 * ```text
 * 국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나
 * 저는 최예나 좋아합니다.
 * ```
 */
export const LINEUP_ENTRIES: readonly LineupEntry[] = [
  {
    day: 1,
    artists: ['빈지노', '키스오브라이프', '최예나'],
    favorite: '최예나',
  },
];

/**
 * Looks up the README row for a festival day.
 *
 * @param day - Festival day number, must be an integer.
 * @param entries - Rows to search; defaults to {@link LINEUP_ENTRIES}.
 * @returns The matching row, or `undefined` when the day is not listed.
 * @throws {InvalidTypeError} If `day` is not an integer or `entries` is not an array.
 */
export function findLineupEntry(
  day: number,
  entries: readonly LineupEntry[] = LINEUP_ENTRIES,
): LineupEntry | undefined {
  if (typeof day !== 'number' || !Number.isInteger(day)) {
    throw new InvalidTypeError('day', `must be an integer, received ${describeValue(day)}`);
  }
  if (!Array.isArray(entries)) {
    throw new InvalidTypeError('entries', `must be an array, received ${describeValue(entries)}`);
  }
  return entries.find((entry) => entry !== null && typeof entry === 'object' && entry.day === day);
}

/**
 * Renders the Korean lineup sentence for one row.
 *
 * @param entry - Lineup row with a day number and non-empty artist names.
 * @returns A sentence such as `국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나`.
 * @throws {InvalidTypeError} If the row shape is invalid.
 * @throws {OutOfRangeError} If the day is outside the supported festival days.
 * @throws {EmptyValueError} If the row lists no usable artist name.
 */
export function lineupStatement(entry: LineupEntry): string {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new InvalidTypeError('entry', `must be an object, received ${describeValue(entry)}`);
  }
  const day = validateDay(entry.day, joinPath('entry', 'day'));
  if (!Array.isArray(entry.artists)) {
    throw new InvalidTypeError(
      joinPath('entry', 'artists'),
      `must be an array, received ${describeValue(entry.artists)}`,
    );
  }

  const artistsPath = joinPath('entry', 'artists');
  const names: string[] = [];
  const artistList: readonly unknown[] = entry.artists;
  artistList.forEach((artist, index) => {
    if (typeof artist !== 'string') {
      throw new InvalidTypeError(
        `${artistsPath}[${index}]`,
        `artist names must be strings, received ${describeValue(artist)}`,
      );
    }
    const name = normalizeName(artist);
    if (name.length > 0) {
      names.push(name);
    }
  });
  if (names.length === 0) {
    throw new EmptyValueError(artistsPath, 'lineup entry must contain at least one artist');
  }

  return `${LINEUP_PREFIX} ${day}${DAY_SUFFIX} ${names.join(', ')}`;
}

/**
 * Renders the Korean favourite sentence for a lineup row.
 *
 * @param favorite - Favourite artist name, or `null` when none is highlighted.
 * @returns A sentence such as `저는 최예나 좋아합니다.`, or an empty string for `null`/blank input.
 * @throws {InvalidTypeError} If `favorite` is neither a string nor `null`.
 */
export function favoriteStatement(favorite: string | null): string {
  if (favorite === null) {
    return '';
  }
  if (typeof favorite !== 'string') {
    throw new InvalidTypeError(
      'favorite',
      `must be a string or null, received ${describeValue(favorite)}`,
    );
  }
  const name = normalizeName(favorite);
  if (name.length === 0) {
    return '';
  }
  return `저는 ${name} 좋아합니다.`;
}

/** Produces a short, safe description of an unexpected value for error messages. */
function describeValue(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'an array';
  }
  return `${typeof value} (${String(value)})`;
}
