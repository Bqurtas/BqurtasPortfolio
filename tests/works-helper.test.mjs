import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { COLLECTIONS, TABS, catalogFromManifest } from '../functions/_gallery-catalog.js';

/* window.__bqWorks (preview_site/js/works.js) is the one place scenes take works and
   their links from. Built from the committed manifest, every link it makes must be the
   canonical URL the edge answers with 200, never a duplicate's 301 and never a work URL
   with a language in front of it. */
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const source = await read('preview_site/js/works.js');
const manifest = JSON.parse(await read('preview_site/assets/gallery-manifest.json'));
const catalog = catalogFromManifest(manifest);
const i18n = await read('preview_site/js/i18n.js');
const GAL_I18N = JSON.parse(i18n.match(/window\.GAL_I18N = (\{.*\});\s*$/m)[1]);

const items = [...catalog.byPath.values()];
const owners = items.filter((item) => !item.canonical);
const duplicates = items.filter((item) => item.canonical);
const tabOf = (coll) => COLLECTIONS[coll].tab || 'general';
const LANG_PREFIX = /^\/(?:ku|kmr|ar|fr|tr|sv)(?:\/|$)/;

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.attributes = new Map();
    this.children = [];
    this.listeners = new Map();
    this.style = {};
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  removeAttribute(name) { this.attributes.delete(name); }
  appendChild(child) { this.children.push(child); return child; }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((other) => other !== fn));
  }
  fire(type, event) {
    event.currentTarget = this;
    for (const fn of this.listeners.get(type) || []) fn(event);
  }
}

function click(element, init = {}) {
  const event = {
    button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; }, ...init
  };
  element.fire('click', event);
  return event;
}

/* A fresh page per case: the helper installs itself once per window. */
/* The works as they read without names of their own: a collection's title and a number. */
const numbered = async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(manifest, (key, value) => (key === 'name' || key === 'named' ? undefined : value))) });

function page({ lang = 'en', desired, recent, film, fetchImpl, nodes = [] } = {}) {
  const calls = { fetch: [], lightbox: [], init: 0 };
  const docListeners = new Map();
  const document = {
    readyState: 'complete',
    documentElement: { dataset: { lang }, dir: lang === 'ku' || lang === 'ar' ? 'rtl' : 'ltr' },
    createElement: (tag) => new FakeElement(tag),
    getElementById: () => null,
    querySelectorAll: (selector) => nodes.filter((node) => (selector.startsWith('a[') ? node.tagName === 'A'
      && node.getAttribute('data-route') === 'portfolio' && node.getAttribute('data-route-tab') !== null
      : node.getAttribute('data-work') !== null)),
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };
  const context = {
    document,
    GAL_I18N,
    BQ_DICT: { 'a11y.view': lang === 'ku' ? 'بینینی' : 'View' },
    fetch: fetchImpl || (async (url) => {
      calls.fetch.push(url);
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { ok: true, json: async () => manifest };
    }),
    setTimeout,
  };
  if (desired) context.__bqDesiredLang = desired;
  if (recent) context.__bqRecentCatalogue = recent;
  if (film) context.__bqFilm = film;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'works.js' });
  const fireDocument = (type) => (docListeners.get(type) || []).forEach((fn) => fn({ type }));
  return { works: context.__bqWorks, context, calls, document, fireDocument };
}

test('every work is the canonical owner, once, with the edge catalogue numbering', async () => {
  const { works } = page();
  assert.equal(works.all().length, 0, 'nothing is shown before the manifest arrives');
  assert.equal(await works.ready(), works);
  const all = [...works.all()];
  assert.equal(all.length, owners.length);
  assert.deepEqual(all.map((work) => `${work.coll}/${work.index}`).sort(),
    owners.map((item) => `${item.coll}/${item.index}`).sort());
  for (const work of all) {
    const item = catalog.byColl[work.coll].find((entry) => entry.index === work.index);
    assert.ok(item && !item.canonical, `${work.coll}/${work.index} is an owner`);
    assert.equal(work.folder + '/' + work.file, item.path);
    assert.equal(work.w, item.width);
    assert.equal(work.h, item.height);
    assert.equal(work.type, item.type);
    assert.equal(work.en, item.names ? item.names[1] : `${COLLECTIONS[work.coll].title} ${String(work.index).padStart(2, '0')}`);
  }
  // newest first, by the manifest's publication dates
  const times = all.map((work) => Date.parse(catalog.byColl[work.coll].find((entry) => entry.index === work.index).date) || -Infinity);
  assert.ok(times.every((time, i) => i === 0 || times[i - 1] >= time), 'all() runs newest first');
});

test('links are canonical work pages without a language, even in a localized room', async () => {
  const { works } = page({ lang: 'ku', desired: 'ku' });
  await works.ready();
  for (const work of works.all()) {
    const href = works.link(work);
    assert.equal(href, `/design/${work.coll}/${work.index}`);
    assert.doesNotMatch(href, LANG_PREFIX);
    const item = catalog.byColl[work.coll].find((entry) => entry.index === work.index);
    assert.equal(item.canonical, null, `${href} is a canonical URL`);
    assert.equal(works.full(work), `/media/${work.folder}/${encodeURIComponent(work.file)}`);
    assert.doesNotMatch(works.full(work), LANG_PREFIX);
  }
});

test('byte-identical copies resolve to their owner everywhere', async () => {
  const { works } = page();
  await works.ready();
  assert.ok(duplicates.length > 0);
  for (const item of duplicates) {
    const owner = item.canonical;
    const ref = { coll: item.coll, index: item.index };
    assert.equal(works.link(ref), `/design/${owner.coll}/${owner.index}`, `${item.coll}/${item.index}`);
    assert.equal(works.link(`${item.coll}/${item.index}`), `/design/${owner.coll}/${owner.index}`);
    const picked = [...works.pick([ref])];
    assert.equal(picked.length, 1);
    assert.equal(`${picked[0].coll}/${picked[0].index}`, `${owner.coll}/${owner.index}`);
    // asking for the copy and its owner shows the artwork once
    assert.equal(works.pick([ref, { coll: owner.coll, index: owner.index }]).length, 1);
  }
  assert.equal(works.pick([{ coll: 'book', index: 100000 }, { coll: 'nope', index: 1 }, null]).length, 0, 'missing works are skipped');
  assert.equal(works.get('/design/book/07'), works.get({ coll: 'book', index: 7 }));
});

test('tabs are the eleven Design tabs plus general, and the counts add up to the canonical total', async () => {
  const { works } = page();
  await works.ready();
  const valid = new Set([...TABS, 'general']);
  const expected = { all: owners.length };
  for (const tab of valid) expected[tab] = owners.filter((item) => tabOf(item.coll) === tab).length;
  const counts = works.counts();
  for (const key of Object.keys(expected)) assert.equal(counts[key], expected[key], key);
  for (const work of works.all()) assert.ok(valid.has(work.tab), `${work.coll} -> ${work.tab}`);
  for (const tab of valid) {
    const list = works.byTab(tab);
    assert.equal(list.length, expected[tab], tab);
    assert.ok(list.every((work) => work.tab === tab));
  }
  assert.equal(works.byTab('all').length, owners.length);
  assert.equal(works.byTab('unknown').length, 0);
  assert.equal([...TABS, 'general'].reduce((sum, tab) => sum + counts[tab], 0), counts.all);
});

test('discipline links carry the language and the route the Design Room listens for', async () => {
  const en = page();
  await en.works.ready();
  assert.equal(en.works.tabHref('logo'), '/design/logo');
  assert.equal(en.works.tabHref('general'), '/design');
  assert.equal(en.works.tabHref('all'), '/design');
  assert.equal(en.works.tabHref('business'), '/design/stationery', 'a collection key maps to its tab');
  assert.equal(en.works.tabHref('tickerlogo'), '/design/logo');
  for (const tab of TABS) assert.equal(en.works.tabHref(tab), `/design/${tab}`);
  const link = en.works.tabLink('posters', new FakeElement('span'));
  assert.equal(link.getAttribute('href'), '/design/posters');
  assert.equal(link.getAttribute('data-route'), 'portfolio');
  assert.equal(link.getAttribute('data-route-tab'), 'posters');
  assert.equal(link.children.length, 1);
  assert.equal(en.works.tabLink('general').getAttribute('data-route-tab'), 'all');

  const ku = page({ lang: 'ku', desired: 'ku' });
  await ku.works.ready();
  assert.equal(ku.works.tabHref('logo'), '/ku/design/logo');
  assert.equal(ku.works.tabHref('general'), '/ku/design');
});

test('images are sized from the manifest, thumbnail first, with a localized alt', async () => {
  const { works, context } = page();
  await works.ready();
  const wide = works.all().find((work) => work.type === 'image' && work.w > 320);
  const el = works.img(wide, { sizes: '(max-width: 820px) 40vw, 300px' });
  assert.equal(el.tagName, 'IMG');
  assert.equal(el.width, wide.w);
  assert.equal(el.height, wide.h);
  assert.equal(el.loading, 'lazy');
  assert.equal(el.decoding, 'async');
  assert.equal(el.src, works.thumb(wide));
  assert.equal(el.srcset, `${works.thumb(wide)} 320w, ${works.full(wide)} ${wide.w}w`);
  assert.equal(el.sizes, '(max-width: 820px) 40vw, 300px');
  assert.equal(el.alt, `${wide.en} — Barakat Qurtas`);
  assert.equal(el.getAttribute('data-work'), wide.key);
  assert.equal(works.img(wide).sizes, 'auto, 160px', 'without sizes the thumbnail stays the default');
  assert.equal(works.img(wide, { eager: true }).loading, 'eager');

  const small = works.all().find((work) => work.type === 'image' && work.w <= 320);
  if (small) assert.equal(works.img(small).srcset, undefined, 'no srcset when the original is no larger than the thumbnail');

  const film = works.byTab('video')[0];
  const poster = works.img(film);
  assert.equal(`/${poster.src}`, manifest.videos.find((record) => record.path === `Videos/${film.file}`).poster,
    'a film is shown by the picture the manifest names: its cover, or the frame taken from it');
  assert.equal(poster.srcset, undefined);

  const decorative = works.img(wide, { decorative: true });
  assert.equal(decorative.alt, '');
  assert.equal(decorative.getAttribute('aria-hidden'), 'true');
  assert.equal(decorative.getAttribute('data-work'), null);

  // a thumbnail that fails falls back once to the original
  el.fire('error', {});
  assert.equal(el.src, works.full(wide));
  assert.equal(el.getAttribute('srcset'), null);
  assert.equal(context.__bqWorks, works);
});

test('every thumbnail and poster the helper names exists on disk', async () => {
  const { works } = page();
  await works.ready();
  for (const work of works.all()) {
    const path = decodeURIComponent(works.thumb(work));
    assert.ok(!path.startsWith('/'), 'thumbnails are written without a leading slash (index.html has <base href="/">)');
    assert.ok(existsSync(new URL(`../preview_site/${path}`, import.meta.url)), path);
  }
});

test('titles and alt text follow the language, with Eastern digits in Sorani and Arabic', async () => {
  const ku = page({ lang: 'ku', fetchImpl: numbered });
  await ku.works.ready();
  const book = ku.works.get({ coll: 'book', index: 7 });
  assert.equal(book.title, `${GAL_I18N.ku.book.title} ٠٧`);
  assert.equal(ku.works.alt(book), `${GAL_I18N.ku.book.title} ٠٧ — بەرەکات قورتاس`);
  assert.equal(book.en, 'Book Cover 07');

  for (const [lang, title] of [['tr', 'Kitap Kapağı 07'], ['sv', 'Bokomslag 07']]) {
    const { works } = page({ lang, fetchImpl: numbered });
    await works.ready();
    assert.equal(works.get({ coll: 'book', index: 7 }).title, title, `${lang} has titles of its own`);
  }

  // a language switch re-labels what the helper made, in place
  const nodes = [];
  const fr = page({ lang: 'en', nodes, fetchImpl: numbered });
  await fr.works.ready();
  const work = fr.works.get({ coll: 'posters', index: 3 });
  const image = fr.works.img(work);
  const link = fr.works.anchor(work, null, 0, image);
  const discipline = fr.works.tabLink('book');
  nodes.push(image, link, discipline);
  assert.equal(link.getAttribute('aria-label'), 'View Poster 03');
  fr.document.documentElement.dataset.lang = 'fr';
  fr.context.__bqDesiredLang = 'fr';
  fr.context.BQ_DICT = { 'a11y.view': 'Voir' };
  fr.fireDocument('bq:language');
  assert.equal(image.alt, `${GAL_I18N.fr.posters.title} 03 — Barakat Qurtas`);
  assert.equal(link.getAttribute('aria-label'), `Voir ${GAL_I18N.fr.posters.title} 03`);
  assert.equal(link.getAttribute('href'), '/design/posters/3', 'work URLs never take the language');
  assert.equal(discipline.getAttribute('href'), '/fr/design/book');
});

test('a plain click opens the lightbox on the scene pool; other clicks follow the link', async () => {
  const { works, context, calls } = page();
  await works.ready();
  context.__bqOpenLightboxPool = (pool, index) => calls.lightbox.push({ pool, index });
  const pool = works.byTab('posters').slice(0, 4);
  const work = pool[2];
  const link = works.anchor(work, pool, 2, works.img(work));
  assert.equal(link.getAttribute('href'), works.link(work));
  assert.equal(link.children.length, 1);

  const plain = click(link);
  assert.equal(plain.defaultPrevented, true);
  assert.equal(calls.lightbox.length, 1);
  const opened = calls.lightbox[0];
  assert.equal(opened.index, 2);
  assert.deepEqual(opened.pool.map((item) => item.full), pool.map((entry) => works.full(entry)));
  assert.deepEqual(opened.pool.map((item) => item.type), pool.map((entry) => entry.type));
  assert.equal(opened.pool[2].title, work.title);

  for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
    const event = click(link, init);
    assert.equal(event.defaultPrevented, !!init.defaultPrevented, JSON.stringify(init));
  }
  assert.equal(calls.lightbox.length, 1, 'modified clicks open the work page instead');

  // a duplicate in the pool is shown as its owner; a pool without the work falls back to it alone
  const copy = duplicates[0];
  const owner = works.get({ coll: copy.canonical.coll, index: copy.canonical.index });
  click(works.anchor(owner, [{ coll: copy.coll, index: copy.index }], 0));
  assert.equal(calls.lightbox.at(-1).pool[0].full, works.full(owner));
  assert.equal(calls.lightbox.at(-1).index, 0);
  const lone = works.anchor(work, [], 0);
  click(lone);
  assert.equal(calls.lightbox.at(-1).pool.length, 1);
  assert.equal(calls.lightbox.at(-1).index, 0);

  // without the lightbox the link navigates; with only its factory, the factory is used first
  delete context.__bqOpenLightboxPool;
  assert.equal(click(link).defaultPrevented, false);
  context.__bqInitLightbox = () => {
    calls.init += 1;
    context.__bqOpenLightboxPool = (poolItems, index) => calls.lightbox.push({ pool: poolItems, index });
  };
  assert.equal(click(link).defaultPrevented, true);
  assert.equal(calls.init, 1);

  // decorative repeats stay out of the tab order and the accessibility tree
  const repeat = works.anchor(work, pool, 2, works.img(work, { decorative: true }));
  assert.equal(repeat.getAttribute('aria-hidden'), 'true');
  assert.equal(repeat.getAttribute('tabindex'), '-1');
  assert.equal(repeat.getAttribute('aria-label'), null);
});

test('the manifest is shared: no second request while one is in flight, existing promises first', async () => {
  const single = page();
  const [a, b] = await Promise.all([single.works.ready(), single.works.ready()]);
  assert.equal(a, b);
  assert.equal(single.calls.fetch.length, 1, 'two scenes asking at once share one request');
  await single.works.ready();
  assert.equal(single.calls.fetch.length, 1);

  const noFetch = async () => { throw new Error('the helper must reuse the page\'s manifest'); };
  const recent = page({ recent: Promise.resolve({ manifest, behance: { projects: [] }, editions: [] }), fetchImpl: noFetch });
  await recent.works.ready();
  assert.equal(recent.works.all().length, owners.length, "recent-work's catalogue promise is reused");

  let filmCalls = 0;
  const film = page({ film: { getManifest: () => { filmCalls += 1; return Promise.resolve(manifest); } }, fetchImpl: noFetch });
  await film.works.ready();
  assert.equal(filmCalls, 1);
  assert.equal(film.works.all().length, owners.length, "film's memoised manifest is reused");

  // recent-work's error fallback (an empty manifest) hands over to film
  const fallback = page({
    recent: Promise.resolve({ manifest: { images: [], videos: [] } }),
    film: { getManifest: () => Promise.resolve(manifest) },
    fetchImpl: noFetch,
  });
  await fallback.works.ready();
  assert.equal(fallback.works.all().length, owners.length);

  // a failed request leaves an empty, usable helper and is tried again on the next call
  let attempts = 0;
  const flaky = page({ fetchImpl: async () => { attempts += 1; if (attempts === 1) return { ok: false }; return { ok: true, json: async () => manifest }; } });
  assert.equal(await flaky.works.ready(), flaky.works);
  assert.equal(flaky.works.all().length, 0);
  assert.equal(flaky.works.counts().all, 0);
  await flaky.works.ready();
  assert.equal(attempts, 2);
  assert.equal(flaky.works.all().length, owners.length);
});

test('the home draws only the works it may show, and a new visit shows unseen ones first', async () => {
  const store = new Map();
  const localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
  };
  const visit = async () => {
    const p = page();
    p.context.localStorage = localStorage;
    return p.works.ready();
  };
  const works = await visit();
  const nums = (tab) => [...works.pool(tab)].map((work) => {
    assert.equal(work.tab, tab, `${work.coll}/${work.index} belongs to ${tab}`);
    assert.equal(work.coll, tab);
    return work.index;
  });
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // no official tab, and covers come only from the reviewed deck (deal), never a pool
  assert.equal(works.pool('official').length, 0);
  assert.equal(works.pool('book').length, 0);
  // the pieces the owner never wants on the home (official, political, party, Presidency)
  const never = {
    posters: [5, 12, 13, 16, 17, 18],
    social: [10, 19],
    logo: [1, 2, 4, 28],
    image: [8, 11, 19, 22, 30, 32, 106, 110, 127, 136, 137, 143, 144, 146, ...range(45, 54), ...range(58, 65),
      ...range(67, 75), ...range(77, 93), 96, ...range(98, 102)],
  };
  for (const [tab, banned] of Object.entries(never)) {
    const got = nums(tab);
    assert.ok(got.length > 0, `${tab} has works to show`);
    assert.deepEqual(got.filter((n) => banned.includes(n)), [], `${tab} leaves its official pieces out`);
  }
  assert.ok(nums('events').every((n) => [4, 7, 12].includes(n)), 'events: only 4, 7 and 12');
  assert.ok(nums('video').every((n) => [6, 8, 23, 30].includes(n)), 'films: only 6, 8, 23 and 30');

  // one visit: the same hand every time it is asked; the next visit: none of it again
  const pool = [...works.pool('logo')];
  const first = [...works.fresh('test:logo', pool, 8)].map((work) => work.key);
  assert.equal(first.length, 8);
  assert.deepEqual([...works.fresh('test:logo', pool, 8)].map((work) => work.key), first);
  const again = await visit();
  const second = [...again.fresh('test:logo', [...again.pool('logo')], 8)].map((work) => work.key);
  assert.equal(second.length, 8);
  assert.deepEqual(second.filter((key) => first.includes(key)), [], 'a new visit shows works not shown before');
});
