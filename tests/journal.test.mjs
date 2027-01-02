import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { readFile, stat } from 'node:fs/promises';
import { JOURNAL, QUESTIONS } from '../functions/_journal-index.js';
import { coverOf, journalArticle, journalLinks, journalList, listedArticle, nextCards, readNext, shareCoverOf, tagKey } from '../functions/_journal.js';
import { LOCALIZED_COPY } from '../functions/_localized-copy.js';
import { onRequest } from '../functions/[[route]].js';
import { onRequestGet as engagement, onRequestPost as engage } from '../functions/api/engagement.js';
import { rewriteArticleContent } from '../functions/_article-content.js';
import { articleFile, indexModule, llmsText, loadJournal } from '../scripts/generate-journal.mjs';
import { LANGS, render } from '../scripts/journal-format.mjs';

const site = (file) => new URL(`../preview_site/${file}`, import.meta.url);
const text = (file) => readFile(site(file), 'utf8');
const prefix = (lang) => (lang === 'en' ? '' : `/${lang}`);
const ORIGIN = 'https://bqurtas.com';
const articles = await loadJournal();

test('every article stands in seven languages with its own cover, and the built files hold the same words', async () => {
  assert.ok(articles.length > 20);
  assert.deepEqual(JOURNAL.map(({ slug }) => slug), articles.map(({ slug }) => slug));
  assert.equal(await readFile(new URL('../functions/_journal-index.js', import.meta.url), 'utf8'), indexModule(articles), 'run npm run build after changing an article');
  const llms = await text('llms.txt');
  assert.equal(llms, llmsText(llms, articles));
  for (const article of articles) {
    for (const lang of LANGS) {
      assert.equal(await text(`journal/${article.slug}.${lang}.json`), `${JSON.stringify(articleFile(article, lang))}\n`, `${article.slug}.${lang}: run npm run build`);
      const subject = LOCALIZED_COPY[lang][tagKey(article.tag)];
      assert.ok(subject, `${lang}: ${article.tag}`);
      if (/^(?:ku|ar)$/.test(lang) && subject !== 'AI') assert.match(subject, /[\u0600-\u06ff]/, lang);
    }
    for (const kind of ['.webp', '-800.webp', '.jpg']) assert.ok((await stat(site(coverOf(article.slug, kind).slice(1)))).size > 4000, article.slug + kind);
    for (const lang of LANGS) assert.ok((await stat(site(shareCoverOf(article.slug, lang).slice(1)))).size > 4000, `${article.slug}.${lang}: run node scripts/generate-share-covers.mjs`);
  }
});

test('the words of an article carry nothing the page would refuse, and every link of the journal leads somewhere', async () => {
  for (const { slug } of articles) for (const lang of LANGS) {
    const at = `${slug}.${lang}`, { html } = JSON.parse(await text(`journal/${at}.json`));
    assert.doesNotMatch(html, /<script|<iframe|<img|\sstyle=|\son[a-z]+=|javascript:/i, at);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length, `${at}: an id stands twice`);
    for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
      if (href.startsWith('https://')) continue;
      assert.ok(href.startsWith(`${prefix(lang)}/`), `${at}: ${href} leaves the language`);
      const own = /\/blog\/([^/]+)$/.exec(href);
      if (own) assert.ok(journalArticle(own[1]) && own[1] !== slug, `${at}: ${href}`);
    }
  }
});

test('the renderer writes an author\'s words as text and keeps values left to right', () => {
  const long = 'One two three four five six seven eight nine ten eleven twelve <img src=x onerror="alert(1)"> & more.';
  const html = render({
    title: 'T', subtitle: 'S', short: ['a', 'b', 'c'],
    body: [{ p: long }, { h: 'Head' }, { p: 'A `U+06A9` and **bold** with [a page](/blog/three-millimetres) and [a source](https://example.org/?a=1&b=2).' },
      { table: { head: ['A', 'B'], rows: [['1', '2']] } }, { prompt: ['Say <b>this</b>'] }, { chips: [{ w: 'شین', t: 'Blue', hex: '#1E5AA8' }] }],
    faq: [{ q: 'Q?', a: 'A.' }, { q: 'Q2?', a: 'A2.' }]
  }, 'ku', { sources: [{ t: 'Title "x"', by: 'By', url: 'https://example.org/' }] });
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt; &amp; more/);
  assert.doesNotMatch(html, /<img|<b>this/);
  assert.match(html, /<bdi class="j-val" dir="ltr">U\+06A9<\/bdi>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<a href="\/ku\/blog\/three-millimetres">/);
  assert.match(html, /<a href="https:\/\/example\.org\/\?a=1&amp;b=2" target="_blank" rel="noopener">/);
  assert.match(html, /<ol class="j-prompt" lang="en" dir="ltr">/);
  assert.match(html, /<b lang="ckb" dir="rtl">شین<\/b>/);
  assert.ok(html.indexOf('j-short') > html.indexOf('</p>') && html.indexOf('j-short') < html.indexOf('<h2 id="s1">'), 'the summary follows the first paragraph');
});

/* A stand-in for the edge's HTML rewriter that keeps every handler, and an element for them to write to. */
function rewriting(t) {
  const before = globalThis.HTMLRewriter, seen = { handlers: [] };
  globalThis.HTMLRewriter = class {
    constructor() { seen.handlers = []; }
    on(selector, handler) { seen.handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => { if (before === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = before; });
  seen.write = (selector, attributes = {}) => {
    const node = { attributes, appended: '', content: null, tagName: 'div', getAttribute: (name) => attributes[name] ?? null, hasAttribute: (name) => name in attributes,
      setAttribute(name, value) { attributes[name] = value; }, removeAttribute(name) { delete attributes[name]; }, setInnerContent(value) { this.content = value; },
      append(value) { this.appended += value; }, prepend() {}, after(value) { this.following = (this.following || '') + value; }, before() {}, replace() {}, remove() { this.removed = true; } };
    for (const [on, handler] of seen.handlers) if (on === selector) handler.element?.(node);
    return node;
  };
  return seen;
}
const files = async (request) => {
  const { pathname } = new URL(request.url ?? request);
  if (pathname.startsWith('/journal/')) return new Response(await text(pathname.slice(1)).catch(() => null), { status: 200 });
  return new Response(await text('index.html'), { headers: { 'Content-Type': 'text/html' } });
};
const visit = (path, env = {}) => onRequest({ request: new Request(ORIGIN + path, { headers: { Accept: 'text/html' } }), env: { ASSETS: { fetch: files }, ...env }, next: () => new Response(null, { status: 204 }) });

test('an article is a whole page in every language without the database, and an unknown name is a 404', async (t) => {
  const seen = rewriting(t);
  t.mock.method(console, 'warn', () => {});
  for (const lang of LANGS) {
    const path = `${prefix(lang)}/blog/kurdish-colour-words`, words = JSON.parse(await text(`journal/kurdish-colour-words.${lang}.json`));
    assert.equal((await visit(path)).status, 200, path);
    const body = seen.write('#rdText');
    assert.equal(body.content, words.html);
    assert.equal(body.attributes['data-words'], `kurdish-colour-words.${lang}`, 'the browser knows that these words are here already');
    assert.equal(seen.write('#rdTitle').content, words.title);
    assert.equal(seen.write('#reader').attributes['data-server-post'], '100004');
    const picture = seen.write('#rdImg');
    assert.equal(picture.attributes.src, `${ORIGIN}/assets/journal/kurdish-colour-words.webp`);
    assert.match(picture.attributes.srcset, /-800\.webp 800w, .*\.webp 1600w$/);
    assert.equal(picture.attributes.alt, '', 'the title above the drawing says it already');
    const nodes = [...seen.write('head').appended.matchAll(/<script nonce="[^"]+" type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
    const article = nodes.find((node) => node['@type'] === 'BlogPosting'), questions = nodes.find((node) => node['@type'] === 'FAQPage');
    assert.equal(article.headline, words.title);
    assert.equal(article.wordCount, words.words);
    assert.deepEqual(article.citation, words.sources);
    assert.ok(article.citation.length > 2 && article.citation.every((source) => source.name && source.creditText && /^https:/.test(source.url)));
    assert.equal(article.isPartOf[1]['@id'], `${ORIGIN}${prefix(lang)}/blog#blog`);
    assert.ok(words.html.includes('id="questions"') && !words.html.includes('<aside'), 'programs that take the text out of a page leave every aside behind');
    const rooms = seen.write('#bqPageStage').attributes;
    assert.deepEqual([rooms['aria-hidden'], 'inert' in rooms, 'data-nosnippet' in rooms], ['true', true, true], 'the rooms behind the article are closed');
    assert.deepEqual([article.author['@id'], article.author.url], [`${ORIGIN}/#person`, `${ORIGIN}${prefix(lang)}/bio`], 'the author has a page of his own');
    assert.deepEqual(article.image, ['.jpg', '.webp'].map((kind) => ORIGIN + coverOf('kurdish-colour-words', kind)), 'search engines get the drawing without words');
    for (const name of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) assert.equal(seen.write(name).attributes.content, `${ORIGIN}/assets/journal/kurdish-colour-words-${lang}.jpg?v=3`, 'a sent link shows the poster with its name');
    assert.equal(seen.write('#rdDate').attributes.datetime, article.datePublished.slice(0, 10));
    const kind = seen.write('meta[property="og:type"]');
    assert.equal(kind.attributes.content, 'article');
    assert.ok(kind.following.includes(`<meta property="article:published_time" content="${article.datePublished}" />`));
    assert.ok(kind.following.includes(`<meta property="article:author" content="${article.author.url}" />`));
    const page = JSON.parse(seen.write('#site-schema').content)['@graph'].find((node) => node['@id'] === `${ORIGIN}${path}#webpage`);
    assert.equal(page.primaryImageOfPage.url, article.image[0]);
    assert.equal(page.about, undefined, 'the page is about its subject, not about him');
    assert.equal(questions.mainEntity.length, words.faq.length);
    assert.equal((seen.write('#rdMoreGrid').content.match(/class="reader-more-card"/g) || []).length, 4);
  }
  for (const path of ['/blog/no-such-article', '/ku/blog/kurdish', '/blog/kurdish-colour-words/more', '/blog/Kurdish-Colour-Words', '/blog/constructor']) assert.equal((await visit(path)).status, 404, path);
  const failing = { ASSETS: { fetch: async (request) => (String(request.url ?? request).includes('/journal/') ? new Response('', { status: 500 }) : files(request)) } };
  assert.equal((await visit('/blog/kurdish-colour-words', failing)).status, 503, 'a file that cannot be read is an outage, not a missing page');
});

test('a reader without scripts meets the article first, and the author\'s name leads to his biography', async () => {
  const shell = await text('index.html');
  const window = shell.indexOf('<div class="reader" id="reader"'), rooms = shell.indexOf('id="bqPageStage"');
  assert.ok(window > 0 && window < rooms, 'the article stands before the rooms');
  assert.ok(shell.indexOf('<h1') > rooms, 'the server makes the article\'s title the first h1');
  assert.match(shell.slice(window, rooms), /<a class="reader-author" href="\/bio" data-route="bio" rel="author">[\s\S]*?<strong id="rdAuthor" data-i18n="name\.full">/);
});

test('the sitemap names every article in every language, also while the database is away', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  const response = await onRequest({ request: new Request(`${ORIGIN}/sitemap.xml`), env: { ASSETS: { fetch: async () => new Response('<urlset></urlset>') } }, next: () => new Response(null, { status: 404 }) });
  const xml = await response.text();
  for (const { slug, date, updated } of articles) for (const lang of LANGS) {
    const entry = xml.split('<url>').find((part) => part.includes(`<loc>${ORIGIN}${prefix(lang)}/blog/${slug}</loc>`));
    assert.ok(entry, `${lang} ${slug}`);
    assert.ok(entry.includes(`<lastmod>${updated || date}</lastmod>`), slug);
    assert.equal((entry.match(/hreflang=/g) || []).length, LANGS.length + 2);
    assert.ok(entry.includes(`hreflang="ku-Arab" href="${ORIGIN}/ku/blog/${slug}"`), 'Google reads no ckb');
  }
  assert.doesNotMatch(xml, /\/blog\/1000\d\d/, 'an article has one address, its name');
});

test('the list keeps its order, and a note from the Studio stands where its day puts it', () => {
  const note = (id, created_at) => ({ id, title: `Note ${id}`, created_at });
  const list = journalList([note(3, '2027-01-05T09:00:00Z'), note(27, '2026-06-17T18:42:28Z')]);
  assert.equal(list[0].id, 3);
  assert.equal(list.at(-1).id, 27);
  assert.deepEqual(list.slice(1, -1).map(({ slug }) => slug), JOURNAL.map(({ slug }) => slug));
  const row = listedArticle(JOURNAL[0]);
  assert.equal(row.article, true);
  assert.equal('html' in row || 'body' in row, false, 'the list does not carry the articles');
  assert.ok(QUESTIONS[JOURNAL[0].slug].ku && !JSON.stringify(row).includes(QUESTIONS[JOURNAL[0].slug].ku), 'nor their questions');
  assert.ok(JSON.stringify(list).length < 90_000);
  for (const lang of LANGS) {
    const links = journalLinks(lang);
    assert.equal((links.match(/<a /g) || []).length, JOURNAL.length);
    assert.ok(links.includes(`href="${prefix(lang)}/blog/${JOURNAL[0].slug}"`));
  }
});

test('four to read next: the same subject first, never the article itself', () => {
  for (const { slug, tag } of JOURNAL) {
    const next = readNext(slug, tag);
    assert.equal(next.length, 4);
    assert.ok(next.every((article) => article.slug !== slug));
    assert.equal(new Set(next).size, 4);
    if (JOURNAL.some((article) => article.tag === tag && article.slug !== slug)) assert.equal(next[0].tag, tag, slug);
    assert.equal((nextCards(next, 'ku', LOCALIZED_COPY.ku).match(/href="\/ku\/blog\//g) || []).length, 4);
  }
});

test('an article takes likes and comments under its own number, and no other number does', async (t) => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const DB = {
    prepare(sql) {
      let bound = [];
      return { bind(...values) { bound = values; return this; },
        async first() { return sqlite.prepare(sql).get(...bound) || null; }, async all() { return { results: sqlite.prepare(sql).all(...bound) }; },
        async run() { const result = sqlite.prepare(sql).run(...bound); return { meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } }; } };
    },
    async batch(statements) { const results = []; for (const statement of statements) results.push(await statement.run()); return results; }
  };
  const env = { DB, SESSION_SECRET: 'test-only-journal-session-secret-over-thirty-two' };
  const read = (id) => engagement({ env, request: new Request(`${ORIGIN}/api/engagement?post_id=${id}&token=reader_token_one`) });
  const like = (id) => engage({ env, request: new Request(`${ORIGIN}/api/engagement`, { method: 'POST',
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.9' }, body: JSON.stringify({ action: 'like', post_id: id, token: 'reader_token_one' }) }) });
  assert.equal((await like(100004)).status, 200);
  assert.deepEqual([(await (await read(100004)).json()).likes, (await (await read(100005)).json()).likes], [1, 0]);
  assert.equal((await like(100999)).status, 404);
  assert.equal((await read(100999)).status, 404);
});

test('a Studio note stays escaped text beside the articles', () => {
  const nodes = new Map(), rewriter = { on(selector, handler) { nodes.set(selector, handler); return this; } };
  rewriteArticleContent(rewriter, { id: 27, title: 'T', body: '<b>x</b>', created_at: '2026-06-17T18:42:28Z' }, 'en', { dictionary: {} });
  const el = { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, setInnerContent(value) { this.content = value; } };
  nodes.get('#rdText').element(el);
  assert.equal(el.content, '<p>&lt;b&gt;x&lt;/b&gt;</p>');
  assert.equal('data-words' in el.attributes, false);
});

/* ---- the browser ---- */
const authored = await readFile(site('js/enhance.js'), 'utf8');
const between = (from, to) => { const start = authored.indexOf(from), end = authored.indexOf(to, start); assert.ok(start > 0 && end > start, from); return authored.slice(start, end); };

function reader({ words = '', lang = 'ku' } = {}) {
  const requests = [], box = { dataset: words ? { words } : {}, innerHTML: words ? 'SERVER' : '' };
  const context = vm.createContext({
    rd: { text: box }, voice: { words() {} }, state: { lang }, AbortSignal, Map, Error, String, Array,
    fetch: (url) => new Promise((resolve, reject) => requests.push({ url, resolve, reject })),
    esc: (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  });
  vm.runInContext(`const blogLang = () => state.lang, blogBase = () => (state.lang === 'en' ? '' : '/' + state.lang) + '/blog';
    const feedCopy = { en: { loading: ['Loading'], error: ['Unavailable', 'Try again'] }, ku: { loading: ['چاوەڕێ بە'], error: ['نەکرایەوە', 'دووبارە'] } };
    ${between('    const articleWords = new Map();', '    /* "More from the journal" grid')}
    this.writeText = writeText;`, context);
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  return { box, requests, state: context.state, write: (post, q = {}) => context.writeText(post, q), settle };
}

test('the reader keeps the server\'s words, fetches another language once, and lets a late answer go', async () => {
  const post = { article: true, slug: 'three-millimetres' };
  const kept = reader({ words: 'three-millimetres.ku' });
  kept.write(post);
  assert.equal(kept.requests.length, 0, 'the words are in the page already');
  assert.equal(kept.box.innerHTML, 'SERVER');

  kept.state.lang = 'fr';
  kept.write(post);
  assert.equal(kept.requests[0].url, '/journal/three-millimetres.fr.json');
  assert.match(kept.box.innerHTML, /class="j-wait" role="status"/);
  kept.write({ article: true, slug: 'frames-per-second' });
  kept.requests[1].resolve({ ok: true, json: async () => ({ html: '<p>frames</p>' }) });
  await kept.settle();
  kept.requests[0].resolve({ ok: true, json: async () => ({ html: '<p>late</p>' }) });
  await kept.settle();
  assert.equal(kept.box.innerHTML, '<p>frames</p>', 'an answer for an article that is no longer open is not written');
  kept.write(post);
  await kept.settle();
  assert.equal(kept.requests.length, 2, 'words that came once are not fetched again');
  assert.equal(kept.box.innerHTML, '<p>late</p>');

  kept.write({ id: 27 }, { body: ['One <b>', 'Two'] });
  assert.equal(kept.box.innerHTML, '<p>One &lt;b></p><p>Two</p>');
  assert.equal(kept.box.dataset.words, undefined);
});

test('words that cannot be read leave a way to the page itself, and the next opening asks again', async () => {
  const broken = reader();
  const post = { article: true, slug: 'three-millimetres' };
  for (const answer of [{ ok: false }, { ok: true, json: async () => ({ html: '' }) }]) {
    broken.write(post);
    broken.requests.at(-1).resolve(answer);
    await broken.settle();
    assert.match(broken.box.innerHTML, /<a href="\/ku\/blog\/three-millimetres">دووبارە<\/a>/);
  }
  assert.equal(broken.requests.length, 2);
});

test('the list of notes takes no scroll of its own', async () => {
  const page = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  assert.match(page, /class="section blog-index-sheet" data-scene="journal-rows" data-scene-length="0"/);
  assert.doesNotMatch(authored, /sceneLength/);
});

test('a long journal is shared out in even pages', () => {
  const size = Number(/const PAGE_SIZE = (\d+);/.exec(authored)[1]);
  assert.match(authored, /const from = \(n\) => Math\.ceil\(FP\.length \* n \/ pageCount\);/);
  for (let total = 1; total < 60; total += 1) {
    const pages = Math.ceil(total / size), from = (n) => Math.ceil(total * n / pages);
    const lengths = Array.from({ length: pages }, (_, i) => from(i + 1) - from(i));
    assert.equal(lengths.reduce((sum, one) => sum + one, 0), total);
    assert.ok(Math.max(...lengths) <= size && Math.max(...lengths) - Math.min(...lengths) <= 1, String(lengths));
  }
});
