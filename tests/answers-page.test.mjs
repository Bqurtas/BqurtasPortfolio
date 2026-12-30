import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import vm from 'node:vm';
import { onRequest } from '../functions/[[route]].js';
import { ANSWERS, ANSWERS_UPDATED } from '../functions/_answers-data.js';
import { answersPath, parseAnswersPath, plainText } from '../functions/_answers-page.js';
import { APPEARANCE_JS } from '../functions/_appearance.js';
import { answersSource, answerHTML } from '../scripts/generate-answers.mjs';
import { LANGUAGES } from '../scripts/generate-localized-copy.mjs';

const TAGS = { en: 'en', ku: 'ckb', kmr: 'ku', ar: 'ar', fr: 'fr', tr: 'tr', sv: 'sv' };
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const visit = (path, method = 'GET') => onRequest({
  request: new Request('https://bqurtas.com' + path, { method, headers: { Accept: 'text/html' } }),
  env: {}, next: () => new Response(null, { status: 204 })
});
const items = (lang) => ANSWERS[lang].groups.flatMap((group) => group.items);

test('the generated answers are the chat answers, the dictionaries and the authored copy', async () => {
  assert.equal(await read('functions/_answers-data.js'), await answersSource(), 'run npm run build after changing an answer');
  assert.deepEqual(Object.keys(ANSWERS).sort(), [...LANGUAGES].sort());
  assert.match(ANSWERS_UPDATED, /^\d{4}-\d{2}-\d{2}$/);
});

/* The page is where somebody reads a price before writing to him, so no language
   may quote a number the English page does not. */
test('no translation quotes a price, time or count that English does not', () => {
  const numbers = (html) => {
    const text = plainText(html)
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.')
      .replace(/(\d)[\s\u00a0\u202f.,٬](?=\d{3}(?!\d))/g, '$1')
      .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');
    // As amounts: 1.50, 1,50 and 1.5 are one price.
    return new Set((text.match(/\d+(?:\.\d+)?/g) || []).map(Number));
  };
  const english = new Map(items('en').map((item) => [item.id, numbers(item.html)]));
  assert.ok(english.get('cost').has(1500) && english.get('print-price').has(2.5), 'the reader understands the numbers');
  for (const lang of LANGUAGES) for (const item of items(lang)) {
    assert.ok(english.has(item.id), `${lang} ${item.id}`);
    for (const number of numbers(item.html)) assert.ok(english.get(item.id).has(number), `${lang} ${item.id} quotes ${number}`);
  }
});

/* A website has no list price, so the page must never invent one, and it names sites to look at. */
test('the website question is answered in every language without a price', () => {
  for (const lang of LANGUAGES) {
    const { q, html } = items(lang).find((item) => item.id === 'websites');
    assert.match(q, /[?؟]$/, lang);
    assert.doesNotMatch(plainText(html), /[\d٠-٩]|\$/, lang);
    assert.ok(html.includes(`href="${lang === 'en' ? '/' : '/' + lang}"`), `${lang} opens the site in its language`);
    for (const site of ['https://sunoferbil.com/', 'https://www.kosanh.com/']) assert.ok(html.includes(`href="${site}"`), `${lang} ${site}`);
  }
});

test('the authored typography reaches every answer: one apostrophe, no lonely sign', () => {
  assert.equal(answerHTML("l'offre : 1,50$", 'fr'), '<p>l’offre\u00a0: 1,50$</p>');
  for (const lang of LANGUAGES) for (const { id, q, html } of items(lang)) {
    // Not plainText(): it turns the no-break space into a plain one.
    const text = q + '\n' + html.replace(/<[^>]*>/g, '').replace(/&#39;/g, "'");
    assert.doesNotMatch(text, /[\p{L}\p{N}$%]'/u, `${lang} ${id}`);
    if (lang === 'fr') assert.doesNotMatch(text, / [:;?!»$%]/, `fr ${id}`);
    if (lang === 'sv') assert.doesNotMatch(text, /\d [$%]/, `sv ${id}`);
  }
});

test('answer markup is limited to paragraphs, lists, emphasis and safe links', () => {
  assert.equal(answerHTML('<b>A:</b><br>• one — <b>1$</b> → <b>2$</b><br>• two<br>end 📱', 'en'),
    '<p><b>A:</b></p><ul><li>one — <b>1$</b>–<b>2$</b></li><li>two</li></ul><p>end</p>');
  assert.equal(answerHTML('A & B', 'en'), '<p>A &amp; B</p>');
  assert.throws(() => answerHTML('<img src=x>', 'en'), /Unexpected markup/);
  assert.throws(() => answerHTML('<a href="javascript:alert(1)">x</a>', 'en'), /Unexpected markup/);
  for (const lang of LANGUAGES) for (const item of items(lang)) {
    const tags = new Set([...item.html.matchAll(/<\/?([a-z0-9]+)/g)].map((match) => match[1]));
    for (const tag of tags) assert.ok(['p', 'ul', 'li', 'b', 'i', 'a'].includes(tag), `${lang} ${item.id} <${tag}>`);
    if (lang === 'ku') assert.doesNotMatch(plainTextLines(item.html), /^و /m, `${item.id}: «و» never starts a line`);
  }
  function plainTextLines(html) { return html.replace(/<\/(?:p|li)>/g, '\n').replace(/<[^>]*>/g, ''); }
});

test('all seven answer pages are whole, linked to each other and readable without JavaScript', async () => {
  const titles = new Set();
  for (const lang of LANGUAGES) {
    const path = answersPath(lang);
    const response = await visit(path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-language'), TAGS[lang]);
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
    assert.match(response.headers.get('cache-control'), /no-store/);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${TAGS[lang]}" dir="${['ku', 'ar'].includes(lang) ? 'rtl' : 'ltr'}"`));
    assert.equal(html.match(/<h1>/g).length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="https://bqurtas.com${path}">`));
    for (const other of LANGUAGES) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${TAGS[other]}" href="https://bqurtas.com${answersPath(other)}">`), `${lang} → ${other}`);
      assert.ok(html.includes(`<a href="${answersPath(other)}" hreflang="${TAGS[other]}"`), `${lang} shows a link to ${other}`);
    }
    assert.ok(html.includes('hreflang="x-default" href="https://bqurtas.com/answers"'));
    const [, cover] = html.match(/<meta property="og:image" content="https:\/\/bqurtas\.com\/([^"?]+)/);
    assert.equal(cover, `assets/covers/${lang}-answers.jpg`, 'the page has a share cover of its own');
    assert.ok((await stat(new URL('../preview_site/' + cover, import.meta.url))).size > 4000, cover);
    titles.add(html.match(/<title>([^<]*)<\/title>/)[1]);
    assert.ok([...ANSWERS[lang].title].length <= 62 && [...ANSWERS[lang].description].length <= 160, lang);
    // Freelance material does not name his employer.
    assert.doesNotMatch(html, /presidency|présidence|serokat|başkanlı|سەرۆکایەتی|رئاسة/i, lang);
    assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ''), /undefined|\[object|null</);

    // What a machine is told is exactly what a visitor reads.
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    const visible = [...html.matchAll(/<article class="qa" id="([^"]+)">\s*<h3>([\s\S]*?)<\/h3>\s*<div class="answer">([\s\S]*?)<\/div>/g)];
    assert.equal(faq.mainEntity.length, visible.length);
    assert.equal(visible.length, 31, `${lang} has ${visible.length} questions`);
    visible.forEach(([, id, question, answer], index) => {
      const entity = faq.mainEntity[index];
      assert.equal(entity['@id'], `https://bqurtas.com${path}#${id}`);
      assert.equal(entity.name, plainText(question).replace(/&#39;/g, "'").replace(/&quot;/g, '"'));
      assert.equal(entity.acceptedAnswer.text, plainText(answer));
    });
    assert.equal(new Set(visible.map((match) => match[1])).size, visible.length, 'anchors are unique');

    // Every page it sends a reader to exists.
    for (const [, href] of html.matchAll(/<a[^>]* href="(\/[^"#]*)"/g)) {
      const target = await visit(href);
      assert.ok([200, 204].includes(target.status), `${path} links to ${href}: ${target.status}`);
    }
  }
  assert.equal(titles.size, LANGUAGES.length);
});

test('the light/dark control keeps the name its page gave it', () => {
  const button = {
    dataset: { label: 'گۆڕینی ڕووکار' }, textContent: 'گۆڕینی ڕووکار', attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; }, addEventListener(type, run) { this[type] = run; }
  };
  const store = () => ({ getItem: () => null, setItem() {}, removeItem() {} });
  const root = { dataset: {}, style: {} };
  vm.runInNewContext(APPEARANCE_JS, {
    document: { documentElement: root, readyState: 'complete', querySelector: () => null, querySelectorAll: () => [button], addEventListener() {} },
    localStorage: store(), sessionStorage: store()
  });
  button.click();
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(button.attrs['aria-pressed'], 'true');
  assert.equal(button.textContent, 'گۆڕینی ڕووکار');
  assert.equal(button.attrs['aria-label'], undefined);
});

test('the addresses people try first lead to the page, in their language', async () => {
  for (const [from, to] of [['/faq', '/answers'], ['/pricing', '/answers'], ['/ku/prices', '/ku/answers'], ['/ar/services', '/ar/answers'], ['/fr/answers/', '/fr/answers']]) {
    const response = await visit(from + '?ref=x');
    assert.equal(response.status, 301, from);
    assert.equal(response.headers.get('location'), `https://bqurtas.com${to}?ref=x`);
  }
  for (const path of ['/de/answers', '/answers/logo', '/en/answers']) assert.equal(parseAnswersPath(path), null, path);
  const head = await visit('/ku/answers', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('sitemap, llms.txt and robots.txt point machines at the same answers', async () => {
  const sitemap = await read('preview_site/sitemap.xml');
  for (const lang of LANGUAGES) assert.ok(sitemap.includes(`<loc>https://bqurtas.com${answersPath(lang)}</loc>`), lang);
  const llms = await read('preview_site/llms.txt');
  assert.ok(llms.includes('https://bqurtas.com/answers'));
  const prices = llms.slice(llms.indexOf('## Prices'), llms.indexOf('## Identity variants'));
  const quoted = plainText(items('en').map((item) => item.html).join('\n'));
  for (const [amount] of prices.matchAll(/\$[\d,]+/g)) assert.ok(quoted.includes(amount.replace(/,$/, '')), `llms.txt quotes ${amount}`);
  const robots = await read('preview_site/robots.txt');
  for (const agent of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended']) {
    assert.ok(robots.includes(`User-agent: ${agent}\nAllow: /`), agent);
  }
});
