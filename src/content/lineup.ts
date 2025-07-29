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
