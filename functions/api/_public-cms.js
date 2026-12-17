import { inputErrorResponse, isSameOrigin, json, networkRateKey, rateKey, readJson, returnRateUnit, takeDailyBudget, takeRateLimit } from './_session.js';
/* What all visitors together may write in a day, far above real use: a flood
   from many addresses stops here instead of filling the inbox and D1. */
export const PUBLIC_DAILY = { contact: 100, subscribe: 200, 'engagement-write': 300 };
/* What one address may store in a day. Without it, one address could spend the
   whole shared allowance above and close the form for everyone else. */
export const PUBLIC_DAILY_PER_ADDRESS = { contact: 10, subscribe: 10, 'engagement-write': 40 };
/* What one IPv6 /48 may store in a day, across all its /64s: one free /48
   holds 65,536 /64 "addresses", so a single party could otherwise spend the
   shared allowance alone. Three addresses' worth, for a home or office with
   several networks. An IPv4 address is already counted on its own. */
export const PUBLIC_DAILY_PER_NETWORK = { contact: 30, subscribe: 30, 'engagement-write': 120 };
const DAY_MS = 24 * 60 * 60 * 1000;

/* The cheap checks every public write passes first: same origin, the hourly
   allowance of the address, and a readable JSON body. The daily allowances are
   spent later, by spendPublicDaily, and only for a request that is valid and
   about to be stored: rejected spam (a filled honeypot, a broken address, an
   invalid comment) must not use up the day for genuine visitors. */
export async function publicMutation(request, env, scope, limit, maximum = 16 * 1024) {
  if (!env.DB) return { response: json({ ok: false, error: 'content-unavailable' }, 503) };
  if (!isSameOrigin(request)) return { response: json({ ok: false, error: 'forbidden-origin' }, 403) };
  const slot = await takeRateLimit(env, await rateKey(request, env, scope), { limit, windowMs: 3600000, durable: true });
  if (slot.unavailable) return { response: json({ ok: false, error: 'rate-limit-unavailable' }, 503) };
  if (!slot.ok) return { response: json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(slot.retryAfter) }) };
  try { return { body: await readJson(request, Math.min(64 * 1024, maximum)) }; }
  catch (error) { return { response: inputErrorResponse(error) }; }
}

/* Spends one valid write from the address's own daily share, its network's
   share and then the shared daily allowance. Returns null when the write may
   go ahead, otherwise the response to send. When a later share refuses, the
   units already taken go back: a write that was never stored is not held
   against the visitor, who can then retry tomorrow with a full share. All
   counters live in D1, like the budgets they cap. */
export async function spendPublicDaily(request, env, scope) {
  const limited = (result) => (result.unavailable
    ? json({ ok: false, error: 'rate-limit-unavailable' }, 503)
    : json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(result.retryAfter) }));
  const taken = [];
  const refuse = async (result) => {
    for (const key of taken) await returnRateUnit(env, key);
    return limited(result);
  };
  if (PUBLIC_DAILY_PER_ADDRESS[scope]) {
    const key = await rateKey(request, env, `${scope}-day`);
    const mine = await takeRateLimit({ DB: env.DB }, key, { limit: PUBLIC_DAILY_PER_ADDRESS[scope], windowMs: DAY_MS, durable: true });
    if (!mine.ok) return limited(mine);
    taken.push(key);
  }
  if (PUBLIC_DAILY_PER_NETWORK[scope]) {
    const key = await networkRateKey(request, env, `${scope}-day`, { v6: 48, v4: 0 });
    if (key) {
      const network = await takeRateLimit({ DB: env.DB }, key, { limit: PUBLIC_DAILY_PER_NETWORK[scope], windowMs: DAY_MS, durable: true });
      if (!network.ok) return refuse(network);
      taken.push(key);
    }
  }
  if (PUBLIC_DAILY[scope]) {
    const day = await takeDailyBudget(env, scope, PUBLIC_DAILY[scope]);
    if (!day.ok) return refuse(day);
  }
  return null;
}
