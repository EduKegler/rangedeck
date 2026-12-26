import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyStroke, cellsBetween, startStroke } from '../app/utils/pokerHands.ts';

test('a fast drag leaves no holes, in any direction', () => {
  assert.deepEqual(cellsBetween([0, 0], [0, 4]), [[0, 1], [0, 2], [0, 3], [0, 4]]);
  assert.deepEqual(cellsBetween([3, 3], [0, 0]), [[2, 2], [1, 1], [0, 0]]);
  assert.deepEqual(cellsBetween([5, 5], [5, 5]), []);
  for (const to of [[12, 5], [2, 12], [7, 1]]) {
    let last = [4, 4];
    for (const cell of cellsBetween(last, to)) {
      assert.ok(Math.abs(cell[0] - last[0]) <= 1 && Math.abs(cell[1] - last[1]) <= 1);
      last = cell;
    }
    assert.deepEqual(last, to);
  }
});

test('a stroke paints over blank hands and other labels', () => {
  const hands = { AA: 'raise', AKs: 'call' };
  const stroke = startStroke(hands, 'raise', ['AKs']);
  assert.deepEqual(applyStroke(hands, { ...stroke, path: ['AKs', 'AQs', 'AA'] }), { AA: 'raise', AKs: 'raise', AQs: 'raise' });
  assert.deepEqual(hands, { AA: 'raise', AKs: 'call' });
});

test('a stroke that starts on its own label clears, whatever comes next', () => {
  const hands = { AA: 'raise', AKs: 'call', AQs: 'raise' };
  const stroke = startStroke(hands, 'raise', ['AA']);
  assert.deepEqual(applyStroke(hands, { ...stroke, path: ['AA', 'AKs', 'AJs'] }), { AQs: 'raise' });
});

test('with the keyboard, painting goes on from a painted hand to a blank one', () => {
  assert.equal(startStroke({ AA: 'raise' }, 'raise', ['AA', 'AKs']).erase, false);
  assert.equal(startStroke({ AA: 'raise', AKs: 'raise' }, 'raise', ['AA', 'AKs']).erase, true);
});
