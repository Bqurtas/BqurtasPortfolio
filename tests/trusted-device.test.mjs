import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { hasSession, trustedDevice } from '../functions/api/_session.js';
import { onRequestPost as twoFactor } from '../functions/api/2fa.js';

/* A browser that finished a whole login (PIN and authenticator code) keeps a
   signed device cookie. It lets that browser past the network-wide PIN budgets
   a stranger on the owner's network or provider could spend; nothing else. */

const ORIGIN = 'https://bqurtas.com';
const SECRET = 'test-only-trusted-device-session-secret-over-32-bytes';
const DASH_PIN = '918273645';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const SESSION = '__Host-bq_admin_session';
const DEVICE = '__Host-bq_admin_device';
const DEVICE_TTL = 180 * 24 * 60 * 60 * 1000;
const CLEARED_SESSION = `${SESSION}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
const OWNER = '198.51.100.7';

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i));

/* The real prepared SQL against SQLite, which also underlies D1. */
function store() {
  const database = new DatabaseSync(':memory:');
  return {
    close() { database.close(); },
    prepare(sql) {
      let bindings = [];
      return {
        bind(...values) { bindings = values; return this; },
        async first() { return database.prepare(sql).get(...bindings) || null; },
        async run() { return { meta: { changes: Number(database.prepare(sql).run(...bindings).changes) } }; }
      };
    }
  };
}

/* A clock the test moves: device cookies last months, codes thirty seconds. */
function setup(t) {
  const clock = { now: Date.UTC(2026, 11, 17, 9, 0, 0) };
  t.mock.method(Date, 'now', () => clock.now);
  const DB = store();
  t.after(() => DB.close());
  return { clock, env: { SESSION_SECRET: SECRET, DASH_PIN, TOTP_SECRET, DB } };
}

function post(env, ip, body, cookie = '') {
  const headers = { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': ip };
  if (cookie) headers.Cookie = cookie;
  return twoFactor({ env, request: new Request(`${ORIGIN}/api/2fa`, { method: 'POST', headers, body: JSON.stringify(body) }) });
}

/* The first login step, and the second: the PIN again with the code. */
const send = (env, ip, pin, cookie) => post(env, ip, { action: 'send', pin }, cookie);
const verify = (env, ip, code, cookie, pin = DASH_PIN) => post(env, ip, { action: 'verify', pin, id: 'totp', code }, cookie);
const carrying = (cookie) => new Request(`${ORIGIN}/api/2fa`, { headers: cookie ? { Cookie: cookie } : {} });
const valueOf = (pair) => pair.slice(pair.indexOf('=') + 1);

async function outcome(response) {
  if (response.status === 200) return '200';
  return `${response.status} ${(await response.json()).error}`;
}

/* HMAC-SHA256 in base64url without padding, computed apart from the code under test. */
async function hmac(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', key, encoder.encode(message))).toString('base64url');
}

/* The code the owner's authenticator shows at a moment (RFC 6238). */
async function totp(time) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const letter of TOTP_SECRET) bits += alphabet.indexOf(letter).toString(2).padStart(5, '0');
  const secret = new Uint8Array(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(time / 30_000)));
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const number = new DataView(digest.buffer).getUint32(digest[19] & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

/* A whole owner login. Returns the name=value pairs it set, in order; the
   clock then moves on to the next code, as codes are good once. */
async function signIn(env, clock, ip, cookie = '') {
  assert.equal(await outcome(await send(env, ip, DASH_PIN, cookie)), '200');
  const response = await verify(env, ip, await totp(clock.now), cookie);
  assert.equal(await outcome(response), '200');
  clock.now += 30_000;
  return response.headers.getSetCookie().map((line) => line.split(';', 1)[0]);
}

/* One wrong PIN from each address, as strangers would send them. */
async function strangers(env, addresses) {
  const outcomes = [];
  for (const ip of addresses) outcomes.push(await outcome(await send(env, ip, '000000')));
  return outcomes;
}

// Forty strangers over four /24s of the owner's /16, ten each: no /24 reaches its sixteen.
const ownersSixteen = () => [1, 2, 3, 4].flatMap((block) => range(10, (i) => `198.51.${block}.${i + 1}`));

test('a whole login sets the session cookie, then a signed device cookie for 180 days', async (t) => {
  const { clock, env } = setup(t);
  const pinOnly = await send(env, OWNER, DASH_PIN);
  assert.equal(await outcome(pinOnly), '200');
  assert.deepEqual(pinOnly.headers.getSetCookie(), [], 'the PIN alone sets nothing');

  const at = clock.now;
  const signedIn = await verify(env, OWNER, await totp(at));
  assert.equal(await outcome(signedIn), '200');
  const [session, device, ...more] = signedIn.headers.getSetCookie();
  assert.deepEqual(more, []);
  const sessionParts = /^__Host-bq_admin_session=(\d{13})\.([A-Za-z0-9_-]{24})\.[A-Za-z0-9_-]{43}; Path=\/; Max-Age=7200; HttpOnly; Secure; SameSite=Strict$/.exec(session);
  assert.ok(sessionParts, session);
  const deviceParts = /^__Host-bq_admin_device=(\d{13})\.([A-Za-z0-9_-]{24})\.([A-Za-z0-9_-]{43}); Path=\/; Max-Age=15552000; HttpOnly; Secure; SameSite=Strict$/.exec(device);
  assert.ok(deviceParts, device);
  const [, expires, nonce, signature] = deviceParts;
  assert.equal(Number(expires), at + DEVICE_TTL);
  assert.equal(signature, await hmac(SECRET, `studio-device|${expires}.${nonce}`));
  assert.notEqual(signature, await hmac(SECRET, `${expires}.${nonce}`), 'not signed the way a session is');
  assert.notEqual(nonce, sessionParts[2], 'a nonce of its own');

  const devicePair = device.split(';', 1)[0];
  assert.equal(await hasSession(carrying(session.split(';', 1)[0]), env), true);
  assert.equal(await trustedDevice(carrying(devicePair), env), true);
  // It is trusted for its 180 days and not a moment longer.
  clock.now = Number(expires) - 1;
  assert.equal(await trustedDevice(carrying(devicePair), env), true);
  clock.now = Number(expires);
  assert.equal(await trustedDevice(carrying(devicePair), env), false);
});

test('the PIN step and failed codes set no device cookie', async (t) => {
  const { clock, env } = setup(t);
  const code = await totp(clock.now);
  const attempts = {
    'the PIN alone': await send(env, OWNER, DASH_PIN),
    'a wrong PIN': await send(env, OWNER, '000000'),
    'a wrong code': await verify(env, OWNER, code === '000000' ? '111111' : '000000'),
    'a malformed code': await verify(env, OWNER, '12345'),
    'the right code with a wrong PIN': await verify(env, OWNER, code, '', '000000'),
    'a retired challenge id': await post(env, OWNER, { action: 'verify', pin: DASH_PIN, id: 'email', code })
  };
  for (const [label, response] of Object.entries(attempts)) {
    assert.deepEqual(response.headers.getSetCookie(), [], label);
  }
  assert.equal(await outcome(attempts['a wrong code']), '401 wrong-code');
  assert.equal(await outcome(attempts['the right code with a wrong PIN']), '401 bad-pin');
  // The right code still works once (the wrong PIN never reached it), and its replay sets nothing.
  assert.equal((await verify(env, OWNER, code)).headers.getSetCookie().length, 2);
  const replay = await verify(env, OWNER, code);
  assert.equal(await outcome(replay), '401 wrong-code');
  assert.deepEqual(replay.headers.getSetCookie(), []);
});

for (const scenario of [
  {
    name: 'the owner\'s IPv4 /16',
    owner: OWNER,
    spend: ownersSixteen()
  },
  {
    name: 'the owner\'s IPv6 /32',
    owner: '2001:db8:99:1::1',
    // Forty strangers over five /48s of the /32, eight /64s each.
    spend: [1, 2, 3, 4, 5].flatMap((site) => range(8, (i) => `2001:db8:${site}:${i + 1}::1`))
  },
  {
    name: 'the owner\'s IPv6 /48',
    owner: '2001:db8:7:1::1',
    spend: range(16, (i) => `2001:db8:7:${(i + 256).toString(16)}::1`)
  }
]) {
  test(`with ${scenario.name} spent by strangers, the owner's browser still signs in`, async (t) => {
    const { clock, env } = setup(t);
    const [, device] = await signIn(env, clock, scenario.owner);
    assert.deepEqual(await strangers(env, scenario.spend), Array(scenario.spend.length).fill('401 bad-pin'));
    assert.equal(await outcome(await send(env, scenario.spend[0], '000000')), '429 rate-limited', 'spent');

    // The same requests without the device cookie are refused before the PIN is compared.
    assert.equal(await outcome(await send(env, scenario.owner, DASH_PIN)), '429 rate-limited');
    assert.equal(await outcome(await verify(env, scenario.owner, await totp(clock.now))), '429 rate-limited');

    // With it, the whole login goes through and renews both cookies.
    const [session, renewed] = await signIn(env, clock, scenario.owner, device);
    assert.equal(await hasSession(carrying(session), env), true);
    assert.match(renewed, /^__Host-bq_admin_device=/);
    assert.notEqual(renewed, device);
    assert.equal(await trustedDevice(carrying(renewed), env), true);
  });
}

test('forged, expired, far-future and session values do not pass as a device cookie', async (t) => {
  const { clock, env } = setup(t);
  const [session, device] = await signIn(env, clock, OWNER);
  const [expires, nonce, signature] = valueOf(device).split('.');
  const signed = async (when, secret = SECRET) => `${DEVICE}=${when}.${nonce}.${await hmac(secret, `studio-device|${when}.${nonce}`)}`;
  const untrusted = [
    ['no cookie', ''],
    ['the session cookie alone', session],
    ['the session cookie\'s value under the device name', `${DEVICE}=${valueOf(session)}`],
    ['the device payload signed the way a session is', `${DEVICE}=${expires}.${nonce}.${await hmac(SECRET, `${expires}.${nonce}`)}`],
    ['a changed signature', `${DEVICE}=${expires}.${nonce}.${signature.slice(0, -1)}${signature.endsWith('A') ? 'B' : 'A'}`],
    ['a changed expiry', `${DEVICE}=${Number(expires) + 1}.${nonce}.${signature}`],
    ['a signature made with another secret', await signed(expires, `${SECRET}-other`)],
    ['an expired cookie', await signed(clock.now - 1)],
    ['a cookie that expires this moment', await signed(clock.now)],
    ['an expiry past 180 days and a minute', await signed(clock.now + DEVICE_TTL + 60_001)],
    ['a far-future expiry', await signed(9_999_999_999_999)],
    ['the device value under the session name', `${SESSION}=${valueOf(device)}`],
    ['a fifth part', `${device}.x`]
  ];
  for (const [label, cookie] of untrusted) assert.equal(await trustedDevice(carrying(cookie), env), false, label);
  // The edges that still pass: just before expiry, and the full lifetime plus a minute of clock skew.
  for (const when of [clock.now + 1, clock.now + DEVICE_TTL + 60_000]) {
    assert.equal(await trustedDevice(carrying(await signed(when)), env), true, String(when));
  }
  assert.equal(await trustedDevice(carrying(`${session}; ${device}`), env), true, 'beside the session cookie');

  // Neither cookie stands in for the other: a device signature never opens a session.
  const soon = clock.now + 60 * 60 * 1000;
  assert.equal(await hasSession(carrying(`${SESSION}=${soon}.${nonce}.${await hmac(SECRET, `studio-device|${soon}.${nonce}`)}`), env), false);
  assert.equal(await hasSession(carrying(`${SESSION}=${soon}.${nonce}.${await hmac(SECRET, `${soon}.${nonce}`)}`), env), true, 'the same payload signed as a session');

  // Through the login: once strangers spend the owner's /16, only the real device cookie gets past.
  assert.deepEqual(await strangers(env, ownersSixteen()), Array(40).fill('401 bad-pin'));
  for (const [label, cookie] of untrusted) {
    assert.equal(await outcome(await send(env, OWNER, DASH_PIN, cookie)), '429 rate-limited', label);
  }
  assert.equal(await outcome(await send(env, OWNER, DASH_PIN, device)), '200');
});

test('a trusted browser still has eight PIN guesses per address and spends no network budget', async (t) => {
  const { clock, env } = setup(t);
  const [, device] = await signIn(env, clock, OWNER);
  const guesses = [];
  for (let i = 0; i < 9; i += 1) guesses.push(await outcome(await send(env, OWNER, '000000', device)));
  assert.deepEqual(guesses, [...Array(8).fill('401 bad-pin'), '429 rate-limited']);
  assert.equal(await outcome(await send(env, OWNER, DASH_PIN, device)), '429 rate-limited', 'even the right PIN, from that address');
  assert.equal(await outcome(await verify(env, OWNER, await totp(clock.now), device)), '429 rate-limited');
  // The same browser from another address has eight of its own.
  assert.equal(await outcome(await send(env, '198.51.100.8', DASH_PIN, device)), '200');
  // Its guesses spent nothing of the networks: strangers in the owner's /24 still have all sixteen.
  assert.deepEqual(await strangers(env, range(17, (i) => `198.51.100.${100 + i}`)), [...Array(16).fill('401 bad-pin'), '429 rate-limited']);

  // The authenticator code keeps its own budget too: eight wrong codes per address.
  const wrongCode = (await totp(clock.now)) === '000000' ? '111111' : '000000';
  const codes = [];
  for (let i = 0; i < 9; i += 1) codes.push(await outcome(await verify(env, '198.51.100.9', wrongCode, device)));
  assert.deepEqual(codes, [...Array(8).fill('401 wrong-code'), '429 rate-limited']);

  // For IPv6 the address is the /64: eight guesses across all of it.
  const sixtyFour = [];
  for (let i = 1; i <= 9; i += 1) sixtyFour.push(await outcome(await send(env, `2001:db8:7:1::${i.toString(16)}`, '000000', device)));
  assert.deepEqual(sixtyFour, [...Array(8).fill('401 bad-pin'), '429 rate-limited']);
});

test('logging out ends the session and leaves the device cookie alone', async (t) => {
  const { clock, env } = setup(t);
  const [session, device] = await signIn(env, clock, OWNER);
  const loggedOut = await post(env, OWNER, { action: 'logout' }, `${session}; ${device}`);
  assert.equal(await outcome(loggedOut), '200');
  assert.deepEqual(loggedOut.headers.getSetCookie(), [CLEARED_SESSION], 'only the session cookie is cleared');
  assert.equal(await hasSession(carrying(session), env), false);
  assert.equal(await trustedDevice(carrying(device), env), true);

  // Strangers then spend the owner's /16: the browser that logged out still signs in, a fresh one cannot.
  assert.deepEqual(await strangers(env, ownersSixteen()), Array(40).fill('401 bad-pin'));
  assert.equal(await outcome(await send(env, OWNER, DASH_PIN)), '429 rate-limited');
  const [again] = await signIn(env, clock, OWNER, device);
  assert.equal(await hasSession(carrying(again), env), true);
});
