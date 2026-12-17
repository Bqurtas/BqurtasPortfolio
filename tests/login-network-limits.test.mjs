import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { networkRateKey, rateAddress, rateKey, rateNetwork, returnRateUnit, takeRateLimit } from '../functions/api/_session.js';
import { onRequestPost as twoFactor } from '../functions/api/2fa.js';

const ORIGIN = 'https://bqurtas.com';
const SECRET = 'test-only-login-network-session-secret-over-32-bytes';
const DASH_PIN = '918273645';
const TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
const PROVIDER = { v6: 32, v4: 16 };

const headersFor = (ip) => (ip ? { 'CF-Connecting-IP': ip } : {});
const address = (ip) => rateAddress(new Request(ORIGIN, { headers: headersFor(ip) }));
const network = (ip, prefixes) => rateNetwork(new Request(ORIGIN, { headers: headersFor(ip) }), prefixes);

/* The real prepared SQL against SQLite, which also underlies D1. rows() counts
   the budgets that exist, to see which ones a request touched. */
function store() {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE api_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL)');
  return {
    rows() { return Number(database.prepare('SELECT COUNT(*) AS c FROM api_rate').get().c); },
    close() { database.close(); },
    prepare(sql) {
      const statement = database.prepare(sql);
      let bindings = [];
      return {
        bind(...values) { bindings = values; return this; },
        async first() { return statement.get(...bindings) || null; },
        async run() { return { meta: { changes: Number(statement.run(...bindings).changes) } }; }
      };
    }
  };
}

function setup(t) {
  const DB = store();
  t.after(() => DB.close());
  return { DB, env: { SESSION_SECRET: SECRET, DASH_PIN, TOTP_SECRET, DB } };
}

/* The first login step. An empty ip sends no address header at all. */
const login = (env, ip, pin) => twoFactor({
  env,
  request: new Request(`${ORIGIN}/api/2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headersFor(ip) },
    body: JSON.stringify({ action: 'send', pin })
  })
});

/* The second login step: the PIN again, with the authenticator code. */
const verify = (env, ip, code) => twoFactor({
  env,
  request: new Request(`${ORIGIN}/api/2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headersFor(ip) },
    body: JSON.stringify({ action: 'verify', pin: DASH_PIN, id: 'totp', code })
  })
});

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

/* One wrong PIN from each address, in order. */
async function guesses(env, addresses) {
  const statuses = [];
  for (const ip of addresses) statuses.push((await login(env, ip, '000000')).status);
  return statuses;
}

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i));

test('rateNetwork reads the IPv6 /48 and /32 around an address', () => {
  // "::" compression, leading zeros and upper case all name the same network.
  assert.equal(network('2001:db8:1:2::1'), '2001:db8:1::/48');
  assert.equal(network('2001:0DB8:0001:0002:FFFF:FFFF:FFFF:FFFE'), '2001:db8:1::/48');
  assert.equal(network('2001:db8:1:ffff::9'), network('2001:db8:1:2::1'));
  assert.equal(network('2001:db8::7'), '2001:db8:0::/48');
  assert.equal(network('2001:db8::'), network('2001:db8:0:0:9::1'));
  assert.equal(network('2001::1'), '2001:0:0::/48');
  assert.notEqual(network('2001:db8:1::1'), network('2001:db8:2::1'));
  // The provider /32 holds many /48s.
  assert.equal(network('2001:db8:1:2::1', PROVIDER), '2001:db8::/32');
  assert.equal(network('2001:DB8:2::1', PROVIDER), network('2001:db8:1::1', PROVIDER));
  assert.equal(network('2001:db8::', PROVIDER), '2001:db8::/32');
  assert.notEqual(network('3fff:1::1', PROVIDER), network('2001:db8::1', PROVIDER));
  assert.equal(network('2001:db8:1:2::1', { v6: 16 }), '2001::/16');
  // A zone index is not part of the address.
  assert.equal(network('fe80::1%eth0'), 'fe80:0:0::/48');
  assert.equal(network('FE80::1%ETH0', PROVIDER), 'fe80:0::/32');
});

test('rateNetwork reads IPv4 /16, /24 and /32, and counts ::ffff-mapped IPv4 as IPv4', () => {
  assert.equal(network('198.51.100.7'), '198.51.100/24');
  assert.equal(network('198.51.100.7', PROVIDER), '198.51/16');
  assert.equal(network('198.51.100.7', { v4: 32 }), '198.51.100.7/32');
  assert.equal(network('198.51.100.7', { v4: 8 }), '198/8');
  assert.equal(network('198.51.100.7'), network('198.51.100.250'));
  assert.notEqual(network('198.51.100.7'), network('198.51.101.7'));
  assert.equal(network('198.51.100.7', PROVIDER), network('198.51.101.7', PROVIDER));
  for (const mapped of ['::ffff:198.51.100.7', '::FFFF:198.51.100.7']) {
    assert.equal(network(mapped), '198.51.100/24');
    assert.equal(network(mapped, PROVIDER), '198.51/16');
    assert.equal(network(mapped, { v4: 32 }), '198.51.100.7/32');
  }
});

test('rateNetwork gives an empty key for a left-out family or an unreadable address', () => {
  // 0 leaves a family out: the caller then skips that budget.
  assert.equal(network('198.51.100.7', { v6: 48, v4: 0 }), '');
  assert.equal(network('::ffff:198.51.100.7', { v6: 48, v4: 0 }), '');
  assert.equal(network('2001:db8:1:2::1', { v6: 0, v4: 24 }), '');
  assert.equal(network('198.51.100.7', { v6: 0, v4: 24 }), '198.51.100/24');
  assert.equal(network('2001:db8:1:2::1', { v6: 48, v4: 0 }), '2001:db8:1::/48');
  for (const bad of ['', 'unknown', '256.1.1.1', '1.2.3', '1.2.3.4.5', '1.2.3.4:8080', '::ffff:999.1.1.1', 'gggg::1', '2001:db8:::1:::2']) {
    assert.equal(network(bad), '', JSON.stringify(bad));
    assert.equal(network(bad, PROVIDER), '', JSON.stringify(bad));
  }
});

test('rateAddress keeps its earlier answers now that it shares the IPv6 reader', () => {
  assert.equal(address('2001:DB8:1:2::1'), '2001:db8:1:2::/64');
  assert.equal(address('fe80::1%eth0'), 'fe80:0:0:0::/64');
  assert.equal(address('FE80::1%ETH0'), 'fe80:0:0:0::/64');
  assert.equal(address('2001::1'), '2001:0:0:0::/64');
  assert.equal(address('::'), '0:0:0:0::/64');
  assert.equal(address('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
  // An address it cannot read is still counted as written, never dropped.
  assert.equal(address('gggg::1'), 'gggg::1');
  assert.equal(address('2001:db8:::1:::2'), '2001:db8:::1:::2');
  assert.equal(address('unknown'), 'unknown');
  assert.equal(address('::FFFF:198.51.100.7'), '198.51.100.7');
});

test('a dotted IPv4 tail stands for the last two groups of an IPv6 address', () => {
  assert.equal(network('1::2:3:4:5:1.2.3.4'), '1:0:2::/48');
  assert.equal(address('1::2:3:4:5:1.2.3.4'), '1:0:2:3::/64');
  assert.equal(network('1::2:3:4:5:1.2.3.4', PROVIDER), '1:0::/32');
  // The same networks as the address written in hex.
  for (const [dotted, hex] of [
    ['1::2:3:4:5:1.2.3.4', '1::2:3:4:5:102:304'],
    ['2001:db8:1:2:3:4:198.51.100.7', '2001:db8:1:2:3:4:c633:6407'],
    ['2001:db8:9::198.51.100.7', '2001:db8:9::c633:6407'],
    ['FE80::1:2:3:1.2.3.4%ETH0', 'fe80::1:2:3:102:304']
  ]) {
    assert.equal(address(dotted), address(hex), dotted);
    assert.equal(network(dotted), network(hex), dotted);
    assert.equal(network(dotted, PROVIDER), network(hex, PROVIDER), dotted);
  }
  assert.equal(address('2001:db8:9::198.51.100.7'), '2001:db8:9:0::/64');
  assert.equal(address('FE80::1:2:3:1.2.3.4%ETH0'), 'fe80:0:0:1::/64');
  // ::ffff:a.b.c.d is still one IPv4 address.
  assert.equal(address('::ffff:198.51.100.7'), '198.51.100.7');
  assert.equal(network('::ffff:198.51.100.7'), '198.51.100/24');
  // A tail that is not an IPv4 address is not read: no network, and the address counted as written.
  assert.equal(network('1::2:3:4:5:1.2.3.256'), '');
  assert.equal(network('1::2:3:4:5:1.2.3.256', PROVIDER), '');
  assert.equal(address('1::2:3:4:5:1.2.3.256'), '1::2:3:4:5:1.2.3.256');
});

/* An address and a network are counted apart even under the same scope: off
   Cloudflare X-Forwarded-For can be anything, and an address that spelt a
   network's own key would share its counter. */
test('no address, not even a forged header, shares a counter with a network', async () => {
  const env = { SESSION_SECRET: SECRET };
  const from = (headers) => new Request(ORIGIN, { headers });
  const hmac = async (message) => {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return Buffer.from(await crypto.subtle.sign('HMAC', key, encoder.encode(message))).toString('base64url');
  };
  for (const inside of ['2001:db8::7', '198.51.100.7']) {
    for (const prefixes of [{ v6: 48, v4: 24 }, PROVIDER]) {
      const real = from({ 'CF-Connecting-IP': inside });
      const net = rateNetwork(real, prefixes);
      for (const scope of ['twofa-pin-site', 'twofa-pin-provider', 'contact-day', 'engagement-write-day']) {
        const networkKey = await networkRateKey(real, env, scope, prefixes);
        assert.equal(networkKey, await hmac(`net|${scope}|${net}`), `${scope} ${net}`);
        for (const forged of [`net:${net}`, 'net:2001:db8::/48', net, `net|${net}`, `net|${scope}|${net}`, `${scope}|${net}`]) {
          const request = from({ 'X-Forwarded-For': forged });
          assert.equal(await rateKey(request, env, scope), await hmac(`${scope}|${rateAddress(request)}`));
          assert.notEqual(await rateKey(request, env, scope), networkKey, `${scope}: ${forged}`);
        }
      }
    }
  }
  assert.equal(await networkRateKey(from({ 'X-Forwarded-For': 'net:2001:db8::/48' }), env, 'contact-day', { v6: 48, v4: 0 }), '', 'a forged value names no network');
});

test('wrong PINs from twenty /64s of one /48 share its sixteen guesses', async (t) => {
  const { env } = setup(t);
  const statuses = await guesses(env, range(20, (i) => `2001:db8:7:${(i + 1).toString(16)}::1`));
  assert.deepEqual(statuses, [...Array(16).fill(401), ...Array(4).fill(429)]);
  const limited = await login(env, '2001:db8:7:abc::1', '000000');
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, 'rate-limited');
  const retry = Number(limited.headers.get('Retry-After'));
  assert.ok(retry > 0 && retry <= 15 * 60, `Retry-After ${retry}`);
  assert.match(limited.headers.get('Cache-Control'), /no-store/);
  // Once spent, even the right PIN is refused before it is compared: a 429 says nothing about the PIN.
  assert.equal((await login(env, '2001:db8:7:def::1', DASH_PIN)).status, 429);
  // Another /48 of the same provider keeps its own sixteen.
  assert.equal((await login(env, '2001:db8:8:1::1', '000000')).status, 401);
});

test('wrong PINs spread over several /48s of one /32 share its forty guesses', async (t) => {
  const { env } = setup(t);
  // Five /48s with ten fresh /64s each: no /48 or /64 reaches its own limit.
  const addresses = [];
  for (let site = 1; site <= 5; site += 1) {
    for (let i = 1; i <= 10; i += 1) addresses.push(`2001:db8:${site}:${i}::1`);
  }
  assert.deepEqual(await guesses(env, addresses), [...Array(40).fill(401), ...Array(10).fill(429)]);
  assert.equal((await login(env, '3fff:1:1:1::1', '000000')).status, 401, 'another provider is not affected');
});

test('parallel wrong PINs from one /48 cannot pass its sixteen guesses', async (t) => {
  const { env } = setup(t);
  const responses = await Promise.all(range(24, (i) => login(env, `2001:db8:9:${(i + 1).toString(16)}::1`, '000000')));
  assert.equal(responses.filter((response) => response.status === 401).length, 16);
  assert.equal(responses.filter((response) => response.status === 429).length, 8);
});

test('wrong PINs from twenty IPv4 addresses of one /24 share its sixteen guesses', async (t) => {
  const { env } = setup(t);
  assert.deepEqual(await guesses(env, range(20, (i) => `198.51.100.${i + 1}`)), [...Array(16).fill(401), ...Array(4).fill(429)]);
  assert.equal((await login(env, '::ffff:198.51.100.200', '000000')).status, 429, 'a mapped address is in the same /24');
  assert.equal((await login(env, '198.51.101.1', '000000')).status, 401, 'the next /24 keeps its own');
});

test('wrong PINs over several IPv4 /24s of one /16 share its forty guesses', async (t) => {
  const { env } = setup(t);
  const addresses = [];
  for (let block = 1; block <= 5; block += 1) {
    for (let i = 1; i <= 10; i += 1) addresses.push(`198.51.${block}.${i}`);
  }
  assert.deepEqual(await guesses(env, addresses), [...Array(40).fill(401), ...Array(10).fill(429)]);
  assert.equal((await login(env, '203.0.113.1', '000000')).status, 401, 'another /16 is not affected');
});

test('correct PINs never spend the network budgets', async (t) => {
  const { env } = setup(t);
  // More correct logins from one /48 than its /32 allows guesses.
  for (let i = 1; i <= 50; i += 1) {
    const response = await login(env, `2001:db8:7:${(i % 5) + 1}::${i.toString(16)}`, DASH_PIN);
    assert.equal(response.status, 200);
  }
  // Fresh /64s of the same /48 still have all sixteen guesses.
  const fresh = range(20, (i) => `2001:db8:7:${(i + 100).toString(16)}::1`);
  assert.deepEqual(await guesses(env, fresh), [...Array(16).fill(401), ...Array(4).fill(429)]);
});

test('a correct PIN gives back only its own unit, never the guesses before it', async (t) => {
  const { env } = setup(t);
  const from = (first, count) => range(count, (i) => `2001:db8:7:${(first + i).toString(16)}::1`);
  assert.deepEqual(await guesses(env, from(1, 10)), Array(10).fill(401));
  assert.equal((await login(env, '2001:db8:7:ff::1', DASH_PIN)).status, 200);
  assert.deepEqual(await guesses(env, from(11, 7)), [...Array(6).fill(401), 429]);
});

test('a request with no readable address skips the network budgets and keeps its own', async (t) => {
  const { env, DB } = setup(t);
  assert.equal((await login(env, '', DASH_PIN)).status, 200, 'the owner can still log in');
  assert.equal(DB.rows(), 0);
  assert.equal((await login(env, '', '000000')).status, 401);
  assert.equal(DB.rows(), 1, 'one budget keyed on the browser, and no network budget');
  const statuses = [];
  for (let i = 0; i < 8; i += 1) statuses.push((await login(env, '', '000000')).status);
  assert.deepEqual(statuses, [...Array(7).fill(401), 429]);
  // With a readable address the same guess also counts for its /16 and /24.
  assert.equal((await login(env, '198.51.100.7', '000000')).status, 401);
  assert.equal(DB.rows(), 4);
});

test('a Rate Limiting binding cannot replace the network budgets', async (t) => {
  const { env } = setup(t);
  let bindingCalls = 0;
  env.RATE_LIMITER = { limit: async () => { bindingCalls += 1; return { success: true }; } };
  assert.deepEqual(await guesses(env, range(20, (i) => `2001:db8:7:${(i + 1).toString(16)}::1`)), [...Array(16).fill(401), ...Array(4).fill(429)]);
  assert.equal(bindingCalls, 0, 'the login budgets live in D1 only');
});

test('full owner logins, PIN then PIN with code, never spend the network budgets', async (t) => {
  let now = Date.UTC(2026, 11, 17, 9, 0, 0);
  t.mock.method(Date, 'now', () => now);
  const { env } = setup(t);
  // Twelve logins from one /48 check the PIN twenty-four times: more than its sixteen guesses.
  for (let i = 1; i <= 12; i += 1) {
    const ip = `2001:db8:7:${i.toString(16)}::1`;
    assert.equal((await login(env, ip, DASH_PIN)).status, 200);
    const signedIn = await verify(env, ip, await totp(now));
    assert.equal(signedIn.status, 200);
    assert.match(signedIn.headers.get('Set-Cookie') || '', /^__Host-bq_admin_session=/);
    now += 31_000; // the next code, still inside the same fifteen minutes
  }
  assert.deepEqual(await guesses(env, range(20, (i) => `2001:db8:7:${(i + 100).toString(16)}::1`)), [...Array(16).fill(401), ...Array(4).fill(429)]);
});

test('returnRateUnit gives back one unit of its own budget and never goes below zero', async (t) => {
  const { DB } = setup(t);
  const env = { DB };
  const budget = { limit: 3, windowMs: 60_000, durable: true };
  const count = async (key) => {
    const row = await DB.prepare('SELECT n FROM api_rate WHERE k=?').bind(key).first();
    return row ? Number(row.n) : null;
  };
  for (let i = 0; i < 3; i += 1) assert.equal((await takeRateLimit(env, 'mine', budget)).ok, true);
  await takeRateLimit(env, 'other', budget);
  assert.equal((await takeRateLimit(env, 'mine', budget)).ok, false, 'full');
  // One unit back opens exactly one more attempt.
  await returnRateUnit(env, 'mine');
  assert.equal(await count('mine'), 2);
  assert.equal((await takeRateLimit(env, 'mine', budget)).ok, true);
  assert.equal((await takeRateLimit(env, 'mine', budget)).ok, false);
  assert.equal(await count('other'), 1, 'another budget is untouched');
  for (let i = 0; i < 5; i += 1) await returnRateUnit(env, 'mine');
  assert.equal(await count('mine'), 0, 'never below zero');
  await returnRateUnit(env, 'never-taken');
  assert.equal(await count('never-taken'), null, 'no row is made for a budget that was never taken');
  // No database, no key or a failing database: nothing happens and nothing throws.
  await returnRateUnit({}, 'mine');
  await returnRateUnit(env, '');
  await returnRateUnit({ DB: { prepare() { throw new Error('store-unavailable'); } } }, 'mine');
  assert.equal(await count('mine'), 0);
  // A budget given back to zero counts from one again.
  assert.equal((await takeRateLimit(env, 'mine', budget)).ok, true);
  assert.equal(await count('mine'), 1);
});
