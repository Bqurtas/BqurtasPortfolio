/* What search engines and AI assistants receive: every page speaks of itself, in its own language,
   and nothing that belongs to the site is reached by a script only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { behanceCatalogue } from '../functions/_behance-catalog.js';
import { projectDescription, projectLinks, projectPath } from '../functions/_behance-room.js';
import { catalogFromManifest, workPath } from '../functions/_gallery-catalog.js';
import { JOURNAL } from '../functions/_journal-index.js';
import { LOCALIZED_COPY } from '../functions/_localized-copy.js';
import { SEARCH_COPY } from '../functions/_search-copy.js';
import { SITES } from '../functions/_website-page.js';

const ORIGIN = 'https://bqurtas.com';
const LANGS = { en: 'en', ku: 'ckb', kmr: 'ku', ar: 'ar', fr: 'fr', tr: 'tr', sv: 'sv' };
const prefix = (lang) => (lang === 'en' ? '' : `/${lang}`);
const read = (path) => readFile(new URL(`../preview_site/${path}`, import.meta.url), 'utf8');
const shell = await read('index.html'), published = await read('assets/behance/projects.json'), manifest = await read('assets/gallery-manifest.json');
const catalogue = behanceCatalogue(JSON.parse(published));

const site = ({ projects = published } = {}) => ({ fetch: async (input) => {
  const { pathname } = new URL(String(input?.url || input));
  const files = { '/index.html': shell, '/404.html': '<!doctype html><title>404</title>', '/assets/behance/projects.json': projects, '/assets/gallery-manifest.json': manifest };
  return files[pathname] ? new Response(files[pathname]) : new Response('missing', { status: 404 });
} });
const visit = (path, env = {}) => onRequest({ request: new Request(ORIGIN + path, { headers: { Accept: 'text/html' } }), env: { ASSETS: site(), ...env },
  next: () => new Response(null, { status: 204 }) });

/* A stand-in for the edge's HTML rewriter: it keeps every handler, and at() lets them write to one element. */
function rewriting(t) {
  const before = globalThis.HTMLRewriter;
  let handlers = [];
  globalThis.HTMLRewriter = class {
    constructor() { handlers = []; }
    on(selector, handler) { handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => { if (before === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = before; });
  return (selector, attributes = {}, tagName = 'div') => {
    const node = { attributes, tagName, content: null, appended: '', getAttribute: (name) => attributes[name] ?? null, hasAttribute: (name) => name in attributes,
      setAttribute(name, value) { attributes[name] = String(value); }, removeAttribute(name) { delete attributes[name]; }, setInnerContent(value) { this.content = value; },
      append(value) { this.appended += value; }, prepend() {}, before() {}, after() {}, replace() {}, remove() {} };
    for (const [on, handler] of handlers) if (on === selector) handler.element?.(node);
    return node;
  };
}
const listed = (html) => [...html.matchAll(/<li class="bq-visually-hidden"><a href="([^"]+)" tabindex="-1" lang="(\w+)" dir="auto">([^<]+)<\/a> ([^<]+)<\/li>/g)];
const plain = (html) => html.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const pageNode = (at, canon) => JSON.parse(at('#site-schema').content)['@graph'].find((node) => node['@id'] === `${canon}#webpage`);

test('every Behance project says what it is, in the language of its page', () => {
  const titles = new Set(catalogue.projects.map(({ title }) => title));
  for (const lang of Object.keys(LANGS)) {
    const said = catalogue.projects.map((project) => projectDescription(project, lang));
    assert.ok(new Set(said).size >= titles.size, `${lang}: each its own`);
    for (const text of said) {
      const length = [...text].length;
      assert.ok(length >= 60 && length <= 160, `${lang} ${length}: ${text}`);
      assert.ok(!text.includes(SEARCH_COPY[lang].behance.d.slice(0, 60)), `${lang}: the list page's sentence stays on the list`);
      if (/^(?:ku|ar)$/.test(lang)) assert.match(text, /[\u0600-\u06ff]{3}/, lang);
      else assert.doesNotMatch(text.replace(/^.* — /, ''), /[\u0600-\u06ff]/, lang);
    }
  }
});

test('a project that the sync brings tonight has a sentence without anybody writing one', () => {
  const [bare, poster, web, mine, motto, long] = behanceCatalogue({ projects: [
    { id: '300000001', slug: 'nawroz-2027', title: 'Nawroz 2027', about: [], tags: [] },
    { id: '300000002', slug: 'nawroz-poster', title: 'Nawroz Poster' },
    { id: '300000003', slug: 'a-site', title: 'Sun of Erbil — Website' },
    { id: '300000004', slug: 'mine', title: 'Kosan', about: ['One name.', 'Scope: logo and stationery · Erbil.', 'یەک ناو و یەک ناسنامە بۆ هەموو کۆمپانیاکان.'] },
    { id: '300000005', slug: 'motto', title: 'Two words', about: ['One name.', 'A book of forty-two pages.', 'And more.'] },
    { id: '300000006', slug: 'long', title: 'Certificates of a very long and quite unusual name', about: [] }
  ] }).projects;
  for (const lang of Object.keys(LANGS)) {
    assert.ok(SEARCH_COPY[lang].bio.d.startsWith(projectDescription(bare, lang).replace('Nawroz 2027 — ', '')), `${lang}: true of every project`);
    assert.ok(SEARCH_COPY[lang].posters.d.startsWith(projectDescription(poster, lang).replace('Nawroz Poster — ', '')), lang);
    assert.match(projectDescription(web, lang), /^Sun of Erbil — Website — .*(?:web|وێبسایت|malper|المواقع)/, lang);
    const cut = projectDescription(long, lang);
    assert.ok([...cut].length <= 160 && /[^\s,،:;]…$/.test(cut), cut);
  }
  assert.equal(projectDescription(mine, 'en'), 'Kosan — Scope: logo and stationery · Erbil.');
  assert.equal(projectDescription(mine, 'ku'), 'یەک ناو و یەک ناسنامە بۆ هەموو کۆمپانیاکان.', 'his own Sorani words on the Sorani page');
  assert.doesNotMatch(projectDescription(mine, 'ar') + projectDescription(mine, 'fr'), /Scope|کۆمپانیا/, 'and on no other');
  assert.equal(projectDescription(motto, 'en'), 'One name. A book of forty-two pages.');
});

test('the Behance room and its project pages reach a reader without scripts', async (t) => {
  const at = rewriting(t), [first] = catalogue.projects;
  for (const [lang, tag] of Object.entries(LANGS)) {
    const home = prefix(lang) + '/behance';
    await visit(home);
    const links = listed(at('#behanceGrid').appended);
    assert.deepEqual(links.map(([, href, , title]) => [href, plain(title)]), catalogue.projects.map(({ segment, title }) => [`${home}/${segment}`, title]), lang);
    const count = String(links.length);
    assert.equal(at('#behanceCount').content, /^(?:ku|ar)$/.test(lang) ? count.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : count);

    await visit(`${home}/${first.segment}`);
    const html = at('#behanceGrid').appended;
    assert.equal(listed(html).length, catalogue.projects.length - 1, 'the others stay one link away');
    assert.ok(html.startsWith(`<li class="bq-visually-hidden"><strong lang="en" dir="auto">${first.title}</strong><p`), 'the page opens with its own project');
    for (const text of first.about) assert.ok(plain(html).includes(text), text);
    assert.doesNotMatch(html, /\sstyle=|<script/);
    assert.equal(at('html').attributes.lang, tag);
  }
  await visit('/bio');
  assert.equal(at('#behanceGrid').appended, '', 'the list is written where the room is open');
  assert.ok(at('#behanceCount').content, 'its number stands in every page');
  assert.match(projectLinks(behanceCatalogue({ projects: [{ id: '300000001', slug: 'a', title: '<img src=x onerror="alert(1)">' }] }).projects, 'en'), />&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;<\/a>/);

  // The room keeps its height until the cards stand; :empty would end with the first link.
  assert.match(await read('css/polish.css'), /\.behance-grid\[aria-busy="true"\] \{\s*min-height: 40svh;/);
  // Without its catalogue the page is served as before.
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal((await visit('/ku/behance', { ASSETS: site({ projects: 'not json' }) })).status, 200);
  assert.deepEqual([at('#behanceGrid').appended, at('#behanceCount').content], ['', null]);
  assert.equal(warn.mock.callCount(), 1);
});

test('a link to one project follows the title on Behance and the language of its page', async (t) => {
  const at = rewriting(t), id = '258156477', { segment } = catalogue.byId.get(id);
  assert.doesNotMatch(shell, /href="\/behance\/\d+-/, 'an address with a title in it grows old: write /behance/<id>');
  for (const [, wanted] of shell.matchAll(/href="\/behance\/(\d+)"/g)) assert.ok(catalogue.byId.has(wanted), wanted);
  assert.ok(shell.includes(`href="/behance/${id}"`));
  for (const lang of Object.keys(LANGS)) {
    await visit(prefix(lang) + '/bio');
    assert.deepEqual(at('a[href^="/behance/"]', { href: `/behance/${id}` }).attributes, { href: `${prefix(lang)}/behance/${segment}`, 'data-lang-href': `/behance/${segment}` });
    assert.equal(at('a[href^="/behance/"]', { href: '/behance/999999999' }).attributes.href, prefix(lang) + '/behance/999999999');
    const html = await (await visit(prefix(lang) + '/website-design')).text();
    for (const { project } of SITES.filter((entry) => entry.project)) {
      assert.match(project, /^\/behance\/\d+$/);
      assert.ok(html.includes(`href="${prefix(lang)}${projectPath(project, catalogue)}"`), lang + project);
    }
  }
  assert.equal(projectPath(`/behance/${id}`, null), `/behance/${id}`, 'the short address answers too');
});

test('a note from the Studio is linked from the journal\'s page, in its list and in its data', async (t) => {
  const at = rewriting(t), sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const DB = {
    prepare(sql) {
      let bound = [];
      return { bind(...values) { bound = values; return this; }, async first() { return sqlite.prepare(sql).get(...bound) || null; },
        async all() { return { results: sqlite.prepare(sql).all(...bound) }; }, async run() { sqlite.prepare(sql).run(...bound); return { meta: {} }; } };
    },
    async batch(statements) { for (const statement of statements) await statement.run(); return []; }
  };
  await visit('/blog', { DB });     // makes the tables
  const note = JSON.parse(await readFile(new URL('./fixtures/journal-27.json', import.meta.url), 'utf8'));
  const insert = sqlite.prepare('INSERT INTO cms_posts (id, payload, published, pos, created_at) VALUES (?, ?, ?, 0, ?)');
  insert.run(27, JSON.stringify(note), 1, '2026-06-17T18:42:28.000Z');
  insert.run(28, JSON.stringify({ title: 'A draft', body: 'Not yet.' }), 0, '2026-06-18T18:42:28.000Z');
  for (const lang of Object.keys(LANGS)) {
    const canon = `${ORIGIN}${prefix(lang)}/blog`;
    assert.equal((await visit(prefix(lang) + '/blog', { DB })).status, 200);
    const html = at('#blogList').appended;
    assert.equal((html.match(/<a /g) || []).length, JOURNAL.length + 1, 'every article and the published note, not the draft');
    const [, title] = html.match(new RegExp(`<a href="${prefix(lang)}/blog/27" tabindex="-1">([^<]+)</a>`));
    const posts = JSON.parse(at('#site-schema').content)['@graph'].find((node) => node['@type'] === 'Blog').blogPost;
    const own = posts.find((post) => post.url === `${canon}/27`);
    assert.equal(posts.length, JOURNAL.length + 1);
    assert.deepEqual([own.headline, own.datePublished, own['@id']], [plain(title), '2026-06-17T18:42:28.000Z', `${canon}/27#article`]);
    assert.ok(own.image === undefined || own.image.startsWith('https://'));
    await visit(`${prefix(lang)}/blog/27`, { DB });
    assert.equal(at('#rdTitle').content.replaceAll('\u00a0', ' '), plain(title), `${lang}: the name the note carries`);
  }
  t.mock.method(console, 'warn', () => {});
  await visit('/blog');
  assert.equal((at('#blogList').appended.match(/<a /g) || []).length, JOURNAL.length, 'without the database the articles stay');
});

test('a page names its own picture, the other languages, and one main heading', async (t) => {
  const at = rewriting(t), rooms = ['design', 'portfolio', 'blog', 'bio', 'contact', 'behance'];
  assert.equal((shell.match(/<h1\b/g) || []).length, rooms.length, 'each room of the shell has its title');
  const others = [...shell.matchAll(/<meta property="og:locale:alternate" content="(\w+)"/g)].map(([, name]) => name);
  const portrait = `${ORIGIN}/assets/portrait.webp`, [project] = catalogue.projects;
  t.mock.method(console, 'warn', () => {});
  for (const lang of Object.keys(LANGS)) for (const [path, title, picture] of [
    ['', '#design h1', 'his'], ['/bio', '#bio h1', 'his'], ['/contact', '#contact h1', 'his'], ['/blog', '#blog h1'],
    ['/behance', '#behance h1'], ['/design', '#portfolio h1'], ['/design/logo', '#tabHeaderTitle'], ['/design/certificate', '#tabHeaderTitle'],
    [`/behance/${project.segment}`, '#bhvInfoTitle']
  ]) {
    const address = prefix(lang) + path || '/';
    assert.equal((await visit(address)).status, 200, address);
    const main = [...rooms.map((room) => [`#${room} h1`, 'h1']), ['#tabHeaderTitle', 'h3'], ['#bhvInfoTitle', 'h2']].filter(([selector, tag]) => at(selector, {}, tag).tagName === 'h1');
    assert.deepEqual(main.map(([selector]) => selector), [title], address);
    const home = at('#design h1', {}, 'h1');
    assert.equal(home.attributes['aria-level'], path ? '1' : undefined, 'the start page keeps its main heading when a visitor goes there');
    if (title === '#bhvInfoTitle') assert.equal(at(title).content, project.title);

    const shown = at('meta[property="og:image"]').attributes.content, page = pageNode(at, ORIGIN + address);
    if (picture) assert.ok(page.primaryImageOfPage.url.startsWith(portrait), address);
    else assert.equal(page.primaryImageOfPage.url, shown, `${address}: the picture a link shows`);

    const own = at('meta[property="og:locale"]').attributes.content;
    const alternates = others.map((content) => at('meta[property="og:locale:alternate"]', { content }).attributes.content);
    assert.deepEqual([...alternates, own].sort(), [...others, 'en_US'].sort(), `${address}: seven languages, each once`);
  }
});

test('a picture filed twice in two sizes keeps both pages, and search engines are shown the better one', async () => {
  const catalog = catalogFromManifest(JSON.parse(manifest)), works = [...catalog.byPath.values()].filter((item) => !item.canonical);
  const copies = works.filter((item) => item.better), map = await read('sitemap-images.xml');
  assert.ok(copies.length >= 1);
  const named = (html) => html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  const place = (item) => ORIGIN + workPath(item.coll, item.index);
  for (const copy of copies) {
    const at = `${copy.path} → ${copy.better.path}`;
    assert.ok(copy.better !== copy && !copy.better.better && !copy.better.canonical, `${at}: one step`);
    assert.ok(Math.abs(copy.width / copy.height / (copy.better.width / copy.better.height) - 1) < .02, `${at}: the same shape`);
    assert.deepEqual(copy.names, copy.better.names, `${at}: the same name`);
    assert.ok(!map.includes(`<loc>${place(copy)}</loc>`) && map.includes(`<loc>${place(copy.better)}</loc>`), at);
    const page = await visit(workPath(copy.coll, copy.index));
    assert.equal(page.status, 200, 'the copy keeps its own page');
    assert.equal(named(await page.text()), place(copy.better));
  }
  const [{ better }] = copies;
  assert.equal(named(await (await visit(workPath(better.coll, better.index))).text()), place(better));
  // The list ends by itself: another picture under the copy's name is a work of its own again.
  const changed = JSON.parse(manifest);
  changed.images.find(({ path }) => path === copies[0].path).hash = '0000000000000000';
  assert.equal(catalogFromManifest(changed).byPath.get(copies[0].path).better, null);
});

test('an address that does not exist answers in its own language', async (t) => {
  const at = rewriting(t), page = await read('404.html');
  for (const element of ['<html lang="en">', '<div class="eyebrow">', '<div class="num">4<span>0</span>4</div>', '<h1>', '<p>', '<a href="/">', '<span class="mark" dir="ltr">Bq.</span>']) assert.ok(page.includes(element), element);
  assert.match(page, /\[dir="rtl"\] :is\(\.eyebrow, \.num, h1, p, a\) \{ letter-spacing: 0; \}/);
  const seen = new Set();
  for (const [lang, tag] of Object.entries(LANGS)) for (const path of ['/no-such-page', '/blog/no-such-article', '/behance/999999999-missing', '/design/nothing']) {
    await visit('/bio');
    const response = await visit(prefix(lang) + path);
    assert.equal(response.status, 404, lang + path);
    assert.equal(response.headers.get('content-language'), tag);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    if (lang === 'en') continue;   // the page itself is the English one
    const html = at('html', { lang: 'en' }).attributes, rtl = /^(?:ku|ar)$/.test(lang), back = at('a', { href: '/' });
    assert.deepEqual(html, { lang: tag, ...(rtl ? { dir: 'rtl' } : {}) });
    assert.equal(back.attributes.href, `/${lang}`);
    assert.equal(back.content, `${rtl ? '→' : '←'}\u00a0 ${LOCALIZED_COPY[lang]['rh.return']}`);
    for (const place of ['title', '.eyebrow', 'h1', 'p']) assert.ok(at(place).content, `${lang} ${place}`);
    assert.match(at('title').content, new RegExp(` — ${LOCALIZED_COPY[lang]['name.full']}$`));
    assert.equal(at('.num').content, rtl ? '٤<span>٠</span>٤' : null);
    if (rtl) assert.doesNotMatch(['title', '.eyebrow', 'h1', 'p'].map((place) => at(place).content).join(' '), /[A-Za-z0-9]/, `${lang}: no Latin word or digit`);
    seen.add(at('h1').content);
  }
  assert.equal(seen.size, 6);
});
