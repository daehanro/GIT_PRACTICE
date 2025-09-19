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
