import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AggregateValidationError,
  ContentValidationError,
  DuplicateArtistError,
  DuplicateDayError,
  EmptyValueError,
  FieldTooLongError,
  InvalidTypeError,
  OutOfRangeError,
  describeValue,
  formatValidationIssue,
  isAggregateValidationError,
  isValidationError,
  joinPath,
} from '../src/core/errors.ts';
import type { ValidationError, ValidationErrorCode, ValidationIssue } from '../src/core/errors.ts';

describe('error hierarchy', () => {
  it('keeps the matching native prototypes', () => {
    const typeError = new InvalidTypeError('day', 'must be an integer');
    const outOfRange = new OutOfRangeError('day', 'must be between 1 and 5');
    const tooLong = new FieldTooLongError('greeting', 'must be at most 200 characters');
    const emptyValue = new EmptyValueError('artists', 'must not be blank');
    const duplicateArtist = new DuplicateArtistError('artists[1]', 'duplicate artist in lineup: 최예나');
    const duplicateDay = new DuplicateDayError('lineup[1].day', 'duplicate festival day in content: 1');

    assert.ok(typeError instanceof TypeError);
    assert.equal(typeError instanceof RangeError, false);
    assert.ok(outOfRange instanceof RangeError);
    assert.ok(tooLong instanceof RangeError);
    assert.ok(tooLong instanceof ContentValidationError);
    assert.ok(emptyValue instanceof RangeError);
    assert.equal(duplicateArtist instanceof RangeError, false);
    assert.equal(duplicateDay instanceof TypeError, false);
  });

  it('lets every validation error pass the shared instanceof check', () => {
    const errors: Error[] = [
      new InvalidTypeError('day', 'bad type'),
      new OutOfRangeError('day', 'bad day'),
      new FieldTooLongError('greeting', 'too long'),
      new EmptyValueError('artists', 'empty'),
      new DuplicateArtistError('artists[1]', 'duplicate artist in lineup: 최예나'),
      new DuplicateDayError('lineup[1].day', 'duplicate festival day in content: 1'),
    ];

    for (const error of errors) {
      assert.ok(error instanceof ContentValidationError, error.name);
      assert.ok(isValidationError(error), error.name);
    }
  });

  it('ignores unrelated errors and non-error values', () => {
    assert.equal(new Error('plain') instanceof ContentValidationError, false);
    assert.equal(new TypeError('plain') instanceof ContentValidationError, false);
    assert.equal(isValidationError(new TypeError('plain')), false);
    assert.equal(isValidationError('nope'), false);
    assert.equal(isValidationError(null), false);
    assert.equal(isValidationError(undefined), false);
  });

  it('assigns a distinct code and name to every concrete error', () => {
    const errors: ValidationError[] = [
      new InvalidTypeError('a', 'detail'),
      new OutOfRangeError('a', 'detail'),
      new FieldTooLongError('a', 'detail'),
      new EmptyValueError('a', 'detail'),
      new DuplicateArtistError('a', 'detail'),
      new DuplicateDayError('a', 'detail'),
    ];
    const names = new Set(errors.map((error) => error.name));
    const codes = new Set<ValidationErrorCode>(errors.map((error) => error.code));

    assert.equal(names.size, errors.length);
    assert.equal(codes.size, errors.length);
  });

  it('prefixes the message with the field path and exposes the detail', () => {
    const error = new DuplicateArtistError(
      'content.lineup[0].artists[2]',
      'duplicate artist in lineup: 최예나',
    );

    assert.equal(error.name, 'DuplicateArtistError');
    assert.equal(error.code, 'duplicate-artist');
    assert.equal(error.fieldPath, 'content.lineup[0].artists[2]');
    assert.equal(error.detail, 'duplicate artist in lineup: 최예나');
    assert.equal(
      error.message,
      'content.lineup[0].artists[2]: duplicate artist in lineup: 최예나',
    );
  });

  it('omits the path prefix when the path is empty', () => {
    const error = new InvalidTypeError('', 'must be an object');

    assert.equal(error.message, 'must be an object');
    assert.equal(error.fieldPath, '');
  });
});

describe('describeValue', () => {
  it('describes primitives and containers safely', () => {
    assert.equal(describeValue(undefined), 'undefined');
    assert.equal(describeValue(null), 'null');
    assert.equal(describeValue([1, 2]), 'an array');
    assert.equal(describeValue('최예나'), 'string ("최예나")');
    assert.equal(describeValue(42), 'number (42)');
    assert.equal(describeValue({}), 'an object');
    assert.equal(describeValue(() => 1), 'a function');
    assert.equal(describeValue(true), 'boolean (true)');
    assert.equal(describeValue(10n), 'bigint (10)');
  });
});

describe('FieldTooLongError', () => {
  it('reports code, name and field path like every other validation error', () => {
    const error = new FieldTooLongError(
      'content.profile.greeting',
      'must be at most 200 characters, received 240',
    );

    assert.equal(error.name, 'FieldTooLongError');
    assert.equal(error.code, 'too-long');
    assert.equal(error.fieldPath, 'content.profile.greeting');
    assert.equal(error.detail, 'must be at most 200 characters, received 240');
    assert.equal(
      error.message,
      'content.profile.greeting: must be at most 200 characters, received 240',
    );
  });
});

describe('formatValidationIssue', () => {
  it('formats collected issues and thrown errors identically', () => {
    const issue: ValidationIssue = {
      fieldPath: 'content.lineup[0].day',
      code: 'out-of-range',
      detail: 'must be between 1 and 5, received 9',
    };
    const error = new OutOfRangeError(issue.fieldPath, issue.detail);

    assert.equal(
      formatValidationIssue(issue),
      'content.lineup[0].day: must be between 1 and 5, received 9 (out-of-range)',
    );
    assert.equal(formatValidationIssue(error), formatValidationIssue(issue));
  });

  it('omits the path prefix for rootless issues', () => {
    assert.equal(
      formatValidationIssue({ fieldPath: '', code: 'invalid-type', detail: 'must be an object' }),
      'must be an object (invalid-type)',
    );
  });
});

describe('AggregateValidationError', () => {
  const issues: ValidationIssue[] = [
    { fieldPath: 'content.profile.greeting', code: 'empty-value', detail: 'must not be blank' },
    {
      fieldPath: 'content.lineup[0].day',
      code: 'out-of-range',
      detail: 'must be between 1 and 5, received 9',
    },
  ];

  it('joins every issue into one readable message', () => {
    const error = new AggregateValidationError(issues);

    assert.equal(error.name, 'AggregateValidationError');
    assert.equal(error.fieldPath, 'content');
    assert.equal(
      error.message,
      'content: 2 validation issues: content.profile.greeting: must not be blank (empty-value); ' +
        'content.lineup[0].day: must be between 1 and 5, received 9 (out-of-range)',
    );
  });

  it('uses singular wording for a single issue and handles an empty list', () => {
    const single = new AggregateValidationError([issues[0] as ValidationIssue], 'content');

    assert.match(single.message, /^content: 1 validation issue: content\.profile\.greeting/);
    assert.equal(new AggregateValidationError([]).message, 'content: no validation issues');
  });

  it('copies issues defensively so later mutations do not leak in', () => {
    const source: ValidationIssue[] = [...issues];
    const error = new AggregateValidationError(source);

    source.length = 0;

    assert.equal(error.issues.length, 2);
    assert.deepEqual(error.issues, issues);
    assert.equal(Object.isFrozen(error.issues), true);
  });

  it('is distinct from single-field validation errors', () => {
    const error = new AggregateValidationError(issues);

    assert.ok(isAggregateValidationError(error));
    assert.equal(isValidationError(error), false);
    assert.equal(error instanceof ContentValidationError, false);
    assert.equal(error instanceof TypeError, false);
    assert.equal(error instanceof RangeError, false);
    assert.equal(isAggregateValidationError(new Error('plain')), false);
    assert.equal(isAggregateValidationError(null), false);
  });
});

describe('joinPath', () => {
  it('joins nested paths and keeps root keys bare', () => {
    assert.equal(joinPath('', 'day'), 'day');
    assert.equal(joinPath('content', 'profile'), 'content.profile');
    assert.equal(joinPath('content.lineup[0]', 'artists'), 'content.lineup[0].artists');
  });
});
