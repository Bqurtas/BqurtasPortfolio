import { inputErrorResponse, isSameOrigin, json, rateKey, readJson, takeDailyBudget, takeRateLimit } from './_session.js';
/* What all visitors together may write in a day, far above real use: a flood
   from many addresses stops here instead of filling the inbox and D1. */
export const PUBLIC_DAILY = { contact: 100, subscribe: 200, 'engagement-write': 300 };
export async function publicMutation(request, env, scope, limit, maximum = 16 * 1024) {
  if (!env.DB) return { response: json({ ok: false, error: 'content-unavailable' }, 503) };
  if (!isSameOrigin(request)) return { response: json({ ok: false, error: 'forbidden-origin' }, 403) };
  const slot = await takeRateLimit(env, await rateKey(request, env, scope), { limit, windowMs: 3600000, durable: true });
  if (slot.unavailable) return { response: json({ ok: false, error: 'rate-limit-unavailable' }, 503) };
  if (!slot.ok) return { response: json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(slot.retryAfter) }) };
  if (PUBLIC_DAILY[scope]) {
    const day = await takeDailyBudget(env, scope, PUBLIC_DAILY[scope]);
    if (day.unavailable) return { response: json({ ok: false, error: 'rate-limit-unavailable' }, 503) };
    if (!day.ok) return { response: json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(day.retryAfter) }) };
  }
  try { return { body: await readJson(request, Math.min(64 * 1024, maximum)) }; }
  catch (error) { return { response: inputErrorResponse(error) }; }
}
