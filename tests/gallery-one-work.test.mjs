import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { CANONICAL_ORDER, COLLECTIONS, TABS, catalogFromManifest } from '../functions/_gallery-catalog.js';

/* A picture filed in two folders is one work with one page. The grid of the Design Room, its tabs
   and the enlarged view show and count the works the server has pages for. The grid once held 707
   cards, 53 of them second copies without a name that led to an address which only redirects,
   beside a page that said 662. */
const read = (path) => readFile(new URL(`../preview_site/${path}`, import.meta.url), 'utf8');
const source = await read('js/gallery.js');
const manifest = JSON.parse(await read('assets/gallery-manifest.json'));
const key = (work) => `${work.coll}/${work.index}`;

/* gallery.js as a page runs it: the catalogue, then the list of cards and the numbers of the tabs. */
async function designRoom(data) {
  const tabs = ['all', ...TABS].map((filter) => ({ dataset: { filter }, querySelector: () => null }));
  const grid = { closest: () => null, addEventListener() {} };
  let start;
  const document = {
    baseURI: 'https://bqurtas.com/',
    documentElement: { dataset: { lang: 'en' }, classList: { contains: () => false } },
    addEventListener(type, listener) { if (type === 'DOMContentLoaded') start = listener; },
    getElementById: (id) => (id === 'grid' ? grid : null),
    querySelector: () => null,
    querySelectorAll: (selector) => (selector === '.tab[data-filter]' ? tabs : []),
  };
  const window = { dispatchEvent() {} };
  vm.runInNewContext(source, {
    window, document, navigator: {}, URL, AbortController, setTimeout, clearTimeout,
    matchMedia: () => ({ matches: false }), CustomEvent: class {},
    fetch: async () => ({ ok: true, json: async () => data }),
  });
  await start();
  return {
    document, gallery: window.BQ_GALLERY, cards: Array.from(window.BQ_ALL_CARDS),
    numbers: Object.fromEntries(tabs.map((tab) => [tab.dataset.filter, Number(tab.dataset.workCount)])),
  };
}

function agrees(room, data) {
  const items = [...catalogFromManifest(data).byPath.values()], works = items.filter((item) => !item.canonical);
  for (const item of items) {
    const own = Array.from(room.gallery.items(item.coll)).find((work) => work.index === item.index);
    assert.equal(own.copyOf, item.canonical ? key(item.canonical) : '', key(item));
  }
  assert.deepEqual(room.cards.map((card) => key(card.item)).sort(), works.map(key).sort(), 'one card for each work with a page, no other');
  assert.equal(room.numbers.all, works.length);
  for (const tab of TABS) {
    const here = works.filter((item) => COLLECTIONS[item.coll].tab === tab).length;
    assert.equal(room.numbers[tab], here, tab);
    assert.equal(room.cards.filter((card) => card.cat === tab).length, here, tab);
  }
  return works;
}

test('the grid and its tabs hold the works that have a page of their own, no copy and nothing less', async () => {
  const room = await designRoom(manifest);
  const works = agrees(room, manifest);
  // The catch-all collection has no tab: what is filed only there is seen under the first tab, "all".
  assert.deepEqual(room.cards.filter((card) => !TABS.includes(card.cat)).map((card) => card.coll).filter((coll) => coll !== 'general'), []);
  assert.equal(works.filter((item) => item.coll === 'general').length, room.cards.filter((card) => card.cat === 'general').length);
  assert.deepEqual(Array.from(room.gallery.CANONICAL_ORDER), CANONICAL_ORDER);
  assert.deepEqual([...CANONICAL_ORDER].sort(), Object.keys(room.gallery.COLLECTIONS).sort());
});

test('a copy belongs to the first collection of the order; a picture without a proper hash is nobody\'s copy', async () => {
  const image = (path, hash, more = {}) => ({ path, width: 300, height: 400, hash, ...more });
  const [one, two] = ['a'.repeat(16), 'b'.repeat(16)];
  const data = { images: [
    image('GeneralDesign/GDesign1.webp', one), image('GeneralDesign/GDesign2.webp', 'no hash'), image('GeneralDesign/GDesign3.webp', 'no hash'),
    image('Poster/Poster1.webp', one, { name: ['پۆستەرەکە', 'The poster'] }), image('Poster/Poster2.webp', one),
    image('TickerLogo/TickerLogo1.webp', two), image('TickerLogo/TickerLogo2.webp', 'c'.repeat(16)),
    image('LogoDesign/Logo9.webp', two, { index: 4 }),
  ], videos: [] };
  const room = await designRoom(data);
  agrees(room, data);
  assert.deepEqual(room.cards.map((card) => key(card.item)), ['general/2', 'general/3', 'logo/4', 'posters/1', 'tickerlogo/2']);
  assert.equal(room.numbers.logo, 2, 'the marks of the ticker stand under Logo, as on the server');
  const title = (work) => room.cards.find((card) => key(card.item) === work).title;
  assert.equal(title('posters/1'), 'The poster');
  assert.equal(title('general/2'), 'Design 02');
  room.document.documentElement.dataset.lang = 'ku';
  assert.equal(title('posters/1'), 'پۆستەرەکە', 'read when it is shown, in the language of that moment');
});

test('the recent catalogue asks for the manifest under the address the page names: one download', async () => {
  const recent = await read('js/recent-work.js');
  const from = recent.indexOf('const getJSON = '), to = recent.indexOf('/* One open folio', from);
  assert.ok(from > 0 && to > from);
  const asked = [], nodes = { archiveChart: { dataset: { filmManifest: '/assets/gallery-manifest.json?edition=7' } } };
  const context = {
    window: { dispatchEvent() {} }, document: { getElementById: (id) => nodes[id] || null }, CustomEvent: class {}, AbortSignal,
    buildRecentPublications: () => [], fetch: async (address) => { asked.push(address); return { ok: true, json: async () => ({}) }; },
  };
  await vm.runInNewContext(`${recent.slice(from, to)}\nloadRecentCatalogue();`, context);
  assert.ok(asked.includes(nodes.archiveChart.dataset.filmManifest));
  assert.equal(asked.filter((address) => address.includes('gallery-manifest.json')).length, 1);
});
