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

test('the www address sends visitors to the apex, and the redirect itself carries HSTS', async () => {
  // Every method is sent on before the GET/HEAD check, with its query string as it came.
  for (const method of ['GET', 'HEAD', 'POST', 'OPTIONS']) {
    const response = await onRequest({
      request: new Request('https://www.bqurtas.com/some/path?x=1&y=a%20b', { method, headers: { Accept: 'text/html' } }),
      env: {}, next: () => assert.fail('the www address must never reach Pages')
    });
    assert.equal(response.status, 301, method);
    assert.equal(response.headers.get('location'), 'https://bqurtas.com/some/path?x=1&y=a%20b', method);
    // A first visit through www is remembered as HTTPS-only.
    assert.equal(response.headers.get('strict-transport-security'), HSTS, method);
    assert.equal(await response.text(), '', method);
  }
});

/* Mail apps ignore a page policy. A browser that opens one of these files
   (autodiscover repeats the address it was asked about) runs and loads nothing. */
test('mail discovery files carry a sandbox policy and still publish the SpaceMail settings', async () => {
  const SANDBOX = "default-src 'none'; sandbox";
  const mail = (path, init) => onRequest({
    request: new Request(`https://bqurtas.com${path}`, init),
    env: {}, next: () => assert.fail(`${path} must be answered by the Function`)
  });
  const sandboxed = (response, label) => {
    assert.equal(response.headers.get('content-security-policy'), SANDBOX, label);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff', label);
  };
  const discover = '/autodiscover/autodiscover.xml';

  const asked = await mail(`${discover}?Email=studio@bqurtas.com`);
  assert.equal(asked.status, 200);
  assert.match(asked.headers.get('content-type'), /^text\/xml/);
  sandboxed(asked, 'GET ?Email=');
  const askedXml = await asked.text();
  assert.match(askedXml, /<Server>mail\.spacemail\.com<\/Server>/);
  assert.match(askedXml, /<LoginName>studio@bqurtas\.com<\/LoginName>/);

  // Markup in the asked address comes back as text, never as markup.
  const marked = await mail(`${discover}?Email=${encodeURIComponent('<script>alert(1)</script>@bqurtas.com')}`);
  assert.equal(marked.status, 200);
  sandboxed(marked, 'GET with markup');
  const markedXml = await marked.text();
  assert.doesNotMatch(markedXml, /<script/i);
  assert.match(markedXml, /<LoginName>&lt;script&gt;alert\(1\)&lt;\/script&gt;@bqurtas\.com<\/LoginName>/);

  // An address on another domain is never repeated.
  const foreign = await mail(`${discover}?Email=someone@example.com`);
  sandboxed(foreign, 'GET, other domain');
  assert.match(await foreign.text(), /<LoginName>hello@bqurtas\.com<\/LoginName>/);

  const posted = await mail(discover, {
    method: 'POST', headers: { 'Content-Type': 'text/xml' },
    body: '<Autodiscover><Request><EMailAddress>hello@bqurtas.com</EMailAddress></Request></Autodiscover>'
  });
  assert.equal(posted.status, 200);
  sandboxed(posted, 'POST');
  const postedXml = await posted.text();
  assert.match(postedXml, /<Server>mail\.spacemail\.com<\/Server>/);
  assert.match(postedXml, /<LoginName>hello@bqurtas\.com<\/LoginName>/);

  // Bodiless answers and refusals carry it too.
  for (const [method, status] of [['OPTIONS', 204], ['HEAD', 200], ['PUT', 405]]) {
    const bare = await mail(discover, { method, ...(method === 'PUT' ? { body: 'x' } : {}) });
    assert.equal(bare.status, status, method);
    sandboxed(bare, method);
    assert.equal(await bare.text(), '', method);
  }
  const oversized = await mail(discover, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: ' '.repeat(5_000) });
  assert.equal(oversized.status, 413);
  sandboxed(oversized, 'POST over the size limit');

  for (const path of ['/.well-known/autoconfig/mail/config-v1.1.xml', '/mail/config-v1.1.xml']) {
    const config = await mail(path);
    assert.equal(config.status, 200, path);
    assert.match(config.headers.get('content-type'), /^application\/xml/, path);
    sandboxed(config, path);
    const xml = await config.text();
    assert.match(xml, /<hostname>mail\.spacemail\.com<\/hostname>/, path);
    assert.match(xml, /<port>993<\/port>/, path);
    assert.match(xml, /<port>465<\/port>/, path);
    for (const [method, status] of [['OPTIONS', 204], ['HEAD', 200], ['POST', 405]]) {
      const bare = await mail(path, { method });
      assert.equal(bare.status, status, `${method} ${path}`);
      sandboxed(bare, `${method} ${path}`);
    }
  }
});
