/**
 * Shared, typed fixtures for the validation, service and CLI test suites.
 *
 * Three families keep every boundary visible to the tests:
 *
 * - valid fixtures: typical, well-formed content that only needs whitespace
 *   and case normalisation;
 * - boundary fixtures: content sitting exactly on the documented limits
 *   (festival day range, text/name lengths, artists per day);
 * - invalid fixtures: malformed content paired with the exact error name,
 *   code, field path, detail and message the validators must produce.
 *
 * The JSON files next to this module (`boundary-content.json`,
 * `duplicate-day-content.json`, `empty-artists-content.json`) mirror the same
 * families for the file-loading and CLI tests.
 */

import { DAY_SUFFIX, LINEUP_PREFIX } from '../../src/content/lineup.ts';
import type { FestivalContent, Profile } from '../../src/content/types.ts';
import { formatValidationIssue } from '../../src/core/errors.ts';
import type { ValidationErrorCode } from '../../src/core/errors.ts';
import {
  MAX_ARTISTS_PER_DAY,
  MAX_DAY,
  MAX_NAME_LENGTH,
  MAX_TEXT_LENGTH,
  MIN_DAY,
} from '../../src/core/validateContent.ts';
import type { NormalizedFestivalContent } from '../../src/core/validateContent.ts';

/** Profile shared by the valid, boundary and invalid fixture files. */
export const FIXTURE_PROFILE: Profile = {
  greeting: '안녕하세요 반갑습니다.',
  introduction: '저는 대한입니다.',
  name: '대한',
};

/** Prose field sitting exactly on {@link MAX_TEXT_LENGTH}. */
export const BOUNDARY_TEXT = '가'.repeat(MAX_TEXT_LENGTH);

/** Name sitting exactly on {@link MAX_NAME_LENGTH}. */
export const BOUNDARY_NAME = '나'.repeat(MAX_NAME_LENGTH);

/** Prose field one character over {@link MAX_TEXT_LENGTH}. */
export const OVERSIZED_TEXT = '가'.repeat(MAX_TEXT_LENGTH + 1);

/** Name one character over {@link MAX_NAME_LENGTH}. */
export const OVERSIZED_NAME = '나'.repeat(MAX_NAME_LENGTH + 1);

/** Exactly {@link MAX_ARTISTS_PER_DAY} distinct artist names. */
export const BOUNDARY_ARTISTS: readonly string[] = Array.from(
  { length: MAX_ARTISTS_PER_DAY },
  (_, index) => `아티스트 ${index + 1}`,
);

/** Favourite matching the last of {@link BOUNDARY_ARTISTS}. */
export const BOUNDARY_FAVORITE = `아티스트 ${MAX_ARTISTS_PER_DAY}`;

/** One artist more than {@link MAX_ARTISTS_PER_DAY}. */
export const OVERSIZED_ARTISTS: readonly string[] = [...BOUNDARY_ARTISTS, '추가 아티스트'];

/** Messy but valid content exercising whitespace and case normalisation. */
export const VALID_CONTENT: FestivalContent = {
  profile: FIXTURE_PROFILE,
  lineup: [{ day: 2, artists: ['  빈지노 ', 'Kiss  of Life'], favorite: 'kiss of life' }],
};

/** Expected `validateContent` output for {@link VALID_CONTENT}. */
export const EXPECTED_VALID_CONTENT: NormalizedFestivalContent = {
  profile: FIXTURE_PROFILE,
  lineup: [{ day: 2, artists: ['빈지노', 'Kiss of Life'], favorite: 'Kiss of Life' }],
};

/** Valid content sitting exactly on every documented limit. */
export const BOUNDARY_CONTENT: FestivalContent = {
  profile: {
    greeting: `  ${BOUNDARY_TEXT}  `,
    introduction: ` ${BOUNDARY_TEXT} `,
    name: `  ${BOUNDARY_NAME}  `,
  },
  lineup: [
    {
      day: MIN_DAY,
      artists: BOUNDARY_ARTISTS.map((name) => ` ${name} `),
      favorite: `  ${BOUNDARY_FAVORITE}  `,
    },
    {
      day: MAX_DAY,
      artists: ['  Kiss   of Life ', ' 빈지노 '],
      favorite: 'KISS OF LIFE',
    },
  ],
};

/** Expected `validateContent` output for {@link BOUNDARY_CONTENT}. */
