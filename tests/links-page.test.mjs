import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { PERSON_ID } from '../functions/_gallery-catalog.js';
import { LANGUAGES, prefixOf } from '../functions/_page-shell.js';
import { SITE_SCHEMA } from '../functions/_site-schema-data.js';
import { LOCALIZED_COPY } from '../functions/_localized-copy.js';
import { CONTACT, LINKS, LINKS_UPDATED, PROFILES } from '../functions/_links-copy.js';
import { linksPath, parseLinksPath, shownAddress } from '../functions/_links-page.js';

const LANGS = Object.keys(LANGUAGES);
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const visit = (path, method = 'GET') => onRequest({
  request: new Request('https://bqurtas.com' + path, { method, headers: { Accept: 'text/html' } }),
  env: {}, next: () => new Response(null, { status: 204 })
});
const profiles = Object.values(PROFILES).flat();
const leaves = (value) => (typeof value === 'string' ? [value] : Object.values(value).flatMap(leaves));
const plain = (href) => href.toLowerCase().replace('//www.', '//').replace(/\/$/, '');

test('the seven versions say the same things, in the form of their language', () => {
  assert.deepEqual(Object.keys(LINKS).sort(), [...LANGS].sort());
  assert.match(LINKS_UPDATED, /^\d{4}-\d{2}-\d{2}$/);
  for (const lang of LANGS) {
    const copy = LINKS[lang];
    assert.deepEqual(Object.keys(copy), Object.keys(LINKS.en), lang);
    assert.deepEqual(Object.keys(copy.groups), [...Object.keys(PROFILES), 'contact'], lang);
    assert.ok([...copy.title].length <= 62 && [...copy.description].length <= 160, lang);
    assert.equal(copy.lede.split('@Bqurtas').length, 2, lang);
    // Six platforms are named, the others are counted.
    const said = copy.description.replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).match(/\d+/g);
    assert.deepEqual(said, [String(profiles.length - 6)], lang);
    for (const text of leaves(copy)) {
      assert.doesNotMatch(text, /'|\s{2}|^\s|\s$/, `${lang}: ${text}`);
      if (lang === 'fr') assert.doesNotMatch(text, / [:;?!»]/, text);
      if (lang === 'ku') assert.doesNotMatch(text, /(?:^| )و /, `«و» never starts a line: ${text}`);
    }
  }
});

test('the page and the designer\'s page show the same profiles, and the identity names them', async () => {
  const html = await read('preview_site/index.html');
  const list = html.match(/<p class="bio-social-desc bio-accounts"[^>]*>([\s\S]*?)<\/p>/)[1];
  const shown = [...list.matchAll(/<a href="([^"]+)"[^>]*rel="noopener me"[^>]*>([^<]+)<\/a>/g)].map(([, href, name]) => [name, href]);
  const byName = ([a], [b]) => (a < b ? -1 : 1);
  assert.deepEqual([...shown].sort(byName), [...profiles].sort(byName));
  assert.equal(new Set(profiles.map(([, href]) => href)).size, profiles.length);
  const person = SITE_SCHEMA['@graph'].find((node) => node['@id'] === PERSON_ID);
  const known = new Set(person.sameAs.map(plain));
  for (const [name, href] of profiles) if (name !== 'LinkedIn Page') assert.ok(known.has(plain(href)), name);
});

test('WhatsApp and his place on Google stand below the profiles, as on the contact page', async () => {
  const html = await read('preview_site/index.html');
  assert.deepEqual(CONTACT.map(([name]) => name), ['WhatsApp', 'Google Maps']);
  for (const [name, href] of CONTACT) {
    assert.match(html, new RegExp(`<a class="qc-card[^"]*" href="${href.replace(/[.?]/g, '\\$&')}"`), name);
    assert.ok(!profiles.some(([, profile]) => profile === href), name);
  }
  for (const lang of LANGS) {
    const page = await (await visit(linksPath(lang))).text(), address = LOCALIZED_COPY[lang]['id.addr'];
    const group = page.match(/<section class="group" id="contact"[\s\S]*?<\/section>/)[0];
    assert.ok(page.indexOf('id="more"') < page.indexOf('id="contact"') && page.indexOf('id="contact"') < page.indexOf('class="actions'), lang);
    assert.ok(group.includes(`<a href="${CONTACT[0][1]}" rel="noopener"><b lang="en" dir="ltr">WhatsApp</b><span lang="en" dir="ltr">${CONTACT[0][2]}</span></a>`), lang);
    assert.ok(address.includes(lang === 'ku' || lang === 'ar' ? '٧٤١' : '741') && group.includes(`<a href="${CONTACT[1][1]}" rel="noopener"><b lang="en" dir="ltr">Google Maps</b><span>${address}</span></a>`), lang);
  }
  // What he says is his number is the number the link opens.
  assert.equal(CONTACT[0][2].replace(/\D/g, ''), CONTACT[0][1].split('/').pop());
});

test('all seven pages are whole, with every profile as a link of his own', async () => {
  const titles = new Set();
  for (const lang of LANGS) {
    const { tag, rtl } = LANGUAGES[lang], path = linksPath(lang);
    const response = await visit(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-language'), tag);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${tag}" dir="${rtl ? 'rtl' : 'ltr'}"`), lang);
    assert.ok(html.includes(`<link rel="canonical" href="https://bqurtas.com${path}">`));
    for (const other of LANGS) assert.ok(html.includes(`<link rel="alternate" hreflang="${LANGUAGES[other].tag}" href="https://bqurtas.com${linksPath(other)}">`), `${lang} → ${other}`);
    titles.add(html.match(/<title>([^<]*)<\/title>/)[1]);
    for (const [name, href] of profiles) {
      assert.ok(html.includes(`<a href="${href}" rel="me noopener"><b lang="en" dir="ltr">${name}</b><span lang="en" dir="ltr">${shownAddress(href)}</span></a>`), `${lang} ${name}`);
    }
    assert.equal((html.match(/ rel="me noopener"/g) || []).length, profiles.length);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const page = graph.find((node) => node['@type'] === 'ProfilePage'), person = graph.find((node) => node['@type'] === 'Person');
    assert.equal(page.url, `https://bqurtas.com${path}`);
    assert.equal(page.dateModified, LINKS_UPDATED);
    assert.equal(page.mainEntity['@id'], person['@id']);
    assert.deepEqual(person.sameAs, SITE_SCHEMA['@graph'].find((node) => node['@id'] === PERSON_ID).sameAs);
    const cover = html.match(/<meta property="og:image" content="https:\/\/bqurtas\.com([^"?]+)/)[1];
    assert.equal(cover, `/assets/covers/${lang}-links.jpg`);
    assert.ok((await stat(new URL('../preview_site' + cover, import.meta.url))).size > 5000, cover);
    for (const [, href] of html.matchAll(/<a[^>]* href="(\/[^"#]*)[^"]*"/g)) {
      assert.ok([200, 204].includes((await visit(href)).status), `${path} links to ${href}`);
    }
  }
  assert.equal(titles.size, LANGS.length);
});

test('a card\'s long number is not shown, every other address is', () => {
  assert.equal(shownAddress('https://www.youtube.com/@Bqurtas'), 'youtube.com/@Bqurtas');
  assert.equal(shownAddress('https://www.linkedin.com/in/bqurtas/'), 'linkedin.com/in/bqurtas');
  assert.equal(shownAddress('https://bqurtas.wordpress.com/'), 'bqurtas.wordpress.com');
  assert.equal(shownAddress(profiles.at(-1)[1]), 'hihello.com');
});

test('the address answers in its one form, and the rest of the site leads to it', async () => {
  const slash = await visit('/ku/links/?from=instagram');
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get('location'), 'https://bqurtas.com/ku/links?from=instagram');
  for (const path of ['/links/more', '/en/links']) assert.equal(parseLinksPath(path), null, path);
  assert.equal((await visit('/links/more')).status, 404);
  const head = await visit('/links', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const sitemap = await read('preview_site/sitemap.xml');
  for (const lang of LANGS) assert.ok(sitemap.includes(`<loc>https://bqurtas.com${prefixOf(lang)}/links</loc>`), lang);
  assert.match(await read('preview_site/index.html'), /<a href="\/links" data-lang-href="\/links">/);
  for (const path of ['preview_site/llms.txt', 'functions/api/chat.js']) assert.ok((await read(path)).includes('https://bqurtas.com/links'), path);
});
