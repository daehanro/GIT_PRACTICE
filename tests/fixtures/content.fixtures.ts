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
export const EXPECTED_BOUNDARY_CONTENT: NormalizedFestivalContent = {
  profile: {
    greeting: BOUNDARY_TEXT,
    introduction: BOUNDARY_TEXT,
    name: BOUNDARY_NAME,
  },
  lineup: [
    { day: MIN_DAY, artists: BOUNDARY_ARTISTS, favorite: BOUNDARY_FAVORITE },
    { day: MAX_DAY, artists: ['Kiss of Life', '빈지노'], favorite: 'Kiss of Life' },
  ],
};

/** Exact failure one invalid fixture must trigger. */
export interface ExpectedFieldError {
  /** `name` of the thrown error, e.g. `OutOfRangeError`. */
  readonly errorName: string;
  /** Machine-readable error code, e.g. `out-of-range`. */
  readonly code: ValidationErrorCode;
  /** Dotted path of the offending field. */
  readonly fieldPath: string;
  /** Explanation without the `fieldPath: ` prefix; also the plain issue detail. */
  readonly detail: string;
  /** Full `fieldPath: detail` message, or `detail` when the path is empty. */
  readonly message: string;
  /** Single-line CLI rendering including the `(code)` suffix. */
  readonly cliLine: string;
}

/** Builds the expected failure for one invalid fixture. */
function expectedFieldError(
  errorName: string,
  code: ValidationErrorCode,
  fieldPath: string,
  detail: string,
): ExpectedFieldError {
  return {
    errorName,
    code,
    fieldPath,
    detail,
    message: fieldPath.length === 0 ? detail : `${fieldPath}: ${detail}`,
    cliLine: formatValidationIssue({ fieldPath, code, detail }),
  };
}

/** Wraps one or more lineup rows in otherwise valid content. */
function withLineup(...lineup: unknown[]): unknown {
  return { profile: FIXTURE_PROFILE, lineup };
}

/** Wraps a profile override in otherwise valid content. */
function withProfile(profile: unknown): unknown {
  return { profile, lineup: [] };
}

/** Invalid content paired with the exact error the validators must throw. */
export interface InvalidContentCase {
  /** Short description used as the test title. */
  readonly name: string;
  /** Invalid input handed to `validateContent` and `collectContentIssues`. */
  readonly input: unknown;
  /** Exact error expected from `validateContent`. */
  readonly expected: ExpectedFieldError;
}

/**
 * One invalid case per validation rule.
 *
 * Every case is shaped so that `validateContent` throws exactly the expected
 * error and `collectContentIssues` reports exactly the matching plain issue,
 * which keeps both traversal paths honest against the same fixture data.
 */
export const INVALID_CONTENT_CASES: readonly InvalidContentCase[] = [
  {
    name: 'non-object content',
    input: null,
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content',
      'must be an object, received null',
    ),
  },
  {
    name: 'array content',
    input: [],
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content',
      'must be an object, received an array',
    ),
  },
  {
    name: 'missing profile',
    input: { lineup: [] },
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.profile',
      'must be an object, received undefined',
    ),
  },
  {
    name: 'non-object profile',
    input: withProfile(null),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.profile',
      'must be an object, received null',
    ),
  },
  {
    name: 'missing lineup',
    input: { profile: FIXTURE_PROFILE },
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup',
      'must be an array, received undefined',
    ),
  },
  {
    name: 'non-array lineup',
    input: { profile: FIXTURE_PROFILE, lineup: 'nope' },
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup',
      'must be an array, received string ("nope")',
    ),
  },
  {
    name: 'blank greeting',
    input: withProfile({ ...FIXTURE_PROFILE, greeting: '  ' }),
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.profile.greeting',
      'must not be blank',
    ),
  },
  {
    name: 'blank profile name',
    input: withProfile({ ...FIXTURE_PROFILE, name: '\t' }),
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.profile.name',
      'profile name must not be blank',
    ),
  },
  {
    name: 'oversized greeting',
    input: withProfile({ ...FIXTURE_PROFILE, greeting: OVERSIZED_TEXT }),
    expected: expectedFieldError(
      'FieldTooLongError',
      'too-long',
      'content.profile.greeting',
      `must be at most ${MAX_TEXT_LENGTH} characters, received ${MAX_TEXT_LENGTH + 1}`,
    ),
  },
  {
    name: 'oversized profile name',
    input: withProfile({ ...FIXTURE_PROFILE, name: OVERSIZED_NAME }),
    expected: expectedFieldError(
      'FieldTooLongError',
      'too-long',
      'content.profile.name',
      `profile name must be at most ${MAX_NAME_LENGTH} characters, received ${MAX_NAME_LENGTH + 1}`,
    ),
  },
  {
    name: 'non-object lineup row',
    input: withLineup(null),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0]',
      'must be an object, received null',
    ),
  },
  {
    name: 'day below the supported range',
    input: withLineup({ day: MIN_DAY - 1, artists: ['빈지노'], favorite: null }),
    expected: expectedFieldError(
      'OutOfRangeError',
      'out-of-range',
      'content.lineup[0].day',
      `must be between ${MIN_DAY} and ${MAX_DAY}, received ${MIN_DAY - 1}`,
    ),
  },
  {
    name: 'day above the supported range',
    input: withLineup({ day: MAX_DAY + 1, artists: ['빈지노'], favorite: null }),
    expected: expectedFieldError(
      'OutOfRangeError',
      'out-of-range',
      'content.lineup[0].day',
      `must be between ${MIN_DAY} and ${MAX_DAY}, received ${MAX_DAY + 1}`,
    ),
  },
  {
    name: 'non-integer day',
    input: withLineup({ day: 1.5, artists: ['빈지노'], favorite: null }),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0].day',
      'must be an integer, received number (1.5)',
    ),
  },
  {
    name: 'string day',
    input: withLineup({ day: '1', artists: ['빈지노'], favorite: null }),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0].day',
      'must be an integer, received string ("1")',
    ),
  },
  {
    name: 'non-array artists',
    input: withLineup({ day: 1, artists: '빈지노', favorite: null }),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0].artists',
      'must be an array, received string ("빈지노")',
    ),
  },
  {
    name: 'empty artists',
    input: withLineup({ day: 1, artists: [], favorite: null }),
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.lineup[0].artists',
      'must contain at least one artist',
    ),
  },
  {
    name: 'too many artists',
    input: withLineup({ day: 1, artists: OVERSIZED_ARTISTS, favorite: null }),
    expected: expectedFieldError(
      'OutOfRangeError',
      'out-of-range',
      'content.lineup[0].artists',
      `must contain at most ${MAX_ARTISTS_PER_DAY} artists, received ${MAX_ARTISTS_PER_DAY + 1}`,
    ),
  },
  {
    name: 'blank artist name',
    input: withLineup({ day: 1, artists: ['빈지노', '   '], favorite: null }),
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.lineup[0].artists[1]',
      'artist name must not be blank',
    ),
  },
  {
    name: 'non-string artist name',
    input: withLineup({ day: 1, artists: ['빈지노', 42], favorite: null }),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0].artists[1]',
      'must be a string, received number (42)',
    ),
  },
  {
    name: 'oversized artist name',
    input: withLineup({ day: 1, artists: ['빈지노', OVERSIZED_NAME], favorite: null }),
    expected: expectedFieldError(
      'FieldTooLongError',
      'too-long',
      'content.lineup[0].artists[1]',
      `artist name must be at most ${MAX_NAME_LENGTH} characters, received ${MAX_NAME_LENGTH + 1}`,
    ),
  },
  {
    name: 'duplicate artist',
    input: withLineup({ day: 1, artists: ['최예나', '이영지', ' 최예나 '], favorite: null }),
    expected: expectedFieldError(
      'DuplicateArtistError',
      'duplicate-artist',
      'content.lineup[0].artists[2]',
      'duplicate artist in lineup: 최예나 (first seen at content.lineup[0].artists[0])',
    ),
  },
  {
    name: 'malformed favourite',
    input: withLineup({ day: 1, artists: ['빈지노'], favorite: 7 }),
    expected: expectedFieldError(
      'InvalidTypeError',
      'invalid-type',
      'content.lineup[0].favorite',
      'must be a string or null, received number (7)',
    ),
  },
  {
    name: 'blank favourite',
    input: withLineup({ day: 1, artists: ['빈지노'], favorite: '  ' }),
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.lineup[0].favorite',
      'favourite artist must not be blank',
    ),
  },
  {
    name: 'oversized favourite',
    input: withLineup({ day: 1, artists: ['빈지노'], favorite: OVERSIZED_NAME }),
    expected: expectedFieldError(
      'FieldTooLongError',
      'too-long',
      'content.lineup[0].favorite',
      `favourite artist must be at most ${MAX_NAME_LENGTH} characters, received ${MAX_NAME_LENGTH + 1}`,
    ),
  },
  {
    name: 'duplicate festival day',
    input: withLineup(
      { day: 1, artists: ['빈지노'], favorite: null },
      { day: 1, artists: ['최예나'], favorite: null },
    ),
    expected: expectedFieldError(
      'DuplicateDayError',
      'duplicate-day',
      'content.lineup[1].day',
      'duplicate festival day in content: 1 (first listed at content.lineup[0].day)',
    ),
  },
];

/** JSON fixture file that must fail validation, with the exact error it triggers. */
export interface InvalidFixtureFile {
  /** Fixture file name under `tests/fixtures/`. */
  readonly file: string;
  /** Exact error name, code, path and detail thrown by `loadContentFromFile`. */
  readonly expected: ExpectedFieldError;
}

/** Invalid JSON fixture files consumed by the service and CLI tests. */
export const INVALID_FIXTURE_FILES: readonly InvalidFixtureFile[] = [
  {
    file: 'invalid-content.json',
    expected: expectedFieldError(
      'OutOfRangeError',
      'out-of-range',
      'content.lineup[0].day',
      `must be between ${MIN_DAY} and ${MAX_DAY}, received 9`,
    ),
  },
  {
    file: 'duplicate-day-content.json',
    expected: expectedFieldError(
      'DuplicateDayError',
      'duplicate-day',
      'content.lineup[1].day',
      'duplicate festival day in content: 2 (first listed at content.lineup[0].day)',
    ),
  },
  {
    file: 'empty-artists-content.json',
    expected: expectedFieldError(
      'EmptyValueError',
      'empty-value',
      'content.lineup[0].artists',
      'must contain at least one artist',
    ),
  },
];

/** Fixture file name of the valid boundary content read by the service and CLI tests. */
export const BOUNDARY_FIXTURE_FILE = 'boundary-content.json';

/** Expected normalised content of `boundary-content.json`. */
export const EXPECTED_BOUNDARY_FILE_CONTENT: NormalizedFestivalContent = {
  profile: FIXTURE_PROFILE,
  lineup: [
    { day: MIN_DAY, artists: BOUNDARY_ARTISTS, favorite: BOUNDARY_FAVORITE },
    { day: MAX_DAY, artists: ['Kiss of Life', '빈지노'], favorite: 'Kiss of Life' },
  ],
};

/** Expected README/CLI lines rendered from `boundary-content.json`. */
export const EXPECTED_BOUNDARY_LINES: readonly string[] = [
  FIXTURE_PROFILE.greeting,
  FIXTURE_PROFILE.introduction,
  '',
  `${LINEUP_PREFIX} ${MIN_DAY}${DAY_SUFFIX} ${BOUNDARY_ARTISTS.join(', ')}`,
  `저는 ${BOUNDARY_FAVORITE} 좋아합니다.`,
  `${LINEUP_PREFIX} ${MAX_DAY}${DAY_SUFFIX} Kiss of Life, 빈지노`,
  '저는 Kiss of Life 좋아합니다.',
];
