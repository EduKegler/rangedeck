import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
import { APP_URL } from '../app/lib/site.ts';
import * as appDefaults from '../app/types/range.ts';
import { generatePokerGrid } from '../app/utils/pokerHands.ts';
import {
  cleanRanges, cleanSettings, decode, DEFAULT_CATEGORIES, DEFAULT_RANGE_DEFINITIONS, HANDS,
  isTrustedReferrer, planMove, safeTarget,
} from '../public/move/data.js';

const example = (id = 'e') => ({ id, name: 'Example', color: '#ef4444' });

function initial() {
  return {
    ranges: Object.fromEntries(DEFAULT_RANGE_DEFINITIONS.map(({ id }) => [id, { labels: [example(`e-${id}`)], hands: {} }])),
    categories: structuredClone(DEFAULT_CATEGORIES),
    rangeDefinitions: structuredClone(DEFAULT_RANGE_DEFINITIONS),
  };
}
function painted(rangeId, hand = 'AKs') {
  const state = initial();
  state.ranges[rangeId] = { labels: [{ id: 'r', name: 'Raise', color: '#22c55e' }], hands: { [hand]: 'r' } };
  return state;
}
const raw = (state) => JSON.stringify({ state, version: 0 });
const move = (old, current, here = {}) =>
  planMove({ ranges: raw(old), settings: null }, { ranges: current && raw(current), moved: null, hasSettings: false, ...here });
const result = (plan) => JSON.parse(plan.ranges).state;

test('constants match the app', async () => {
  assert.deepEqual(DEFAULT_CATEGORIES, appDefaults.DEFAULT_CATEGORIES);
  assert.deepEqual(DEFAULT_RANGE_DEFINITIONS, appDefaults.DEFAULT_RANGE_DEFINITIONS);
  assert.deepEqual([...HANDS].sort(), generatePokerGrid().map(({ hand }) => hand).sort());
  assert.match(await readFile('public/move/send.html', 'utf8'), new RegExp(`NEW_ORIGIN = '${APP_URL}'`));
});

test('only rangedeck.app is a trusted origin, and only until it expires', () => {
  const now = Date.parse('2027-01-10');
  assert.ok(isTrustedReferrer('https://rangedeck.app/', now));
  assert.equal(isTrustedReferrer('https://rangedeck.app/', Date.parse('2027-01-20')), false);
  for (const referrer of ['', 'http://rangedeck.app/', 'https://www.rangedeck.app/', 'https://rangedeck.app.evil.com/',
    'https://evil.com/?https://rangedeck.app/', 'https://rangedeck.app:8443/', 'https://rangedeck.kegler.dev/']) {
    assert.equal(isTrustedReferrer(referrer, now), false, referrer);
  }
});

test('the final redirect never leaves the site', () => {
  const origin = APP_URL;
  assert.equal(safeTarget('/edit/utg?x=1&y=%20#top', origin), `${origin}/edit/utg?x=1&y=%20#top`);
  for (const to of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/move/receive.html', null]) {
    assert.equal(safeTarget(to, origin), `${origin}/`, String(to));
  }
  assert.equal(new URL(safeTarget('/..//evil.com', origin)).origin, origin);
});

test('untouched data brings nothing over', () => {
  assert.deepEqual(move(initial(), null), {});
  assert.deepEqual(move(initial(), painted('co')), {});
});

test('old ranges land as they are when the new address is empty or untouched', () => {
  const old = painted('utg');
  old.rangeDefinitions.reverse();
  assert.deepEqual(result(move(old, null)), old);
  assert.deepEqual(result(move(old, initial())), old);
});

test('ranges on both sides are all kept', () => {
  const old = painted('utg', 'AA');
  old.ranges.hj = { labels: [example()], hands: { KK: 'e' } };
  old.ranges.mine = { labels: [example()], hands: {} };
  old.categories.unshift({ id: 'cat', name: 'Live' });
  old.rangeDefinitions.push({ id: 'mine', name: 'Mine', categoryId: 'cat' });
  const current = painted('utg', 'QQ');
  const before = structuredClone(current);

  const plan = move(old, current);
  const merged = result(plan);
  const copyId = `utg_${plan.moved}`;
  assert.deepEqual(merged.ranges.utg, before.ranges.utg);
  assert.deepEqual(merged.ranges[copyId], old.ranges.utg);
  assert.deepEqual(merged.ranges.hj, old.ranges.hj);
  assert.deepEqual(merged.rangeDefinitions.slice(0, 2).map(({ id, name }) => [id, name]), [['utg', 'UTG'], [copyId, 'UTG']]);
  assert.ok(merged.rangeDefinitions.some(({ id }) => id === 'mine'));
  assert.ok(merged.categories.some(({ id }) => id === 'cat'));
});

function moveTo(state, rangeId, category) {
  if (!state.categories.some(({ id }) => id === category.id)) state.categories.push(category);
  state.rangeDefinitions.find(({ id }) => id === rangeId).categoryId = category.id;
  return state;
}
const LIVE = { id: 'cat-live', name: 'Live 2/5' };
const HOME = { id: 'cat-home', name: 'Home game' };
const categoryOf = (state, rangeId) => state.rangeDefinitions.find(({ id }) => id === rangeId)?.categoryId;

test('a range moved to another category on the old address keeps that category', () => {
  const old = moveTo(moveTo(moveTo(painted('bu'), 'bu', LIVE), 'hj', LIVE), 'utg', LIVE);
  old.ranges.utg = { labels: [example()], hands: { AA: 'e' } };
  const plan = move(old, painted('utg', 'QQ'));
  const merged = result(plan);
  assert.ok(merged.categories.some(({ id }) => id === LIVE.id));
  assert.equal(categoryOf(merged, 'bu'), LIVE.id);
  assert.deepEqual(merged.ranges.bu, old.ranges.bu);
  assert.equal(categoryOf(merged, 'hj'), LIVE.id, 'empty range');
  // Painted on both sides: the card made here stays put and the old one keeps its category.
  assert.equal(categoryOf(merged, 'utg'), 'open');
  assert.equal(categoryOf(merged, `utg_${plan.moved}`), LIVE.id);
  assert.equal(merged.rangeDefinitions.length, DEFAULT_RANGE_DEFINITIONS.length + 1);
});

test('a range also moved on the new address stays where it was moved to there', () => {
  const old = moveTo(moveTo(painted('bu'), 'bu', LIVE), 'utg', LIVE);
  old.ranges.utg = { labels: [example()], hands: { AA: 'e' } };
  const current = moveTo(moveTo(painted('utg', 'QQ'), 'bu', HOME), 'utg', HOME);
  const plan = move(old, current);
  const merged = result(plan);
  assert.equal(categoryOf(merged, 'bu'), HOME.id);
  assert.deepEqual(merged.ranges.bu, old.ranges.bu);
  assert.equal(categoryOf(merged, 'utg'), HOME.id);
  assert.equal(categoryOf(merged, `utg_${plan.moved}`), HOME.id);
});

test('the same data is only brought over once', () => {
  const old = painted('utg');
  const { moved } = move(old, null);
  assert.deepEqual(move(old, initial(), { moved }), {});
});

test('what is already here is never trimmed, and unknown data is left alone', () => {
  const current = painted('co');
  current.ranges.co.labels[0].color = 'tomato';
  assert.deepEqual(result(move(painted('utg'), current)).ranges.co, current.ranges.co);
  assert.throws(() => planMove({ ranges: raw(painted('utg')) }, { ranges: 'not json' }));
  assert.throws(() => planMove({ ranges: raw(painted('utg')) }, { ranges: '{"state":{"ranges":{}},"version":9}' }));
});

test('bad data is refused or cleaned', () => {
  for (const bad of ['', 'x', 'null', '[]', '{}', '{"state":{"ranges":[]},"version":0}', '{"state":{"ranges":{}},"version":1}']) {
    assert.equal(cleanRanges(bad), null, bad);
  }
  const clean = cleanRanges(`{"version":0,"state":{"extra":1,"ranges":{
    "__proto__":{"labels":[],"hands":{}},
    "utg":{"extra":1,"labels":[{"id":"a","name":"A","color":"#fff"},{"id":"b","name":"B","color":"red;x:url(//e)"},{"id":"c","name":7,"color":"#fff"}],
           "hands":{"AKs":"a","KAs":"a","AA":"b","KK":"zz"}},
    "hj":"nope"}}}`);
  assert.deepEqual(clean.ranges, { utg: { labels: [{ id: 'a', name: 'A', color: '#fff' }], hands: { AKs: 'a' } } });
  assert.deepEqual(clean.categories, DEFAULT_CATEGORIES);
  for (const payload of [null, 'x', [], { ranges: 5 }]) assert.deepEqual(planMove(payload, {}), {});
});

test('settings come over when valid and not already set', () => {
  const cookie = (state) => encodeURIComponent(JSON.stringify({ state, version: 0 }));
  const good = cookie({ gridFontSize: 14, cardSize: 480 });
  assert.equal(cleanSettings(good), '{"state":{"gridFontSize":14,"cardSize":480},"version":0}');
  for (const bad of ['%', 'x', cookie({ gridFontSize: 99, cardSize: 400 }), cookie({ gridFontSize: 10, cardSize: '1px;x' })]) {
    assert.equal(cleanSettings(bad), null);
  }
  assert.ok(planMove({ settings: good }, { hasSettings: false }).settings);
  assert.deepEqual(planMove({ settings: good }, { hasSettings: true }), {});
});

async function runSendPage({ hostname = 'rangedeck.app', ranges = null, cookie = '', compress = true, storage, pathname = '/edit/utg' }) {
  const html = await readFile('public/move/send.html', 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  return new Promise((replace) => {
    vm.runInNewContext(script, {
      location: { hostname, pathname, search: '?x=1&y=2', hash: '#to=/&data=forged', replace },
      localStorage: storage ?? { getItem: () => ranges },
      document: { cookie },
      CompressionStream: compress ? CompressionStream : undefined,
      TextEncoder, Blob, Response, Uint8Array, btoa,
    });
  });
}

test('the send page passes data on that the receiving page can read', async () => {
  const state = painted('utg');
  state.ranges.utg.customName = 'Open £ ♠';
  for (const compress of [true, false]) {
    const url = new URL(await runSendPage({ ranges: raw(state), cookie: 'a=1; rangedeck-settings=%7B%7D', compress }));
    assert.equal(url.origin + url.pathname + url.search, `${APP_URL}/move/receive.html`);
    const params = new URLSearchParams(url.hash.slice(1));
    assert.equal(params.get('to'), '/edit/utg?x=1&y=2');
    assert.deepEqual(await decode(params.get('data')), { ranges: raw(state), settings: '%7B%7D' });
  }
});

test('the send page just redirects when there is nothing to pass on', async () => {
  const plain = `${APP_URL}/edit/utg?x=1&y=2`;
  assert.equal(await runSendPage({}), plain);
  assert.equal(await runSendPage({ hostname: 'rangedeck.kegler.dev', ranges: 'x' }), plain);
  assert.equal(await runSendPage({ storage: { getItem() { throw new Error('blocked'); } } }), plain);
});

test('the send page never forwards a fragment it was given', async () => {
  for (const pathname of ['/', '/move/receive.html', '/%6dove/receive.html']) {
    for (const options of [{}, { ranges: raw(painted('utg')) }, { storage: { getItem() { throw new Error('blocked'); } } }]) {
      assert.doesNotMatch(await runSendPage({ pathname, ...options }), /forged/, pathname);
    }
  }
});
