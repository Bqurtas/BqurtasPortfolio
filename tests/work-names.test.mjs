import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { onRequest } from '../functions/[[route]].js';
import { catalogFromManifest, changedOn, describe, namesOf, titleOf } from '../functions/_gallery-catalog.js';
import { workTitle } from '../functions/_tab-works.js';
import { buildMediaArchive } from '../scripts/generate-media-archive.mjs';
import { withWorkNames } from '../scripts/set-work-names.mjs';

/* A work reads "Book Cover 07" until its designer has confirmed a name for it. These tests give
   names to a small catalogue of their own, so they hold with none, some or all works named. */
const entry = (path, index, hash, more = {}) => ({ path, index, hash: hash.repeat(16), width: 480, height: 640, date: '2026-01-02T03:04:05.000Z', ...more });
const plain = { images: [
  entry('Book/a.webp', 7, '1'), entry('Book/b.webp', 8, '2'), entry('LogoDesign/a.webp', 3, '3'),
  entry('GeneralDesign/a.webp', 5, '1')            // the same picture as Book 07: a copy
], videos: [] };
const LONG = 'A long sample name, made up for this test, that leaves no room for the word after it';
const NAMES = { 'book/7': ['بەهێز و جوان', 'Strong & "beautiful"'], 'logo/3': ['نموونەیەکی درێژ', LONG] };
const named = withWorkNames(plain, NAMES, '2026-12-29');
const catalog = catalogFromManifest(named), item = (coll, index) => catalog.byColl[coll].find((work) => work.index === index);
const page = async (manifest, path) => (await onRequest({
  request: new Request(`https://bqurtas.com${path}`, { headers: { Accept: 'text/html' } }),
  env: { ASSETS: { fetch: async (input) => (new URL(String(input?.url || input)).pathname === '/assets/gallery-manifest.json' ? new Response(JSON.stringify(manifest)) : new Response('missing', { status: 404 })) } },
  next: () => new Response(null, { status: 204 })
})).text();

test('a name is written once, dated, and taken away again', () => {
  assert.deepEqual(named.images[0].name, ['بەهێز\u00a0و جوان', 'Strong & "beautiful"'], '«و» stays with the word before it');
  assert.equal(named.images[0].named, '2026-12-29');
  assert.equal(named.images[1].name, undefined, 'the others keep their numbers');
  assert.equal(withWorkNames(named, NAMES, '2027-02-01').images[0].named, '2026-12-29', 'the same name again is not news');
  assert.equal(withWorkNames(named, { 'book/7': ['نوێ', 'New'] }, '2027-02-01').images[0].named, '2027-02-01');
  assert.deepEqual(withWorkNames(named, { 'book/7': null, 'logo/3': null }, '2027-02-01'), plain);
});

test('nothing but a real pair of names for a real work is accepted', () => {
  for (const names of [{ 'book/99': ['ا', 'a'] }, { 'nothing/1': ['ا', 'a'] }, { 'general/5': ['ا', 'a'] }, { 'book/7': ['ا'] }, { 'book/7': ['ا', ' '] }, { 'book/7': ['ا', '<b>a</b>'] }, { 'book/7': ['ا', 'a'.repeat(161)] }]) {
    assert.throws(() => withWorkNames(plain, names, '2026-12-29'), undefined, JSON.stringify(names));
  }
  assert.throws(() => withWorkNames(plain, NAMES, 'today'));
  for (const name of [undefined, 'a', [], ['a'], ['a', 1], ['a', 'b', 'c']]) assert.equal(namesOf({ name }), null);
});

test('Sorani and Arabic pages read the first name, every other page the second, and a copy the name of its first', () => {
  for (const lang of ['ku', 'ar']) assert.equal(workTitle(item('book', 7), lang), 'بەهێز\u00a0و جوان');
  for (const lang of ['en', 'kmr', 'fr', 'tr', 'sv']) assert.equal(workTitle(item('book', 7), lang), 'Strong & "beautiful"');
  assert.equal(titleOf(item('general', 5)), 'Strong & "beautiful"');
  assert.equal(titleOf(item('book', 8)), 'Book Cover 08');
  assert.equal(changedOn(item('book', 7)), '2026-12-29');
  assert.equal(changedOn(item('book', 8)), '2026-01-02');
});

test('a search result shows the whole name and the designer, in about seventy characters', () => {
  assert.match(describe(item('book', 7)).pageTitle, /^Strong & "beautiful" — .+ Barakat Qurtas, Erbil$/);
  assert.ok(describe(item('book', 7)).pageTitle.length <= 70);
  assert.equal(describe(item('logo', 3)).pageTitle, `${LONG} — Barakat Qurtas`);
  assert.equal(describe(item('book', 8)).pageTitle, 'Book Cover 08 — Barakat Qurtas, Graphic Designer in Erbil');
  assert.match(describe(item('book', 7)).description, /«بەهێز\u00a0و جوان»/, 'a search for the Sorani name finds the page too');
});

test('the page of a named work says its name, safely, in both languages', async () => {
  const html = await page(named, '/design/book/7');
  assert.match(html, /<h1 class="name">Strong &amp; &quot;beautiful&quot;<\/h1>/);
  assert.match(html, /<strong><bdi lang="ckb">بەهێز\u00a0و جوان<\/bdi><\/strong>/);
  const media = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find((node) => node['@type'] === 'ImageObject');
  assert.equal(media.name, 'Strong & "beautiful"');
  assert.deepEqual(media.alternateName, ['بەهێز\u00a0و جوان', 'Book Cover 07'], 'the old title still finds it');
  assert.match(await page(named, '/design/book/8'), /<h1>Book Cover 08<\/h1>/);
  assert.match(await page(named, '/design/logo/3'), /<h1 class="name name--long">/);
});

test('the archive and the browser read the same names', async () => {
  const archive = [...buildMediaArchive(named).files].filter(([name]) => name.endsWith('.html')).map(([, html]) => html).join('');
  assert.match(archive, /Strong &amp; &quot;beautiful&quot;/);
  const context = { document: { readyState: 'complete', documentElement: { dataset: { lang: 'ku' }, dir: 'rtl' }, getElementById: () => null, querySelectorAll: () => [], addEventListener() {} }, fetch: async () => ({ ok: true, json: async () => named }), setTimeout, GAL_I18N: {}, BQ_DICT: {} };
  context.window = context; vm.createContext(context);
  vm.runInContext(await readFile(new URL('../preview_site/js/works.js', import.meta.url), 'utf8'), context, { filename: 'works.js' });
  await context.__bqWorks.ready();
  const work = context.__bqWorks.get({ coll: 'book', index: 7 });
  assert.equal(work.title, 'بەهێز\u00a0و جوان');
  assert.equal(work.en, 'Strong & "beautiful"');
});
