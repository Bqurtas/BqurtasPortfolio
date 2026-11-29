import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/[[route]].js';
import { PERMISSIONS_POLICY, HSTS, DATA_SECURITY_HEADERS } from '../functions/_security-headers.js';

const headersFile = new URL('../preview_site/_headers', import.meta.url);

/* The rules for one path pattern in _headers, as { name: value }. */
async function staticRule(pattern) {
  const lines = (await readFile(headersFile, 'utf8')).split('\n');
  const start = lines.indexOf(pattern);
  assert.ok(start >= 0, `${pattern} rule missing from _headers`);
  const rule = {};
  for (const line of lines.slice(start + 1)) {
    if (!/^\s/.test(line) || !line.trim()) break;
    const m = /^\s+([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (m) rule[m[1].toLowerCase()] = m[2].trim();
  }
  return rule;
}

test('static files and edge-rendered pages carry the same hardening headers', async () => {
  const all = await staticRule('/*');
  assert.equal(all['permissions-policy'], PERMISSIONS_POLICY);
  assert.equal(all['strict-transport-security'], HSTS);
  assert.equal(all['cross-origin-opener-policy'], 'same-origin');
  assert.equal(all['x-content-type-options'], 'nosniff');

  const page = await onRequest({
    request: new Request('https://bqurtas.com/no-such-page', { headers: { Accept: 'text/html' } }),
    env: {}, next: () => new Response(null, { status: 204 })
  });
  assert.equal(page.status, 404);
  assert.equal(page.headers.get('permissions-policy'), PERMISSIONS_POLICY);
  assert.equal(page.headers.get('strict-transport-security'), HSTS);
  assert.equal(page.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.equal(page.headers.get('cross-origin-resource-policy'), 'same-origin');
});

test('the policy keeps the features the site uses and names no retired feature', () => {
  assert.doesNotMatch(PERMISSIONS_POLICY, /interest-cohort/);
  // Share buttons, copy-link, the video player and the muted opening clip.
  for (const kept of ['web-share', 'clipboard-write', 'fullscreen', 'autoplay']) {
    assert.doesNotMatch(PERMISSIONS_POLICY, new RegExp(`(^|, )${kept}=`), `${kept} must keep its default`);
  }
  assert.match(HSTS, /^max-age=(\d+); includeSubDomains; preload$/);
  assert.ok(Number(/max-age=(\d+)/.exec(HSTS)[1]) >= 31536000, 'preload needs at least a year');
  assert.equal(DATA_SECURITY_HEADERS['X-Content-Type-Options'], 'nosniff');
});

test('documents served straight from Pages cannot be embedded as a resource elsewhere', async () => {
  for (const pattern of ['/', '/index.html']) {
    assert.equal((await staticRule(pattern))['cross-origin-resource-policy'], 'same-origin', pattern);
  }
});
