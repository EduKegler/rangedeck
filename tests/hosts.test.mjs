// Runs against the production build: `pnpm build` first.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import net from 'node:net';
import { after, before, test } from 'node:test';

const NEW = 'https://rangedeck.kegler.dev';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const HTML = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const person = { 'user-agent': CHROME, accept: HTML };
const crawlers = {
  Googlebot: { 'user-agent': GOOGLEBOT, accept: HTML },
  bingbot: { 'user-agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', accept: '*/*' },
  facebook: { 'user-agent': 'facebookexternalhit/1.1', accept: HTML },
  curl: { 'user-agent': 'curl/8.7.1', accept: '*/*' },
  'no headers': {},
};
const paths = ['/', '/?x=1', '/edit/utg?x=1&y=a%20b', '/edit/caf%C3%A9', '/sitemap.xml', '/robots.txt', '/og-image.png', '/missing?q=1'];

let server;
let port;
const get = (host, path, headers) =>
  new Promise((resolve, reject) => {
    http.get({ port, path, headers: { host, ...headers } }, (res) => {
      let body = '';
      res.setEncoding('utf8').on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, body }));
    }).on('error', reject);
  });

before(async () => {
  const probe = net.createServer().listen(0);
  await once(probe, 'listening');
  port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));

  server = spawn('node_modules/.bin/next', ['start', '-p', String(port)], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error('next start failed. Run pnpm build first.');
    if (await get('localhost', '/robots.txt', {}).catch(() => null)) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('next start did not answer');
});
after(() => server.kill());

test('crawlers get one 308 to the same path and query from both old hosts', async () => {
  for (const host of ['rangedeck.app', 'www.rangedeck.app']) {
    for (const [name, headers] of Object.entries(crawlers)) {
      for (const path of paths) {
        const { status, location } = await get(host, path, headers);
        // new URL(): a bare origin and the origin plus "/" are the same address.
        assert.deepEqual([status, new URL(location).href], [308, NEW + path], `${name} ${host}${path}`);
      }
    }
  }
});

test('a person on rangedeck.app gets the send page on any path', async () => {
  for (const path of ['/', '/edit/utg?x=1', '/missing']) {
    const { status, body } = await get('rangedeck.app', path, person);
    assert.equal(status, 200, path);
    assert.match(body, /MAX_FRAGMENT/, path);
  }
});

test('a person on www goes to rangedeck.app first, where the ranges are', async () => {
  const { status, location } = await get('www.rangedeck.app', '/edit/utg?x=1', person);
  assert.deepEqual([status, location], [307, 'https://rangedeck.app/edit/utg?x=1']);
});

test('no redirect on the new host, previews, localhost or lookalikes', async () => {
  for (const host of ['rangedeck.kegler.dev', 'rangedeck-git-x.vercel.app', 'localhost', 'rangedeckxapp', 'rangedeck.app.evil.com']) {
    for (const headers of [person, crawlers.Googlebot, crawlers.curl]) {
      for (const path of ['/', '/edit/utg?x=1', '/robots.txt']) {
        const { status, location, body } = await get(host, path, headers);
        assert.deepEqual([status, location], [200, undefined], host + path);
        assert.doesNotMatch(body, /MAX_FRAGMENT/, host + path);
      }
    }
  }
});

test('public URLs use the new address', async () => {
  for (const path of ['/', '/edit/utg', '/sitemap.xml', '/robots.txt', '/llms.txt', '/manifest.webmanifest']) {
    const { body } = await get('rangedeck.kegler.dev', path, person);
    assert.doesNotMatch(body, /rangedeck\.app/, path);
    if (path !== '/manifest.webmanifest') assert.ok(body.includes(NEW), path);
  }
});
