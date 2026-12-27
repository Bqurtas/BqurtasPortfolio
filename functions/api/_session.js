/* Shared security helpers for the private Studio APIs.
   SESSION_SECRET is deliberately independent from DASH_PIN, EDIT_TOKEN and
   STATS_TOKEN: knowing any of those values must never be enough to mint a
   browser session. */

const COOKIE = '__Host-bq_admin_session';
const TTL_MS = 2 * 60 * 60 * 1000;
const encoder = new TextEncoder();
const memoryRates = new Map();
const rateSchemaPromises = new WeakMap();
const ratePruneTimes = new WeakMap();
const editSchemaPromises = new WeakMap();
const revocationSchemaPromises = new WeakMap();

function bytesToBase64Url(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmacBytes(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

export async function keyedDigest(secret, message) {
  if (!secret) return '';
  return bytesToBase64Url(await hmacBytes(String(secret), String(message)));
}

/* Compare equal-size digests so supplied secrets never short-circuit at the
   first differing character. */
export async function secretEqual(supplied, expected) {
  if (typeof expected !== 'string' || expected.length === 0) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(supplied ?? ''))),
    crypto.subtle.digest('SHA-256', encoder.encode(expected))
  ]);
  const aa = new Uint8Array(a);
  const bb = new Uint8Array(b);
  let mismatch = aa.length ^ bb.length;
  for (let i = 0; i < aa.length; i += 1) mismatch |= aa[i] ^ bb[i];
  return mismatch === 0;
}

function signingSecret(env) {
  const value = String((env && env.SESSION_SECRET) || '');
  return encoder.encode(value).byteLength >= 32 ? value : '';
}

export function sessionConfigured(env) {
  return signingSecret(env).length > 0;
}

export async function issueSession(env) {
  const secret = signingSecret(env);
  if (!secret) return null;
  const expires = Date.now() + TTL_MS;
  const nonce = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(18)));
  const payload = `${expires}.${nonce}`;
  const signature = await keyedDigest(secret, payload);
  return `${COOKIE}=${payload}.${signature}; Path=/; Max-Age=${TTL_MS / 1000}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSession() {
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function cookieValue(request, name) {
  const cookies = request.headers.get('Cookie') || '';
  for (const entry of cookies.split(';')) {
    const item = entry.trim();
    if (item.startsWith(`${name}=`)) return item.slice(name.length + 1);
  }
  return '';
}

function constantTimeTextEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let mismatch = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return mismatch === 0;
}

async function verifiedSession(request, env) {
  const secret = signingSecret(env);
  if (!secret) return null;
  const parts = cookieValue(request, COOKIE).split('.');
  if (parts.length !== 3) return null;
  const [expiresText, nonce, signature] = parts;
  if (!/^\d{13}$/.test(expiresText) || !/^[A-Za-z0-9_-]{20,32}$/.test(nonce) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return null;
  const expires = Number(expiresText);
  const now = Date.now();
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + TTL_MS + 60_000) return null;
  const expected = await keyedDigest(secret, `${expiresText}.${nonce}`);
  if (!constantTimeTextEqual(signature, expected)) return null;
  return { id: await keyedDigest(secret, `session-revocation|${nonce}`), expires };
}

/* A browser that has finished a whole login here (PIN and authenticator code)
   keeps a signed device cookie for 180 days. It grants nothing by itself: it
   only lets that browser skip the network-wide PIN budgets, so a stranger on
   the owner's network or provider cannot lock him out of his own Studio
   (OWASP: device cookies against lockout). The per-address budget and both
   factors still apply. It is signed apart from the session cookie, so neither
   can stand in for the other. */
const DEVICE_COOKIE = '__Host-bq_admin_device';
const DEVICE_TTL_MS = 180 * 24 * 60 * 60 * 1000;

export async function issueDeviceCookie(env) {
  const secret = signingSecret(env);
  if (!secret) return null;
  const expires = Date.now() + DEVICE_TTL_MS;
  const nonce = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(18)));
  const payload = `${expires}.${nonce}`;
  const signature = await keyedDigest(secret, `studio-device|${payload}`);
  return `${DEVICE_COOKIE}=${payload}.${signature}; Path=/; Max-Age=${DEVICE_TTL_MS / 1000}; HttpOnly; Secure; SameSite=Strict`;
}

export async function trustedDevice(request, env) {
  const secret = signingSecret(env);
  if (!secret) return false;
  const parts = cookieValue(request, DEVICE_COOKIE).split('.');
  if (parts.length !== 3) return false;
  const [expiresText, nonce, signature] = parts;
  if (!/^\d{13}$/.test(expiresText) || !/^[A-Za-z0-9_-]{20,32}$/.test(nonce) || !/^[A-Za-z0-9_-]{43}$/.test(signature)) return false;
  const expires = Number(expiresText);
  const now = Date.now();
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + DEVICE_TTL_MS + 60_000) return false;
  return constantTimeTextEqual(signature, await keyedDigest(secret, `studio-device|${expiresText}.${nonce}`));
}

async function ensureRevocationStore(DB) {
  let schema = revocationSchemaPromises.get(DB);
  if (!schema) {
    schema = DB.prepare('CREATE TABLE IF NOT EXISTS studio_session_revocations (id TEXT PRIMARY KEY, expires INTEGER NOT NULL)').run();
    revocationSchemaPromises.set(DB, schema);
  }
  try { await schema; } catch (error) {
    revocationSchemaPromises.delete(DB);
    throw error;
  }
}

export async function hasSession(request, env) {
  const session = await verifiedSession(request, env);
  if (!session || !env || !env.DB) return false;
  try {
    await ensureRevocationStore(env.DB);
    // Direct D1 queries use the primary: never cache an allow decision that
    // could outlive a completed logout on another edge or browser tab.
    const revoked = await env.DB.prepare('SELECT expires FROM studio_session_revocations WHERE id=?').bind(session.id).first();
    return !revoked;
  } catch (error) {
    return false;
  }
}

/* Retain only a keyed identifier until the original cookie expires. Existing
   signed cookies keep working across deployment, but a copied cookie cannot
   be replayed after this revocation is acknowledged. */
export async function revokeSession(request, env) {
  const session = await verifiedSession(request, env);
  if (!session) return true;
  if (!env || !env.DB) return false;
  try {
    await ensureRevocationStore(env.DB);
    await env.DB.prepare('INSERT INTO studio_session_revocations (id,expires) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET expires=MAX(studio_session_revocations.expires,excluded.expires)')
      .bind(session.id, session.expires).run();
    // Cleanup is best effort; a failure must not undo a successful revocation.
    try { await env.DB.prepare('DELETE FROM studio_session_revocations WHERE expires<=?').bind(Date.now()).run(); } catch (error) {}
    return true;
  } catch (error) {
    return false;
  }
}

async function ensureEditTokenStore(DB) {
  let schema = editSchemaPromises.get(DB);
  if (!schema) {
    schema = DB.prepare('CREATE TABLE IF NOT EXISTS studio_auth (k TEXT PRIMARY KEY, digest TEXT NOT NULL, updated INTEGER NOT NULL)').run();
    editSchemaPromises.set(DB, schema);
  }
  try { await schema; } catch (error) {
    editSchemaPromises.delete(DB);
    throw error;
  }
}

/* EDIT_TOKEN bootstraps the browser-facing Studio credential. The Settings UI
   may later rotate it without putting the replacement in plaintext in D1.
   Once a rotated digest exists, the bootstrap token is no longer accepted. */
/* 'ok', 'wrong', or 'unavailable' when the credential store could not be
   read: a store failure is not a wrong password and must not spend guesses. */
async function editTokenCheck(request, env) {
  const bootstrap = String((env && env.EDIT_TOKEN) || '');
  const supplied = request.headers.get('x-edit-token') || '';
  if (!sessionConfigured(env) || !bootstrap || !supplied || !env || !env.DB) return 'wrong';
  try {
    await ensureEditTokenStore(env.DB);
    const row = await env.DB.prepare("SELECT digest FROM studio_auth WHERE k='edit-token'").first();
    if (row && row.digest) {
      const digest = await keyedDigest(signingSecret(env), `studio-edit-token|${supplied}`);
      return constantTimeTextEqual(digest, String(row.digest)) ? 'ok' : 'wrong';
    }
  } catch (error) {
    return 'unavailable';
  }
  return (await secretEqual(supplied, bootstrap)) ? 'ok' : 'wrong';
}

export async function hasEditToken(request, env) {
  return (await editTokenCheck(request, env)) === 'ok';
}

/* Call only after verifying the signed session. Reserve an attempt before
   reading the editor credential so concurrent guesses share one durable
   budget across every private API. Successful credentials clear this budget;
   publication and assistant usage retain their separate limits. D1 is used
   directly because a Rate Limiting binding cannot clear successful attempts. */
export async function editorAuthorization(request, env) {
  if (!request.headers.get('x-edit-token')) return json({ ok: false, error: 'unauthorized' }, 401);
  const key = await rateKey(request, env, 'editor-auth');
  const slot = await takeRateLimit({ DB: env && env.DB }, key, {
    limit: 8,
    windowMs: 15 * 60 * 1000,
    durable: true
  });
  if (slot.unavailable) return json({ ok: false, error: 'rate-limit-unavailable' }, 503);
  if (!slot.ok) return json({ ok: false, error: 'rate-limited', retryAfter: slot.retryAfter }, 429, { 'Retry-After': String(slot.retryAfter) });
  const attempt = await takeSessionAttempt(request, env, 'editor-auth');
  if (attempt.response) return attempt.response;
  const check = await editTokenCheck(request, env);
  if (check === 'unavailable') {
    /* Not a guess: both units go back, the browser keeps its password and retries. */
    await returnRateUnit(env, key);
    await returnRateUnit(env, attempt.key);
    return json({ ok: false, error: 'editor-unavailable' }, 503);
  }
  if (check !== 'ok') return json({ ok: false, error: 'unauthorized' }, 401);
  await clearRateLimit(env, key);
  await clearRateLimit(env, attempt.key);
  return null;
}

export async function rotateEditToken(env, replacement) {
  if (!env || !env.DB || !sessionConfigured(env)) return false;
  const token = String(replacement || '');
  // The editor password is the last factor behind a session: never a short guessable word.
  if (token.length < 12 || token.length > 256) return false;
  try {
    await ensureEditTokenStore(env.DB);
    const digest = await keyedDigest(signingSecret(env), `studio-edit-token|${token}`);
    await env.DB.prepare(
      "INSERT INTO studio_auth (k,digest,updated) VALUES ('edit-token',?,?) ON CONFLICT(k) DO UPDATE SET digest=excluded.digest,updated=excluded.updated"
    ).bind(digest, Date.now()).run();
    return true;
  } catch (error) {
    return false;
  }
}

export function noStoreHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Cloudflare-CDN-Cache-Control': 'no-store',
    Pragma: 'no-cache',
    Expires: '0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    /* Data, not a page: another site may not load it as a resource, and if a
       browser were ever made to render it, it runs nothing and frames nothing. */
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
    /* Google reads the addresses in our scripts and had crawled /api/2fa. */
    'X-Robots-Tag': 'noindex',
    ...extra
  };
}

export function json(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: noStoreHeaders(extraHeaders)
  });
}

export function noContent(status = 204, extraHeaders = {}) {
  const headers = noStoreHeaders(extraHeaders);
  delete headers['Content-Type'];
  return new Response(null, { status, headers });
}

/* Browser mutations must originate from the same site. Origin is preferred;
   Fetch Metadata and Referer cover same-origin GETs and older WebKit clients. */
export function isSameOrigin(request) {
  let expected;
  try { expected = new URL(request.url).origin; } catch (error) { return false; }
  const origin = request.headers.get('Origin');
  if (origin) {
    try { return new URL(origin).origin === expected; } catch (error) { return false; }
  }
  const fetchSite = (request.headers.get('Sec-Fetch-Site') || '').toLowerCase();
  if (fetchSite === 'same-origin' || fetchSite === 'none') return true;
  const referer = request.headers.get('Referer');
  if (referer) {
    try { return new URL(referer).origin === expected; } catch (error) { return false; }
  }
  return false;
}

export class RequestInputError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/* Enforce the limit while reading, including chunked requests with no length
   header. Reading the entire body first lets a tiny JSON endpoint exhaust the
   worker's memory before its payload-too-large check can run. */
export async function readRequestBytes(request, maxBytes = 16_384) {
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new RequestInputError('payload-too-large', 413);
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new RequestInputError('payload-too-large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJson(request, maxBytes = 16_384) {
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!/^application\/json(?:\s*;|$)/.test(contentType)) throw new RequestInputError('unsupported-media-type', 415);
  const bytes = await readRequestBytes(request, maxBytes);
  try {
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('shape');
    return parsed;
  } catch (error) {
    throw new RequestInputError('bad-json', 400);
  }
}

export function inputErrorResponse(error) {
  if (error instanceof RequestInputError) return json({ ok: false, error: error.code }, error.status);
  return json({ ok: false, error: 'bad-request' }, 400);
}

export function clientAddress(request) {
  return String(request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || '')
    .split(',')[0].trim().slice(0, 64);
}

/* The address a rate limit counts. An IPv4 address is one client. An IPv6
   client normally holds a whole /64 (one home, one phone, one server), and
   anyone can rotate through its 2^64 addresses, so every limit counts the /64:
   otherwise each new address would bring a fresh budget of PIN, code and
   password guesses. Visitor identity in analytics keeps using clientAddress. */
/* The first `count` groups of a lower-case IPv6 address, without leading
   zeros, or null when they cannot be read. */
function ipv6Prefix(bare, count) {
  /* A dotted IPv4 tail (as in ::ffff:192.0.2.1) stands for the last two groups. */
  const dotted = /^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(bare);
  if (dotted) {
    const octets = dotted.slice(2).map(Number);
    if (octets.some((octet) => octet > 255)) return null;
    bare = `${dotted[1]}${(octets[0] * 256 + octets[1]).toString(16)}:${(octets[2] * 256 + octets[3]).toString(16)}`;
  }
  const halves = bare.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? Array(Math.max(0, 8 - head.length - tail.length)).fill('0') : [];
  const groups = [...head, ...fill, ...tail].slice(0, count);
  if (groups.length < count || !groups.every((group) => /^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.map((group) => group.replace(/^0+(?=.)/, ''));
}

export function rateAddress(request) {
  const ip = clientAddress(request);
  if (!ip.includes(':')) return ip;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) return mapped[1];
  const bare = ip.split('%')[0].toLowerCase();
  const groups = ipv6Prefix(bare, 4);
  return groups ? `${groups.join(':')}::/64` : bare;
}

/* A wider network than rateAddress counts, for budgets that one party could
   otherwise multiply: one free IPv6 /48 holds 65,536 /64s, one provider /32
   holds 65,536 /48s. v6 is a prefix of 16, 32 or 48 bits and v4 one of 8, 16,
   24 or 32 bits; 0 leaves that family out. '' when the address cannot be read
   or its family is left out, so the caller skips that budget. */
export function rateNetwork(request, { v6 = 48, v4 = 24 } = {}) {
  const ip = clientAddress(request);
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  const ipv4 = mapped ? mapped[1] : (ip.includes(':') ? '' : ip);
  if (ipv4) {
    const octets = ipv4.split('.');
    if (!v4 || octets.length !== 4 || !octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)) return '';
    const keep = Math.max(1, Math.min(4, Math.round(v4 / 8)));
    return `${octets.slice(0, keep).map(Number).join('.')}/${keep * 8}`;
  }
  if (!ip.includes(':') || !v6) return '';
  const count = Math.max(1, Math.min(3, Math.round(v6 / 16)));
  const groups = ipv6Prefix(ip.split('%')[0].toLowerCase(), count);
  return groups ? `${groups.join(':')}::/${count * 16}` : '';
}

export async function rateKey(request, env, scope, secretOverride) {
  const secret = String(secretOverride || signingSecret(env));
  if (!secret) return '';
  const ip = rateAddress(request);
  const fallback = String(request.headers.get('User-Agent') || 'unknown').slice(0, 256);
  /* Do not mix UA into an available IP key: an attacker must not be able to
     reset a PIN limit simply by rotating User-Agent strings. */
  return keyedDigest(secret, `${scope}|${ip || `ua:${fallback}`}`);
}

/* rateKey for the network around the address (see rateNetwork). '' when no
   network can be read: callers skip that budget rather than fail. Its input
   starts with "net|", which no rateKey input can, so no address (not even a
   forged header off Cloudflare) shares a counter with a network. */
export async function networkRateKey(request, env, scope, prefixes) {
  const secret = signingSecret(env);
  const network = rateNetwork(request, prefixes);
  if (!secret || !network) return '';
  return keyedDigest(secret, `net|${scope}|${network}`);
}

/* How many wrong editor or analytics passwords one signed session may send
   between correct ones, from any number of networks. */
const SESSION_GUESS_LIMIT = { limit: 10, windowMs: TTL_MS, durable: true };

/* Reserves one password attempt against the signed session itself, after the
   per-address budget, so a copied cookie used from many networks gets ten
   wrong tries between the owner's correct ones. When they are used up, the
   session is signed out (revoked) and the answer is 'session-required': a
   copied cookie dies, and the owner's Studio shows its sign-in, where PIN and
   code open a fresh session. Returns { key } to clear after a correct
   password, or { response } to send instead. */
export async function takeSessionAttempt(request, env, scope) {
  const session = await verifiedSession(request, env);
  if (!session) return { response: json({ ok: false, error: 'session-required' }, 401) };
  const key = await keyedDigest(signingSecret(env), `${scope}|session:${session.id}`);
  const slot = await takeRateLimit({ DB: env && env.DB }, key, SESSION_GUESS_LIMIT);
  if (slot.unavailable) return { response: json({ ok: false, error: 'rate-limit-unavailable' }, 503) };
  if (!slot.ok) {
    await revokeSession(request, env);
    return { response: json({ ok: false, error: 'session-required' }, 401, { 'Set-Cookie': clearSession() }) };
  }
  return { key };
}

function memoryRate(key, now, limit, windowMs) {
  if (memoryRates.size > 2_000) {
    for (const [entry, value] of memoryRates) if (value.reset <= now) memoryRates.delete(entry);
  }
  const current = memoryRates.get(key);
  if (!current || current.reset <= now) {
    memoryRates.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, retryAfter: 0, durable: false };
  }
  if (current.count >= limit) return { ok: false, retryAfter: Math.max(1, Math.ceil((current.reset - now) / 1000)), durable: false };
  current.count += 1;
  return { ok: true, retryAfter: 0, durable: false };
}

/* Uses a Cloudflare Rate Limiting binding when supplied, otherwise an atomic
   D1 upsert. In-memory limiting is intentionally only an opt-in fallback for
   low-risk reads; costly/writable endpoints request durable enforcement. */
export async function takeRateLimit(env, key, { limit, windowMs, durable = true }) {
  const now = Date.now();
  if (!key) return { ok: false, unavailable: true, retryAfter: 0 };

  if (env && env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
    try {
      const result = await env.RATE_LIMITER.limit({ key });
      return { ok: !!(result && result.success === true), retryAfter: 60, durable: true };
    } catch (error) {
      if (durable && !(env && env.DB)) return { ok: false, unavailable: true, retryAfter: 0 };
    }
  }

  if (env && env.DB) {
    try {
      let schema = rateSchemaPromises.get(env.DB);
      if (!schema) {
        schema = env.DB.prepare('CREATE TABLE IF NOT EXISTS api_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset INTEGER NOT NULL)').run();
        rateSchemaPromises.set(env.DB, schema);
      }
      try { await schema; } catch (error) {
        rateSchemaPromises.delete(env.DB);
        throw error;
      }
      const lastPrune = ratePruneTimes.get(env.DB) || 0;
      if (now - lastPrune > 10 * 60 * 1000) {
        await env.DB.prepare('DELETE FROM api_rate WHERE reset <= ?').bind(now).run();
        ratePruneTimes.set(env.DB, now);
      }
      const result = await env.DB.prepare(`
        INSERT INTO api_rate (k,n,reset) VALUES (?,1,?)
        ON CONFLICT(k) DO UPDATE SET
          n=CASE WHEN api_rate.reset <= ? THEN 1 ELSE api_rate.n+1 END,
          reset=CASE WHEN api_rate.reset <= ? THEN excluded.reset ELSE api_rate.reset END
        WHERE api_rate.reset <= ? OR api_rate.n < ?
      `).bind(key, now + windowMs, now, now, now, limit).run();
      const changes = Number((result.meta && result.meta.changes) ?? result.changes ?? 0);
      if (changes > 0) return { ok: true, retryAfter: 0, durable: true };
      const row = await env.DB.prepare('SELECT reset FROM api_rate WHERE k=?').bind(key).first();
      return { ok: false, retryAfter: Math.max(1, Math.ceil((((row && row.reset) || now + windowMs) - now) / 1000)), durable: true };
    } catch (error) {
      if (durable) return { ok: false, unavailable: true, retryAfter: 0 };
    }
  }

  if (durable) return { ok: false, unavailable: true, retryAfter: 0 };
  return memoryRate(key, now, limit, windowMs);
}

/* One budget shared by every visitor of an anonymous, costly endpoint (the
   AI chat, the forms, the analytics beacon), counted in D1 alone. Per-address
   limits stop one client; this caps what many addresses together can spend
   or write in a day. Once spent it writes nothing more until the day is over. */
export async function takeDailyBudget(env, scope, limit) {
  return takeRateLimit({ DB: env && env.DB }, `budget:${scope}`, {
    limit,
    windowMs: 24 * 60 * 60 * 1000,
    durable: true
  });
}

export async function clearRateLimit(env, key) {
  memoryRates.delete(key);
  if (!env || !env.DB || !key) return;
  try { await env.DB.prepare('DELETE FROM api_rate WHERE k=?').bind(key).run(); } catch (error) { /* expiry still clears it */ }
}

/* Gives back one unit that takeRateLimit took in D1, when a later check found
   the request should not count after all: a correct PIN is not a guess, and a
   write the shared allowance refused was never stored. Best effort. */
export async function returnRateUnit(env, key) {
  if (!env || !env.DB || !key) return;
  try { await env.DB.prepare('UPDATE api_rate SET n=n-1 WHERE k=? AND n>0').bind(key).run(); } catch (error) { /* expiry still clears it */ }
}
