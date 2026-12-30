import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assetVersionMismatch, guardAssetVersion, guardCompression } from '../functions/_asset-guard.js';
import { ASSET_VERSIONS } from '../functions/_asset-versions.js';
import { assetVersionsModule } from '../scripts/build-assets.mjs';

/* 2026-12-01: a page of a new release reached an edge still running the old one, which
   answered the new ?v= address with its older bytes; the CDN kept that copy for a year. */
const versions = { '/css/experience.min.css': '52ede6bc9097', '/js/main.v420.min.js': '892067c66617' };
const at = (path) => new URL(`https://bqurtas.com${path}`);

test('only a ?v= that is not this release\'s fingerprint for that path is a mismatch', () => {
  assert.equal(assetVersionMismatch(at('/css/experience.min.css?v=52ede6bc9097'), versions), false);
  assert.equal(assetVersionMismatch(at('/css/experience.min.css?v=000000000000'), versions), true);
  assert.equal(assetVersionMismatch(at('/css/experience.min.css'), versions), false, 'no version asked, nothing to compare');
  assert.equal(assetVersionMismatch(at('/css/unknown.min.css?v=000000000000'), versions), false, 'a file this release does not list is left alone');
  assert.equal(assetVersionMismatch(at('/css/constructor?v=1'), versions), false, 'no prototype keys');
});

test('a mismatched version is served but never cached; a normal request is untouched', async () => {
  const next = async () => new Response('body', { status: 200, headers: { 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': 'text/css' } });
  assert.equal(await guardAssetVersion(at('/css/experience.min.css?v=52ede6bc9097'), next, versions), null);
  const res = await guardAssetVersion(at('/css/experience.min.css?v=000000000000'), next, versions);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal(res.headers.get('Content-Type'), 'text/css');
  assert.equal(res.headers.get('X-Asset-Version'), 'mismatch');
  assert.equal(await res.text(), 'body');
});

test('the edge never keeps a script or style sheet for everybody because one client takes no compression', async () => {
  const next = async () => new Response('body', { headers: { 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': 'text/javascript' } });
  const from = (header, clientAcceptEncoding) => ({ headers: new Headers(header ? { 'Accept-Encoding': header } : {}), ...(clientAcceptEncoding === undefined ? {} : { cf: { clientAcceptEncoding } }) });
  const script = at('/js/main.v420.min.js?v=892067c66617');
  for (const request of [from('br, gzip', 'gzip, deflate, br, zstd'), from('br, gzip', 'gzip'), from('br, gzip'), from('gzip, deflate')]) {
    assert.equal(await guardCompression(script, request, next), null, 'a browser takes the usual way');
  }
  for (const request of [from('br, gzip', 'identity'), from('br, gzip', ''), from('br, gzip', null), from('identity'), from('')]) {
    const res = await guardCompression(script, request, next);
    assert.equal(res.headers.get('Cloudflare-CDN-Cache-Control'), 'no-store');
    assert.equal(res.headers.get('Cache-Control'), 'public, max-age=31536000, immutable', 'the client itself may keep it');
    assert.equal(await res.text(), 'body');
  }
  const plain = from('br, gzip', 'identity');
  assert.equal(await guardCompression(at('/js/main.v420.min.js'), plain, next), null, 'no version, never kept for long');
  assert.equal(await guardCompression(at('/assets/hero-sketch.webp?v=1'), plain, next), null, 'pictures are never compressed again');
});

test('the generated list carries every versioned local file the page names, with its fingerprint', async () => {
  const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
  let checked = 0;
  for (const match of html.matchAll(/["'(](\/?(?:css|js)\/[A-Za-z0-9_.-]+\.(?:css|js))\?v=([A-Za-z0-9._-]+)["')]/g)) {
    const file = match[1].startsWith('/') ? match[1] : `/${match[1]}`;
    assert.equal(ASSET_VERSIONS[file], match[2], file);
    checked += 1;
  }
  assert.ok(checked > 10, 'the page names its stylesheets and scripts with fingerprints');
  // So does everything else the page names, alone between its quotes or as one width of a srcset.
  const rest = [...html.matchAll(/(?<=["',]\s*)\/?(assets\/[A-Za-z0-9_.\/-]+)\?v=([A-Za-z0-9._-]+)/g)];
  for (const [, file, version] of rest) assert.equal(ASSET_VERSIONS[`/${file}`], version, file);
  assert.ok(html.match(/srcset="[^"]*\?v=[^"]*"/g).every((srcset) => rest.some(([, file]) => srcset.includes(file))));
});

test('the list is written from the sources: a path named with two fingerprints keeps none', () => {
  const module = assetVersionsModule(['"css/a.min.css?v=111111111111" "js/b.min.js?v=222222222222"', '"/css/a.min.css?v=111111111111" "js/b.min.js?v=333333333333" "/sw.js?v=x"']);
  assert.match(module, /"\/css\/a\.min\.css": "111111111111"/);
  assert.doesNotMatch(module, /b\.min\.js/);
  assert.doesNotMatch(module, /sw\.js/);
  const widths = assetVersionsModule(['<img src="a/s.webp?v=1111" srcset="a/s.webp?v=1111 1600w, a/b.webp?v=2222 3200w">']);
  assert.match(widths, /"\/a\/s\.webp": "1111"/);
  assert.match(widths, /"\/a\/b\.webp": "2222"/);
});

test('the edge Function sends static passthrough through the guard', async () => {
  const route = await readFile(new URL('../functions/[[route]].js', import.meta.url), 'utf8');
  assert.match(route, /import \{ guardAssetVersion, guardCompression \} from '\.\/_asset-guard\.js';/);
  assert.match(route, /if \(isPassthroughPath\(url\.pathname, request\)\) \{[\s\S]{0,220}guardAssetVersion\(url, next\) \|\| await guardCompression\(url, request, next\);\s+return guarded \|\| next\(\);/);
});
