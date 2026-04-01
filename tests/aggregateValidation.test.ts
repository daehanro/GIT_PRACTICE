import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AggregateValidationError,
  FieldTooLongError,
  InvalidTypeError,
  isAggregateValidationError,
  isValidationError,
} from '../src/core/errors.ts';
import {
  MAX_ARTISTS_PER_DAY,
  MAX_NAME_LENGTH,
  MAX_TEXT_LENGTH,
  assertValidContent,
  collectContentIssues,
  validateContent,
} from '../src/core/validateContent.ts';
import {
  DEFAULT_CONTENT,
  formatContentError,
  normalizeContentWithFallback,
  parseContent,
} from '../src/services/contentService.ts';
import * as index from '../src/index.ts';
import { CONTENT } from '../src/index.ts';

function captureError(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  assert.fail('expected the call to throw');
}

describe('collectContentIssues', () => {
  it('returns an empty list for valid content without throwing', () => {
    assert.deepEqual(collectContentIssues(CONTENT), []);
    assert.deepEqual(collectContentIssues(validateContent(CONTENT)), []);

    const normalised = collectContentIssues({
      profile: { greeting: '  안녕  ', introduction: ' 소개 ', name: ' 대한 ' },
      lineup: [{ day: 1, artists: ['  빈지노 ', 'Beenzino'], favorite: 'beenzino' }],
    });

    // `빈지노` and `Beenzino` are distinct names, so only the duplicate check
    // would fire here; the favourite is not validated against artists.
    assert.deepEqual(normalised, []);
  });

  it('reports every problem across profile and lineup in a single pass', () => {
    const issues = collectContentIssues({
      profile: { greeting: '   ', introduction: '저는 대한입니다.', name: '\t' },
      lineup: [
        { day: 9, artists: ['빈지노', '   ', 42], favorite: 7 },
        { day: 1, artists: [] },
        { day: 1, artists: ['최예나', '최예나'], favorite: '   ' },
        'row',
      ],
    });

    assert.deepEqual(issues, [
      { fieldPath: 'content.profile.greeting', code: 'empty-value', detail: 'must not be blank' },
      {
        fieldPath: 'content.profile.name',
        code: 'empty-value',
        detail: 'profile name must not be blank',
      },
      {
        fieldPath: 'content.lineup[0].day',
        code: 'out-of-range',
        detail: 'must be between 1 and 5, received 9',
      },
      {
        fieldPath: 'content.lineup[0].artists[1]',
        code: 'empty-value',
        detail: 'artist name must not be blank',
      },
      {
        fieldPath: 'content.lineup[0].artists[2]',
        code: 'invalid-type',
        detail: 'must be a string, received number (42)',
      },
      {
        fieldPath: 'content.lineup[0].favorite',
        code: 'invalid-type',
        detail: 'must be a string or null, received number (7)',
      },
      {
        fieldPath: 'content.lineup[1].artists',
        code: 'empty-value',
        detail: 'must contain at least one artist',
      },
      {
        fieldPath: 'content.lineup[2].artists[1]',
        code: 'duplicate-artist',
        detail: 'duplicate artist in lineup: 최예나 (first seen at content.lineup[2].artists[0])',
      },
      {
        fieldPath: 'content.lineup[2].favorite',
        code: 'empty-value',
        detail: 'favourite artist must not be blank',
      },
      {
        fieldPath: 'content.lineup[2].day',
        code: 'duplicate-day',
        detail: 'duplicate festival day in content: 1 (first listed at content.lineup[1].day)',
      },
      {
        fieldPath: 'content.lineup[3]',
        code: 'invalid-type',
        detail: 'must be an object, received string ("row")',
      },
    ]);
  });

  it('returns a single root issue for non-object content', () => {
    assert.deepEqual(collectContentIssues(null), [
      { fieldPath: 'content', code: 'invalid-type', detail: 'must be an object, received null' },
    ]);
    assert.deepEqual(collectContentIssues([], 'draft'), [
      { fieldPath: 'draft', code: 'invalid-type', detail: 'must be an object, received an array' },
    ]);
  });

  it('reports missing or malformed top-level fields with their field paths', () => {
    assert.deepEqual(collectContentIssues({ lineup: [] }), [
      {
        fieldPath: 'content.profile',
        code: 'invalid-type',
        detail: 'must be an object, received undefined',
      },
    ]);
    assert.deepEqual(collectContentIssues({ profile: CONTENT.profile, lineup: 'nope' }), [
      {
        fieldPath: 'content.lineup',
        code: 'invalid-type',
        detail: 'must be an array, received string ("nope")',
      },
    ]);
    assert.deepEqual(collectContentIssues({ profile: [], lineup: undefined }), [
      {
        fieldPath: 'content.profile',
        code: 'invalid-type',
        detail: 'must be an object, received an array',
      },
      {
        fieldPath: 'content.lineup',
        code: 'invalid-type',
        detail: 'must be an array, received undefined',
      },
    ]);
  });

  it('reports length-limit and artist-count overflow issues', () => {
    const tooManyArtists = Array.from(
      { length: MAX_ARTISTS_PER_DAY + 1 },
      (_, position) => `아티스트 ${position}`,
    );
    const longName = '가'.repeat(MAX_NAME_LENGTH + 21);

    const issues = collectContentIssues({
      profile: { ...CONTENT.profile, greeting: '가'.repeat(MAX_TEXT_LENGTH + 1) },
      lineup: [
        { day: 1, artists: tooManyArtists, favorite: longName },
        { day: 2, artists: ['빈지노', longName], favorite: null },
      ],
    });

    assert.deepEqual(issues, [
      {
        fieldPath: 'content.profile.greeting',
        code: 'too-long',
        detail: `must be at most ${MAX_TEXT_LENGTH} characters, received ${MAX_TEXT_LENGTH + 1}`,
      },
      {
        fieldPath: 'content.lineup[0].artists',
        code: 'out-of-range',
        detail: `must contain at most ${MAX_ARTISTS_PER_DAY} artists, received ${MAX_ARTISTS_PER_DAY + 1}`,
      },
      {
        fieldPath: 'content.lineup[0].favorite',
        code: 'too-long',
        detail: `favourite artist must be at most ${MAX_NAME_LENGTH} characters, received ${MAX_NAME_LENGTH + 21}`,
      },
      {
        fieldPath: 'content.lineup[1].artists[1]',
        code: 'too-long',
        detail: `artist name must be at most ${MAX_NAME_LENGTH} characters, received ${MAX_NAME_LENGTH + 21}`,
      },
    ]);
  });
});

describe('assertValidContent', () => {
  it('returns a normalised copy when the content is valid', () => {
    const input = {
      profile: { greeting: '  안녕  ', introduction: ' 소개 ', name: ' 대한 ' },
      lineup: [{ day: 3, artists: ['  Kiss   of Life '], favorite: 'kiss of life' }],
    };
    const result = assertValidContent(input);

    assert.deepEqual(result, {
      profile: { greeting: '안녕', introduction: '소개', name: '대한' },
      lineup: [{ day: 3, artists: ['Kiss of Life'], favorite: 'Kiss of Life' }],
    });
    assert.notEqual(result, input);
  });

  it('throws one AggregateValidationError listing every issue', () => {
    const error = captureError(() =>
      assertValidContent({
        profile: { ...CONTENT.profile, greeting: '  ' },
        lineup: [{ day: 7, artists: ['빈지노'], favorite: null }],
      }),
    );

    assert.ok(error instanceof AggregateValidationError);
    assert.ok(isAggregateValidationError(error));
    assert.equal(error.fieldPath, 'content');
    assert.equal(error.issues.length, 2);
    assert.equal(isValidationError(error), false);
    assert.match(error.message, /^content: 2 validation issues: /);
    assert.match(error.message, /content\.profile\.greeting: must not be blank \(empty-value\)/);
    assert.match(
      error.message,
      /content\.lineup\[0\]\.day: must be between 1 and 5, received 7 \(out-of-range\)/,
    );
  });

  it('formats a single issue with singular wording', () => {
    const error = captureError(() =>
      assertValidContent({
        profile: CONTENT.profile,
        lineup: [{ day: 0, artists: ['빈지노'], favorite: null }],
      }),
    );

    assert.ok(error instanceof AggregateValidationError);
    assert.equal(
      error.message,
      'content: 1 validation issue: content.lineup[0].day: must be between 1 and 5, received 0 (out-of-range)',
    );
    assert.equal(formatContentError(error), error.message);
  });

  it('honours a custom root path for issues and messages', () => {
    const error = captureError(() => assertValidContent(null, 'draft'));

    assert.ok(error instanceof AggregateValidationError);
    assert.equal(error.fieldPath, 'draft');
    assert.deepEqual(error.issues, [
      { fieldPath: 'draft', code: 'invalid-type', detail: 'must be an object, received null' },
    ]);
    assert.equal(
      error.message,
      'draft: 1 validation issue: draft: must be an object, received null (invalid-type)',
    );
  });
});

describe('normalizeContentWithFallback', () => {
  it('falls back to the default content when nothing is supplied', () => {
    const fromDefault = normalizeContentWithFallback();
    const fromUndefined = normalizeContentWithFallback(undefined);
    const fromNull = normalizeContentWithFallback(null);

    assert.deepEqual(fromDefault, validateContent(DEFAULT_CONTENT));
    assert.deepEqual(fromUndefined, fromDefault);
    assert.deepEqual(fromNull, fromDefault);
    assert.notEqual(fromDefault, DEFAULT_CONTENT);
  });

  it('fills only the omitted top-level fields', () => {
    assert.deepEqual(normalizeContentWithFallback({}), validateContent(DEFAULT_CONTENT));

    const emptyLineup = normalizeContentWithFallback({ lineup: [] });
    assert.deepEqual(emptyLineup.profile, CONTENT.profile);
    assert.deepEqual(emptyLineup.lineup, []);

    const customProfile = normalizeContentWithFallback({
      profile: { greeting: '  안녕  ', introduction: ' 소개 ', name: ' 대한 ' },
    });
    assert.deepEqual(customProfile.profile, {
      greeting: '안녕',
      introduction: '소개',
      name: '대한',
    });
    assert.deepEqual(customProfile.lineup, CONTENT.lineup);
  });

  it('normalises rows whose optional favourite is omitted', () => {
    const result = normalizeContentWithFallback({
      profile: CONTENT.profile,
      lineup: [{ day: 3, artists: ['  빈지노 '], favorite: undefined }],
    });

    assert.deepEqual(result.lineup, [{ day: 3, artists: ['빈지노'], favorite: null }]);
  });

  it('still rejects malformed values that are present', () => {
    assert.throws(
      () => normalizeContentWithFallback({ profile: { greeting: '   ' } as never }),
      (error: unknown) =>
        isValidationError(error) && error.fieldPath === 'content.profile.greeting',
    );
    assert.throws(
      () => normalizeContentWithFallback({ lineup: 'nope' as never }),
      (error: unknown) => error instanceof InvalidTypeError && error.fieldPath === 'content.lineup',
    );
    assert.throws(
      () => normalizeContentWithFallback('nope' as never),
      (error: unknown) => error instanceof InvalidTypeError && error.fieldPath === 'content',
    );
    assert.throws(
      () => normalizeContentWithFallback([] as never),
      (error: unknown) =>
        error instanceof InvalidTypeError &&
        error.detail === 'must be an object, received an array',
    );
  });
});

describe('parseContent BOM handling', () => {
  it('accepts JSON text prefixed with a UTF-8 byte order mark', () => {
    const plain = parseContent(JSON.stringify(CONTENT));
    const withBom = parseContent(`\uFEFF${JSON.stringify(CONTENT)}`);

    assert.deepEqual(withBom, plain);
  });

  it('treats a BOM-only document as blank', () => {
    assert.throws(
      () => parseContent('\uFEFF   '),
      (error: unknown) => isValidationError(error) && error.code === 'empty-value',
    );
  });

  it('still reports malformed JSON as invalid-type', () => {
    assert.throws(
      () => parseContent('\uFEFF{ "profile": '),
      (error: unknown) =>
        isValidationError(error) &&
        error.code === 'invalid-type' &&
        /must be valid JSON/.test(error.detail),
    );
  });
});

describe('service and entry point integration', () => {
  it('formats length and aggregate errors without a stack trace', () => {
    const tooLong = formatContentError(
      new FieldTooLongError('content.profile.greeting', 'must be at most 200 characters, received 201'),
    );
    assert.equal(
      tooLong,
      'content.profile.greeting: must be at most 200 characters, received 201 (too-long)',
    );
    assert.ok(!tooLong.includes('\n'));

    const aggregate = formatContentError(
      new AggregateValidationError([
        { fieldPath: 'content.profile.name', code: 'empty-value', detail: 'profile name must not be blank' },
      ]),
    );
    assert.equal(
      aggregate,
      'content: 1 validation issue: content.profile.name: profile name must not be blank (empty-value)',
    );
    assert.ok(!aggregate.includes('\n'));
  });

  it('re-exports the aggregation and fallback helpers from the entry point', () => {
    assert.equal(index.collectContentIssues, collectContentIssues);
    assert.equal(index.assertValidContent, assertValidContent);
    assert.equal(index.normalizeContentWithFallback, normalizeContentWithFallback);
    assert.equal(index.AggregateValidationError, AggregateValidationError);
    assert.equal(index.FieldTooLongError, FieldTooLongError);
    assert.equal(index.isAggregateValidationError, isAggregateValidationError);
  });
});
