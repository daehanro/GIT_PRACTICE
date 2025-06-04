import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MAX_DAY,
  MIN_DAY,
  createLineup,
  findFavorite,
  formatLineup,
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
