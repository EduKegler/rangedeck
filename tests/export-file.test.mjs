import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isExportFile } from '../app/lib/exportFile.ts';
import { DEFAULT_CATEGORIES, DEFAULT_RANGE_DEFINITIONS } from '../app/types/range.ts';

const ranges = { utg: { labels: [{ id: 'a', name: 'Raise', color: '#22c55e' }], hands: { AA: 'a' }, customName: 'Under the gun' } };
const check = (data) => isExportFile(JSON.stringify(data));

test('accepts what Export JSON writes', () => {
  assert.ok(check({ ranges, categories: DEFAULT_CATEGORIES, rangeDefinitions: DEFAULT_RANGE_DEFINITIONS }));
  assert.ok(check({ ranges: { utg: { labels: [], hands: {} } }, categories: [], rangeDefinitions: [] }));
});

test('accepts files from before categories existed', () => {
  assert.ok(check({ ranges }));
});

test('refuses anything else, which would wipe the saved ranges', () => {
  assert.equal(isExportFile('not json'), false);
  assert.equal(isExportFile(''), false);
  for (const data of [null, 3, 'text', [], {}, { ranges: [] }, { ranges: null }, { name: 'package', version: '1.0.0' },
    { ranges: { utg: null } }, { ranges: { utg: { hands: {} } } }, { ranges: { utg: { labels: [{ id: 1 }], hands: {} } } },
    { ranges, categories: {} }, { ranges, rangeDefinitions: [{ id: 'utg' }] }]) {
    assert.equal(check(data), false, JSON.stringify(data));
  }
});
