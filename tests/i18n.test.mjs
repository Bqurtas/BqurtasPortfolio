import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { loadDictionaries } from '../scripts/generate-localized-copy.mjs';
import { LOCALIZED_COPY, LOCALIZED_IDENTITY, LOCALIZED_TAB_META } from '../functions/_localized-copy.js';

test('the always-available UI dictionary has complete coverage in every language', async () => {
  const source = await readFile(new URL('../preview_site/js/i18n.js', import.meta.url), 'utf8');
  const start = source.indexOf('window.BQ_UI_I18N =');
  const end = source.indexOf('\n\nwindow.applyLang', start);
  assert.ok(start >= 0 && end > start, 'BQ_UI_I18N should be declared before applyLang');

  const context = { window: {} };
  vm.runInNewContext(source.slice(start, end), context);
  const dictionaries = context.window.BQ_UI_I18N;
  const languages = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  const expectedKeys = Object.keys(dictionaries.en).sort();

  for (const language of languages) {
    assert.deepEqual(Object.keys(dictionaries[language] || {}).sort(), expectedKeys,
      `${language} UI labels should cover the same keys as English`);
    for (const key of expectedKeys) {
      assert.ok(String(dictionaries[language][key]).trim(), `${language}.${key} should not be empty`);
    }
  }
});

test('the authored identity copy is complete in every language', async () => {
  const source = await readFile(new URL('../preview_site/js/i18n.js', import.meta.url), 'utf8');
  const start = source.indexOf('window.BQ_IDENTITY_COPY =');
  const end = source.indexOf('\n(function applyIdentityCopy', start);
  assert.ok(start >= 0 && end > start, 'BQ_IDENTITY_COPY should be declared before it is applied');

  const context = { window: {} };
  vm.runInNewContext(source.slice(start, end), context);
  const dictionaries = context.window.BQ_IDENTITY_COPY;
  const languages = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  const expectedKeys = Object.keys(dictionaries.en).sort();

  for (const language of languages) {
    assert.deepEqual(Object.keys(dictionaries[language] || {}).sort(), expectedKeys,
      `${language} identity copy should cover the same keys as English`);
    for (const key of expectedKeys) {
      assert.ok(String(dictionaries[language][key]).trim(), `${language}.${key} should not be empty`);
    }
  }
});

test('the Behance room and its home invitation are written in every language', async () => {
  const source = await readFile(new URL('../preview_site/js/i18n.js', import.meta.url), 'utf8');
  const start = source.indexOf('window.I18N_BEHANCE =');
  const end = source.indexOf('\nObject.keys(window.I18N_BEHANCE)', start);
  assert.ok(start >= 0 && end > start, 'I18N_BEHANCE should be declared before it is applied');

  const context = { window: {} };
  vm.runInNewContext(source.slice(start, end), context);
  const dictionaries = context.window.I18N_BEHANCE;
  const languages = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  const expectedKeys = Object.keys(dictionaries.en).sort();
  for (const language of languages) {
    assert.deepEqual(Object.keys(dictionaries[language] || {}).sort(), expectedKeys,
      `${language} Behance copy should cover the same keys as English`);
    for (const key of expectedKeys) {
      assert.ok(String(dictionaries[language][key]).trim(), `${language}.${key} should not be empty`);
    }
  }
  // Sentences are translated; only the brand name may stay the same as English.
  for (const language of ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv']) {
    for (const key of ['rh.behance.title', 'rh.behance.sub', 'd.bh.title', 'd.bh.sub', 'd.bh.go', 'bh.available', 'bh.views', 'bh.since']) {
      assert.notEqual(dictionaries[language][key], dictionaries.en[key], `${language}.${key} should be translated`);
    }
  }
  // Every key the page and the room script use is defined.
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const room = await readFile(new URL('../preview_site/js/behance.js', import.meta.url), 'utf8');
  const used = new Set([
    ...[...html.matchAll(/data-i18n(?:-aria)?="((?:bh|d\.bh|rh\.behance)\.[^"]+)"/g)].map((m) => m[1]),
    ...[...room.matchAll(/t\('((?:bh|meta\.title)\.[^']+)'/g)].map((m) => m[1]),
  ]);
  for (const key of used) assert.ok(key in dictionaries.en, `${key} is used but not defined`);
});

test('the Design Room and the scene cards are written in every language', async () => {
  const source = await readFile(new URL('../preview_site/js/i18n.js', import.meta.url), 'utf8');
  const start = source.indexOf('window.I18N_SCROLL =');
  const end = source.indexOf('\nObject.keys(window.I18N_SCROLL)', start);
  assert.ok(start >= 0 && end > start, 'I18N_SCROLL should be declared before it is applied');

  const context = { window: {} };
  vm.runInNewContext(source.slice(start, end), context);
  const dictionaries = context.window.I18N_SCROLL;
  const languages = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  const expectedKeys = Object.keys(dictionaries.en).sort();
  for (const language of languages) {
    assert.deepEqual(Object.keys(dictionaries[language] || {}).sort(), expectedKeys,
      `${language} scroll copy should cover the same keys as English`);
    for (const key of expectedKeys) {
      assert.ok(String(dictionaries[language][key]).trim(), `${language}.${key} should not be empty`);
    }
    assert.ok(source.slice(start, end).split(`  ${language}: {`)[1].includes('/* SX-MERGE: scene strings are merged above this line */'),
      `${language} keeps the merge line for the scene strings`);
  }
  // Sentences are translated; a name such as the room's may coincide only by design.
  for (const language of ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv']) {
    for (const key of ['meta.title.portfolio', 'rh.portfolio.num', 'rh.portfolio.title', 'rh.portfolio.sub', 'sx.pf.all']) {
      assert.notEqual(dictionaries[language][key], dictionaries.en[key], `${language}.${key} should be translated`);
    }
  }
  // The tab title stays the edge's own title for /design after hydration.
  const edge = await readFile(new URL('../functions/[[route]].js', import.meta.url), 'utf8');
  const og = JSON.parse(edge.match(/const OG = (\{.*\});\n/)[1]);
  for (const language of languages) {
    assert.equal(dictionaries[language]['meta.title.portfolio'], og[language].design.t, `${language} /design title`);
  }
  // Every scene and Design Room key the page uses is defined.
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const used = new Set([...html.matchAll(/data-i18n(?:-aria)?="((?:sx|rh\.portfolio)\.[^"]+)"/g)].map((m) => m[1]));
  assert.ok(used.size >= 4, 'the Design Room hero uses its keys');
  for (const key of used) assert.ok(key in dictionaries.en, `${key} is used but not defined`);
  // i18n-more.js applies the table again after the full dictionaries replace each language.
  const more = await readFile(new URL('../preview_site/js/i18n-more.js', import.meta.url), 'utf8');
  assert.match(more, /window\.I18N_SCROLL \|\| \{\}/);
});

test('the lone Sorani «و» is tied to the word before it, for the browser and for the edge', async () => {
  const { dictionaries, tabTables } = await loadDictionaries();
  const tables = { browser: dictionaries.ku, tabs: tabTables.ku, edge: LOCALIZED_COPY.ku, edgeTabs: LOCALIZED_TAB_META.ku };
  for (const [name, table] of Object.entries(tables)) {
    const text = JSON.stringify(table);
    assert.match(text, /\u00a0و /, `${name}: the texts use the word`);
    assert.doesNotMatch(text, / و (?=\S)/, `${name}: a line could begin with «و»`);
  }
  // Machines read plain spaces: names and roles in the identity graph carry no fixed one.
  assert.doesNotMatch(JSON.stringify(LOCALIZED_IDENTITY), /\u00a0/);
});

test('a late dictionary callback cannot override a newer language choice', async () => {
  const source = await readFile(new URL('../preview_site/js/i18n.js', import.meta.url), 'utf8');
  const start = source.indexOf('window.applyLang = function(lang)');
  const end = source.indexOf('\n};', start) + 3;
  assert.ok(start >= 0 && end > start, 'applyLang should be available for the race test');

  const pending = [];
  const writes = [];
  const documentElement = { lang: 'en', dir: 'ltr', dataset: { lang: 'en' } };
  const context = {
    window: {
      I18N: { en: { dir: 'ltr' }, ku: { dir: 'rtl' }, ar: { dir: 'rtl' } },
      BQ_LOCAL_SEO_I18N: { en: {}, ku: {}, ar: {} },
      BQ_UI_I18N: { en: {}, ku: {}, ar: {} },
      __i18nMoreLoaded: false,
      __loadI18nMore(callback) { pending.push(callback); }
    },
    document: {
      documentElement,
      querySelectorAll() { return []; }
    },
    localStorage: {
      setItem(key, value) { writes.push([key, value]); }
    }
  };
  vm.runInNewContext(source.slice(start, end), context);

  assert.equal(context.window.applyLang('ku'), 'en');
  assert.equal(context.window.applyLang('en'), 'en');
  context.window.__i18nMoreLoaded = true;
  pending.shift()();

  assert.equal(documentElement.dataset.lang, 'en');
  assert.equal(documentElement.lang, 'en');
  assert.equal(documentElement.dir, 'ltr');
  assert.deepEqual(writes, [['bq_lang', 'en']]);
});
