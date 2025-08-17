import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  DAY_SUFFIX,
  LINEUP_ENTRIES,
  LINEUP_PREFIX,
  favoriteStatement,
  findLineupEntry,
  lineupStatement,
} from '../src/content/lineup.ts';
import { PROFILE, profileLines } from '../src/content/profile.ts';
import type { LineupEntry, Profile } from '../src/content/types.ts';
import { CONTENT, formatContent } from '../src/index.ts';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

describe('PROFILE content', () => {
  it('mirrors the Korean self-introduction from the README', () => {
    assert.equal(PROFILE.greeting, '안녕하세요 반갑습니다.');
    assert.equal(PROFILE.introduction, '저는 대한입니다.');
    assert.equal(PROFILE.name, '대한');
  });

  it('returns the profile lines in README order', () => {
    assert.deepEqual(profileLines(), ['안녕하세요 반갑습니다.', '저는 대한입니다.']);
  });

  it('trims surrounding whitespace when rendering lines', () => {
    const profile: Profile = {
      greeting: '  안녕하세요 반갑습니다.  ',
      introduction: ' 저는 대한입니다. ',
      name: '대한',
    };

    assert.deepEqual(profileLines(profile), ['안녕하세요 반갑습니다.', '저는 대한입니다.']);
  });

  it('rejects a non-object profile', () => {
    assert.throws(() => profileLines(null as unknown as Profile), TypeError);
    assert.throws(() => profileLines([] as unknown as Profile), TypeError);
  });

  it('rejects non-string or blank profile fields', () => {
    assert.throws(
      () => profileLines({ ...PROFILE, greeting: 42 as unknown as string }),
      TypeError,
    );
    assert.throws(() => profileLines({ ...PROFILE, introduction: '   ' }), RangeError);
  });
});

describe('LINEUP_ENTRIES content', () => {
  it('mirrors the day 1 lineup from the README', () => {
    assert.equal(LINEUP_ENTRIES.length, 1);
    const entry = findLineupEntry(1);

    assert.ok(entry);
    assert.equal(entry.day, 1);
    assert.deepEqual(entry.artists, ['빈지노', '키스오브라이프', '최예나']);
    assert.equal(entry.favorite, '최예나');
  });

  it('exposes the Korean sentence building blocks', () => {
    assert.equal(DAY_SUFFIX, '일차');
    assert.equal(LINEUP_PREFIX, '국민대 라인업');
  });
});

describe('findLineupEntry', () => {
  it('returns undefined for a day that is not listed', () => {
    assert.equal(findLineupEntry(2), undefined);
  });

  it('rejects a non-integer day', () => {
    assert.throws(() => findLineupEntry(1.5), TypeError);
    assert.throws(() => findLineupEntry(Number.NaN), TypeError);
  });

  it('rejects a non-array entry list', () => {
    assert.throws(
      () => findLineupEntry(1, null as unknown as readonly LineupEntry[]),
      TypeError,
    );
  });
});

describe('lineupStatement', () => {
  it('renders the Korean lineup sentence', () => {
    assert.equal(
      lineupStatement({ day: 1, artists: ['빈지노', '키스오브라이프', '최예나'], favorite: '최예나' }),
      '국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나',
    );
  });

  it('normalises whitespace and drops blank artist names', () => {
    assert.equal(
      lineupStatement({ day: 3, artists: ['  Kiss   of Life ', '', '   '], favorite: null }),
      '국민대 라인업 3일차 Kiss of Life',
    );
  });

  it('rejects an invalid entry shape', () => {
    assert.throws(() => lineupStatement(null as unknown as LineupEntry), TypeError);
    assert.throws(
      () => lineupStatement({ day: 1.5, artists: ['빈지노'], favorite: null }),
      TypeError,
    );
    assert.throws(
      () =>
        lineupStatement({
          day: 1,
          artists: '빈지노' as unknown as readonly string[],
          favorite: null,
        }),
      TypeError,
    );
    assert.throws(
      () =>
        lineupStatement({
          day: 1,
          artists: ['빈지노', 7 as unknown as string],
          favorite: null,
        }),
      TypeError,
    );
  });

  it('rejects an entry without any usable artist', () => {
    assert.throws(
      () => lineupStatement({ day: 1, artists: ['  ', ''], favorite: null }),
      RangeError,
    );
  });
});

describe('favoriteStatement', () => {
  it('renders the Korean favourite sentence', () => {
    assert.equal(favoriteStatement('최예나'), '저는 최예나 좋아합니다.');
  });

  it('returns an empty string for null or blank input', () => {
    assert.equal(favoriteStatement(null), '');
    assert.equal(favoriteStatement('   '), '');
  });

  it('rejects non-string input', () => {
    assert.throws(() => favoriteStatement(42 as unknown as string), TypeError);
  });
});

describe('README copy preservation', () => {
  it('keeps the original Korean introduction lines in README.md', () => {
    assert.match(readme, /^안녕하세요 반갑습니다\.\s*$/m);
    assert.match(readme, /^저는 대한입니다\.\s*$/m);
    assert.match(readme, /^국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나\s*$/m);
    assert.match(readme, /^저는 최예나 좋아합니다\.\s*$/m);
  });

  it('renders only lines that appear verbatim in README.md', () => {
    for (const line of formatContent().split('\n')) {
      if (line.length === 0) {
        continue;
      }
      assert.ok(readme.includes(line), `README.md is missing the line: ${line}`);
    }
  });

  it('derives the default content object from the content modules', () => {
    assert.equal(CONTENT.profile, PROFILE);
    assert.equal(CONTENT.lineup, LINEUP_ENTRIES);
  });
});
