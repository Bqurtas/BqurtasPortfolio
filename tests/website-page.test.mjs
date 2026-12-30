import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { ANSWERS } from '../functions/_answers-data.js';
import { LANGUAGES, plainText } from '../functions/_page-shell.js';
import { WEBSITES, WEBSITES_UPDATED } from '../functions/_website-copy.js';
import { SITES, parseWebsitePath, websitePath } from '../functions/_website-page.js';

const LANGS = Object.keys(LANGUAGES);
const file = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFile(file(path), 'utf8');
const projects = await read('preview_site/assets/behance/projects.json');
/* The project pages are looked up in the catalogue, so a wrong project address is a 404 here too. */
const catalogue = { ASSETS: { fetch: async (input) => {
  const { pathname } = new URL(String(input?.url || input));
  if (pathname === '/assets/behance/projects.json') return new Response(projects);
  if (pathname === '/index.html') return new Response('<!doctype html><title>shell</title>', { headers: { 'Content-Type': 'text/html' } });
  return new Response('missing', { status: 404 });
} } };
const visit = (path, method = 'GET') => onRequest({
  request: new Request('https://bqurtas.com' + path, { method, headers: { Accept: 'text/html' } }),
  env: /\/(?:behance\/|website-design)/.test(path) ? catalogue : {}, next: () => new Response(null, { status: 204 })
});

/* Every string of a language with its place: [['steps.0.1', 'What the site is for…'], …]. */
const leaves = (value, at = '') => (typeof value === 'string' ? [[at, value]]
  : Object.entries(value).flatMap(([key, child]) => leaves(child, at ? `${at}.${key}` : key)));
const digits = (text) => (text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/\d+/g) || []).map(Number);

/* Width and height of a WebP or JPEG, read from the file itself. */
async function sizeOf(path) {
  const data = await readFile(file(path));
  if (data.toString('latin1', 8, 12) === 'WEBP') {
    const kind = data.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
    if (kind === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
    const bits = data.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  for (let at = 2; at < data.length; at += 2 + data.readUInt16BE(at + 2)) {
    if ([0xc0, 0xc1, 0xc2].includes(data[at + 1])) return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
  }
  return null;
}

test('the seven versions say the same things, in the same order', () => {
  assert.deepEqual(Object.keys(WEBSITES).sort(), [...LANGS].sort());
  assert.match(WEBSITES_UPDATED, /^\d{4}-\d{2}-\d{2}$/);
  const places = leaves(WEBSITES.en).map(([at]) => at);
  for (const lang of LANGS) assert.deepEqual(leaves(WEBSITES[lang]).map(([at]) => at), places, lang);
});

/* No website has a list price, so the page may not name one, and a translation may not
   promise a time or a count that the English page does not. */
test('no price, and no number that English does not have', () => {
  const english = new Map(leaves(WEBSITES.en));
  for (const lang of LANGS) for (const [at, text] of leaves(WEBSITES[lang])) {
    assert.doesNotMatch(text, /[$€£]|USD|IQD|دۆلار|دینار|دولار|دينار/i, `${lang} ${at}`);
    for (const number of digits(text)) assert.ok(digits(english.get(at)).includes(number), `${lang} ${at} says ${number}`);
  }
});

test('the typography of every language is kept', () => {
  for (const lang of LANGS) for (const [at, text] of leaves(WEBSITES[lang])) {
    assert.doesNotMatch(text, /'/, `${lang} ${at}: a curly apostrophe`);
    assert.doesNotMatch(text, /\s{2}|^\s|\s$/, `${lang} ${at}: one space`);
    if (lang === 'fr') assert.doesNotMatch(text, / [:;?!»]/, `fr ${at}`);
    if (lang === 'ku') assert.doesNotMatch(text, /(?:^| )و /, `ku ${at}: «و» never starts a line`);
  }
});

test('all seven pages are whole, linked to each other and readable without JavaScript', async () => {
  const titles = new Set();
  for (const lang of LANGS) {
    const { tag, rtl } = LANGUAGES[lang];
    const path = websitePath(lang);
    const response = await visit(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-language'), tag);
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${tag}" dir="${rtl ? 'rtl' : 'ltr'}"`), lang);
    assert.equal(html.match(/<h1>/g).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="https://bqurtas.com${path}">`));
    for (const other of LANGS) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${LANGUAGES[other].tag}" href="https://bqurtas.com${websitePath(other)}">`), `${lang} → ${other}`);
      assert.ok(html.includes(`<a href="${websitePath(other)}" hreflang="${LANGUAGES[other].tag}"`), `${lang} shows a link to ${other}`);
    }
    assert.ok(html.includes('hreflang="x-default" href="https://bqurtas.com/website-design"'));
    titles.add(html.match(/<title>([^<]*)<\/title>/)[1]);
    assert.ok([...WEBSITES[lang].title].length <= 62 && [...WEBSITES[lang].description].length <= 160, lang);
    // Freelance material does not name his employer.
    assert.doesNotMatch(html, /presidency|présidence|serokat|başkanlı|سەرۆکایەتی|رئاسة/i, lang);
    assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ''), /undefined|\[object|null</);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${lang}: every anchor is unique`);

    // What a machine is told is exactly what a visitor reads.
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const faq = graph.find((node) => [].concat(node['@type']).includes('FAQPage'));
    const visible = [...html.matchAll(/<article class="qa" id="([^"]+)">\s*<h3>([\s\S]*?)<\/h3>\s*<div class="answer">([\s\S]*?)<\/div>/g)];
    assert.equal(visible.length, 6, lang);
    assert.deepEqual(faq.mainEntity.map((entity) => [entity['@id'], entity.name, entity.acceptedAnswer.text]),
      visible.map(([, id, question, answer]) => [`https://bqurtas.com${path}#${id}`, plainText(question).replace(/&#39;/g, "'"), plainText(answer)]), lang);
    const sites = graph.find((node) => node['@type'] === 'ItemList');
    assert.equal(sites.itemListElement.length, SITES.length);
    const service = graph.find((node) => node['@type'] === 'Service');
    assert.ok(service.areaServed.length && service.provider['@id'] && !('offers' in service));

    // The three sites open; everything else it links to exists.
    for (const site of SITES) assert.equal(html.split(`href="${site.url(lang)}"`).length > 2, true, `${lang} opens ${site.id}`);
    const outside = [...html.matchAll(/<a[^>]* href="(https:[^"]*)"[^>]*>/g)];
    for (const [link, href] of outside) {
      assert.match(href, /^https:\/\/(www\.kosanh\.com|sunoferbil\.com)\//, `${lang} ${href}`);
      assert.match(link, / rel="noopener"/, `${lang} ${href}`);
    }
    for (const [, href] of html.matchAll(/<a[^>]* href="(\/[^"#]*)[^"]*"/g)) {
      const target = await visit(href);
      assert.ok([200, 204].includes(target.status), `${path} links to ${href}: ${target.status}`);
    }
    for (const [, id] of html.matchAll(/<a[^>]* href="#([^"]+)"/g)) assert.ok(ids.includes(id), `${lang} #${id}`);
    const [, answer] = html.match(/ href="[^"]*\/answers#([^"]+)"/);
    assert.ok(ANSWERS[lang].groups.some(({ items }) => items.some((item) => item.id === answer)), `${lang} /answers#${answer}`);
  }
  assert.equal(titles.size, LANGS.length);
});

test('every picture and share card exists, in the size the page reserves for it', async () => {
  for (const lang of LANGS) {
    const html = await (await visit(websitePath(lang))).text();
    const pictures = [...html.matchAll(/<img src="([^"?]+)[^"]*" alt="([^"]+)" width="(\d+)" height="(\d+)"( loading="lazy")?/g)];
    assert.equal(pictures.length, 6, lang);
    assert.equal(new Set(pictures.map((match) => match[2])).size, 6, `${lang}: every picture has its own description`);
    // The phones are the first thing seen; the three windows wait for the scroll.
    assert.deepEqual(pictures.map((match) => Boolean(match[5])), [false, false, false, true, true, true]);
    if (lang === 'en') for (const [, path, , width, height] of pictures) {
      assert.deepEqual(await sizeOf('preview_site' + path), [Number(width), Number(height)], path);
    }
    const [, cover] = html.match(/<meta property="og:image" content="https:\/\/bqurtas\.com([^"?]+)/);
    assert.equal(cover, `/assets/covers/${lang}-websites.jpg`);
    assert.deepEqual(await sizeOf('preview_site' + cover), [1200, 630], cover);
  }
});

test('the addresses people try first lead to the page, in their language', async () => {
  for (const [from, to] of [['/web-design', '/website-design'], ['/ku/websites', '/ku/website-design'], ['/ar/website/', '/ar/website-design'], ['/sv/website-design/', '/sv/website-design']]) {
    const response = await visit(from + '?ref=x');
    assert.equal(response.status, 301, from);
    assert.equal(response.headers.get('location'), `https://bqurtas.com${to}?ref=x`);
  }
  for (const path of ['/design', '/en/website-design', '/de/website-design', '/website-design/kosan']) assert.equal(parseWebsitePath(path), null, path);
  const head = await visit('/ku/website-design', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('the rest of the site leads to it', async () => {
  const sitemap = await read('preview_site/sitemap.xml');
  for (const lang of LANGS) assert.ok(sitemap.includes(`<loc>https://bqurtas.com${websitePath(lang)}</loc>`), lang);
  for (const path of ['preview_site/llms.txt', 'preview_site/index.html', 'preview_site/js/main.js', 'functions/_work-page.js', 'functions/api/chat.js']) {
    assert.ok((await read(path)).includes('/website-design'), path);
  }
  for (const lang of LANGS) {
    const question = ANSWERS[lang].groups.flatMap(({ items }) => items).find((item) => item.id === 'websites');
    assert.equal(question.link.href, websitePath(lang), `${lang}: the answer about websites leads here`);
  }
});
