import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { REVIEWED, fingerprint, withReviewed } from '../functions/api/_journal-translations.js';
import { ensureCms, getPublishedPost, handleCmsAdmin, listPublishedPosts, cmsContentDates } from '../functions/api/_cms.js';
import { articleContent } from '../functions/_article-content.js';

const LANGS = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
/* The article as the Studio stored it on 17 June 2026, with its spelling errors. */
const stored = JSON.parse(await readFile(new URL('./fixtures/journal-27.json', import.meta.url), 'utf8'));
const article = { ...stored, published: true, i18n: { en: { title: 'Machine title', subtitle: 'Machine', body: 'both plants' } } };

function database(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  return { DB: { prepare(sql) {
    let bindings = [];
    return {
      bind(...values) { bindings = values; return this; },
      async first() { return sqlite.prepare(sql).get(...bindings) || null; },
      async all() { return { results: sqlite.prepare(sql).all(...bindings) }; },
      async run() {
        const result = sqlite.prepare(sql).run(...bindings);
        return { meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
      }
    };
  }, async batch(statements) {
    const results = [];
    for (const statement of statements) results.push(await statement.run());
    return results;
  } } };
}
async function published(t) {
  const env = database(t);
  await ensureCms(env.DB);
  await env.DB.prepare('INSERT INTO cms_posts(id,payload,published,pos,created_at) VALUES(?,?,?,?,?)')
    .bind(27, JSON.stringify(article), 1, 0, stored.created_at).run();
  return env;
}

/* Every number as plain digits: ٢٠٠٠ = 2,000 = 2.000 = 2 000, and ١.٦ = 1.6 = 1,6. */
const numbers = (text) => (text
  .replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)).replace(/٫/g, '.')
  .replace(/(\d)[\u00a0 .,](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.')
  .match(/\d+(?:\.\d+)?/g) || []).sort();
const paragraphs = (text) => text.split('\n\n');

test('every language has the whole World Cup article: each paragraph, each number', () => {
  const { i18n } = REVIEWED[27];
  assert.deepEqual(Object.keys(i18n).sort(), [...LANGS].sort());
  const original = paragraphs(stored.body).map((paragraph) => numbers(paragraph).join(' '));
  const written = paragraphs(i18n.ku.body);
  assert.deepEqual(written.map((paragraph) => numbers(paragraph).join(' ')).sort(), [...original].sort());
  for (const lang of LANGS) {
    assert.ok(i18n[lang].title && i18n[lang].subtitle, lang);
    assert.deepEqual(numbers(i18n[lang].title), ['2026'], lang);
    const translated = paragraphs(i18n[lang].body);
    assert.equal(translated.length, written.length, lang);
    translated.forEach((paragraph, index) => {
      assert.ok(paragraph.trim() && !/\n/.test(paragraph), `${lang} ${index + 1}`);
      assert.deepEqual(numbers(paragraph), numbers(written[index]), `${lang} ${index + 1}`);
    });
  }
  // Sorani typography: no line can begin with a lone «و».
  assert.doesNotMatch(i18n.ku.title + i18n.ku.subtitle + i18n.ku.body, /[ \n]و[ \u00a0]/);
});

test('the corrected words replace the machine text only while the article is unchanged', () => {
  assert.equal(fingerprint(stored), REVIEWED[27].original);
  const shown = withReviewed(article);
  assert.equal(shown.i18n.en.title, REVIEWED[27].i18n.en.title);
  assert.equal(shown.body, REVIEWED[27].i18n.ku.body);
  assert.deepEqual(withReviewed(shown), shown);
  assert.equal(fingerprint({ ...stored, body: stored.body.replace(/\n\n/g, '\r\n\r\n ') }), REVIEWED[27].original);
  const edited = { ...article, body: stored.body + ' نوێ' };
  assert.equal(withReviewed(edited), edited);
  const other = { ...article, id: 28 };
  assert.equal(withReviewed(other), other);
  assert.equal(withReviewed(null), null);
});

test('readers and the Studio get the corrected article, and a Studio save stores it', async (t) => {
  const env = await published(t);
  const [listed] = await listPublishedPosts(env.DB);
  const post = await getPublishedPost(env.DB, 27);
  assert.deepEqual(listed, post);
  assert.match(String(cmsContentDates(post).dateModified), /^2026-12-28/);
  for (const lang of LANGS) {
    const page = articleContent(post, lang);
    assert.equal(page.title, REVIEWED[27].i18n[lang].title);
    assert.equal(page.paragraphs.length, 16, lang);
  }
  const { posts: [editing] } = await (await handleCmsAdmin('blog-admin', { action: 'list' }, env)).json();
  assert.equal(editing.i18n.sv.title, REVIEWED[27].i18n.sv.title);
  const { id, title, subtitle, body, i18n } = editing;
  const saved = await handleCmsAdmin('blog-admin', { action: 'upsert', post: { id, title, subtitle, body, published: true }, i18n }, env);
  assert.equal(saved.status, 200);
  const row = JSON.parse((await env.DB.prepare('SELECT payload FROM cms_posts WHERE id=?').bind(27).first()).payload);
  assert.equal(row.i18n.en.title, REVIEWED[27].i18n.en.title);
  assert.equal(row.title, REVIEWED[27].i18n.ku.title);
});
