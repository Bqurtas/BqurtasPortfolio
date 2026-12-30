import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { ANALYTICS_CLIENT_JS } from '../functions/_analytics-client.js';
import { archiveAssets } from '../scripts/generate-media-archive.mjs';

const source = await readFile(new URL('../preview_site/js/analytics.js', import.meta.url), 'utf8');
function fixture({ privacy = false, dnt = false, beacon = true, pathname = '/', consent = 'allowed' } = {}) {
  const events = new Map(), timers = new Map(), sent = [], fallback = [];
  const location = { protocol:'https:', hostname:'bqurtas.com', pathname };
  const history = { pushState(state, title, path) { location.pathname = path; return 'pushed'; }, replaceState(state, title, path) { location.pathname = path; return 'replaced'; } };
  const document = { visibilityState:'visible', readyState:'complete', referrer:'https://example.org/', documentElement:{lang:'en'},
    addEventListener(name, fn) { events.set(name, fn); } };
  const consentState = { value:consent, choice() { return this.value; } };
  vm.runInNewContext(source.slice(source.indexOf('/* First-party, cookieless visit counting')), {
    location, history, document, window:{__bqPrivacy:consentState, addEventListener(name, fn) { events.set(name, fn); }},
    navigator:{globalPrivacyControl:privacy, doNotTrack:dnt ? '1' : '0', sendBeacon(url, data) { sent.push({url, data:JSON.parse(data)}); return beacon; }},
    fetch(url, options) { fallback.push({url, options}); return Promise.resolve(); },
    setTimeout(fn) { timers.set(fn, fn); return fn; }, clearTimeout(fn) { timers.delete(fn); }
  });
  return { privacy:consentState, location, history, document, sent, fallback, emit:name=>events.get(name)?.(), flush() { for (const [id, fn] of timers) { timers.delete(id); fn(); } } };
}
test('first-party analytics deduplicates routing events and delays hidden-page visits', () => {
  const page = fixture(); page.flush();
  assert.equal(page.sent.length, 1); assert.equal(page.sent[0].url, '/api/hit');
  page.emit('bq:route'); page.emit('bq:language'); page.flush();
  assert.equal(page.sent.length, 1);
  page.location.pathname = '/ku/bio'; page.document.documentElement.lang = 'ku';
  page.document.visibilityState = 'hidden'; page.emit('bq:route'); page.flush();
  assert.equal(page.sent.length, 1);
  page.document.visibilityState = 'visible'; page.emit('visibilitychange'); page.flush();
  assert.equal(page.sent.length, 2); assert.equal(page.sent[1].data.r, '');
});
test('visitor privacy preference suppresses visits and a refused beacon falls back on this origin', () => {
  const privatePage = fixture({privacy:true}); privatePage.flush(); assert.equal(privatePage.sent.length, 0);
  const page = fixture({beacon:false}); page.flush(); assert.equal(page.fallback[0].url, '/api/hit');
  assert.equal(page.fallback[0].options.credentials, 'same-origin');
});

test('opening and closing journal entries through History counts each visible path once', () => {
  const page = fixture({ pathname:'/blog' }); page.flush();
  assert.equal(page.history.pushState({ bqPost:'27' }, '', '/blog/27'), 'pushed');
  page.emit('bq:route'); page.flush();
  assert.deepEqual(page.sent.map(hit => hit.data.p), ['/blog', '/blog/27']);
  assert.equal(page.history.replaceState(null, '', '/blog'), 'replaced'); page.flush();
  assert.deepEqual(page.sent.map(hit => hit.data.p), ['/blog', '/blog/27', '/blog']);
  page.history.replaceState(null, '', '/blog'); page.flush();
  assert.equal(page.sent.length, 3);
});

test('an article of the journal counts under its name, in every language; an invented one does not', async () => {
  for (const pathname of ['/blog/kurdish-font-test', '/ku/blog/golden-hour-in-erbil']) {
    const page = fixture({ pathname }); page.flush();
    assert.deepEqual(page.sent.map(hit => hit.data.p), [pathname]);
  }
  const { onRequestPost } = await import('../functions/api/hit.js');
  const store = async (p) => {
    const rows = [];
    const statement = (sql) => ({
      bind: (...values) => ({ run: async () => { if (/INSERT INTO hits/.test(sql)) rows.push(values[1]); return { meta:{ changes:1 } }; }, first: async () => ({ count:1, n:1, total:1 }), all: async () => ({ results:[] }) }),
      run: async () => ({ meta:{ changes:1 } }), first: async () => ({ count:1, n:1 }), all: async () => ({ results:[] })
    });
    const env = { DB:{ prepare:statement, batch: async (list) => list.map(() => ({ results:[], meta:{ changes:1 } })) }, ANALYTICS_SALT:'x'.repeat(40), RATE_LIMITER:{ limit: async () => ({ success:true }) } };
    await onRequestPost({ env, request: new Request('https://bqurtas.com/api/hit', { method:'POST', body:JSON.stringify({ p, l:'ku' }),
      headers:{ Origin:'https://bqurtas.com', 'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 20_0 like Mac OS X)', 'CF-Connecting-IP':'203.0.113.7', 'Content-Type':'text/plain' } }) });
    return rows;
  };
  assert.deepEqual(await store('/ku/blog/kurdish-font-test'), ['/ku/blog/kurdish-font-test']);
  assert.deepEqual(await store('/blog/no-such-article'), []);
});

test('standalone archive and artwork visits use the identical DNT/GPC-aware client', async () => {
  assert.equal(source, ANALYTICS_CLIENT_JS, 'one authored source drives inline work pages and the public client');
  const { motionScript } = await archiveAssets();
  for (const behavior of ['/api/hit', 'doNotTrack', 'globalPrivacyControl']) assert.ok(motionScript.body.includes(behavior), `archive bundle contains ${behavior}`);
  const headers = await readFile(new URL('../preview_site/_headers', import.meta.url), 'utf8');
  assert.match(headers, /\/archive\/\*[\s\S]*?connect-src 'self' https:\/\/gateway\.umami\.is\/api\/send;/);
  for (const pathname of ['/archive/photos/', '/design/book/1']) {
    const page = fixture({ pathname }); page.flush(); assert.equal(page.sent[0].data.p, pathname);
    for (const preference of [{ privacy:true }, { dnt:true }]) {
      const privatePage = fixture({ pathname, ...preference }); privatePage.flush(); assert.equal(privatePage.sent.length, 0);
    }
  }
});


test('the Behance room and canonical project pages are counted; other project spellings are not', () => {
  for (const pathname of ['/behance', '/ku/behance', '/behance/258156477-barakat-qurtas-selected-works-20142026', '/sv/behance/243902845-photography']) {
    const page = fixture({ pathname }); page.flush(); assert.equal(page.sent[0]?.data.p, pathname);
  }
  for (const pathname of ['/behance/0', '/behance/243902845', '/behance/243902845-PHOTOGRAPHY', '/behance/1/2']) {
    const page = fixture({ pathname }); page.flush(); assert.equal(page.sent.length, 0, pathname);
  }
});

test('statistics wait for explicit permission and stop immediately when it is withdrawn', () => {
  const page = fixture({ consent:null }); page.flush();
  assert.equal(page.sent.length, 0);
  page.location.pathname = '/bio'; page.emit('bq:route'); page.flush();
  assert.equal(page.sent.length, 0);
  page.privacy.value = 'allowed'; page.emit('bq:privacy'); page.flush();
  assert.deepEqual(page.sent.map(hit => hit.data.p), ['/bio']);
  page.privacy.value = 'denied'; page.emit('bq:privacy'); page.location.pathname = '/contact'; page.emit('bq:route'); page.flush();
  assert.equal(page.sent.length, 1, 'declining must also cancel an already queued visit');
});
