import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { PUBLIC_DAILY, PUBLIC_DAILY_PER_ADDRESS, PUBLIC_DAILY_PER_NETWORK, spendPublicDaily } from '../functions/api/_public-cms.js';
import { networkRateKey, rateKey, takeDailyBudget } from '../functions/api/_session.js';

const ORIGIN = 'https://bqurtas.com';
const DAY = 24 * 60 * 60 * 1000;

/* The real prepared SQL against SQLite, which also underlies D1. */
function database(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  return {
    SESSION_SECRET: 'test-only-public-daily-session-secret-over-32-bytes',
    DB: {
      prepare(sql) {
        let bindings = [];
        return {
          bind(...values) { bindings = values; return this; },
          async first() { return sqlite.prepare(sql).get(...bindings) || null; },
          async all() { return { results: sqlite.prepare(sql).all(...bindings) }; },
          async run() { return { meta: { changes: Number(sqlite.prepare(sql).run(...bindings).changes) } }; }
        };
      }
    }
  };
}

const from = (ip) => new Request(`${ORIGIN}/api/contact`, { method: 'POST', headers: ip ? { 'CF-Connecting-IP': ip } : {} });
const spend = (env, ip, scope = 'contact') => spendPublicDaily(from(ip), env, scope);
/* The units D1 holds against a rate key, 0 when it holds none. */
const units = async (env, key) => Number((await env.DB.prepare('SELECT n FROM api_rate WHERE k=?').bind(key).first())?.n ?? 0);
/* The same, but null when no unit was ever taken under the key: 0 then means
   a unit was taken and given back. */
const taken = async (env, key) => (await env.DB.prepare('SELECT n FROM api_rate WHERE k=?').bind(key).first())?.n ?? null;
const addressKey = (env, ip, scope = 'contact') => rateKey(from(ip), env, `${scope}-day`);
const networkKey = (env, ip, scope = 'contact') => networkRateKey(from(ip), env, `${scope}-day`, { v6: 48, v4: 0 });
async function refused(response, label) {
  assert.equal(response?.status, 429, label);
  assert.deepEqual(await response.json(), { ok: false, error: 'rate-limited' }, label);
  assert.ok(Number(response.headers.get('Retry-After')) > 0, label);
}

test('when the shared allowance is spent, the address and network units go back', async (t) => {
  const env = database(t);
  const start = Date.UTC(2026, 11, 17, 9, 0, 0);
  let clock = start;
  t.mock.method(Date, 'now', () => clock);
  for (let i = 0; i < PUBLIC_DAILY.contact; i++) assert.equal((await takeDailyBudget(env, 'contact', PUBLIC_DAILY.contact)).ok, true);
  const ipv6 = '2001:db8:42:7::5';
  const ipv4 = '198.51.100.40';
  // More tries than one address may store in a day: the shared allowance refuses
  // each one, and none of them is held against the visitor or the network.
  for (let i = 0; i <= PUBLIC_DAILY_PER_ADDRESS.contact; i++) {
    await refused(await spend(env, ipv6), `IPv6 try ${i + 1}`);
    await refused(await spend(env, ipv4), `IPv4 try ${i + 1}`);
  }
  // Each try took a unit from the address and from the network, then gave it back.
  assert.equal(await taken(env, await addressKey(env, ipv6)), 0);
  assert.equal(await taken(env, await networkKey(env, ipv6)), 0);
  assert.equal(await taken(env, await addressKey(env, ipv4)), 0);
  assert.equal(await units(env, 'budget:contact'), PUBLIC_DAILY.contact);
  // The next day both visitors start with their whole share.
  clock = start + DAY;
  for (let i = 0; i < PUBLIC_DAILY_PER_ADDRESS.contact; i++) {
    assert.equal(await spend(env, ipv6), null, `IPv6 write ${i + 1}`);
    assert.equal(await spend(env, ipv4), null, `IPv4 write ${i + 1}`);
  }
  await refused(await spend(env, ipv6), 'IPv6 over its share');
  await refused(await spend(env, ipv4), 'IPv4 over its share');
});

test('IPv6 /64s of one /48 share the network allowance, and the refused write gives its address unit back', async (t) => {
  for (const scope of Object.keys(PUBLIC_DAILY_PER_NETWORK)) {
    const env = database(t);
    const perAddress = PUBLIC_DAILY_PER_ADDRESS[scope];
    const perNetwork = PUBLIC_DAILY_PER_NETWORK[scope];
    // The network allowance is larger than one address's and is reached before the shared one.
    assert.ok(perNetwork > perAddress && perNetwork < PUBLIC_DAILY[scope], scope);
    // Fill the /48 from as many /64s as it takes, each within its own share,
    // with a new address for every write: the /64 is what counts.
    for (let write = 0; write < perNetwork; write++) {
      const subnet = (Math.floor(write / perAddress) + 1).toString(16);
      const host = ((write % perAddress) + 1).toString(16);
      assert.equal(await spend(env, `2001:db8:77:${subnet}::${host}`, scope), null, `${scope} write ${write + 1}`);
    }
    const fresh = '2001:db8:77:ff::1';
    await refused(await spend(env, fresh, scope), `${scope}: a new /64 of the full /48`);
    assert.equal(await units(env, await addressKey(env, fresh, scope)), 0, `${scope}: the refused address keeps its share`);
    assert.equal(await units(env, await networkKey(env, fresh, scope)), perNetwork, scope);
    assert.equal(await units(env, `budget:${scope}`), perNetwork, `${scope}: the refused write took nothing of the shared allowance`);
    // Another /48 has an allowance of its own.
    assert.equal(await spend(env, '2001:db8:78:1::1', scope), null, scope);
  }
});

test('IPv4 addresses have no network allowance: each address is counted on its own', async (t) => {
  const env = database(t);
  const perAddress = PUBLIC_DAILY_PER_ADDRESS.contact;
  // Four addresses of one /24 store more than one IPv6 /48 may.
  const addresses = ['198.51.100.1', '198.51.100.2', '198.51.100.3', '198.51.100.4'];
  assert.ok(addresses.length * perAddress > PUBLIC_DAILY_PER_NETWORK.contact);
  for (const ip of addresses) {
    for (let i = 0; i < perAddress; i++) assert.equal(await spend(env, ip), null, `${ip} write ${i + 1}`);
  }
  // An IPv4 address written the IPv6 way, and a request with no readable address,
  // skip the network allowance too.
  const others = ['::ffff:198.51.100.5', ''];
  for (const ip of others) assert.equal(await spend(env, ip), null, ip || 'no address');
  // Only the addresses' own rows and the shared allowance were written.
  const expected = [...await Promise.all([...addresses, ...others].map((ip) => addressKey(env, ip))), 'budget:contact'].sort();
  const keys = (await env.DB.prepare('SELECT k FROM api_rate').all()).results.map((row) => row.k).sort();
  assert.deepEqual(keys, expected);
  assert.equal(await units(env, 'budget:contact'), addresses.length * perAddress + others.length);
  // Each address still stops at its own share.
  await refused(await spend(env, addresses[0]), 'IPv4 over its share');
});
