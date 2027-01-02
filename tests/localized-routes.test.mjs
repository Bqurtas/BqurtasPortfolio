import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { LOCALIZED_COPY } from '../functions/_localized-copy.js';
import { LANGUAGES, localizedCopySource } from '../scripts/generate-localized-copy.mjs';

test('edge translations equal the current fully loaded browser dictionaries', async () => {
  const generated = await readFile(new URL('../functions/_localized-copy.js', import.meta.url), 'utf8');
  assert.equal(generated, await localizedCopySource(), 'run npm run build after changing translation text or markup');
  // The first card names him in Latin in every language (his logo's name), and its own line
  // says what he is: that line is the first translated text of the page.
  assert.equal(LOCALIZED_COPY.en['sx.ai.role'], 'Graphic Designer &amp; Creative Technologist, Hewlêr');
  assert.notEqual(LOCALIZED_COPY.ku['sx.ai.role'], LOCALIZED_COPY.en['sx.ai.role']);
});

test('all seven localized routes translate existing content and retain authored inline markup', async (t) => {
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const originalRewriter = globalThis.HTMLRewriter;
  let registrations;
  globalThis.HTMLRewriter = class {
    constructor() { registrations = new Map(); }
    on(selector, handler) { registrations.set(selector, handler); return this; }
    transform(response) { return response; }
  };
  t.after(() => {
    if (originalRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = originalRewriter;
  });

  // Read real attributes from the page, so deleted/renamed selectors cannot
  // silently make this contract pass as the old data-local-seo handlers did.
  function elementFor(attribute, key) {
    const tag = [...html.matchAll(/<[a-z][^>]*>/gi)]
      .map((match) => match[0]).find((tag) => tag.includes(`${attribute}="${key}"`));
    assert.ok(tag, `${attribute}="${key}" must exist in the current document`);
    const attrs = Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)]
      .map((match) => [match[1], match[2]]));
    return {
      attrs, replacement: undefined,
      getAttribute(name) { return attrs[name]; },
      setAttribute(name, value) { attrs[name] = value; },
      setInnerContent(value, options) { this.replacement = { value, html: options?.html === true }; }
    };
  }

  const bcp47 = { en: 'en', ku: 'ckb', kmr: 'ku', ar: 'ar', fr: 'fr', tr: 'tr', sv: 'sv' };
  for (const lang of LANGUAGES) {
    const prefix = lang === 'en' ? '' : '/' + lang;
    for (const room of ['', '/bio', '/contact', '/behance']) {
      const response = await onRequest({
        request: new Request('https://bqurtas.com' + (prefix + room || '/')),
        env: { ASSETS: { fetch: async () => new Response(html) } },
        next: () => assert.fail('known routes must render their localized shell')
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-language'), bcp47[lang]);
      const textHandler = registrations.get('[data-i18n]');
      assert.ok(textHandler, 'localized body text must be rendered before browser JavaScript');
      for (const key of ['sx.ai.role', 'sx.ai.cue', 'sx.ai.step1', 'sx.flight.title', 'rh.portfolio.sub', 'bio.lede', 'bp.p1', 'contact.title', 'f.loc', 'rh.behance.sub', 'sx.split.posters.line']) {
        const element = elementFor('data-i18n', key);
        textHandler.element(element);
        assert.ok(LOCALIZED_COPY[lang][key], `${lang}.${key} should have authored text`);
        assert.deepEqual(element.replacement, { value: LOCALIZED_COPY[lang][key], html: true });
        if (lang !== 'en') assert.notEqual(element.replacement.value, LOCALIZED_COPY.en[key], `${lang}.${key} should be translated`);
      }
      const bio = elementFor('data-i18n', 'bio.lede');
      textHandler.element(bio);
      assert.match(bio.replacement.value, /<span class="dropcap">/, 'inline biography styling is kept');

      for (const [attribute, key, output] of [
        ['data-i18n-aria', 'a11y.menuOpen', 'aria-label'],
        ['data-i18n-ph', 'cf.name.ph', 'placeholder']
      ]) {
        const element = elementFor(attribute, key);
        registrations.get('[' + attribute + ']').element(element);
        assert.equal(element.attrs[output], LOCALIZED_COPY[lang][key]);
        assert.equal(element.replacement, undefined, 'attribute translation must leave child icons intact');
      }
      const option = elementFor('data-i18n-opt', 'cf.choose');
      registrations.get('[data-i18n-opt]').element(option);
      assert.deepEqual(option.replacement, { value: LOCALIZED_COPY[lang]['cf.choose'], html: false });
    }
  }
});

test('Sorani and Arabic pages preload the Arabic-script face; header preloads resolve from the root', async (t) => {
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const fonts = await readFile(new URL('../preview_site/css/fonts.css', import.meta.url), 'utf8');
  const face = fonts.match(/url\((\/font-assets\/[^)]*noto-kufi-arabic[^)]*\.woff2)\)/)[1];
  assert.match(html, /<link rel="preload" href="\/font-assets\/[^"]*noto-kufi-latin[^"]*" as="font"/, 'the anchor preload exists in the shell');
  const originalRewriter = globalThis.HTMLRewriter;
  let registrations;
  globalThis.HTMLRewriter = class {
    constructor() { registrations = new Map(); }
    on(selector, handler) { registrations.set(selector, handler); return this; }
    transform(response) { return response; }
  };
  t.after(() => {
    if (originalRewriter === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = originalRewriter;
  });
  const shellLink = '<css/modern-framer.min.css?v=1>; rel=preload; as=style, </font-assets/a.woff2>; rel=preload; as=font, <https://example.test/x.js>; rel=preload; as=script';
  const visit = (path) => onRequest({
    request: new Request('https://bqurtas.com' + path),
    env: { ASSETS: { fetch: async () => new Response(html, { headers: { Link: shellLink } }) } },
    next: () => assert.fail('known routes must render their shell')
  });
  const selector = 'link[rel="preload"][as="font"][href*="noto-kufi-latin"]';
  for (const path of ['/ku/', '/ku/bio', '/ar/', '/ar/design/logo']) {
    const response = await visit(path);
    assert.equal(response.status, 200);
    const inserted = [];
    registrations.get(selector).element({ after(markup, options) { inserted.push([markup, options]); } });
    assert.deepEqual(inserted, [['<link rel="preload" href="' + face + '" as="font" type="font/woff2" crossorigin>', { html: true }]]);
    const link = response.headers.get('link');
    assert.ok(link.includes('<' + face + '>; rel=preload; as=font; type="font/woff2"; crossorigin'), path + ' hints the Arabic-script face');
    assert.ok(link.includes('</css/modern-framer.min.css?v=1>'), 'a relative preload is resolved from the root');
    assert.ok(link.includes('</font-assets/a.woff2>') && link.includes('<https://example.test/x.js>'), 'rooted and absolute preloads are untouched');
    assert.doesNotMatch(link, /<css\//);
  }
  for (const path of ['/', '/bio', '/kmr/', '/fr/bio', '/tr/', '/sv/design/logo']) {
    const response = await visit(path);
    assert.equal(registrations.has(selector), false, path + ' does not preload the Arabic-script face');
    const link = response.headers.get('link');
    assert.ok(!link.includes('noto-kufi-arabic'));
    assert.ok(link.includes('</css/modern-framer.min.css?v=1>'));
  }
});
