import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartPaths, cornersOf } from '../app/utils/chartShape.ts';
import { INK, MORE_COLORS, PALETTE, contrast, freshColor, soften } from '../app/utils/colors.ts';
import { initialsOf } from '../app/utils/initials.ts';

// Colors people can have saved: every picker color of the first version, and the extremes.
const SAVED = ['#000000', '#ffffff', '#00f', ...[...PALETTE, ...MORE_COLORS].map(({ value }) => value)];

test('text reads on every softened color, in light and dark', () => {
  assert.equal(contrast('#000', '#ffffff'), 21);
  for (const mode of ['light', 'dark']) {
    for (const color of SAVED) {
      const drawn = soften(color, mode);
      assert.match(drawn, /^#[0-9a-f]{6}$/);
      assert.ok(contrast(INK, drawn) >= 4.5, `${color} in ${mode} gives ${contrast(INK, drawn)}`);
    }
  }
});

test('softening keeps calm colors as they are, and survives a color it can\'t read', () => {
  for (const { value } of PALETTE) assert.ok(contrast(value, soften(value, 'light')) < 1.05, value);
  assert.equal(soften('tomato', 'light'), soften('#cccccc', 'light'));
});

test('a new label gets a color that looks different from the others', () => {
  const [rose, mist, straw] = PALETTE.map(({ value }) => value);
  assert.equal(freshColor([], 'light'), rose);
  // Red is what every chart starts with, and it's drawn close to rose.
  assert.equal(freshColor(['#ef4444'], 'light'), mist);
  assert.equal(freshColor(['#ef4444', mist], 'dark'), straw);
  assert.equal(freshColor(PALETTE.map(({ value }) => value), 'light'), rose);
});

test('no two colors share a name', () => {
  const names = [...PALETTE, ...MORE_COLORS].map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
});

/** Rows of a small drawing in the top left of the grid. A dot is a blank hand. */
const read = (...rows) => (row, col) => (rows[row]?.[col] ?? '.').replace('.', '') || undefined;
const round = (corners) => corners.map((corner) => (corner.round ? 'o' : '-')).join('');

test('neighbours with the same label join', () => {
  const shape = read('....', '.aa.', '.a..');
  assert.equal(round(cornersOf(shape, ['a'], 1, 1)), 'o---');
  assert.equal(round(cornersOf(shape, ['a'], 1, 2)), '-oo-');
  assert.equal(round(cornersOf(shape, ['a'], 2, 1)), '--oo');
  // The inside of the L gets a small fillet in its color.
  assert.deepEqual(cornersOf(shape, ['a'], 2, 2)[0], { round: true, fill: 'a' });
});

test('a hand alone is round on every side, also at the edge of the grid', () => {
  assert.equal(round(cornersOf(read('a'), ['a'], 0, 0)), 'oooo');
  assert.equal(round(cornersOf((row, col) => (row === 12 && col === 12 ? 'a' : undefined), ['a'], 12, 12)), 'oooo');
});

test('when two labels meet on a diagonal, the first one crosses', () => {
  const shape = read('ab', 'ba');
  assert.equal(round(cornersOf(shape, ['a', 'b'], 0, 0)), 'o---');
  assert.equal(round(cornersOf(shape, ['a', 'b'], 0, 1)), '-o-o');
  assert.equal(round(cornersOf(shape, ['b', 'a'], 0, 1)), '-o--');
});

test('a small chart is one closed path per label, inside its box', () => {
  assert.deepEqual(chartPaths(() => undefined, []), {});
  const paths = chartPaths(read('aab', 'ab.'), ['a', 'b']);
  assert.deepEqual(Object.keys(paths).sort(), ['a', 'b']);
  for (const path of Object.values(paths)) {
    assert.doesNotMatch(path, /NaN|undefined/);
    assert.equal(path.match(/M/g).length, path.match(/z/g).length);
  }
  assert.equal(chartPaths(() => 'a', ['a']).a.match(/M/g).length, 169);
});

test('every label gets its own mark', () => {
  const marks = (...names) => Object.values(initialsOf(names.map((name, i) => ({ id: `l${i}`, name, color: '#000' }))));
  assert.deepEqual(marks('Raise', 'Call', 'fold'), ['R', 'C', 'F']);
  assert.deepEqual(marks('Call', 'Call or fold', 'Check', 'Cold'), ['C', 'Cof', 'C2', 'C3']);
  assert.deepEqual(marks('  ', '3-bet', '🔥 hot'), ['?', '3', '🔥']);
});
