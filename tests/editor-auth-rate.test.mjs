import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import { hasEditToken, hasSession, issueSession, rotateEditToken, takeSessionAttempt } from '../functions/api/_session.js';
import { onRequestPost as contentPost } from '../functions/api/content.js';
import { onRequestPost as assistantPost } from '../functions/api/assistant.js';
import { onRequestPost as studioPost } from '../functions/api/studio/[service].js';

const ORIGIN = 'https://bqurtas.com';
const SESSION_SECRET = 'test-only-editor-auth-session-secret-over-32-bytes';
const EDIT_TOKEN = 'existing-owner-editor-password';
const SAVED_PASSWORD = 'owner-rotated-editor-password';
const CLEARED_SESSION = '__Host-bq_admin_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict';

/* Execute the real D1 SQL against SQLite instead of simulating its counters.
   Credential-read counts establish that blocked guesses stop before the
   private credential store, including under concurrent requests. */
function store() {
  const database = new DatabaseSync(':memory:');
  const state = { credentialReads: 0, failRates: false, failCredential: 0 };
  return {
    state,
    close() { database.close(); },
    async batch(statements) { return Promise.all(statements.map(statement => statement.run())); },
    prepare(sql) {
      if (state.failRates && sql.includes('api_rate')) throw new Error('rate-store-unavailable');
      // failCredential: how many more statements on the credential store fail.
      if (state.failCredential > 0 && sql.includes('studio_auth')) {
        state.failCredential -= 1;
        throw new Error('credential-store-unavailable');
      }
      if (sql.includes('SELECT digest FROM studio_auth')) state.credentialReads += 1;
      let bindings = [];
      return {
        bind(...values) { bindings = values; return this; },
        async first() { return database.prepare(sql).get(...bindings) || null; },
        async all() { return { results: database.prepare(sql).all(...bindings) }; },
        async run() { return { meta: { changes: Number(database.prepare(sql).run(...bindings).changes) } }; }
      };
    }
  };
}

const targets = [
  { path: '/api/content', handler: contentPost, body: { title: 'A published note' } },
  { path: '/api/assistant', handler: assistantPost, body: { messages: [{ role: 'user', content: 'Hello' }] } },
  { path: '/api/studio/blog-admin', handler: studioPost, params: { service: 'blog-admin' }, body: { action: 'list' } },
  { path: '/api/studio/work-upload', handler: studioPost, params: { service: 'work-upload' }, body: { action: 'list', folder: 'Poster' } }
];

async function setup(t) {
  const DB = store();
  t.after(() => DB.close());
  const env = {
    DB,
    SESSION_SECRET,
    EDIT_TOKEN,
    GITHUB_TOKEN: 'server-only-github-repository-token'
  };
  const cookie = (await issueSession(env)).split(';', 1)[0];
  return { env, cookie, DB };
}

function call(target, env, cookie, token, attempt = 0, address = '192.0.2.80') {
  return target.handler({
    env,
    params: target.params,
    request: new Request(ORIGIN + target.path, {
      method: 'POST',
      headers: {
        Origin: ORIGIN,
        Cookie: cookie,
        'Content-Type': 'application/json',
        'x-edit-token': token,
        'CF-Connecting-IP': address,
        'User-Agent': `owner-browser-${attempt}`
      },
      body: JSON.stringify(target.body)
    })
  });
}

/* "401 unauthorized" is a wrong password (Studio forgets the saved one);
   "401 session-required" means signed out (Studio shows its sign-in). The
   status alone cannot tell them apart. */
async function outcome(response) {
  if (response.status === 200) return '200';
  return `${response.status} ${(await response.json()).error}`;
}

const signedIn = (env, cookie) => hasSession(new Request(`${ORIGIN}/api/2fa`, { headers: { Cookie: cookie } }), env);

/* One wrong password from each of many addresses, spread over every private
   API: each per-address budget keeps room, so only the session's own budget
   can stop them. */
async function guessFrom(env, cookie, first, count) {
  const outcomes = [];
  for (let i = 0; i < count; i += 1) {
    const response = await call(targets[i % targets.length], env, cookie, `wrong-${first + i}`, i, `198.51.100.${first + i}`);
    outcomes.push(await outcome(response));
  }
  return outcomes;
}

test('editor-password guesses share one durable budget across all private APIs', async (t) => {
  const { env, cookie, DB } = await setup(t);
  let upstreamCalls = 0;
  t.mock.method(globalThis, 'fetch', async () => { upstreamCalls += 1; throw new Error('must not call upstream'); });

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await call(targets[attempt % targets.length], env, cookie, `wrong-${attempt}`, attempt);
    assert.equal(response.status, 401);
  }
  assert.equal(DB.state.credentialReads, 8);

  for (const target of targets) {
    const response = await call(target, env, cookie, 'another-guess', 100);
    assert.equal(response.status, 429);
    assert.equal((await response.json()).error, 'rate-limited');
    assert.ok(Number(response.headers.get('Retry-After')) > 0);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
  }
  assert.equal(DB.state.credentialReads, 8, 'blocked guesses must not query the editor credential');
  assert.equal(upstreamCalls, 0);
});

test('parallel editor-password guesses cannot exceed the durable attempt budget', async (t) => {
  const { env, cookie, DB } = await setup(t);
  const responses = await Promise.all(Array.from({ length: 16 }, (_, attempt) =>
    call(targets[attempt % targets.length], env, cookie, `wrong-${attempt}`, attempt)));
  assert.equal(responses.filter(response => response.status === 401).length, 8);
  assert.equal(responses.filter(response => response.status === 429).length, 8);
  assert.equal(DB.state.credentialReads, 8);
});

test('valid publishing and assistant calls clear failed attempts without spending a binding auth budget', async (t) => {
  const { env, cookie } = await setup(t);
  let bindingCalls = 0;
  env.RATE_LIMITER = { limit: async () => { bindingCalls += 1; return { success: true }; } };
  t.mock.method(globalThis, 'fetch', async () => Response.json([]));

  for (let attempt = 0; attempt < 7; attempt += 1) {
    assert.equal((await call(targets[attempt % targets.length], env, cookie, 'wrong')).status, 401);
  }
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const response = await call(targets[attempt % targets.length], env, cookie, EDIT_TOKEN);
    assert.equal(response.status, 200);
  }
  assert.equal(bindingCalls, 32, 'only the existing API usage limits should consume the binding');
  for (let attempt = 0; attempt < 8; attempt += 1) {
    assert.equal((await call(targets[attempt % targets.length], env, cookie, 'wrong-again')).status, 401);
  }
  assert.equal((await call(targets[0], env, cookie, 'one-too-many')).status, 429);
});

test('a session has ten editor-password guesses in all, whatever network they come from', async (t) => {
  const { env, cookie, DB } = await setup(t);
  let upstreamCalls = 0;
  t.mock.method(globalThis, 'fetch', async () => { upstreamCalls += 1; return Response.json([]); });

  assert.deepEqual(await guessFrom(env, cookie, 1, 10), Array(10).fill('401 unauthorized'));
  // The eleventh signs the session out: Studio shows its sign-in, and a copied cookie dies.
  const spent = await call(targets[2], env, cookie, 'wrong-11', 10, '198.51.100.11');
  assert.equal(await outcome(spent), '401 session-required');
  assert.equal(spent.headers.get('Set-Cookie'), CLEARED_SESSION);
  assert.match(spent.headers.get('Cache-Control'), /no-store/);
  assert.equal(DB.state.credentialReads, 10, 'the refused guess never reaches the editor credential');
  assert.equal(await signedIn(env, cookie), false, 'revoked on the server, not only cleared in this browser');

  // Every later request with that cookie is signed out, even with the right password.
  for (const [i, target] of targets.entries()) {
    const later = await call(target, env, cookie, EDIT_TOKEN, i, `198.51.100.${20 + i}`);
    assert.equal(await outcome(later), '401 session-required');
    assert.equal(later.headers.get('Set-Cookie'), null, 'refused by the session check, before any budget');
  }
  assert.equal(DB.state.credentialReads, 10);
  assert.equal(upstreamCalls, 0);

  // A new login brings a fresh session with ten guesses of its own.
  const second = (await issueSession(env)).split(';', 1)[0];
  assert.equal(await outcome(await call(targets[0], env, second, EDIT_TOKEN, 0, '198.51.100.30')), '200');
  assert.deepEqual(await guessFrom(env, second, 31, 11), [...Array(10).fill('401 unauthorized'), '401 session-required']);
  assert.equal(await signedIn(env, second), false);
  assert.equal(upstreamCalls, 0);
});

test('the right editor password clears the session budget', async (t) => {
  const { env, cookie } = await setup(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json([]));
  assert.deepEqual(await guessFrom(env, cookie, 1, 9), Array(9).fill('401 unauthorized'));
  assert.equal(await outcome(await call(targets[0], env, cookie, EDIT_TOKEN, 0, '198.51.100.10')), '200');
  assert.deepEqual(await guessFrom(env, cookie, 11, 11), [...Array(10).fill('401 unauthorized'), '401 session-required']);
});

test('guesses the per-address budget refuses do not spend the session budget', async (t) => {
  let now = Date.UTC(2026, 11, 17, 9, 0, 0);
  t.mock.method(Date, 'now', () => now);
  const { env, cookie } = await setup(t);
  const first = [];
  for (let attempt = 0; attempt < 12; attempt += 1) first.push(await outcome(await call(targets[attempt % targets.length], env, cookie, `wrong-${attempt}`, attempt)));
  assert.deepEqual(first, [...Array(8).fill('401 unauthorized'), ...Array(4).fill('429 rate-limited')]);
  now += 15 * 60 * 1000 + 1000; // the address budget starts again, the session budget does not
  const later = [];
  for (let attempt = 0; attempt < 3; attempt += 1) later.push(await outcome(await call(targets[attempt % targets.length], env, cookie, `later-${attempt}`, attempt)));
  assert.deepEqual(later, ['401 unauthorized', '401 unauthorized', '401 session-required'], 'only the ten checked guesses spent the session');
  assert.equal(await signedIn(env, cookie), false);
});

/* The callers check the session first, but a cookie can stop verifying before
   its budget is taken (it may expire in between). That is a signed-out
   browser, never a wrong password, which Studio would answer by forgetting it. */
test('a cookie that no longer verifies when its session budget is taken is signed out', async (t) => {
  let now = Date.UTC(2026, 11, 17, 9, 0, 0);
  t.mock.method(Date, 'now', () => now);
  const { env, cookie } = await setup(t);
  const carrying = (value) => new Request(`${ORIGIN}/api/content`, { headers: { Cookie: value } });
  const [expires, nonce] = cookie.slice(cookie.indexOf('=') + 1).split('.');
  const forged = `__Host-bq_admin_session=${expires}.${nonce}.${'A'.repeat(43)}`;
  for (const value of ['', forged]) {
    const attempt = await takeSessionAttempt(carrying(value), env, 'editor-auth');
    assert.equal(attempt.key, undefined);
    assert.equal(await outcome(attempt.response), '401 session-required');
  }
  const live = await takeSessionAttempt(carrying(cookie), env, 'editor-auth');
  assert.equal(live.response, undefined);
  assert.match(live.key, /^[A-Za-z0-9_-]{43}$/);
  now += 2 * 60 * 60 * 1000; // the session's two hours are over
  const expired = await takeSessionAttempt(carrying(cookie), env, 'editor-auth');
  assert.equal(expired.key, undefined);
  assert.equal(await outcome(expired.response), '401 session-required');
});

/* A credential store that cannot be read is not a wrong password: Studio must
   keep the saved password (it forgets it on 'unauthorized') and the request
   must not spend a guess from the address or from the session. */
for (const [where, saved] of [
  ['its table cannot be made', null],
  ['the stored digest cannot be read', SAVED_PASSWORD]
]) {
  test(`editor auth answers 503 and spends no guess when ${where}`, async (t) => {
    const { env, cookie, DB } = await setup(t);
    t.mock.method(globalThis, 'fetch', async () => Response.json([]));
    if (saved) assert.equal(await rotateEditToken(env, saved), true);
    const password = saved || EDIT_TOKEN;
    const owner = '192.0.2.80';

    // Four failures, one through every private API, from the owner's address.
    DB.state.failCredential = targets.length;
    for (const [i, target] of targets.entries()) {
      const response = await call(target, env, cookie, password, i, owner);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { ok: false, error: 'editor-unavailable' });
      assert.equal(response.headers.get('Set-Cookie'), null);
      assert.match(response.headers.get('Cache-Control'), /no-store/);
    }
    if (saved) {
      // After a rotation the old bootstrap password stays closed while the store is down.
      DB.state.failCredential = 1;
      assert.equal(await outcome(await call(targets[0], env, cookie, EDIT_TOKEN, 0, owner)), '503 editor-unavailable');
    }
    assert.equal(DB.state.failCredential, 0, 'every failing request reached the credential store');
    assert.equal(await signedIn(env, cookie), true, 'the session stays signed in');
    assert.equal(DB.state.credentialReads, 0);

    // Both units came back: the address still has all eight guesses, and the
    // session all ten (without them, it would have been signed out by the seventh).
    const guesses = [];
    for (let attempt = 0; attempt < 9; attempt += 1) {
      guesses.push(await outcome(await call(targets[attempt % targets.length], env, cookie, `wrong-${attempt}`, attempt, owner)));
    }
    assert.deepEqual(guesses, [...Array(8).fill('401 unauthorized'), '429 rate-limited']);
    assert.equal(DB.state.credentialReads, 8);

    // The store is back: the password the browser kept works.
    assert.equal(await outcome(await call(targets[0], env, cookie, password, 0, '198.51.100.40')), '200');
    if (saved) assert.equal(await outcome(await call(targets[0], env, cookie, EDIT_TOKEN, 0, '198.51.100.41')), '401 unauthorized');
    assert.equal(await signedIn(env, cookie), true);
  });
}

test('hasEditToken stays a plain yes or no when the credential store fails', async (t) => {
  const { env, DB } = await setup(t);
  assert.equal(await rotateEditToken(env, SAVED_PASSWORD), true);
  const request = (token) => new Request(`${ORIGIN}/api/content`, { headers: { 'x-edit-token': token } });
  DB.state.failCredential = 1;
  assert.equal(await hasEditToken(request(SAVED_PASSWORD), env), false);
  assert.equal(await hasEditToken(request(SAVED_PASSWORD), env), true);
  assert.equal(await hasEditToken(request(EDIT_TOKEN), env), false);
  assert.equal(await hasEditToken(request('wrong'), env), false);
});

test('editor auth fails closed when its durable store fails even if a binding would allow it', async (t) => {
  const { env, cookie, DB } = await setup(t);
  DB.state.failRates = true;
  env.RATE_LIMITER = { limit: async () => ({ success: true }) };
  for (const target of targets) {
    const response = await call(target, env, cookie, EDIT_TOKEN);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, 'rate-limit-unavailable');
  }
  assert.equal(DB.state.credentialReads, 0);
});

test('requests without a verified session never consume the editor-password budget', async (t) => {
  const { env, DB } = await setup(t);
  DB.state.failRates = true;
  for (const target of targets) {
    const response = await call(target, env, '', EDIT_TOKEN);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error, 'session-required');
  }
  assert.equal(DB.state.credentialReads, 0);
});
