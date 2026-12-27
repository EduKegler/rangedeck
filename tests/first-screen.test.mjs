// The script that decides, before the first paint, if the home page opens on the first screen or on
// the deck. It's taken from the page itself: run `pnpm build` first.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { after, before, test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { DEFAULT_RANGE_DEFINITIONS, STARTER_DECK } from '../app/types/range.ts';

let server;
let html;
before(async () => {
  const probe = net.createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));

  server = spawn('node_modules/.bin/next', ['start', '-p', String(port)], { stdio: 'ignore' });
  for (let i = 0; i < 100 && !html; i++) {
    if (server.exitCode !== null) throw new Error('next start failed. Run pnpm build first.');
    html = await fetch(`http://localhost:${port}/`).then((res) => res.text(), () => null);
    if (!html) await new Promise((resolve) => setTimeout(resolve, 200));
  }
});
after(() => server.kill());

const readScript = () => /<script>((?:(?!<\/script>).)*data-returning(?:(?!<\/script>).)*)<\/script>/s.exec(html)?.[1];

function isMarked(getItem) {
  const marks = [];
  runInNewContext(readScript(), {
    localStorage: { getItem },
    document: { documentElement: { setAttribute: (name) => marks.push(name) } },
  });
  assert.ok(marks.every((name) => name === 'data-returning'));
  return marks.length > 0;
}

function saved(change = () => {}) {
  const state = structuredClone({
    ranges: Object.fromEntries(DEFAULT_RANGE_DEFINITIONS.map(({ id }) => [
      id, { labels: [{ id: `label_${id}`, name: 'Example', color: '#ef4444' }], hands: {} },
    ])),
    ...STARTER_DECK,
  });
  change(state);
  return JSON.stringify({ state, version: 0 });
}

const withoutCategories = (state) => {
  delete state.categories;
  delete state.rangeDefinitions;
};

const firstVisits = {
  'nothing saved': null,
  'the 15 blank charts': saved(),
  'old data without categories, all blank': saved(withoutCategories),
  'broken JSON': '{"state":{"ranges":',
  'something else under the same name': '"hello"',
  'no ranges in it': '{"state":{},"version":0}',
};

const returning = {
  'one painted hand': saved((s) => { s.ranges.utg.hands.AA = 'label_utg'; }),
  'a renamed chart': saved((s) => { s.ranges.bu.customName = 'Button'; }),
  'a moved chart': saved((s) => { s.rangeDefinitions[0].categoryId = 'blind'; }),
  'a deleted chart': saved((s) => { s.rangeDefinitions.pop(); delete s.ranges['linear-3bet']; }),
  'old data without categories, painted': saved((s) => { withoutCategories(s); s.ranges.utg.hands.AA = 'label_utg'; }),
};

test('the script comes before everything the person can see', () => {
  assert.ok(readScript());
  assert.ok(html.indexOf(readScript()) < html.indexOf('<h1'));
  assert.ok(html.indexOf('<body') < html.indexOf(readScript()));
});

for (const [name, value] of Object.entries(firstVisits)) {
  test(`first screen: ${name}`, () => assert.equal(isMarked(() => value), false));
}
for (const [name, value] of Object.entries(returning)) {
  test(`deck first: ${name}`, () => assert.equal(isMarked((key) => (key === 'rangedeck-ranges' ? value : null)), true));
}
test('first screen: storage that throws', () => {
  assert.equal(isMarked(() => { throw new Error('denied'); }), false);
});
