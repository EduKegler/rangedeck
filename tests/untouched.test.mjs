import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isUntouched } from '../app/lib/untouched.ts';
import { DEFAULT_CATEGORIES, DEFAULT_RANGE_DEFINITIONS } from '../app/types/range.ts';
import { cleanRanges, isUntouched as isUntouchedInMove } from '../public/move/data.js';

const starter = { categories: DEFAULT_CATEGORIES, rangeDefinitions: DEFAULT_RANGE_DEFINITIONS };

function firstVisit() {
  return structuredClone({
    ranges: Object.fromEntries(DEFAULT_RANGE_DEFINITIONS.map(({ id }) => [
      id, { labels: [{ id: `label_${id}`, name: 'Example', color: '#ef4444' }], hands: {} },
    ])),
    ...starter,
  });
}

const cases = {
  'nothing changed': [true, () => {}],
  'a range opened with no label': [true, (s) => { s.ranges.utg.labels = []; }],
  'a range missing': [true, (s) => { delete s.ranges.utg; }],
  'old data without categories': [true, (s) => { delete s.categories; delete s.rangeDefinitions; }],
  'one painted hand': [false, (s) => { s.ranges.utg.hands.AA = 'label_utg'; }],
  'old data without categories, painted': [false, (s) => {
    delete s.categories; delete s.rangeDefinitions; s.ranges.utg.hands.AA = 'label_utg';
  }],
  'a renamed range': [false, (s) => { s.ranges.bu.customName = 'Button'; }],
  'a renamed label': [false, (s) => { s.ranges.bu.labels[0].name = 'Raise'; }],
  'a new color': [false, (s) => { s.ranges.bu.labels[0].color = '#22c55e'; }],
  'a second label': [false, (s) => { s.ranges.bu.labels.push({ id: 'x', name: 'Example', color: '#ef4444' }); }],
  'a moved range': [false, (s) => { s.rangeDefinitions[0].categoryId = 'blind'; }],
  'ranges in another order': [false, (s) => { s.rangeDefinitions.reverse(); }],
  'a new range': [false, (s) => { s.rangeDefinitions.push({ id: 'range_1', name: 'New', categoryId: 'open' }); }],
  'a deleted range': [false, (s) => { s.rangeDefinitions.pop(); }],
  'a renamed category': [false, (s) => { s.categories[0].name = 'RFI'; }],
  'everything deleted': [false, (s) => { s.categories = []; s.rangeDefinitions = []; s.ranges = {}; }],
};

for (const [name, [expected, change]] of Object.entries(cases)) {
  test(`untouched, ${name}: ${expected}, and public/move/data.js agrees`, () => {
    const state = firstVisit();
    change(state);
    assert.equal(isUntouched(state, starter), expected);
    assert.equal(isUntouchedInMove(cleanRanges(JSON.stringify({ state, version: 0 }))), expected);
  });
}
