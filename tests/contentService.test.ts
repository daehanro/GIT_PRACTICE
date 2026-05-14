import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  CONTENT,
  OutOfRangeError,
  formatContent,
  isValidationError,
} from '../src/index.ts';
import {
  ContentLoadError,
  DEFAULT_CONTENT,
  formatContentError,
  loadContent,
  loadContentFromFile,
  normalizeContent,
  parseContent,
  renderContent,
  renderIntro,
  renderLineup,
} from '../src/services/contentService.ts';
import {
  BOUNDARY_CONTENT,
  BOUNDARY_FIXTURE_FILE,
  EXPECTED_BOUNDARY_CONTENT,
  EXPECTED_BOUNDARY_FILE_CONTENT,
  EXPECTED_BOUNDARY_LINES,
  EXPECTED_VALID_CONTENT,
  INVALID_FIXTURE_FILES,
  VALID_CONTENT,
} from './fixtures/content.fixtures.ts';

const fixture = (name: string): string =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

describe('loadContent', () => {
  it('returns the structured README content', () => {
    assert.equal(loadContent(), DEFAULT_CONTENT);
    assert.equal(CONTENT, DEFAULT_CONTENT);
    assert.equal(DEFAULT_CONTENT.lineup[0]?.day, 1);
  });
});

describe('normalizeContent', () => {
  it('trims profile fields and normalises artist names and favourites', () => {
    const normalized = normalizeContent({
      profile: {
        greeting: '  안녕하세요 반갑습니다.  ',
        introduction: ' 저는 대한입니다. ',
        name: '  대한  ',
      },
      lineup: [
        { day: 1, artists: ['  빈지노 ', 'Kiss   of Life'], favorite: 'kiss of life' },
      ],
    });

    assert.deepEqual(normalized.profile, {
      greeting: '안녕하세요 반갑습니다.',
      introduction: '저는 대한입니다.',
      name: '대한',
    });
    assert.deepEqual(normalized.lineup[0]?.artists, ['빈지노', 'Kiss of Life']);
    assert.equal(normalized.lineup[0]?.favorite, 'Kiss of Life');
  });

  it('throws typed validation errors carrying the nested field path', () => {
    assert.throws(
      () =>
        normalizeContent({
          profile: CONTENT.profile,
          lineup: [{ day: 9, artists: ['빈지노'], favorite: null }],
        }),
      (error: unknown) => {
        assert.ok(error instanceof OutOfRangeError);
        assert.ok(isValidationError(error));
        assert.equal(error.fieldPath, 'content.lineup[0].day');
        assert.equal(error.code, 'out-of-range');
        return true;
      },
    );
  });
});

describe('parseContent', () => {
  it('parses and validates JSON text', () => {
    const parsed = parseContent(JSON.stringify(CONTENT));

    assert.equal(parsed.profile.name, '대한');
    assert.deepEqual(parsed.lineup[0], {
      day: 1,
      artists: ['빈지노', '키스오브라이프', '최예나'],
      favorite: '최예나',
    });
  });

  it('rejects non-string input', () => {
    assert.throws(() => parseContent(null), TypeError);
    assert.throws(() => parseContent(Buffer.from('{}')), TypeError);
  });

  it('rejects blank text', () => {
    assert.throws(
      () => parseContent('   '),
      (error: unknown) => isValidationError(error) && error.code === 'empty-value',
    );
  });

  it('rejects malformed JSON', () => {
    assert.throws(
      () => parseContent('{ "profile": '),
      (error: unknown) =>
        isValidationError(error) &&
        error.code === 'invalid-type' &&
        /must be valid JSON/.test(error.message),
    );
  });

  it('reports structural problems with the content field path', () => {
    const text = JSON.stringify({
      profile: CONTENT.profile,
      lineup: [{ day: 1, artists: [], favorite: null }],
    });

    assert.throws(
      () => parseContent(text),
      (error: unknown) =>
        isValidationError(error) &&
        error.code === 'empty-value' &&
        error.fieldPath === 'content.lineup[0].artists',
    );
  });
});

describe('loadContentFromFile', () => {
  it('reads and validates a JSON fixture', () => {
    const loaded = loadContentFromFile(fixture('content.json'));

    assert.equal(loaded.lineup[0]?.day, 2);
    assert.deepEqual(loaded.lineup[0]?.artists, ['빈지노', 'Kiss of Life']);
    assert.equal(loaded.lineup[0]?.favorite, 'Kiss of Life');
  });

  it('surfaces validation errors from the file content', () => {
    assert.throws(
      () => loadContentFromFile(fixture('invalid-content.json')),
      (error: unknown) =>
        error instanceof OutOfRangeError && error.fieldPath === 'content.lineup[0].day',
    );
  });

  it('wraps unreadable files in ContentLoadError', () => {
    assert.throws(
      () => loadContentFromFile(fixture('does-not-exist.json')),
      (error: unknown) =>
        error instanceof ContentLoadError &&
        /could not be read/.test(error.message) &&
        error.fieldPath.includes('does-not-exist.json'),
    );
  });

  it('rejects invalid path arguments', () => {
    assert.throws(() => loadContentFromFile(null), TypeError);
    assert.throws(
      () => loadContentFromFile('   '),
      (error: unknown) => isValidationError(error) && error.code === 'empty-value',
    );
  });
});

describe('renderIntro', () => {
  it('renders the greeting and introduction lines', () => {
    assert.equal(renderIntro(), '안녕하세요 반갑습니다.\n저는 대한입니다.');
  });

  it('normalises profile fields before rendering', () => {
    const intro = renderIntro({
      profile: { greeting: '  안녕  ', introduction: ' 반가워요 ', name: ' 대한 ' },
      lineup: [],
    });

    assert.equal(intro, '안녕\n반가워요');
  });

  it('rejects blank profile fields', () => {
    assert.throws(
      () =>
        renderIntro({
          profile: { greeting: '   ', introduction: '저는 대한입니다.', name: '대한' },
          lineup: [],
        }),
      (error: unknown) =>
        isValidationError(error) && error.fieldPath === 'content.profile.greeting',
    );
  });
});

describe('renderLineup', () => {
  it('renders the default lineup sentence and favourite sentence', () => {
    assert.equal(
      renderLineup(),
      [
        '국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나',
        '저는 최예나 좋아합니다.',
      ].join('\n'),
    );
  });

  it('normalises artist names and matches the favourite case-insensitively', () => {
    const content = {
      profile: CONTENT.profile,
      lineup: [
        { day: 2, artists: ['Kiss  of Life', ' 빈지노 '], favorite: 'kiss of life' },
      ],
    };

    assert.equal(
      renderLineup(content),
      ['국민대 라인업 2일차 Kiss of Life, 빈지노', '저는 Kiss of Life 좋아합니다.'].join(
        '\n',
      ),
    );
  });

  it('omits the favourite sentence when the favourite is not in the lineup', () => {
    const content = {
      profile: CONTENT.profile,
      lineup: [{ day: 2, artists: ['빈지노'], favorite: '최예나' }],
    };

    assert.equal(renderLineup(content), '국민대 라인업 2일차 빈지노');
  });

  it('returns an empty string when there are no lineup rows', () => {
    assert.equal(renderLineup({ profile: CONTENT.profile, lineup: [] }), '');
  });
});

describe('renderContent', () => {
  it('renders the introduction, a blank line and the lineup', () => {
    assert.equal(
      renderContent(),
      [
        '안녕하세요 반갑습니다.',
        '저는 대한입니다.',
        '',
        '국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나',
        '저는 최예나 좋아합니다.',
      ].join('\n'),
    );
  });

  it('matches the domain entry point formatContent output', () => {
    assert.equal(renderContent(), formatContent());

    const content = {
      profile: CONTENT.profile,
      lineup: [{ day: 3, artists: ['  빈지노 '], favorite: null }],
    };
    assert.equal(renderContent(content), formatContent(content));
  });

  it('renders only the introduction when there are no lineup rows', () => {
    assert.equal(
      renderContent({ profile: CONTENT.profile, lineup: [] }),
      '안녕하세요 반갑습니다.\n저는 대한입니다.',
    );
  });

  it('rejects malformed content with typed errors', () => {
    assert.throws(() => renderContent(null as never), TypeError);
    assert.throws(
      () => renderContent({ profile: CONTENT.profile, lineup: 'nope' as never }),
      (error: unknown) => isValidationError(error) && error.code === 'invalid-type',
    );
  });
});

describe('formatContentError', () => {
  it('formats validation errors with the field path and code', () => {
    const error = new OutOfRangeError(
      'content.lineup[0].day',
      'must be between 1 and 5, received 9',
    );

    assert.equal(
      formatContentError(error),
      'content.lineup[0].day: must be between 1 and 5, received 9 (out-of-range)',
    );
  });

  it('formats content load errors without a stack trace', () => {
    const formatted = formatContentError(
      new ContentLoadError('missing.json', 'could not be read: ENOENT'),
    );

    assert.equal(formatted, 'missing.json: could not be read: ENOENT');
    assert.ok(!formatted.includes('    at '));
  });

  it('formats generic errors and non-error values', () => {
    assert.equal(formatContentError(new Error('boom')), 'Error: boom');
    assert.equal(formatContentError('nope'), 'unexpected error: string ("nope")');
    assert.equal(formatContentError(undefined), 'unexpected error: undefined');
  });
});

describe('content fixtures', () => {
  it('parses the valid and boundary fixtures as JSON text', () => {
    assert.deepEqual(parseContent(JSON.stringify(VALID_CONTENT)), EXPECTED_VALID_CONTENT);
    assert.deepEqual(parseContent(JSON.stringify(BOUNDARY_CONTENT)), EXPECTED_BOUNDARY_CONTENT);
  });

  it('loads the boundary fixture file and normalises every boundary value', () => {
    const loaded = loadContentFromFile(fixture(BOUNDARY_FIXTURE_FILE));

    assert.deepEqual(loaded, EXPECTED_BOUNDARY_FILE_CONTENT);
  });

  it('renders the boundary fixture into the expected README lines', () => {
    const loaded = loadContentFromFile(fixture(BOUNDARY_FIXTURE_FILE));

    assert.equal(renderContent(loaded), EXPECTED_BOUNDARY_LINES.join('\n'));
    assert.equal(renderLineup(loaded), EXPECTED_BOUNDARY_LINES.slice(3).join('\n'));
    assert.equal(renderIntro(loaded), EXPECTED_BOUNDARY_LINES.slice(0, 2).join('\n'));
  });

  for (const invalid of INVALID_FIXTURE_FILES) {
    it(`reports the exact error for ${invalid.file}`, () => {
      assert.throws(
        () => loadContentFromFile(fixture(invalid.file)),
        (error: unknown) => {
          assert.ok(error instanceof Error, 'expected an Error instance');
          assert.equal(error.name, invalid.expected.errorName);
          assert.ok(isValidationError(error));
          assert.equal(error.code, invalid.expected.code);
          assert.equal(error.fieldPath, invalid.expected.fieldPath);
          assert.equal(error.detail, invalid.expected.detail);
          assert.equal(error.message, invalid.expected.message);
          return true;
        },
      );
    });
  }
});
