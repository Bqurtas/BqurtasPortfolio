/* First-party, cookieless visit logging to D1.
   No raw IP or user agent is stored. A keyed, stable pseudonymous identifier
   supports meaningful unique counts inside the same bounded retention window. */

import { clientAddress, isSameOrigin, keyedDigest, noContent, rateKey, readRequestBytes, sessionConfigured, takeRateLimit, takeDailyBudget } from './_session.js';
import { ensureAnalyticsStore } from './_analytics.js';
import { COLLECTIONS, TABS } from '../_gallery-catalog.js';
import { journalArticle } from '../_journal.js';
import { MEDIA_ARCHIVE_ROUTES } from '../_media-archive-routes.js';

const RETENTION_MS = 400 * 86_400_000;
const encoder = new TextEncoder();
const pruneTimes = new WeakMap();

function knownRoute(path) {
  const route = path.replace(/^\/(?:ku|kmr|ar|fr|tr|sv)(?=\/|$)/, '').replace(/\/$/, '') || '/';
  if (['/', '/design', '/blog', '/bio', '/contact', '/behance', '/answers', '/website-design', '/links'].includes(route)) return true;
  if (MEDIA_ARCHIVE_ROUTES.has(route + '/')) return true;
  if (/^\/blog\/[1-9]\d{0,17}$/.test(route) || journalArticle(route.replace(/^\/blog\//, ''))) return true;
  // Canonical Behance project pages only; other spellings 301 before a visit.
  if (/^\/behance\/[1-9]\d{5,11}-[a-z0-9-]+$/.test(route)) return true;
  const match = /^\/design\/([a-z]+)(?:\/([1-9]\d{0,17}))?$/.exec(route);
  return !!match && (match[2] ? Object.hasOwn(COLLECTIONS, match[1])
    : Object.hasOwn(COLLECTIONS, match[1]) || TABS.includes(match[1]));
}

function hostname(value) {
  try {
    const url = new URL(String(value || ''));
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.hostname.replace(/^www\./, '').toLowerCase().slice(0, 100);
  } catch (error) {
    return '';
  }
}

function isBot(userAgent) {
  return /bot|crawl|spider|slurp|bing|yandex|preview|monitor|lighthouse|headless|curl|wget|python|axios|facebookexternal|whatsapp|telegram/i.test(userAgent);
}

async function readBeacon(request) {
  try {
    const bytes = await readRequestBytes(request, 1_024);
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const body = JSON.parse(raw || '{}');
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch (error) {
    return null;
  }
}

/* Far above a portfolio's real traffic. Each stored visit writes about five
   D1 rows (the visit, its indexes and the counters), so this also keeps forged
   beacons well inside D1's daily write allowance, which the login and form
   limits share. */
const HIT_DAILY = 5_000;

export async function onRequestPost({ request, env }) {
  const done = () => noContent();
  if (!env.DB || !isSameOrigin(request)) return done();

  try {
    const userAgent = String(request.headers.get('User-Agent') || '').slice(0, 512);
    const ip = clientAddress(request);
    if (!ip || !userAgent || isBot(userAgent)) return done();

    let analyticsSalt = String(env.ANALYTICS_SALT || '');
    if (encoder.encode(analyticsSalt).byteLength < 32) {
      if (!sessionConfigured(env)) return done();
      // Derive a separate purpose-bound key; never use the session signing
      // value directly as a visitor identifier or write it to the database.
      analyticsSalt = await keyedDigest(env.SESSION_SECRET, 'bqurtas:analytics-key:v1');
    }

    const body = await readBeacon(request);
    if (!body) return done();
    const path = (String(body.p || '/').split(/[?#]/)[0] || '/');
    const language = String(body.l || '').toLowerCase();
    if (path.length > 160 || !knownRoute(path) || (language && !/^(?:en|ku|kmr|ar|fr|tr|sv)$/.test(language))) return done();

    // Limit the source address, independently of visitor identification: a
    // changing User-Agent must not grant another quota or expose the raw IP.
    const source = await rateKey(request, env, 'hit', analyticsSalt);
    /* Counted by the Cloudflare rate binding when there is one, else in
       memory, never in D1: a beacon is low-risk, and a D1 counter paid one
       write per beacon even after the daily ceiling below was spent. */
    const slot = await takeRateLimit({ RATE_LIMITER: env.RATE_LIMITER }, `hit:${source}`, { limit: 30, windowMs: 60_000, durable: false });
    if (!slot.ok) return done();
    // Forged beacons from many addresses stop at a daily ceiling far above real traffic.
    if (!(await takeDailyBudget(env, 'hit', HIT_DAILY)).ok) return done();
    const visitor = (await keyedDigest(analyticsSalt, `visitor|${ip}|${userAgent}`)).slice(0, 32);

    const countryValue = String((request.cf && request.cf.country) || request.headers.get('CF-IPCountry') || '').toUpperCase();
    const country = /^[A-Z]{2}$/.test(countryValue) ? countryValue : '';
    const device = /Mobi|Android|iPhone|iPod/i.test(userAgent) ? 'mobile'
      : (/iPad|Tablet/i.test(userAgent) ? 'tablet' : 'desktop');
    const now = Date.now();

    await ensureAnalyticsStore(env.DB);
    if (now - (pruneTimes.get(env.DB) || 0) > 6 * 60 * 60 * 1000) {
      await env.DB.prepare('DELETE FROM hits WHERE ts < ?').bind(now - RETENTION_MS).run();
      pruneTimes.set(env.DB, now);
    }

    await env.DB.prepare(
      'INSERT INTO hits (ts, path, ref, country, device, lang, vid) VALUES (?,?,?,?,?,?,?)'
    ).bind(now, path, hostname(body.r), country, device, language, visitor).run();
  } catch (error) {
    /* Analytics must never affect navigation, and no internal error is exposed. */
  }

  return done();
}
