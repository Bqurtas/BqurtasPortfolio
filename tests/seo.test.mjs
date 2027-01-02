import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the Barakat Qurtas entity stays consistent across search and AI surfaces', async () => {
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  const llms = await readFile(new URL('../preview_site/llms.txt', import.meta.url), 'utf8');
  const match = html.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'the page should publish structured data');

  const graph = JSON.parse(match[1])['@graph'];
  const person = graph.find((node) => node['@id'] === 'https://bqurtas.com/#person');
  const studio = graph.find((node) => node['@id'] === 'https://bqurtas.com/#service');

  assert.equal(person.name, 'Barakat Qurtas');
  assert.ok(person.alternateName.includes('بەرەکات قورتاس'));
  assert.ok(person.jobTitle.includes('Multidisciplinary Designer'));
  assert.ok(person.jobTitle.includes('Creative Technologist'));
  assert.ok(person.knowsAbout.includes('Graphic designer in Erbil'));
  assert.ok(person.knowsAbout.includes('Web design and front-end production'));
  assert.ok(!person.sameAs.includes('https://presidency.gov.krd/en/home'),
    'an employer website must not be declared as the same entity as the person');

  assert.equal(studio.name, 'Barakat Qurtas Studio');
  assert.equal(studio.founder['@id'], person['@id']);
  assert.match(llms, /^# Barakat Qurtas/m);
  assert.match(llms, /creative technologist/i);
  assert.match(llms, /graphic designer in Erbil/i);

  // His own profiles: the same list for people (the bio page), in the data and in llms.txt.
  const list = html.match(/<p class="bio-social-desc bio-accounts"[^>]*>([\s\S]*?)<\/p>/)[1];
  const bare = (url) => url.replace(/^https:\/\/(?:www\.)?/, '').replace(/\/$/, '').toLowerCase();
  const shown = [...list.matchAll(/href="([^"]+)"/g)].map(([, url]) => bare(url));
  const page = 'linkedin.com/company/bqurtas';
  assert.ok(shown.length >= 21 && new Set(shown).size === shown.length);
  for (const url of shown) {
    assert.ok(studio.sameAs.map(bare).includes(url), `${url}: the studio's data`);
    assert.equal(person.sameAs.map(bare).includes(url), url !== page, `${url}: a Page is the studio's, a profile is his too`);
    assert.ok(llms.toLowerCase().includes(url), `${url}: llms.txt`);
  }

  // One place: the point in the data, in the two meta tags, and the map the contact page opens.
  const { latitude, longitude } = studio.geo;
  assert.ok(html.includes(`<meta name="geo.position" content="${latitude};${longitude}" />`));
  assert.ok(html.includes(`<meta name="ICBM" content="${latitude}, ${longitude}" />`));
  assert.ok(html.includes(`<a class="qc-card qc-card--more" href="${studio.hasMap}"`));
  assert.ok(llms.includes(studio.hasMap));
});
