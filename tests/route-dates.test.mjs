import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addRouteDates, dateSitemap, datedRoutes, newestWorks, parseRoute, roomMarkup, routeFingerprints, today } from '../scripts/route-dates.mjs';
import { UPDATED } from '../scripts/answers-copy.mjs';
import { WEBSITES_UPDATED } from '../functions/_website-copy.js';
import { LINKS_UPDATED } from '../functions/_links-copy.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (file) => readFile(path.join(root, file), 'utf8');
const entries = (xml) => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
  path: new URL(entry.match(/<loc>([^<]+)<\/loc>/)[1]).pathname,
  dates: [...entry.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(([, date]) => date)
}));

test('every page of the sitemap carries one honest date', async () => {
  const pages = entries(await read('preview_site/sitemap.xml'));
  const store = JSON.parse(await read('scripts/route-dates.json'));
  const newest = newestWorks(JSON.parse(await read('preview_site/assets/gallery-manifest.json')));
  /* the journal's page is as new as its newest article */
  const written = JSON.parse(await read('content/journal/index.json')).flatMap(({ date, updated }) => [date, ...(updated ? [updated] : [])]).sort().at(-1);
  assert.ok(pages.length > 100);
  for (const { path: page, dates } of pages) {
    assert.equal(dates.length, 1, page);
    assert.match(dates[0], /^\d{4}-\d{2}-\d{2}$/, page);
    assert.ok(dates[0] <= today(), `${page} is not dated tomorrow`);
    const route = parseRoute(page);
    if (route.authored) { assert.equal(dates[0], { answers: UPDATED, 'website-design': WEBSITES_UPDATED, links: LINKS_UPDATED }[page.split('/').pop()], page); continue; }
    const work = (route.tab && newest[route.tab]) || (route.key === 'blog' && written) || '';
    assert.equal(dates[0], work > store[page].date ? work : store[page].date, page);
  }
  const fingerprints = await routeFingerprints(pages.map((page) => page.path), root);
  for (const [page, hash] of Object.entries(fingerprints)) {
    if (hash) assert.equal(store[page]?.hash, hash, `${page}: run npm run build after changing its words`);
  }
});

test('a page keeps its day until its own words change', () => {
  const stored = { '/': { hash: 'a', date: '2026-12-01' }, '/bio': { hash: 'b', date: '2026-12-02' }, '/gone': { hash: 'c', date: '2026-12-03' } };
  assert.deepEqual(datedRoutes({ '/': 'a', '/bio': 'changed', '/new': 'd', '/answers': null }, stored, '2027-01-05'), {
    '/': { hash: 'a', date: '2026-12-01' },
    '/bio': { hash: 'changed', date: '2027-01-05' },
    '/new': { hash: 'd', date: '2027-01-05' }
  });
  assert.equal(addRouteDates('  <url>\n    <loc>https://bqurtas.com/bio</loc>\n    <x/>\n  </url>', () => '2027-01-05'),
    '  <url>\n    <loc>https://bqurtas.com/bio</loc>\n    <lastmod>2027-01-05</lastmod>\n    <x/>\n  </url>');
  assert.equal(roomMarkup('<section id="bio"><section>in</section>out</section><section id="x">', 'bio'), '<section id="bio"><section>in</section>out');
  assert.throws(() => roomMarkup('<p>', 'bio'), /Room not found/);
});

/* The whole step on a copy of the site: a second build moves nothing, an edit of one room moves
   that room in every language and no other page. */
test('an edit dates the pages it touches and no other', async (t) => {
  const copy = await mkdtemp(path.join(os.tmpdir(), 'bq-route-dates-'));
  t.after(() => rm(copy, { recursive: true, force: true }));
  for (const folder of ['preview_site/js', 'preview_site/assets', 'functions', 'scripts', 'content/journal']) await mkdir(path.join(copy, folder), { recursive: true });
  await Promise.all(['preview_site/index.html', 'preview_site/js/i18n.js', 'preview_site/js/i18n-more.js', 'preview_site/assets/gallery-manifest.json', 'functions/[[route]].js', 'scripts/route-dates.json', 'content/journal/index.json']
    .map((file) => cp(path.join(root, file), path.join(copy, file))));
  const plain = (await read('preview_site/sitemap.xml')).replace(/\n[ \t]*<lastmod>[^<]*<\/lastmod>/g, '');
  const before = await dateSitemap(plain, { root: copy, day: '2031-01-01' });
  assert.equal(before.changed, false, 'a rebuild on another day writes nothing');
  assert.equal(before.xml, await read('preview_site/sitemap.xml'));

  const shell = path.join(copy, 'preview_site/index.html');
  const html = await readFile(shell, 'utf8');
  const bio = roomMarkup(html, 'bio');
  await writeFile(shell, html.replace(bio, `${bio}<p>One new sentence.</p>`).replace('<head>', '<head><!-- no words -->'));
  const after = await dateSitemap(plain, { root: copy, day: '2031-01-01' });
  assert.equal(after.changed, true);
  const moved = entries(after.xml).filter(({ dates }) => dates[0] === '2031-01-01').map((page) => page.path).sort();
  assert.deepEqual(moved, ['/ar/bio', '/bio', '/fr/bio', '/kmr/bio', '/ku/bio', '/sv/bio', '/tr/bio']);
});

test('the day is the owner\'s, not the server\'s', () => {
  assert.equal(today(new Date('2026-12-31T21:30:00Z')), '2027-01-01');
});
