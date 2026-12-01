import { inputErrorResponse, isSameOrigin, json, rateKey, readJson, takeDailyBudget, takeRateLimit } from './_session.js';
/* What all visitors together may write in a day, far above real use: a flood
   from many addresses stops here instead of filling the inbox and D1. */
export const PUBLIC_DAILY = { contact: 100, subscribe: 200, 'engagement-write': 300 };
/* What one address may store in a day. Without it, one address could spend the
   whole shared allowance above and close the form for everyone else. */
export const PUBLIC_DAILY_PER_ADDRESS = { contact: 10, subscribe: 10, 'engagement-write': 40 };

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

/* Spends one valid write from the address's own daily share and then from the
   shared daily allowance. Returns null when the write may go ahead, otherwise
   the response to send. Both counters live in D1, like the budgets they cap. */
export async function spendPublicDaily(request, env, scope) {
  const limited = (result) => (result.unavailable
    ? json({ ok: false, error: 'rate-limit-unavailable' }, 503)
    : json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(result.retryAfter) }));
  if (PUBLIC_DAILY_PER_ADDRESS[scope]) {
    const mine = await takeRateLimit({ DB: env.DB }, await rateKey(request, env, `${scope}-day`), {
      limit: PUBLIC_DAILY_PER_ADDRESS[scope], windowMs: 24 * 60 * 60 * 1000, durable: true
    });
    if (!mine.ok) return limited(mine);
  }
  if (PUBLIC_DAILY[scope]) {
    const day = await takeDailyBudget(env, scope, PUBLIC_DAILY[scope]);
    if (!day.ok) return limited(day);
  }
  return null;
}
