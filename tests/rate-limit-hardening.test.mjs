import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { rateAddress, takeDailyBudget } from '../functions/api/_session.js';
import { onRequestPost as twoFactor } from '../functions/api/2fa.js';
import { onRequest as route } from '../functions/[[route]].js';
import { handleGithubVideoStage } from '../functions/api/_github-works.js';

const ORIGIN = 'https://bqurtas.com';
const SECRET = 'test-only-independent-session-secret-at-least-32-bytes';

/* The real prepared SQL against SQLite, which also underlies D1. */
function store() {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE twofa (id TEXT PRIMARY KEY, code TEXT NOT NULL, exp INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0)');
  database.exec('CREATE TABLE api_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL)');
  let writes = 0;
  return {
    get writes() { return writes; },
    close() { database.close(); },
    prepare(sql) {
      const statement = database.prepare(sql);
      let bindings = [];
      return {
        bind(...values) { bindings = values; return this; },
        async first() { return statement.get(...bindings) || null; },
        async run() {
          const changes = Number(statement.run(...bindings).changes);
          if (/^\s*INSERT INTO api_rate/i.test(sql) && changes) writes += 1;
          return { meta: { changes } };
        }
      };
    }
  };
}

const login = (env, ip, body) => twoFactor({
  env,
  request: new Request(`${ORIGIN}/api/2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': ip },
    body: JSON.stringify(body)
  })
});

test('rate limits count an IPv6 /64 as one client and leave IPv4 unchanged', () => {
  const at = (ip) => rateAddress(new Request(ORIGIN, { headers: { 'CF-Connecting-IP': ip } }));
  assert.equal(at('2001:db8:1:2::1'), '2001:db8:1:2::/64');
  assert.equal(at('2001:0db8:0001:0002:ffff:ffff:ffff:fffe'), '2001:db8:1:2::/64');
  assert.equal(at('2001:db8::7'), '2001:db8:0:0::/64');
  assert.equal(at('2001:db8::'), at('2001:db8:0:0:9::1'));
  assert.notEqual(at('2001:db8:1:2::1'), at('2001:db8:1:3::1'));
  assert.equal(at('::ffff:198.51.100.7'), '198.51.100.7');
  assert.equal(at('198.51.100.7'), '198.51.100.7');
  assert.equal(at(''), '');
});

test('wrong PINs from many addresses of one /64 share the eight-attempt budget', async (t) => {
  const DB = store();
  t.after(() => DB.close());
  const env = { SESSION_SECRET: SECRET, DASH_PIN: '918273645', TOTP_SECRET: 'JBSWY3DPEHPK3PXP', DB };
  const statuses = [];
  for (let i = 1; i <= 12; i++) statuses.push((await login(env, `2001:db8:5:6::${i.toString(16)}`, { action: 'send', pin: '000000' })).status);
  assert.deepEqual(statuses.slice(0, 8), Array(8).fill(401));
  assert.deepEqual(statuses.slice(8), Array(4).fill(429));
});

test('a Rate Limiting binding cannot replace the login budgets', async (t) => {
  const DB = store();
  t.after(() => DB.close());
  const env = {
    SESSION_SECRET: SECRET, DASH_PIN: '918273645', TOTP_SECRET: 'JBSWY3DPEHPK3PXP', DB,
    RATE_LIMITER: { limit: async () => ({ success: true }) }
  };
  const statuses = [];
  for (let i = 0; i < 10; i++) statuses.push((await login(env, '192.0.2.9', { action: 'send', pin: '000000' })).status);
  assert.equal(statuses.filter((status) => status === 401).length, 8);
  assert.equal(statuses.filter((status) => status === 429).length, 2);
});

test('authenticator codes are also capped across all addresses together', async (t) => {
  const now = Date.UTC(2026, 10, 29, 12, 0, 0);
  t.mock.method(Date, 'now', () => now);
  const DB = store();
  t.after(() => DB.close());
  const env = { SESSION_SECRET: SECRET, DASH_PIN: '918273645', TOTP_SECRET: 'JBSWY3DPEHPK3PXP', DB };
  let wrong = 0, limited = 0;
  for (let net = 1; net <= 4; net++) {
    for (let i = 0; i < 8; i++) {
      const status = (await login(env, `198.51.100.${net}`, { action: 'verify', pin: '918273645', id: 'totp', code: '000000' })).status;
      if (status === 401) wrong += 1;
      if (status === 429) limited += 1;
    }
  }
  assert.equal(wrong, 20);
  assert.equal(limited, 12);
});

test('a daily budget stops at its limit and then writes nothing more', async (t) => {
  const DB = store();
  t.after(() => DB.close());
  const env = { DB };
  const results = [];
  for (let i = 0; i < 5; i++) results.push((await takeDailyBudget(env, 'test', 3)).ok);
  assert.deepEqual(results, [true, true, true, false, false]);
  assert.equal(DB.writes, 3);
  assert.equal((await takeDailyBudget({}, 'test', 3)).ok, false, 'no database: closed, not open');
});

test('mail autodiscover reads the address in linear time', async () => {
  const post = (body) => route({
    request: new Request(`${ORIGIN}/autodiscover/autodiscover.xml`, { method: 'POST', body }),
    env: {}, next: () => new Response(null, { status: 204 })
  });
  const normal = await (await post('<Autodiscover><Request><EMailAddress>hello@bqurtas.com</EMailAddress></Request></Autodiscover>')).text();
  assert.match(normal, /<LoginName>hello@bqurtas\.com<\/LoginName>/);
  const started = performance.now();
  const hostile = await post(`<EMailAddress>${' '.repeat(4000)}`);
  assert.equal(hostile.status, 200);
  assert.ok(performance.now() - started < 250, 'a long run of spaces must not backtrack');
  const tooLarge = await post(`<EMailAddress>${'a'.repeat(5000)}</EMailAddress>`);
  assert.equal(tooLarge.status, 413);
});

test('a long run of slashes is trimmed in linear time', async () => {
  const started = performance.now();
  const response = await route({
    request: new Request(`${ORIGIN}/a${'/'.repeat(20000)}b`, { headers: { Accept: 'text/html' } }),
    env: {}, next: () => new Response(null, { status: 204 })
  });
  assert.equal(response.status, 404);
  assert.ok(performance.now() - started < 250);
});

test('a staged film whose middle chunk could close the JSON string is refused', async () => {
  // Valid ftyp header, a middle chunk that would close the JSON string, valid tail.
  const parts = ['AAAAGGZ0eXBpc29tAAACAGlzb21pc28y', '","content":"QUFBQUF', 'AAAA'.repeat(400)];
  assert.equal(parts.join('').length % 4, 0, 'only the quote may be wrong');
  const body = new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    }
  });
  const request = new Request(`${ORIGIN}/api/studio/work-video`, {
    method: 'POST', body, duplex: 'half', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
  });
  const response = await handleGithubVideoStage(request, { GITHUB_TOKEN: 'private-github-token', SESSION_SECRET: SECRET });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'invalid-studio-video');
});

test('the public chat stops calling the model once the shared daily budget is spent', async (t) => {
  const { onRequestPost: chat } = await import('../functions/api/chat.js');
  const DB = store();
  t.after(() => DB.close());
  let calls = 0;
  const env = { SESSION_SECRET: SECRET, DB, AI: { async run() { calls += 1; return { response: 'Hello.' }; } } };
  for (let i = 0; i < 1500; i++) await takeDailyBudget(env, 'public-chat', 1500);
  const response = await chat({
    env,
    request: new Request(`${ORIGIN}/api/chat`, {
      method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.8' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }], lang: 'en' })
    })
  });
  assert.equal(response.status, 503);
  assert.equal(calls, 0);
});

test('a rotated editor password must be at least twelve characters', async () => {
  const { rotateEditToken } = await import('../functions/api/_session.js');
  const writes = [];
  const DB = { prepare(sql) { return { bind(...v) { writes.push([sql, v]); return this; }, async run() { return { meta: { changes: 1 } }; } }; } };
  const env = { DB, SESSION_SECRET: SECRET };
  assert.equal(await rotateEditToken(env, 'short-pass1'), false);
  assert.equal(writes.length, 0, 'nothing is stored for a short password');
  assert.equal(await rotateEditToken(env, 'a-long-enough-pass'), true);
});
