import type { LineupEntry } from './types.ts';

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
 * @throws {TypeError} If `day` is not an integer or `entries` is not an array.
 */
export function findLineupEntry(
  day: number,
  entries: readonly LineupEntry[] = LINEUP_ENTRIES,
): LineupEntry | undefined {
  if (!Number.isInteger(day)) {
    throw new TypeError(`day must be an integer, received ${describeValue(day)}`);
  }
  if (!Array.isArray(entries)) {
    throw new TypeError(`entries must be an array, received ${describeValue(entries)}`);
  }
  return entries.find((entry) => entry !== null && typeof entry === 'object' && entry.day === day);
}
