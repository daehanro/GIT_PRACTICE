import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LineupEntry, Profile } from '../src/content/types.ts';
import {
  AggregateValidationError,
  DuplicateArtistError,
  DuplicateDayError,
  EmptyValueError,
  FieldTooLongError,
  InvalidTypeError,
  OutOfRangeError,
  isValidationError,
} from '../src/core/errors.ts';
import type { ValidationError } from '../src/core/errors.ts';
import {
  MAX_ARTISTS_PER_DAY,
  MAX_DAY,
  MAX_NAME_LENGTH,
  MAX_TEXT_LENGTH,
  MIN_DAY,
  assertValidContent,
  collectContentIssues,
  isValidDay,
  normalizeName,
  validateArtistName,
  validateContent,
  validateDay,
  validateFavorite,
  validateLineupEntries,
  validateLineupEntry,
  validateProfile,
  validateText,
} from '../src/core/validateContent.ts';
import * as index from '../src/index.ts';
import { CONTENT, PROFILE } from '../src/index.ts';
import {
  BOUNDARY_CONTENT,
  BOUNDARY_TEXT,
  EXPECTED_BOUNDARY_CONTENT,
  EXPECTED_VALID_CONTENT,
  INVALID_CONTENT_CASES,
  VALID_CONTENT,
} from './fixtures/content.fixtures.ts';

type FieldErrorConstructor = new (fieldPath: string, detail: string) => Error;

const BASE_PROFILE: Profile = {
  greeting: '안녕하세요 반갑습니다.',
  introduction: '저는 대한입니다.',
  name: '대한',
};

function captureError(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  assert.fail('expected the call to throw');
}

function assertFieldError(
  run: () => unknown,
  ExpectedError: FieldErrorConstructor,
  fieldPath: string,
): ValidationError {
  const error = captureError(run);
  assert.ok(
    error instanceof ExpectedError,
    `expected ${ExpectedError.name}, received ${error instanceof Error ? error.name : String(error)}`,
  );
  assert.ok(isValidationError(error));
  assert.equal(error.fieldPath, fieldPath);
  return error;
}

describe('day bounds', () => {
  it('exposes the supported festival day range', () => {
    assert.equal(MIN_DAY, 1);
    assert.equal(MAX_DAY, 5);
  });

  it('accepts the inclusive boundaries', () => {
    assert.equal(validateDay(MIN_DAY), MIN_DAY);
    assert.equal(validateDay(MAX_DAY), MAX_DAY);
    assert.equal(validateDay(3), 3);
  });

  it('rejects non-integer numbers and non-numbers', () => {
    assertFieldError(() => validateDay(1.5), InvalidTypeError, 'day');
    assertFieldError(() => validateDay(Number.NaN), InvalidTypeError, 'day');
    assertFieldError(() => validateDay(Number.POSITIVE_INFINITY), InvalidTypeError, 'day');
    assertFieldError(() => validateDay('1'), InvalidTypeError, 'day');
    assertFieldError(() => validateDay(undefined), InvalidTypeError, 'day');
  });

  it('rejects days outside the supported range', () => {
    const low = assertFieldError(() => validateDay(MIN_DAY - 1), OutOfRangeError, 'day');
    const high = assertFieldError(() => validateDay(MAX_DAY + 1), OutOfRangeError, 'day');

    assert.ok(low instanceof RangeError);
    assert.match(low.detail, /between 1 and 5/);
    assert.match(high.message, /^day: .*received 6$/);
  });

  it('reports custom field paths', () => {
    assertFieldError(() => validateDay(0, 'content.lineup[2].day'), OutOfRangeError, 'content.lineup[2].day');
  });
});

describe('normalizeName / validateText / validateArtistName', () => {
  it('trims and collapses whitespace', () => {
    assert.equal(normalizeName('  Kiss   of\tLife  '), 'Kiss of Life');
    assert.equal(normalizeName('   '), '');
  });

  it('rejects non-string names', () => {
    assertFieldError(() => normalizeName(42 as unknown as string), InvalidTypeError, 'name');
  });

  it('trims text and rejects blank or non-string input', () => {
    assert.equal(validateText('  hello  '), 'hello');
    assertFieldError(() => validateText('   ', 'content.profile.greeting'), EmptyValueError, 'content.profile.greeting');
    assertFieldError(() => validateText(null, 'content.profile.greeting'), InvalidTypeError, 'content.profile.greeting');
  });

  it('validates and normalises artist names', () => {
    assert.equal(validateArtistName('  키스   오브 라이프 '), '키스 오브 라이프');
    assertFieldError(() => validateArtistName('  ', 'content.lineup[0].artists[1]'), EmptyValueError, 'content.lineup[0].artists[1]');
    assertFieldError(() => validateArtistName(7, 'content.lineup[0].artists[1]'), InvalidTypeError, 'content.lineup[0].artists[1]');
  });
});

describe('validateProfile', () => {
  it('returns a normalised copy without mutating the input', () => {
    const input: Profile = {
      greeting: '  안녕하세요 반갑습니다.  ',
      introduction: ' 저는 대한입니다. ',
      name: '  대   한  ',
    };

    const result = validateProfile(input);

    assert.deepEqual(result, {
      greeting: '안녕하세요 반갑습니다.',
      introduction: '저는 대한입니다.',
      name: '대 한',
    });
    assert.notEqual(result, input);
    assert.equal(input.greeting, '  안녕하세요 반갑습니다.  ');
  });

  it('rejects non-object profiles', () => {
    assertFieldError(() => validateProfile(null), InvalidTypeError, 'profile');
    assertFieldError(() => validateProfile([]), InvalidTypeError, 'profile');
    assertFieldError(() => validateProfile('profile'), InvalidTypeError, 'profile');
  });

  it('rejects non-string profile fields with their field path', () => {
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, greeting: 42 }),
      InvalidTypeError,
      'profile.greeting',
    );
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, introduction: null }),
      InvalidTypeError,
      'profile.introduction',
    );
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, name: ['대한'] }),
      InvalidTypeError,
      'profile.name',
    );
  });

  it('rejects blank profile fields with their field path', () => {
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, greeting: '   ' }),
      EmptyValueError,
      'profile.greeting',
    );
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, introduction: '' }),
      EmptyValueError,
      'profile.introduction',
    );
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, name: ' \t ' }),
      EmptyValueError,
      'profile.name',
    );
  });
});

describe('validateFavorite', () => {
  it('returns null when no favourite is marked', () => {
    assert.equal(validateFavorite(null), null);
    assert.equal(validateFavorite(undefined), null);
  });

  it('normalises a favourite name', () => {
    assert.equal(validateFavorite('  Kiss   of Life '), 'Kiss of Life');
  });

  it('rejects malformed favourites', () => {
    assertFieldError(() => validateFavorite(42, 'entry.favorite'), InvalidTypeError, 'entry.favorite');
    assertFieldError(() => validateFavorite('   ', 'entry.favorite'), EmptyValueError, 'entry.favorite');
  });
});

describe('validateLineupEntry', () => {
  it('normalises artists and canonicalises a matching favourite', () => {
    const result = validateLineupEntry({
      day: 2,
      artists: ['  Kiss  of Life ', ' Beenzino '],
      favorite: 'KISS OF LIFE',
    });

    assert.deepEqual(result, {
      day: 2,
      artists: ['Kiss of Life', 'Beenzino'],
      favorite: 'Kiss of Life',
    });
  });

  it('treats an omitted favourite as null', () => {
    const result = validateLineupEntry({ day: 1, artists: ['빈지노'] });

    assert.equal(result.favorite, null);
  });

  it('keeps the normalised favourite when it is not listed as an artist', () => {
    const result = validateLineupEntry({ day: 1, artists: ['빈지노'], favorite: '  최 예나 ' });

    assert.equal(result.favorite, '최 예나');
  });

  it('rejects a non-object row', () => {
    assertFieldError(() => validateLineupEntry(null), InvalidTypeError, 'entry');
    assertFieldError(() => validateLineupEntry([]), InvalidTypeError, 'entry');
    assertFieldError(() => validateLineupEntry('row'), InvalidTypeError, 'entry');
  });

  it('rejects invalid and out-of-range days', () => {
    assertFieldError(
      () => validateLineupEntry({ day: 1.5, artists: ['빈지노'], favorite: null }),
      InvalidTypeError,
      'entry.day',
    );
    assertFieldError(
      () => validateLineupEntry({ day: MAX_DAY + 1, artists: ['빈지노'], favorite: null }),
      OutOfRangeError,
      'entry.day',
    );
  });

  it('rejects a missing, non-array or empty artist list', () => {
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: '빈지노', favorite: null }),
      InvalidTypeError,
      'entry.artists',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, favorite: null }),
      InvalidTypeError,
      'entry.artists',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: [], favorite: null }),
      EmptyValueError,
      'entry.artists',
    );
  });

  it('rejects blank or non-string artists at their exact index', () => {
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노', '   '], favorite: null }),
      EmptyValueError,
      'entry.artists[1]',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노', 42], favorite: null }),
      InvalidTypeError,
      'entry.artists[1]',
    );
  });

  it('rejects duplicate artists case-insensitively', () => {
    const error = assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['최예나', '이영지', ' 최예나 '], favorite: null }),
      DuplicateArtistError,
      'entry.artists[2]',
    );

    assert.match(error.message, /duplicate artist in lineup: 최예나/);
    assert.match(error.detail, /first seen at entry\.artists\[0\]/);
  });

  it('rejects malformed favourites', () => {
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노'], favorite: 7 }),
      InvalidTypeError,
      'entry.favorite',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노'], favorite: '  ' }),
      EmptyValueError,
      'entry.favorite',
    );
  });
});

describe('validateLineupEntries', () => {
  it('returns an empty list for empty input', () => {
    assert.deepEqual(validateLineupEntries([]), []);
  });

  it('normalises every row and preserves order', () => {
    const result = validateLineupEntries([
      { day: 2, artists: ['빈지노'], favorite: null },
      { day: 1, artists: [' 최예나 '], favorite: '최예나' },
    ]);

    assert.deepEqual(result, [
      { day: 2, artists: ['빈지노'], favorite: null },
      { day: 1, artists: ['최예나'], favorite: '최예나' },
    ]);
  });

  it('rejects a non-array list', () => {
    assertFieldError(() => validateLineupEntries(null), InvalidTypeError, 'lineup');
    assertFieldError(() => validateLineupEntries({}), InvalidTypeError, 'lineup');
  });

  it('includes the row index in nested field paths', () => {
    assertFieldError(
      () =>
        validateLineupEntries([
          { day: 1, artists: ['빈지노'], favorite: null },
          { day: 0, artists: ['최예나'], favorite: null },
        ]),
      OutOfRangeError,
      'lineup[1].day',
    );
    assertFieldError(
      () =>
        validateLineupEntries([
          { day: 1, artists: ['빈지노'], favorite: null },
          { day: 2, artists: ['최예나', '최예나'], favorite: null },
        ]),
      DuplicateArtistError,
      'lineup[1].artists[1]',
    );
  });

  it('rejects duplicate festival days', () => {
    const error = assertFieldError(
      () =>
        validateLineupEntries([
          { day: 1, artists: ['빈지노'], favorite: null },
          { day: 1, artists: ['최예나'], favorite: null },
        ]),
      DuplicateDayError,
      'lineup[1].day',
    );

    assert.match(error.message, /duplicate festival day in content: 1/);
    assert.match(error.detail, /first listed at lineup\[0\]\.day/);
  });
});

describe('validateContent', () => {
  it('returns a normalised copy of the default content', () => {
    const result = validateContent(CONTENT);

    assert.deepEqual(result, { profile: CONTENT.profile, lineup: CONTENT.lineup });
    assert.notEqual(result, CONTENT);
    assert.notEqual(result.profile, CONTENT.profile);
    assert.notEqual(result.lineup, CONTENT.lineup);
  });

  it('normalises nested fields', () => {
    const result = validateContent({
      profile: { greeting: '  안녕하세요  ', introduction: ' 저는 대한입니다. ', name: ' 대한 ' },
      lineup: [{ day: 3, artists: ['  Kiss   of Life '], favorite: 'kiss of life' }],
    });

    assert.deepEqual(result, {
      profile: { greeting: '안녕하세요', introduction: '저는 대한입니다.', name: '대한' },
      lineup: [{ day: 3, artists: ['Kiss of Life'], favorite: 'Kiss of Life' }],
    });
  });

  it('rejects missing or malformed top-level fields', () => {
    assertFieldError(() => validateContent(null), InvalidTypeError, 'content');
    assertFieldError(() => validateContent([]), InvalidTypeError, 'content');
    assertFieldError(() => validateContent({}), InvalidTypeError, 'content.profile');
    assertFieldError(() => validateContent({ profile: BASE_PROFILE }), InvalidTypeError, 'content.lineup');
    assertFieldError(
      () => validateContent({ profile: BASE_PROFILE, lineup: 'nope' }),
      InvalidTypeError,
      'content.lineup',
    );
  });

  it('reports nested field paths for profile and lineup errors', () => {
    assertFieldError(
      () => validateContent({ profile: { ...BASE_PROFILE, greeting: '   ' }, lineup: [] }),
      EmptyValueError,
      'content.profile.greeting',
    );
    assertFieldError(
      () =>
        validateContent({
          profile: BASE_PROFILE,
          lineup: [{ day: 1, artists: ['빈지노', ''], favorite: null }],
        }),
      EmptyValueError,
      'content.lineup[0].artists[1]',
    );
    assertFieldError(
      () =>
        validateContent({
          profile: BASE_PROFILE,
          lineup: [
            { day: 1, artists: ['빈지노'], favorite: null },
            { day: 1, artists: ['최예나'], favorite: null },
          ],
        }),
      DuplicateDayError,
      'content.lineup[1].day',
    );
  });
});

describe('index integration', () => {
  it('re-exports the validation helpers and error classes', () => {
    assert.equal(index.validateContent, validateContent);
    assert.equal(index.validateProfile, validateProfile);
    assert.equal(index.validateDay, validateDay);
    assert.equal(index.validateArtistName, validateArtistName);
    assert.equal(index.validateLineupEntry, validateLineupEntry);
    assert.equal(index.validateLineupEntries, validateLineupEntries);
    assert.equal(index.validateFavorite, validateFavorite);
    assert.equal(index.validateText, validateText);
    assert.equal(index.normalizeName, normalizeName);
    assert.equal(index.MIN_DAY, MIN_DAY);
    assert.equal(index.MAX_DAY, MAX_DAY);
    assert.equal(index.InvalidTypeError, InvalidTypeError);
    assert.equal(index.OutOfRangeError, OutOfRangeError);
    assert.equal(index.EmptyValueError, EmptyValueError);
    assert.equal(index.DuplicateArtistError, DuplicateArtistError);
    assert.equal(index.DuplicateDayError, DuplicateDayError);
    assert.equal(index.isValidationError, isValidationError);
  });

  it('throws typed errors with field paths from createLineup', () => {
    assertFieldError(() => index.createLineup(1.5, ['빈지노']), InvalidTypeError, 'day');
    assertFieldError(() => index.createLineup(MAX_DAY + 1, ['빈지노']), OutOfRangeError, 'day');
    assertFieldError(() => index.createLineup(1, ['빈지노', 42 as unknown as string]), InvalidTypeError, 'artists[1]');
    assertFieldError(() => index.createLineup(1, []), EmptyValueError, 'artists');
    assertFieldError(() => index.createLineup(1, ['최예나', '최예나']), DuplicateArtistError, 'artists[1]');
    assertFieldError(
      () => index.createLineup(1, ['빈지노'], 7 as unknown as string),
      InvalidTypeError,
      'favoriteName',
    );
  });

  it('throws typed errors with field paths from lineupFromEntry', () => {
    assertFieldError(() => index.lineupFromEntry(null as never), InvalidTypeError, 'entry');
    assertFieldError(
      () => index.lineupFromEntry({ day: 1, artists: ['빈지노'], favorite: 3 as unknown as string }),
      InvalidTypeError,
      'entry.favorite',
    );
    assertFieldError(
      () => index.lineupFromEntry({ day: 0, artists: ['빈지노'], favorite: null }),
      OutOfRangeError,
      'entry.day',
    );
    assertFieldError(
      () => index.lineupFromEntry({ day: 1, artists: ['최예나', '최예나'], favorite: null }),
      DuplicateArtistError,
      'entry.artists[1]',
    );
  });

  it('throws typed errors with row paths from createLineups', () => {
    const entries: LineupEntry[] = [
      { day: 1, artists: ['빈지노'], favorite: null },
      { day: 1, artists: ['최예나'], favorite: null },
    ];
    assertFieldError(() => index.createLineups(entries), DuplicateDayError, 'entries[1].day');
    assertFieldError(
      () =>
        index.createLineups([
          { day: 1, artists: ['빈지노'], favorite: null },
          { day: 2, artists: ['최예나', 42 as unknown as string], favorite: null },
        ]),
      InvalidTypeError,
      'entries[1].artists[1]',
    );
    assertFieldError(() => index.createLineups(null as never), InvalidTypeError, 'entries');
  });

  it('throws typed errors with content paths from formatContent', () => {
    assertFieldError(() => index.formatContent(null as never), InvalidTypeError, 'content');
    assertFieldError(
      () => index.formatContent({ profile: { ...PROFILE, greeting: '  ' }, lineup: [] }),
      EmptyValueError,
      'content.profile.greeting',
    );
    assertFieldError(
      () =>
        index.formatContent({
          profile: PROFILE,
          lineup: [{ day: 1, artists: ['빈지노', ''], favorite: null }],
        }),
      EmptyValueError,
      'content.lineup[0].artists[1]',
    );
    assertFieldError(
      () =>
        index.formatContent({
          profile: PROFILE,
          lineup: [
            { day: 1, artists: ['빈지노'], favorite: null },
            { day: 1, artists: ['최예나'], favorite: null },
          ],
        }),
      DuplicateDayError,
      'content.lineup[1].day',
    );
  });

  it('uses the typed errors from the content helpers', () => {
    assertFieldError(() => index.profileLines({ ...PROFILE, greeting: ' ' }), EmptyValueError, 'profile.greeting');
    assertFieldError(
      () => index.lineupStatement({ day: 0, artists: ['빈지노'], favorite: null }),
      OutOfRangeError,
      'entry.day',
    );
    assertFieldError(
      () => index.lineupStatement({ day: 1, artists: ['   '], favorite: null }),
      EmptyValueError,
      'entry.artists',
    );
  });
});

describe('whitespace-only boundaries', () => {
  const blankSamples = ['   ', '\t\n', '\u00a0', '\u3000\ufeff', ' \r\n\t '];

  it('rejects every whitespace-only flavour for text, names and favourites', () => {
    for (const blank of blankSamples) {
      assertFieldError(
        () => validateText(blank, 'content.profile.introduction'),
        EmptyValueError,
        'content.profile.introduction',
      );
      assertFieldError(
        () => validateArtistName(blank, 'content.lineup[0].artists[0]'),
        EmptyValueError,
        'content.lineup[0].artists[0]',
      );
      assertFieldError(() => validateFavorite(blank, 'entry.favorite'), EmptyValueError, 'entry.favorite');
    }
  });

  it('rejects whitespace-only profile fields and lineup rows', () => {
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, name: '\u00a0\u3000' }),
      EmptyValueError,
      'profile.name',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노', '\t\u00a0'], favorite: null }),
      EmptyValueError,
      'entry.artists[1]',
    );
  });
});

describe('length limits', () => {
  it('accepts text and names exactly at their documented limits', () => {
    const longestText = '가'.repeat(MAX_TEXT_LENGTH);
    const longestName = '나'.repeat(MAX_NAME_LENGTH);

    assert.equal(validateText(longestText), longestText);
    assert.equal(validateText(`   ${longestText}   `), longestText);
    assert.equal(validateArtistName(longestName), longestName);
    assert.equal(validateFavorite(longestName), longestName);
    assert.equal(
      validateProfile({ ...BASE_PROFILE, name: longestName }).name,
      longestName,
    );
  });

  it('rejects text beyond the limit with FieldTooLongError', () => {
    const error = assertFieldError(
      () => validateText('가'.repeat(MAX_TEXT_LENGTH + 1), 'content.profile.greeting'),
      FieldTooLongError,
      'content.profile.greeting',
    );

    assert.ok(error instanceof RangeError);
    assert.equal(error.code, 'too-long');
    assert.match(
      error.detail,
      new RegExp(`at most ${MAX_TEXT_LENGTH} characters, received ${MAX_TEXT_LENGTH + 1}`),
    );
  });

  it('rejects names beyond the limit at their nested field paths', () => {
    const longName = '나'.repeat(MAX_NAME_LENGTH + 1);

    assertFieldError(
      () => validateArtistName(longName, 'content.lineup[0].artists[1]'),
      FieldTooLongError,
      'content.lineup[0].artists[1]',
    );
    assertFieldError(() => validateFavorite(longName, 'entry.favorite'), FieldTooLongError, 'entry.favorite');
    assertFieldError(
      () => validateProfile({ ...BASE_PROFILE, name: longName }),
      FieldTooLongError,
      'profile.name',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노', longName], favorite: longName }),
      FieldTooLongError,
      'entry.artists[1]',
    );
    assertFieldError(
      () => validateLineupEntry({ day: 1, artists: ['빈지노'], favorite: longName }),
      FieldTooLongError,
      'entry.favorite',
    );
  });

  it('honours a custom maximum length passed to validateText', () => {
    assert.equal(validateText('abcde', 'nickname', 5), 'abcde');
    assertFieldError(() => validateText('abcdef', 'nickname', 5), FieldTooLongError, 'nickname');
  });

  it('bounds the number of artists per lineup row', () => {
    const atLimit = Array.from({ length: MAX_ARTISTS_PER_DAY }, (_, index) => `아티스트 ${index}`);
    const result = validateLineupEntry({ day: 1, artists: atLimit, favorite: null });

    assert.equal(result.artists.length, MAX_ARTISTS_PER_DAY);

    const error = assertFieldError(
      () => validateLineupEntry({ day: 1, artists: [...atLimit, '추가 아티스트'], favorite: null }),
      OutOfRangeError,
      'entry.artists',
    );
    assert.match(
      error.detail,
      new RegExp(`at most ${MAX_ARTISTS_PER_DAY} artists, received ${MAX_ARTISTS_PER_DAY + 1}`),
    );
  });
});

describe('isValidDay', () => {
  it('accepts only integers inside the supported range', () => {
    assert.equal(isValidDay(MIN_DAY), true);
    assert.equal(isValidDay(MAX_DAY), true);
    assert.equal(isValidDay(MIN_DAY - 1), false);
    assert.equal(isValidDay(MAX_DAY + 1), false);
    assert.equal(isValidDay(2.5), false);
    assert.equal(isValidDay('1'), false);
    assert.equal(isValidDay(Number.NaN), false);
    assert.equal(isValidDay(Number.POSITIVE_INFINITY), false);
    assert.equal(isValidDay(undefined), false);
    assert.equal(isValidDay(null), false);
  });
});

describe('boundary and aggregation re-exports', () => {
  it('re-exports the new constants, helpers and errors from the entry point', () => {
    assert.equal(index.MAX_TEXT_LENGTH, MAX_TEXT_LENGTH);
    assert.equal(index.MAX_NAME_LENGTH, MAX_NAME_LENGTH);
    assert.equal(index.MAX_ARTISTS_PER_DAY, MAX_ARTISTS_PER_DAY);
    assert.equal(index.FieldTooLongError, FieldTooLongError);
    assert.equal(index.AggregateValidationError, AggregateValidationError);
    assert.equal(index.isValidDay, isValidDay);
    assert.equal(index.collectContentIssues, collectContentIssues);
    assert.equal(index.assertValidContent, assertValidContent);
  });
});

describe('valid and boundary fixtures', () => {
  it('normalises the valid fixture to the expected content', () => {
    assert.deepEqual(validateContent(VALID_CONTENT), EXPECTED_VALID_CONTENT);
    assert.deepEqual(collectContentIssues(VALID_CONTENT), []);
  });

  it('accepts the boundary fixture exactly at every documented limit', () => {
    const result = validateContent(BOUNDARY_CONTENT);

    assert.deepEqual(result, EXPECTED_BOUNDARY_CONTENT);
    assert.equal(result.profile.greeting, BOUNDARY_TEXT);
    assert.equal(result.profile.greeting.length, MAX_TEXT_LENGTH);
    assert.equal(result.profile.introduction.length, MAX_TEXT_LENGTH);
    assert.equal(result.profile.name.length, MAX_NAME_LENGTH);
    assert.equal(result.lineup[0]?.day, MIN_DAY);
    assert.equal(result.lineup[0]?.artists.length, MAX_ARTISTS_PER_DAY);
    assert.equal(result.lineup[1]?.day, MAX_DAY);
    assert.equal(result.lineup[1]?.favorite, 'Kiss of Life');
    assert.deepEqual(collectContentIssues(BOUNDARY_CONTENT), []);
  });
});

describe('invalid content fixtures', () => {
  for (const fixtureCase of INVALID_CONTENT_CASES) {
    it(`rejects ${fixtureCase.name} with its exact error`, () => {
      const { expected } = fixtureCase;
      const error = captureError(() => validateContent(fixtureCase.input));

      assert.ok(error instanceof Error, 'expected an Error instance');
      assert.equal(error.name, expected.errorName);
      assert.ok(isValidationError(error));
      assert.equal(error.code, expected.code);
      assert.equal(error.fieldPath, expected.fieldPath);
      assert.equal(error.detail, expected.detail);
      assert.equal(error.message, expected.message);

      assert.deepEqual(collectContentIssues(fixtureCase.input), [
        { fieldPath: expected.fieldPath, code: expected.code, detail: expected.detail },
      ]);
    });
  }

  it('covers every validation error code with at least one fixture', () => {
    const codes = INVALID_CONTENT_CASES.map((fixtureCase) => fixtureCase.expected.code);

    assert.deepEqual([...new Set(codes)].sort(), [
      'duplicate-artist',
      'duplicate-day',
      'empty-value',
      'invalid-type',
      'out-of-range',
      'too-long',
    ]);
  });
});
