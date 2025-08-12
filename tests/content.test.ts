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
