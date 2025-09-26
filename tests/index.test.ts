import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CONTENT,
  MAX_DAY,
  MIN_DAY,
  createLineup,
  createLineups,
  findFavorite,
  formatContent,
  formatLineup,
  lineupFromEntry,
  normalizeName,
} from '../src/index.ts';

describe('normalizeName', () => {
  it('trims surrounding whitespace', () => {
    assert.equal(normalizeName('  빈지노  '), '빈지노');
  });

  it('collapses repeated internal whitespace', () => {
    assert.equal(normalizeName('Kiss   of\tLife'), 'Kiss of Life');
  });

  it('returns an empty string for blank input', () => {
    assert.equal(normalizeName('   '), '');
  });
});

describe('createLineup', () => {
  it('builds a lineup for the first festival day', () => {
    const lineup = createLineup(1, ['빈지노', '키스오브라이프', '최예나'], '최예나');

    assert.equal(lineup.day, 1);
    assert.deepEqual(lineup.artists, [
      { name: '빈지노', favorite: false },
      { name: '키스오브라이프', favorite: false },
      { name: '최예나', favorite: true },
    ]);
  });

  it('normalises names and drops blank entries', () => {
    const lineup = createLineup(MIN_DAY, ['  최예나 ', '', '   ']);

    assert.deepEqual(lineup.artists, [{ name: '최예나', favorite: false }]);
  });

  it('matches the favourite case-insensitively', () => {
    const lineup = createLineup(2, ['Beenzino', 'Kiss of Life'], 'kiss of life');

    assert.equal(findFavorite(lineup)?.name, 'Kiss of Life');
  });

  it('leaves every artist unmarked when no favourite is given', () => {
    const lineup = createLineup(MAX_DAY, ['빈지노']);

    assert.equal(findFavorite(lineup), undefined);
  });

  it('rejects a non-integer day', () => {
    assert.throws(() => createLineup(1.5, ['빈지노']), TypeError);
    assert.throws(() => createLineup(Number.NaN, ['빈지노']), TypeError);
  });

  it('rejects a day outside the supported range', () => {
    assert.throws(() => createLineup(0, ['빈지노']), RangeError);
    assert.throws(() => createLineup(MAX_DAY + 1, ['빈지노']), RangeError);
  });

  it('rejects a lineup without any usable artist', () => {
    assert.throws(() => createLineup(1, []), RangeError);
    assert.throws(() => createLineup(1, ['  ', '']), RangeError);
  });

  it('rejects non-string artist names', () => {
    assert.throws(() => createLineup(1, ['빈지노', 42 as unknown as string]), TypeError);
  });

  it('rejects duplicate artists regardless of casing', () => {
    assert.throws(() => createLineup(1, ['최예나', '최예나']), /duplicate artist/);
    assert.throws(() => createLineup(1, ['Beenzino', 'beenzino']), /duplicate artist/);
  });
});

describe('formatLineup', () => {
  it('marks the favourite with an asterisk and appends a suffix', () => {
    const lineup = createLineup(1, ['빈지노', '키스오브라이프', '최예나'], '최예나');

    assert.equal(
      formatLineup(lineup),
      'Day 1: 빈지노, 키스오브라이프, 최예나* (favourite: 최예나)',
    );
  });

  it('omits the suffix when no favourite is marked', () => {
    const lineup = createLineup(2, ['빈지노']);

    assert.equal(formatLineup(lineup), 'Day 2: 빈지노');
  });
});

describe('lineupFromEntry', () => {
  it('builds a validated lineup from a structured README row', () => {
    const lineup = lineupFromEntry(CONTENT.lineup[0] ?? { day: 1, artists: [], favorite: null });

    assert.equal(lineup.day, 1);
    assert.deepEqual(lineup.artists, [
      { name: '빈지노', favorite: false },
      { name: '키스오브라이프', favorite: false },
      { name: '최예나', favorite: true },
    ]);
  });

  it('treats a null favourite as no favourite', () => {
    const lineup = lineupFromEntry({ day: 2, artists: ['빈지노'], favorite: null });

    assert.equal(findFavorite(lineup), undefined);
  });

  it('rejects a malformed row', () => {
    assert.throws(() => lineupFromEntry(null as never), TypeError);
    assert.throws(() => lineupFromEntry([] as never), TypeError);
    assert.throws(
      () => lineupFromEntry({ day: 1, artists: ['빈지노'], favorite: 3 as unknown as string }),
      TypeError,
    );
  });

  it('delegates day and artist validation to createLineup', () => {
    assert.throws(() => lineupFromEntry({ day: 0, artists: ['빈지노'], favorite: null }), RangeError);
    assert.throws(
      () => lineupFromEntry({ day: 1, artists: ['최예나', '최예나'], favorite: null }),
      /duplicate artist/,
    );
  });
});

describe('createLineups', () => {
  it('validates the default README rows', () => {
    const lineups = createLineups();

    assert.equal(lineups.length, CONTENT.lineup.length);
    assert.equal(lineups[0]?.day, 1);
    assert.equal(findFavorite(lineups[0] ?? { day: 1, artists: [] })?.name, '최예나');
  });

  it('returns an empty list for empty content', () => {
    assert.deepEqual(createLineups([]), []);
  });

  it('rejects duplicate festival days', () => {
    assert.throws(
      () =>
        createLineups([
          { day: 1, artists: ['빈지노'], favorite: null },
          { day: 1, artists: ['최예나'], favorite: null },
        ]),
      /duplicate festival day/,
    );
  });

  it('rejects a non-array entry list', () => {
    assert.throws(() => createLineups(null as never), TypeError);
  });
});

describe('formatContent', () => {
  it('renders the Korean introduction block from the default content', () => {
    assert.equal(
      formatContent(),
      [
        '안녕하세요 반갑습니다.',
        '저는 대한입니다.',
        '',
        '국민대 라인업 1일차 빈지노, 키스오브라이프, 최예나',
        '저는 최예나 좋아합니다.',
      ].join('\n'),
    );
  });

  it('omits the favourite sentence when a row has no favourite', () => {
    const content = {
      profile: CONTENT.profile,
      lineup: [{ day: 2, artists: ['  빈지노 ', 'Kiss  of Life'], favorite: null }],
    };

    assert.equal(
      formatContent(content),
      [
        '안녕하세요 반갑습니다.',
        '저는 대한입니다.',
        '',
        '국민대 라인업 2일차 빈지노, Kiss of Life',
      ].join('\n'),
    );
  });

  it('renders only the profile when no lineup row exists', () => {
    const content = { profile: CONTENT.profile, lineup: [] };

    assert.equal(formatContent(content), '안녕하세요 반갑습니다.\n저는 대한입니다.');
  });

  it('rejects malformed content', () => {
    assert.throws(() => formatContent(null as never), TypeError);
    assert.throws(() => formatContent([] as never), TypeError);
    assert.throws(
      () => formatContent({ profile: CONTENT.profile, lineup: 'nope' as never }),
      TypeError,
    );
  });
});
