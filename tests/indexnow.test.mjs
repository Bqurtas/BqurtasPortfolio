import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { changedPages, notice, siteKey, sitemapPages } from '../scripts/indexnow.mjs';

const read = (file) => readFile(new URL('../preview_site/' + file, import.meta.url), 'utf8');

test('the site proves its IndexNow key with one file that holds its own name', async () => {
  const key = await siteKey();
  assert.match(key, /^[0-9a-f]{32}$/);
  assert.equal((await read(`${key}.txt`)).trim(), key);
  const body = notice(key, ['https://bqurtas.com/']);
  assert.deepEqual(body, { host: 'bqurtas.com', key, keyLocation: `https://bqurtas.com/${key}.txt`, urlList: ['https://bqurtas.com/'] });
});

test('a notice names pages of this site once each, and only those that changed', async () => {
  const sitemaps = await Promise.all(['sitemap.xml', 'sitemap-gallery.xml', 'sitemap-images.xml', 'sitemap-videos.xml'].map(read));
  const all = changedPages(sitemaps);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.length > 800 && all.length < 10_000, String(all.length));
  assert.ok(all.every((url) => url.startsWith('https://bqurtas.com/')));
  for (const url of ['https://bqurtas.com/', 'https://bqurtas.com/ku/answers', 'https://bqurtas.com/archive/', 'https://bqurtas.com/design/book/7', 'https://bqurtas.com/design/video/1']) assert.ok(all.includes(url), url);
  assert.deepEqual(changedPages(sitemaps, '2999-01-01'), []);
  assert.deepEqual(sitemapPages('<url><loc>https://bqurtas.com/a?x=1&amp;y=2</loc><lastmod>2026-01-29T10:20:52+03:00</lastmod></url>'), [{ url: 'https://bqurtas.com/a?x=1&y=2', day: '2026-01-29' }]);
  assert.deepEqual(changedPages(['<url><loc>https://example.com/</loc></url><url><loc>https://bqurtas.com/b</loc></url>']), ['https://bqurtas.com/b']);
});
