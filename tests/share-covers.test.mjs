import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/[[route]].js';
import { ensureCms } from '../functions/api/_cms.js';
import { catalogFromManifest } from '../functions/_gallery-catalog.js';
import { NOTE_COVERS, PROJECT_COVERS, WORK_COVERS } from '../functions/_share-cover-list.js';
import { noteCover, pictureOf, projectCover, workCover } from '../functions/_share-covers.js';

/* scripts/generate-share-covers.mjs draws these covers by hand: one for a single work or a Behance project,
   seven for a note of the Studio. What the Studio or Behance changes afterwards must never wear an old one. */
const LANGS = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
const site = (path) => new URL(`../preview_site/${path}`, import.meta.url);
const manifestText = await readFile(site('assets/gallery-manifest.json'), 'utf8');
const { byColl } = catalogFromManifest(JSON.parse(manifestText));
/* The first of a collection that has its cover: the Studio may change any of them, and these tests stay true. */
const drawn = (coll) => byColl[coll].find((item) => workCover(item));

const page = (path, { manifest = manifestText, projects = [], DB } = {}) => onRequest({
  request: new Request(`https://bqurtas.com${path}`, { headers: { Accept: 'text/html' } }),
  env: { DB, ASSETS: { fetch: async (input) => {
    const { pathname } = new URL(String(input && input.url ? input.url : input));
    if (pathname === '/assets/gallery-manifest.json') return new Response(manifest);
    if (pathname === '/assets/behance/projects.json') return new Response(JSON.stringify({ profile: 'https://www.behance.net/bqurtas', synced: '2026-12-29', projects }));
    if (pathname === '/index.html') return new Response('<!doctype html><title>shell</title>', { headers: { 'Content-Type': 'text/html' } });
    return new Response('missing', { status: 404 });
  } } },
  next: () => new Response(null, { status: 204 })
});
const metaOf = (html) => Object.fromEntries([...html.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)">/g)].map(([, name, value]) => [name, value]));

/* What the edge writes into the shell, for the pages that are the application. */
function rewrites(t) {
  const original = globalThis.HTMLRewriter;
  let handlers = [];
  globalThis.HTMLRewriter = class {
    constructor() { handlers = []; }
    on(selector, handler) { handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => { if (original === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = original; });
  return (selector, attrs = {}) => {
    const element = { attrs: { ...attrs }, appended: '', removed: false,
      getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }, setAttribute(name, value) { this.attrs[name] = String(value); },
      setInnerContent(value) { this.content = value; }, append(value) { this.appended += value; }, after() {}, remove() { this.removed = true; } };
    for (const [registered, handler] of handlers) if (registered === selector && handler.element) handler.element(element);
    return element;
  };
}

function size(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, 'a cover is a JPEG');
  for (let at = 2; at + 8 < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    if ([0xc0, 0xc1, 0xc2].includes(bytes[at + 1])) return `${bytes.readUInt16BE(at + 7)}x${bytes.readUInt16BE(at + 5)}`;
  }
  return 'no frame';
}

test('every cover on the list is there, 1200 by 630 and light, and no other file lies beside them', async () => {
  const wanted = {
    works: Object.keys(WORK_COVERS).map((key) => `${key.replace('/', '-')}.jpg`),
    projects: Object.keys(PROJECT_COVERS).map((id) => `${id}.jpg`),
    notes: Object.entries(NOTE_COVERS).flatMap(([id, titles]) => Object.keys(titles).map((lang) => `${id}-${lang}.jpg`))
  };
  assert.ok(wanted.works.length > 600 && wanted.projects.length > 10 && wanted.notes.length === 7);
  for (const [folder, files] of Object.entries(wanted)) {
    assert.deepEqual((await readdir(site(`assets/covers/${folder}`))).sort(), files.sort(), folder);
    await Promise.all(files.map(async (file) => {
      const bytes = await readFile(site(`assets/covers/${folder}/${file}`));
      assert.equal(size(bytes), '1200x630', file);
      assert.ok(bytes.length < 200_000, `${file} is ${bytes.length} bytes`);
    }));
  }
});

test('a link to a work shows the work on the sheet, and the page and its data keep the work itself', async () => {
  for (const coll of ['book', 'logo', 'video']) {
    const item = drawn(coll), html = await (await page(`/design/${coll}/${item.index}`)).text(), meta = metaOf(html);
    const cover = `https://bqurtas.com/assets/covers/works/${coll}-${item.index}.jpg?v=${pictureOf(item)}.2`;
    assert.equal(meta['og:image'], cover);
    assert.equal(meta['twitter:image'], cover);
    assert.deepEqual([meta['og:image:width'], meta['og:image:height'], meta['og:image:type']], ['1200', '630', 'image/jpeg']);
    assert.ok(!html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1].includes('/assets/covers/'), 'search engines are given the work');
    assert.ok(html.includes(`src="/media/${item.path}"`));
  }
});

test('a work that is newer than its cover is shared with its own picture', async () => {
  const manifest = JSON.parse(manifestText), [book, film] = [drawn('book'), drawn('video')];
  Object.assign(manifest.images.find(({ path }) => path === book.path), { hash: '0123456789abcdef' });
  Object.assign(manifest.videos.find(({ path }) => path === film.path), { duration: film.duration + 1 });
  const [bookMeta, filmMeta] = await Promise.all([book, film].map(async ({ coll, index }) => metaOf(await (await page(`/design/${coll}/${index}`, { manifest: JSON.stringify(manifest) })).text())));
  assert.equal(bookMeta['og:image'], `https://bqurtas.com/media/${book.path}`);
  assert.deepEqual([bookMeta['og:image:width'], bookMeta['og:image:height'], bookMeta['og:image:type']], [String(book.width), String(book.height), 'image/webp']);
  assert.match(filmMeta['og:image'], /^https:\/\/bqurtas\.com\/assets\/thumbs\/Videos\//);
  assert.equal(filmMeta['og:image:width'], undefined);
  assert.equal(workCover({ ...book, index: 9999 }), '', 'a new work has none');
  assert.equal(workCover({ ...book, hash: '' }), '');
});

test('a Behance project is shared on the sheet until Behance has another cover', async (t) => {
  const apply = rewrites(t), [[id, stamp]] = Object.entries(PROJECT_COVERS);
  const project = (v) => ({ id, slug: 'a-project', title: 'A project', url: `https://www.behance.net/gallery/${id}/A-project`, date: '2026-12-01', about: [], tools: [], tags: [],
    cover: { src: `/assets/behance/${id}/cover.webp?v=${v}`, small: `/assets/behance/${id}/cover-404.webp?v=${v}`, w: 808, h: 632 }, images: [] });
  for (const lang of ['', '/ku']) {
    assert.equal((await page(`${lang}/behance/${id}-a-project`, { projects: [project(stamp)] })).status, 200);
    for (const name of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) assert.equal(apply(name).attrs.content, `https://bqurtas.com/assets/covers/projects/${id}.jpg?v=${stamp}.2`);
    assert.equal(apply('meta[property="og:image:type"]').attrs.content, 'image/jpeg');
    assert.equal(apply('meta[property="og:image:width"]', { content: '1200' }).attrs.content, '1200');
    assert.match(apply('head').appended, new RegExp(`"image":\\["https://bqurtas\\.com/assets/behance/${id}/cover\\.webp`), 'its data keep the cover from Behance');
  }
  await page(`/behance/${id}-a-project`, { projects: [project('000000000000')] });
  assert.equal(apply('meta[property="og:image"]').attrs.content, `https://bqurtas.com/assets/behance/${id}/cover.webp?v=000000000000`);
  assert.equal(projectCover({ id, cover: null }), '');
});

test('the World Cup note is shared with its title in the language of the page', async (t) => {
  const stored = JSON.parse(await readFile(new URL('./fixtures/journal-27.json', import.meta.url), 'utf8'));
  const sqlite = new DatabaseSync(':memory:'), apply = rewrites(t);
  t.after(() => sqlite.close());
  const DB = { prepare(sql) {
    let bindings = [];
    return { bind(...values) { bindings = values; return this; },
      async first() { return sqlite.prepare(sql).get(...bindings) || null; },
      async all() { return { results: sqlite.prepare(sql).all(...bindings) }; },
      async run() { const done = sqlite.prepare(sql).run(...bindings); return { meta: { changes: Number(done.changes), last_row_id: Number(done.lastInsertRowid) } }; } };
  }, async batch(statements) { const results = []; for (const statement of statements) results.push(await statement.run()); return results; } };
  await ensureCms(DB);
  const save = (payload) => DB.prepare('INSERT OR REPLACE INTO cms_posts(id,payload,published,pos,created_at) VALUES(?,?,?,?,?)').bind(27, JSON.stringify(payload), 1, 0, stored.created_at).run();
  const picture = /"image":"https:\/\/bqurtas\.com\/(?!assets\/covers\/notes)/;
  await save({ ...stored, published: true });
  for (const lang of LANGS) {
    assert.equal((await page(`${lang === 'en' ? '' : '/' + lang}/blog/27`, { DB })).status, 200, lang);
    const shared = apply('meta[property="og:image"]').attrs.content;
    assert.match(shared, new RegExp(`^https://bqurtas\\.com/assets/covers/notes/27-${lang}\\.jpg\\?v=[0-9a-f]{8}\\.2$`));
    assert.equal(new URL(shared).pathname + new URL(shared).search, noteCover(27, lang, NOTE_COVERS[27][lang]));
    assert.equal(apply('meta[property="og:image:type"]').attrs.content, 'image/jpeg');
    assert.equal(apply('meta[property="og:image:width"]', { content: '1200' }).removed, false);
    assert.match(apply('head').appended, picture, 'its data keep its own picture');
  }
  // Another title in the Studio: the old poster would say something else.
  await save({ ...stored, title: 'ناوێکی نوێ', published: true, i18n: {} });
  assert.equal((await page('/ku/blog/27', { DB })).status, 200);
  assert.doesNotMatch(apply('meta[property="og:image"]').attrs.content, /covers\/notes/);
  assert.equal(noteCover(28, 'ku', 'x'), '');
  // The title is part of the address: a corrected title is a new address, so no app keeps the old poster.
  const address = (title) => noteCover(27, 'ku', title, { 27: { ku: title } });
  assert.match(address('یەک'), /^\/assets\/covers\/notes\/27-ku\.jpg\?v=[0-9a-f]{8}\.2$/);
  assert.equal(address('یەک'), address('یەک'));
  assert.notEqual(address('یەک'), address('یەکەم'));
  assert.equal(noteCover(27, 'ku', 'یەکەم', { 27: { ku: 'یەک' } }), '');
});
