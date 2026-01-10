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
