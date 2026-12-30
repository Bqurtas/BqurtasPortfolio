import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { tabWorksList, workTitle } from '../functions/_tab-works.js';
import { COLLECTIONS, TABS, catalogFromManifest, workPath } from '../functions/_gallery-catalog.js';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const source = await read('preview_site/assets/gallery-manifest.json');
const catalog = catalogFromManifest(JSON.parse(source));
const LANGS = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
const assets = (manifest = source) => ({
  fetch: async (input) => {
    const { pathname } = new URL(String(input?.url || input));
    if (pathname === '/index.html') return new Response('<!doctype html><title>shell</title>', { headers: { 'Content-Type': 'text/html' } });
    if (pathname === '/assets/gallery-manifest.json' && manifest) return new Response(manifest);
    if (pathname === '/assets/behance/projects.json') return new Response('{"projects":[]}');
    return new Response('missing', { status: 404 });
  }
});
/* The works as they read without names of their own: a collection's title and a number. */
const numbered = JSON.stringify(JSON.parse(source), (key, value) => (key === 'name' || key === 'named' ? undefined : value));
const links = (html) => [...html.matchAll(/<li><a href="([^"]+)" tabindex="-1">([^<]+)<\/a><\/li>/g)].map(([, href, title]) => ({ href, title }));

test('each Design tab lists its own works, and only pages that exist', async () => {
  const env = { ASSETS: assets() };
  const pages = new Map(Object.values(catalog.byColl).flat().filter((item) => !item.canonical).map((item) => [workPath(item.coll, item.index), item]));
  const seen = new Map();
  for (const tab of TABS) {
    const works = links(await tabWorksList(env, 'https://bqurtas.com', tab, 'en'));
    assert.ok(works.length > 0 && works.length <= 120, `${tab}: ${works.length}`);
    for (const { href, title } of works) {
      const item = pages.get(href);
      assert.ok(item, `${href} has a page of its own`);
      if (tab === 'all') continue;
      assert.equal(COLLECTIONS[item.coll].tab, tab, href);
      assert.ok(!seen.has(href), `${href} is listed by ${seen.get(href)} and ${tab}`);
      seen.set(href, tab);
      assert.equal(title.replaceAll('&quot;', '"').replaceAll('&amp;', '&'), workTitle(item, 'en'));
    }
  }
  const overview = links(await tabWorksList(env, 'https://bqurtas.com', 'all', 'en')).map(({ href }) => pages.get(href).coll);
  assert.ok(!overview.includes('tickerlogo'), 'the overview takes its ten logos from the logo collection');
  assert.equal([...seen].filter(([href, tab]) => tab === 'logo' && href.startsWith('/design/tickerlogo/')).length, 8, 'the one-colour marks stand under Logo');
  for (const coll of new Set(overview)) assert.ok(overview.filter((name) => name === coll).length <= 10, coll);
});

test('the list speaks the language of its page and carries no inline style', async () => {
  const env = { ASSETS: assets(numbered) };
  const first = {};
  for (const lang of LANGS) {
    const html = await tabWorksList(env, 'https://bqurtas.com', 'book', lang);
    assert.match(html, /^<ul class="tab-works bq-visually-hidden"><li>/);
    assert.doesNotMatch(html, /\sstyle=/, 'the page forbids inline styles');
    first[lang] = links(html)[0].title;
  }
  assert.equal(new Set(Object.values(first)).size, LANGS.length, JSON.stringify(first));
  for (const lang of ['ku', 'ar']) assert.match(first[lang], /[٠-٩]{2}$/, first[lang]);
  for (const lang of ['en', 'kmr', 'fr', 'tr', 'sv']) assert.match(first[lang], /\d{2}$/, first[lang]);
  // Out of sight for a visitor until the gallery takes its place: the class must really hide it.
  assert.match(await read('preview_site/css/polish.min.css'), /\.bq-visually-hidden\.bq-visually-hidden\{position:absolute!important;[^}]*clip-path:inset\(50%\)!important/);
});

test('the server puts the list in the grid, and serves the page without it when the catalogue is away', async (t) => {
  const original = globalThis.HTMLRewriter;
  const warn = t.mock.method(console, 'warn', () => {});
  let handlers = [];
  globalThis.HTMLRewriter = class {
    constructor() { handlers = []; }
    on(selector, handler) { handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => { if (original === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = original; });
  const grid = async (path, manifest) => {
    const response = await onRequest({
      request: new Request('https://bqurtas.com' + path, { headers: { Accept: 'text/html' } }),
      env: { ASSETS: assets(manifest) }, next: () => new Response(null, { status: 204 })
    });
    assert.equal(response.status, 200, path);
    let appended = '';
    for (const [selector, handler] of handlers) if (selector === '#grid') handler.element({ append(html, options) { assert.deepEqual(options, { html: true }); appended += html; } });
    return appended;
  };
  const logo = await grid('/ku/design/logo'), book = await grid('/ku/design/book');
  assert.ok(links(logo).every(({ href }) => /^\/design\/(?:ticker)?logo\//.test(href)) && links(book).every(({ href }) => href.startsWith('/design/book/')));
  assert.equal(await grid('/bio'), '', 'only the Design Room has a gallery');
  assert.equal(warn.mock.callCount(), 0);
  assert.equal(await grid('/design/logo', null), '');
  assert.equal(warn.mock.callCount(), 1, 'the missing catalogue is reported');
});
