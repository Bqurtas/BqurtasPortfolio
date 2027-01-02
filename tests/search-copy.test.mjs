import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { onRequest } from '../functions/[[route]].js';
import { SEARCH_COPY, SEARCH_TITLE_ROOMS, SEARCH_TITLE_TABS } from '../functions/_search-copy.js';
import { siteYear } from '../functions/_new-year.js';
import { LOCALIZED_COPY, LOCALIZED_TAB_META } from '../functions/_localized-copy.js';
import { LANGUAGES } from '../scripts/generate-localized-copy.mjs';
import { buildI18nRuntime } from '../scripts/build-i18n-runtime.mjs';

const KEYS = ['design', 'blog', 'bio', 'contact', 'behance', ...SEARCH_TITLE_TABS];
const NAMES = { ku: 'بەرەکات قورتاس', ar: 'بركات قرطاس' };
const PRESIDENCY = /presidency|présidence|serokat|başkanlı|presidentskap|سەرۆکایەتی|رئاسة/i;

test('every room and Design tab has its own search title and description in seven languages', () => {
  assert.deepEqual(Object.keys(SEARCH_COPY).sort(), [...LANGUAGES].sort());
  for (const lang of LANGUAGES) {
    const copy = SEARCH_COPY[lang];
    assert.deepEqual(Object.keys(copy).sort(), [...KEYS].sort(), lang);
    for (const [key, { t, d }] of Object.entries(copy)) {
      const where = `${lang}.${key}`;
      assert.ok(t.includes(NAMES[lang] || 'Barakat Qurtas'), `${where}: the title names him`);
      assert.ok([...t].length <= 60, `${where}: a title a result page can show whole (${[...t].length})`);
      assert.ok([...d].length >= 90 && [...d].length <= 160, `${where}: description length ${[...d].length}`);
      assert.ok(!PRESIDENCY.test(t + d), `${where}: commercial copy does not name his employer`);
      assert.ok(!/ و$|^و /.test(t), `${where}: «و» does not stand alone at an edge`);
    }
    const titles = Object.values(copy).map(({ t }) => t);
    const descriptions = Object.values(copy).map(({ d }) => d);
    assert.equal(new Set(titles).size, titles.length, `${lang}: titles are unique`);
    assert.equal(new Set(descriptions).size, descriptions.length, `${lang}: descriptions are unique`);
  }
});

function recordRewrites(t) {
  const original = globalThis.HTMLRewriter;
  const record = { handlers: [] };
  globalThis.HTMLRewriter = class {
    constructor() { record.handlers = []; }
    on(selector, handler) { record.handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => {
    if (original === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = original;
  });
  record.apply = (selector, attrs = {}) => {
    const element = {
      attrs: { ...attrs }, content: undefined,
      getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
      setAttribute(name, value) { this.attrs[name] = String(value); },
      setInnerContent(value) { this.content = value; }
    };
    for (const [registered, handler] of record.handlers) if (registered === selector && handler.element) handler.element(element);
    return element;
  };
  return record;
}
const shell = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
const visit = (path) => onRequest({
  request: new Request('https://bqurtas.com' + path, { headers: { Accept: 'text/html' } }),
  env: { ASSETS: { fetch: async () => new Response(shell, { headers: { 'Content-Type': 'text/html' } }) } },
  next: () => assert.fail('a known route is rendered here')
});

test('the edge sends the search title, keeps the share title, and opens the tab of the address', async (t) => {
  const page = recordRewrites(t);
  for (const lang of LANGUAGES) {
    const prefix = lang === 'en' ? '' : '/' + lang;
    assert.equal((await visit(prefix + '/design/logo')).status, 200);
    assert.equal(page.apply('title').content, SEARCH_COPY[lang].logo.t);
    assert.equal(page.apply('meta[name="description"]').attrs.content, SEARCH_COPY[lang].logo.d);
    assert.notEqual(page.apply('meta[property="og:title"]').attrs.content, SEARCH_COPY[lang].logo.t, 'the covers were drawn with the share title');

    const logo = page.apply('button.tab[data-filter]', { 'data-filter': 'logo', class: 'tab' });
    const all = page.apply('button.tab[data-filter]', { 'data-filter': 'all', class: 'tab is-active', 'aria-selected': 'true' });
    assert.deepEqual([logo.attrs.class, logo.attrs['aria-selected']], ['tab is-active', 'true'], lang);
    assert.deepEqual([all.attrs.class, all.attrs['aria-selected']], ['tab', 'false'], lang);
    assert.equal(page.apply('#tabHeaderTitle').content, LOCALIZED_TAB_META[lang].logo.title);
    assert.equal(page.apply('#tabHeaderDesc').content, LOCALIZED_TAB_META[lang].logo.desc);

    // A language links to its own pages; work pages and the archive are English only.
    assert.equal(page.apply('a[data-route]', { href: '/bio' }).attrs.href, prefix + '/bio');
    assert.equal(page.apply('a[data-route]', { href: '/' }).attrs.href, prefix || '/');
    assert.equal(page.apply('a[data-route]', { href: '/design/book/1' }).attrs.href, '/design/book/1');
    assert.equal(page.apply('a[data-lang-href]', { href: '/answers', 'data-lang-href': '/answers' }).attrs.href, prefix + '/answers');
    assert.equal(page.apply('[data-year]').content, String(siteYear()), 'the year in Hewlêr');
  }
});

test('the home page begins with his name, his @ and the brand, and says what people search for', async (t) => {
  const page = recordRewrites(t);
  const place = { en: /Graphic Designer in Erbil, Kurdistan$/, ku: /دیزاینەری گرافیک لە هەولێر و کوردستان$/, ar: /مصمم جرافيك في أربيل وكردستان$/ };
  for (const lang of LANGUAGES) {
    const name = NAMES[lang] || 'Barakat Qurtas';
    assert.equal((await visit(lang === 'en' ? '/' : '/' + lang)).status, 200);
    const title = page.apply('title').content, words = page.apply('meta[name="description"]').attrs.content;
    assert.ok(title.startsWith(`${name} (Bqurtas) | `) && [...title].length <= 68, `${lang}: ${title}`);
    if (place[lang]) assert.match(title, place[lang]);
    assert.ok(words.startsWith(name) && [...words].length >= 90 && [...words].length <= 160, `${lang}: description length ${[...words].length}`);
    assert.ok(!PRESIDENCY.test(title + words), lang);
  }
});

test('the current year is written only where it belongs', async () => {
  // The edge and main.js put the year into every [data-year]: whatever such an element holds is
  // replaced. The jobs of the Experience card carried their own dates in it and lost their text.
  const page = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const marked = page.match(/<[a-z][^>]*\sdata-year(?=[\s=>/])[^>]*>[^<]*<\/?/g) || [];
  assert.ok(marked.length >= 3);
  for (const element of marked) assert.match(element, /^<span data-year>\d{4}<\/$/, element);
  for (const job of ['ex1.title', 'ex1.desc', 'ex2.title', 'ex2.desc', 'ex3.title', 'ex3.desc', 'ex4.title', 'ex4.desc']) assert.ok(page.includes(`data-i18n="${job}"`), job);
  assert.equal((page.match(/<li class="tl-item" data-tl-from="\d{4}-\d{2}" data-tl-to="(?:\d{4}-\d{2}|now)">/g) || []).length, 4);
});

test('he studied at the Polytechnic; Salahaddin University is a client', async () => {
  const page = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  assert.match(page, /"alumniOf": \{\s*"@type": "CollegeOrUniversity",\s*"name": "Erbil Polytechnic University"/);
  assert.match(page, /<h4 data-i18n="ed\.title">Erbil Polytechnic University<\/h4>/);
  assert.match(page, /alt="Salahaddin University — Erbil" data-i18n-aria="org\.salahaddin"/);
  const siteRoot = fileURLToPath(new URL('../preview_site', import.meta.url));
  const { initial, more } = await buildI18nRuntime(siteRoot);
  const context = vm.createContext({ window: {}, document: { documentElement: { dataset: {} } }, localStorage: { getItem() { return null; } } });
  vm.runInContext(initial, context);
  vm.runInContext(more, context);
  for (const lang of LANGUAGES) {
    const { 'ed.title': school, 'org.salahaddin': client } = context.window.I18N[lang];
    assert.ok(school && client && school !== client, lang);
    assert.doesNotMatch(school, /sala|selah|سەڵاحەدین|سەلاحەدین|صلاح/i, lang);
  }
});

test('after JavaScript starts the browser keeps the title the edge sent', async () => {
  const siteRoot = fileURLToPath(new URL('../preview_site', import.meta.url));
  const { initial, more } = await buildI18nRuntime(siteRoot);
  const context = vm.createContext({ window: {}, document: { documentElement: { dataset: {} } }, localStorage: { getItem() { return null; } } });
  vm.runInContext(initial, context);
  vm.runInContext(more, context);
  for (const lang of LANGUAGES) {
    const dict = context.window.I18N[lang];
    for (const [room, key] of Object.entries(SEARCH_TITLE_ROOMS)) assert.equal(dict['meta.title.' + room], SEARCH_COPY[lang][key].t, `${lang} ${room}`);
    for (const tab of SEARCH_TITLE_TABS) assert.equal(dict['meta.title.tab.' + tab], SEARCH_COPY[lang][tab].t, `${lang} ${tab}`);
  }
});

test('breadcrumbs and the person node speak the page language', async (t) => {
  const page = recordRewrites(t);
  const graphOf = async (path) => {
    await visit(path);
    const text = page.apply('#site-schema').content;
    return JSON.parse(text)['@graph'];
  };
  const home = await graphOf('/ku');
  assert.ok(!home.some((node) => node['@type'] === 'BreadcrumbList'), 'the home page needs no trail');
  const person = home.find((node) => node['@id'] === 'https://bqurtas.com/#person');
  assert.equal(person.name, NAMES.ku);
  assert.ok(person.alternateName.includes('Barakat Qurtas') || person.alternateName.includes('Bqurtas'));

  const tab = await graphOf('/ku/design/logo');
  const trail = tab.find((node) => node['@type'] === 'BreadcrumbList');
  assert.deepEqual(trail.itemListElement.map((step) => step.item),
    ['https://bqurtas.com/ku', 'https://bqurtas.com/ku/design', 'https://bqurtas.com/ku/design/logo']);
  assert.equal(trail.itemListElement[1].name, LOCALIZED_COPY.ku['nav.design']);
  assert.ok(tab.some((node) => node.breadcrumb && node.breadcrumb['@id'] === trail['@id']));
});
