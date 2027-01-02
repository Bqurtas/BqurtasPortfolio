import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { NEW_YEAR_JS, newYearScript, newYearSeason, siteYear } from '../functions/_new-year.js';
import { onRequest } from '../functions/[[route]].js';
import { serveAnswersPage } from '../functions/_answers-page.js';
import { serveWorkPage } from '../functions/_work-page.js';

const utc = (...parts) => Date.UTC(...parts);
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

/* A page with a clock that can be set and moved: the script runs in it as it does in a browser. */
function open({ zone = 'Asia/Baghdad', at, path = '/', search = '', lang = null, marks = ['2026'], hidden = false, calm = false, gates = [], seen = null, ready = 'complete', referrer = '', blocked = false, plain = false, blind = false, media = true, theme = null }) {
  process.env.TZ = zone;
  let now = new Date(...at).getTime(), ids = 0, canvases = 0, drawn = 1000;
  const timers = [], animations = [], frames = [], listeners = { window: new Map(), document: new Map() };
  class Clock extends Date {
    constructor(...parts) { if (parts.length) super(...parts); else super(now); }
    static now() { return now; }
  }
  const listen = (map) => ({
    addEventListener(type, fn) { map.set(type, [...(map.get(type) || []), fn]); },
    removeEventListener(type, fn) { map.set(type, (map.get(type) || []).filter((other) => other !== fn)); }
  });
  /* A canvas remembers every colour something was drawn in. */
  const DRAWN = { stroke: 'strokeStyle', strokeRect: 'strokeStyle', fill: 'fillStyle', fillRect: 'fillStyle' };
  const brush = (used) => new Proxy({ createRadialGradient: () => ({ addColorStop() {} }) }, {
    get: (drawn, key) => (key in DRAWN ? () => { used.add(drawn[DRAWN[key]]); } : key in drawn ? drawn[key] : () => {}),
    set: (drawn, key, value) => { drawn[key] = value; return true; }
  });
  /* A plain layout to measure in: a card 540 wide holds lines 400 wide; a letter is 10 wide and a space 5,
     and the words of a line stand in its middle, from the right in a right-to-left sheet. */
  const wide = (node) => (typeof node === 'string' ? node.length * 5 : node.textContent.length * 10);
  const said = (node) => (typeof node === 'string' ? node : node.nodes.length ? node.nodes.map(said).join('') : node.textContent);
  const element = (tag) => {
    if (tag === 'canvas') canvases++;
    const el = {
      tag, textContent: '', parent: null, children: [], nodes: [], attrs: {}, used: new Set(),
      style: { values: {}, setProperty(name, value) { this.values[name] = value; } },
      setAttribute(name, value) { this.attrs[name] = String(value); },
      getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
      append(...nodes) { for (const node of nodes) { this.nodes.push(node); if (typeof node !== 'string') { node.parent = this; this.children.push(node); } } },
      remove() {
        if (this.parent) { this.parent.children = this.parent.children.filter((node) => node !== this); this.parent.nodes = this.parent.nodes.filter((node) => node !== this); }
        this.parent = null;
      },
      animate(keyframes, options) { const animation = { keyframes, options, onfinish: null }; animations.push(animation); return animation; },
      getContext() { return blind ? null : this.ink || (this.ink = brush(this.used)); },
      get offsetWidth() { return tag === 'span' ? wide(this) : this.children.some((node) => node.tag === 'span') ? 400 : 540; },
      get offsetLeft() {
        const row = this.parent, rtl = row.style.values.direction !== 'ltr' && row.parent.parent.attrs.dir === 'rtl';
        const run = rtl ? [...row.nodes].reverse() : row.nodes;
        let x = (400 - run.reduce((sum, node) => sum + wide(node), 0)) / 2;
        for (const node of run) { if (node === this) break; x += wide(node); }
        return x;
      }
    };
    if (plain) delete el.animate;
    return el;
  };
  const body = element('body'), gate = new Set(gates), store = new Map(seen ? [['bq_ny', seen]] : []);
  const years = marks.map((textContent) => ({ textContent }));
  const document = {
    ...listen(listeners.document), hidden, readyState: ready, referrer, body, createElement: element,
    documentElement: { classList: { contains: (name) => gate.has(name) }, getAttribute: (name) => (name === 'data-lang' ? lang : name === 'data-theme' ? theme : null) },
    getElementById: () => null,
    querySelectorAll: (selector) => (selector === '[data-year]' ? years : [])
  };
  const window = { ...listen(listeners.window), innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2 };
  vm.runInNewContext(NEW_YEAR_JS, {
    window, document, location: { pathname: path, search, origin: 'https://bqurtas.com' }, Date: Clock,
    sessionStorage: { getItem: (key) => { if (blocked) throw new Error('blocked'); return store.has(key) ? store.get(key) : null; }, setItem: (key, value) => { if (blocked) throw new Error('blocked'); store.set(key, String(value)); } },
    matchMedia: media ? () => ({ matches: calm }) : undefined,
    setTimeout: (fn, ms = 0, ...args) => { timers.push({ id: ++ids, at: now + Math.max(0, ms), ms, fn, args }); return ids; },
    clearTimeout: (id) => { const i = timers.findIndex((timer) => timer.id === id); if (i >= 0) timers.splice(i, 1); },
    requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; },
    cancelAnimationFrame: () => { frames.length = 0; }
  });
  const sheet = () => body.children.find((node) => node.attrs.role === 'status') || null;
  return {
    timers, store, document, window, gate,
    years: () => years.map((mark) => mark.textContent),
    advance(ms) {
      const end = now + ms;
      for (;;) {
        timers.sort((a, b) => a.at - b.at || a.id - b.id);
        const next = timers[0];
        if (!next || next.at > end) break;
        timers.shift(); now = next.at; next.fn(...next.args);
      }
      now = end;
    },
    fire(target, type, event = {}) { for (const fn of [...(listeners[target].get(type) || [])]) fn(event); },
    listening: () => ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'].reduce((sum, type) => sum + (listeners.window.get(type) || []).length, 0),
    draw(seconds, step = 40) { for (let i = 0; i < seconds * 1000 / step && frames.length; i++) { drawn += step; for (const fn of frames.splice(0)) fn(drawn); } },
    look(seen) { document.hidden = !seen; for (const fn of [...(listeners.document.get('visibilitychange') || [])]) fn({}); },
    finish() { for (const animation of animations.splice(0)) if (animation.onfinish) animation.onfinish(); },
    greeting() { const wrap = sheet(); return wrap ? [wrap.attrs.dir, ...wrap.children[0].children.map(said)] : null; },
    card: () => sheet().children[0],
    holds: () => timers.filter((timer) => timer.fn.name === 'close').map((timer) => timer.ms),
    sky: () => body.children.find((node) => node.tag === 'canvas') || null,
    layers: () => body.children.filter((node) => node.tag === 'canvas'),
    canvases: () => canvases
  };
}

test('the pages print the year of Hewlêr, and the script travels only in the week around the turn', () => {
  assert.equal(siteYear(utc(2026, 11, 31, 20, 59, 59)), 2026);
  assert.equal(siteYear(utc(2026, 11, 31, 21, 0, 0)), 2027, 'midnight in Hewlêr is 21:00 UTC');
  for (const [at, yes] of [[utc(2026, 11, 27, 23, 59, 59), false], [utc(2026, 11, 28), true], [utc(2026, 11, 31, 23), true], [utc(2027, 0, 1), true],
    [utc(2027, 0, 3, 23, 59, 59), true], [utc(2027, 0, 4, 11, 59, 59), true], [utc(2027, 0, 4, 12), false], [utc(2027, 0, 5), false], [utc(2027, 5, 15), false], [utc(2027, 11, 28), true]]) {
    assert.equal(newYearSeason(at), yes, new Date(at).toISOString());
  }
  // Wherever a visitor lives, the whole of 1 January 00:00 – 3 January 24:00 on their clock is inside it.
  for (let zone = -12; zone <= 14; zone++) {
    for (const local of [utc(2027, 0, 1), utc(2027, 0, 4) - 1]) assert.ok(newYearSeason(local - zone * 3600e3), 'UTC' + (zone < 0 ? '' : '+') + zone);
  }
  assert.equal(newYearScript('abc', utc(2027, 5, 15)), '');
  assert.equal(newYearScript('abc', utc(2026, 11, 31)), '<script nonce="abc">' + NEW_YEAR_JS + '</script>');
  assert.ok(!/<\/script|`|\$\{/.test(NEW_YEAR_JS), 'the script is safe inside an inline element and a template');
  assert.ok(!/setAttribute\(\s*'style'|cssText|createElement\(\s*'style'|innerHTML|insertAdjacentHTML/.test(NEW_YEAR_JS), 'strict CSP: styles through CSSOM only');
  assert.ok(NEW_YEAR_JS.length < 20500, 'a small script: ' + NEW_YEAR_JS.length);
});

test('a standalone page and a work page carry the year mark, and the script only in season', async () => {
  const manifest = await read('preview_site/assets/gallery-manifest.json');
  const ASSETS = { fetch: async (input) => (new URL(String(input.url || input)).pathname === '/assets/gallery-manifest.json'
    ? new Response(manifest, { headers: { 'Content-Type': 'application/json' } }) : new Response('', { status: 404 })) };
  const helpers = (now) => ({ now, securityHeaders: () => ({}), next: () => new Response(null, { status: 204 }),
    notFound: () => new Response(null, { status: 404 }), unavailable: () => new Response(null, { status: 503 }) });
  const url = new URL('https://bqurtas.com/design/book/7');
  for (const [now, year, season] of [[utc(2026, 11, 31, 20, 59), '2026', true], [utc(2026, 11, 31, 21, 1), '2027', true], [utc(2027, 5, 15), '2027', false]]) {
    const pages = [
      await serveAnswersPage(new Request('https://bqurtas.com/ku/answers'), 'ku', helpers(now)),
      await serveWorkPage(new Request(url), url, { ASSETS }, { coll: 'book', index: 7 }, helpers(now))
    ];
    for (const page of pages) {
      assert.equal(page.status, 200);
      const html = await page.text();
      const nonce = page.headers.get('content-security-policy').match(/script-src 'nonce-([a-f0-9]+)'/)[1];
      assert.match(html, new RegExp('© 2014–<span data-year>' + year + '</span> '));
      const greeting = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, , text]) => text === NEW_YEAR_JS).map(([, attrs]) => attrs);
      assert.deepEqual(greeting, season ? [' nonce="' + nonce + '"'] : []);
    }
  }
});

test('the page shell gets the year of Hewlêr and, in season, the script under its own nonce', async (t) => {
  const original = globalThis.HTMLRewriter, handlers = [];
  globalThis.HTMLRewriter = class {
    on(selector, handler) { handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => { if (original === undefined) delete globalThis.HTMLRewriter; else globalThis.HTMLRewriter = original; });
  const shell = await read('preview_site/index.html');
  const run = (selector) => {
    const el = { content: undefined, appended: [], setInnerContent(value) { this.content = value; }, append(html, options) { this.appended.push([html, options]); }, setAttribute() {}, getAttribute() { return null; } };
    for (const [registered, handler] of handlers) if (registered === selector && handler.element) handler.element(el);
    return el;
  };
  // The clock is set, not followed: the test says the same on every day of the year.
  for (const [now, year, season] of [[utc(2026, 11, 31, 20, 59), '2026', true], [utc(2026, 11, 31, 21, 1), '2027', true], [utc(2027, 5, 15), '2027', false]]) {
    handlers.length = 0;
    t.mock.timers.enable({ apis: ['Date'], now });
    try {
      const response = await onRequest({
        request: new Request('https://bqurtas.com/ku/bio', { headers: { Accept: 'text/html' } }),
        env: { ASSETS: { fetch: async () => new Response(shell, { headers: { 'Content-Type': 'text/html' } }) } },
        next: () => assert.fail('a known route is rendered here')
      });
      assert.equal(response.status, 200);
      const nonce = response.headers.get('content-security-policy').match(/script-src 'nonce-([a-f0-9]+)'/)[1];
      assert.equal(run('[data-year]').content, year, new Date(now).toISOString());
      assert.deepEqual(run('body').appended, season ? [['<script nonce="' + nonce + '">' + NEW_YEAR_JS + '</script>', { html: true }]] : [], new Date(now).toISOString());
    } finally {
      t.mock.timers.reset();
    }
  }
});

test('the browser bundles print the same year, and the film pill is a year mark too', async () => {
  const rule = /Math\.max\(new Date\(\)\.getFullYear\(\), new Date\(Date\.now\(\) \+ 108e5\)\.getUTCFullYear\(\)\)/g;
  const [main, film] = await Promise.all([read('preview_site/js/main.js'), read('preview_site/js/film.js')]);
  assert.equal((main.match(rule) || []).length, 2, 'main.js: on load, and in the footer it builds');
  assert.equal((film.match(rule) || []).length, 1);
  assert.match(film, /thisYear\.setAttribute\('data-year', ''\)/);
});

test('in Hewlêr the year turns and the greeting opens at the second of midnight, on a page that is open', () => {
  const page = open({ at: [2026, 11, 31, 23, 59, 50], path: '/ku/bio', marks: ['2026', '٢٠٢٦'] });
  assert.deepEqual(page.years(), ['2026', '٢٠٢٦']);
  page.advance(9900);
  assert.deepEqual(page.years(), ['2026', '٢٠٢٦'], 'a tenth of a second before midnight');
  assert.equal(page.greeting(), null);
  page.advance(200);
  assert.deepEqual(page.years(), ['2027', '٢٠٢٧'], 'each mark keeps its own digits');
  assert.deepEqual(page.greeting(), ['rtl', '٢٠٢٧', 'ساڵی نوێت لێ پیرۆز بێت']);
  assert.ok(page.sky(), 'the fireworks have their canvas');
  assert.deepEqual(page.holds(), [6600], 'a page open at midnight gets the whole show');
  assert.equal(page.store.get('bq_ny'), '2027');
  assert.ok(page.timers.every((timer) => timer.ms > 0 && timer.ms <= 6e4), 'a look a minute at most: a machine that slept over midnight wakes to the right year');
  assert.deepEqual([page.card().style.values['pointer-events'], page.card().style.values.cursor, page.card().parent.style.values['pointer-events']], ['auto', 'default', 'none'],
    'a touch on the card stays on the card; round it the page is free');

  page.draw(20);
  assert.equal(page.sky(), null, 'the canvas removes itself when the last piece has fallen');
  page.advance(7000); page.finish();
  assert.equal(page.greeting(), null, 'and the sheet leaves');
  assert.equal(page.listening(), 0, 'nothing keeps listening');
  page.fire('document', 'visibilitychange');
  page.advance(2000);
  assert.equal(page.greeting(), null, 'once on a page');
  assert.equal(page.canvases(), 3, 'one show: a sky for the fireworks, one for the paper, and the lights they are painted with');
});

test('every language is greeted in its own words and digits', () => {
  const SAID = {
    '/bio': ['ltr', '2027', 'Happy New Year'], '/ku/bio': ['rtl', '٢٠٢٧', 'ساڵی نوێت لێ پیرۆز بێت'], '/kmr': ['ltr', '2027', 'Sersala we pîroz be'],
    '/ar/blog': ['rtl', '٢٠٢٧', 'كل عام وأنتم بخير'], '/fr/design/logo': ['ltr', '2027', 'Bonne année'], '/tr/contact': ['ltr', '2027', 'Mutlu yıllar'],
    '/sv/answers': ['ltr', '2027', 'Gott nytt år'], '/design/book/7': ['ltr', '2027', 'Happy New Year'], '/constructor': ['ltr', '2027', 'Happy New Year']
  };
  for (const [path, said] of Object.entries(SAID)) {
    const page = open({ at: [2027, 0, 1, 9, 0, 0], path, marks: ['2027'] });
    page.advance(1);
    assert.deepEqual(page.greeting(), said, path);
  }
  const named = open({ at: [2027, 0, 1, 9, 0, 0], path: '/', lang: 'ar', marks: ['2027'] });
  named.advance(1);
  assert.deepEqual(named.greeting(), ['rtl', '٢٠٢٧', 'كل عام وأنتم بخير'], 'the language the page names, where the address has none');
});

test('the greeting stays from 1 January, 00:00 until twelve at night on 3 January, on the visitor\'s own clock', () => {
  for (const zone of ['Asia/Baghdad', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    for (const [at, yes] of [[[2026, 11, 31, 12, 0, 0], false], [[2026, 11, 31, 23, 59, 58], false], [[2027, 0, 1, 0, 0, 0], true], [[2027, 0, 2, 18, 30, 0], true], [[2027, 0, 3, 12, 0, 0], true],
      [[2027, 0, 3, 23, 59, 58], true], [[2027, 0, 4, 0, 0, 0], false], [[2027, 0, 4, 9, 0, 0], false], [[2027, 5, 15, 9, 0, 0], false]]) {
      const page = open({ zone, at });
      page.advance(1);
      assert.equal(Boolean(page.greeting()), yes, zone + ' ' + at.join('-'));
    }
  }
  // A page that is open when the three days end greets nobody after them.
  const late = open({ at: [2027, 0, 3, 23, 59, 50], hidden: true });
  late.advance(15e3);
  late.look(true);
  late.advance(2000);
  assert.equal(late.greeting(), null);
});

test('away from Hewlêr the year never steps back, and the greeting waits for the visitor\'s own midnight', () => {
  // Stockholm, 22:30 on 31 December: in Hewlêr it is already 00:30.
  const west = open({ zone: 'Europe/Stockholm', at: [2026, 11, 31, 22, 30, 0], path: '/sv/bio' });
  assert.deepEqual(west.years(), ['2027'], 'the site\'s own year');
  west.advance(89 * 60e3);
  assert.equal(west.greeting(), null, 'a minute before their midnight');
  west.advance(61e3);
  assert.deepEqual(west.greeting(), ['ltr', '2027', 'Gott nytt år']);

  // Stockholm, ten seconds before midnight in Hewlêr: the year turns with Hewlêr, the greeting waits.
  const turn = open({ zone: 'Europe/Stockholm', at: [2026, 11, 31, 21, 59, 50], path: '/sv/bio' });
  assert.deepEqual(turn.years(), ['2026']);
  turn.advance(10200);
  assert.deepEqual(turn.years(), ['2027']);
  assert.equal(turn.greeting(), null);

  // New York, 16:30: seven and a half hours of looks, one a minute, until their midnight.
  const far = open({ zone: 'America/New_York', at: [2026, 11, 31, 16, 30, 0] });
  assert.deepEqual(far.years(), ['2027']);
  far.advance(7.5 * 3600e3 - 1000);
  assert.equal(far.greeting(), null);
  far.advance(2000);
  assert.deepEqual(far.greeting(), ['ltr', '2027', 'Happy New Year']);
  assert.deepEqual(far.years(), ['2027']);

  // Tokyo, ten past midnight on 1 January: in Hewlêr it is still 18:10 on the 31st.
  const east = open({ zone: 'Asia/Tokyo', at: [2027, 0, 1, 0, 10, 0], path: '/design/book/7' });
  assert.deepEqual(east.years(), ['2027'], 'the visitor\'s own year once it is ahead');
  east.advance(1);
  assert.deepEqual(east.greeting(), ['ltr', '2027', 'Happy New Year']);
});

test('the show waits for a hidden tab and for the opening, keeps still for reduced motion, and ends on a touch', () => {
  const hidden = open({ at: [2026, 11, 31, 23, 59, 50], hidden: true });
  hidden.advance(11e3);
  assert.deepEqual(hidden.years(), ['2027'], 'the year turns in a hidden tab too');
  assert.equal(hidden.greeting(), null);
  hidden.look(true);
  hidden.advance(1);
  assert.ok(hidden.greeting(), 'and the greeting opens when the tab is looked at');
  assert.deepEqual(hidden.holds(), [6600], 'whole: nobody has seen it yet');

  // A page that comes back from the browser's own cache greets too; a first showing of a page is not that.
  const back = open({ at: [2027, 0, 1, 10, 0, 0], hidden: true });
  back.advance(1000);
  back.document.hidden = false;
  back.fire('window', 'pageshow', { persisted: false });
  back.advance(1000);
  assert.equal(back.greeting(), null);
  back.fire('window', 'pageshow', { persisted: true });
  back.advance(1);
  assert.ok(back.greeting());

  const opening = open({ at: [2027, 0, 1, 10, 0, 0], gates: ['film-splashing'], ready: 'interactive' });
  opening.advance(1500);
  assert.equal(opening.greeting(), null, 'not over the opening of the home page');
  opening.gate.clear();
  opening.advance(700);
  assert.ok(opening.greeting());

  const calm = open({ at: [2027, 0, 1, 10, 0, 0], calm: true });
  calm.advance(1);
  assert.ok(calm.greeting());
  assert.equal(calm.canvases(), 0, 'reduced motion: the sheet alone');
  calm.advance(6700); calm.finish();
  assert.equal(calm.greeting(), null);
  assert.equal(calm.listening(), 0);

  const touched = open({ at: [2027, 0, 1, 10, 0, 0] });
  touched.advance(1);
  touched.fire('window', 'pointerdown');
  touched.finish();
  assert.ok(touched.greeting(), 'a touch in the first second does not end it');
  touched.advance(1000);
  touched.fire('window', 'wheel');
  touched.finish();
  assert.equal(touched.greeting(), null);
  assert.equal(touched.sky(), null);
  assert.equal(touched.listening(), 0);
});

test('the first page of a visit gets the whole show and the pages after it a short one', () => {
  const first = open({ at: [2027, 0, 2, 10, 0, 0] });
  first.advance(1);
  assert.deepEqual(first.holds(), [6600]);
  assert.equal(first.store.get('bq_ny'), '2027');
  const later = open({ at: [2027, 0, 2, 10, 5, 0], seen: '2027' });
  later.advance(1);
  assert.ok(later.greeting());
  assert.deepEqual(later.holds(), [3800]);

  // A later page that loaded out of sight is still a later page.
  const behind = open({ at: [2027, 0, 2, 10, 5, 0], seen: '2027', hidden: true });
  behind.advance(3000);
  behind.look(true);
  behind.advance(1);
  assert.deepEqual(behind.holds(), [3800]);

  // A work opened in a new tab from a page of the site has no mark of its own, but it is not a first page.
  const tab = open({ at: [2027, 0, 2, 10, 6, 0], path: '/design/book/7', referrer: 'https://bqurtas.com/design/book' });
  tab.advance(1);
  assert.deepEqual(tab.holds(), [3800]);
  const elsewhere = open({ at: [2027, 0, 2, 10, 6, 0], referrer: 'https://bqurtas.com.example.org/' });
  elsewhere.advance(1);
  assert.deepEqual(elsewhere.holds(), [6600], 'from another site: a first page');

  // A browser that keeps nothing: whole for a visitor who arrives, short from page to page.
  const arriving = open({ at: [2027, 0, 2, 10, 0, 0], blocked: true, referrer: 'https://www.google.com/' });
  arriving.advance(1);
  assert.deepEqual(arriving.holds(), [6600]);
  const moving = open({ at: [2027, 0, 2, 10, 1, 0], blocked: true, referrer: 'https://bqurtas.com/' });
  moving.advance(1);
  assert.deepEqual(moving.holds(), [3800]);

  // A page that was opened from the site before midnight and is still open at the turn: whole.
  const waiting = open({ at: [2026, 11, 31, 23, 59, 50], referrer: 'https://bqurtas.com/ku' });
  waiting.advance(11e3);
  assert.deepEqual(waiting.holds(), [6600]);
});

test('"?newyear" shows it before the day, with the coming year, and takes nothing from the day', () => {
  const before = open({ at: [2026, 11, 29, 23, 0, 0], search: '?newyear', path: '/ku' });
  before.advance(1);
  assert.deepEqual(before.greeting(), ['rtl', '٢٠٢٧', 'ساڵی نوێت لێ پیرۆز بێت']);
  assert.deepEqual(before.years(), ['2026'], 'the footer keeps the real year');
  assert.equal(before.store.has('bq_ny'), false, 'no mark: the visit has not begun');
  const plain = open({ at: [2026, 11, 29, 23, 0, 0], search: '?newyears=1' });
  plain.advance(1);
  assert.equal(plain.greeting(), null);
  // On the days themselves it is the whole show, also on a later page of a visit.
  const again = open({ at: [2027, 0, 2, 10, 0, 0], search: '?newyear', seen: '2027' });
  again.advance(1);
  assert.deepEqual(again.holds(), [6600]);

  // West of Hewlêr the script is served while it is still 27 December, and after the three days in the east.
  for (const [zone, at] of [['America/New_York', [2026, 11, 27, 19, 0, 1]], ['Pacific/Pago_Pago', [2026, 11, 27, 13, 0, 1]], ['Pacific/Kiritimati', [2027, 0, 5, 1, 59, 0]], ['Asia/Baghdad', [2027, 0, 4, 9, 0, 0]]]) {
    const page = open({ zone, at, search: '?newyear' });
    page.advance(1);
    assert.deepEqual(page.greeting(), ['ltr', '2027', 'Happy New Year'], zone);
  }

  // Looked at ten minutes before midnight and left open: the day still gets its own, whole greeting.
  const eve = open({ at: [2026, 11, 31, 23, 50, 0], search: '?newyear', path: '/ku' });
  eve.advance(1);
  assert.ok(eve.greeting());
  eve.advance(8000); eve.finish(); eve.draw(20);
  assert.equal(eve.greeting(), null);
  eve.advance(10 * 60e3 - 8001 - 100);
  assert.equal(eve.greeting(), null, 'a tenth of a second before midnight');
  eve.advance(300);
  assert.deepEqual(eve.greeting(), ['rtl', '٢٠٢٧', 'ساڵی نوێت لێ پیرۆز بێت']);
  assert.deepEqual(eve.holds(), [6600]);
  assert.equal(eve.store.get('bq_ny'), '2027');
  assert.equal(eve.canvases(), 6, 'two shows');
});

test('out of sight the greeting waits: before it opens, and while it is open', () => {
  // The home page: the visitor looks away while the opening plays, and the gate lifts behind their back.
  const away = open({ at: [2027, 0, 1, 10, 0, 0], gates: ['film-splashing'], ready: 'interactive' });
  away.advance(600);
  away.look(false);
  away.gate.clear();
  away.advance(20e3);
  assert.equal(away.greeting(), null, 'nothing plays unseen');
  assert.equal(away.canvases(), 0);
  away.look(true);
  away.advance(500);
  assert.ok(away.greeting(), 'it opens when they come back');
  assert.deepEqual(away.holds(), [6600]);
  assert.equal(away.canvases(), 3);

  // Looked away two seconds into the show: the sheet keeps the time it had left.
  const open2 = open({ at: [2027, 0, 1, 10, 0, 0] });
  open2.advance(2000);
  open2.look(false);
  open2.advance(60e3); open2.finish();
  assert.ok(open2.greeting(), 'still there after a minute away');
  open2.look(true);
  assert.deepEqual(open2.holds(), [4600]);
  open2.advance(4600); open2.finish();
  assert.equal(open2.greeting(), null);

  // Back in the last moment: long enough to be read.
  const brief = open({ at: [2027, 0, 1, 10, 0, 0] });
  brief.advance(6500);
  brief.look(false);
  brief.look(true);
  assert.deepEqual(brief.holds(), [1500]);
});

test('the fireworks follow a turned window and never outstay their time', () => {
  const turned = open({ at: [2027, 0, 1, 10, 0, 0] });
  turned.advance(1);
  turned.draw(1.5);
  Object.assign(turned.window, { innerWidth: 390, innerHeight: 844 });
  turned.fire('window', 'resize');
  turned.draw(20);
  assert.equal(turned.sky(), null, 'the show ends by itself after a turn too');

  // A machine that draws two frames a second: the whole show fades after its time, the short one sooner.
  for (const [seen, frames] of [[null, 50], ['2027', 28]]) {
    const slow = open({ at: [2027, 0, 1, 10, 0, 0], seen });
    slow.advance(1);
    slow.draw(frames * .5, 500);
    assert.ok(slow.sky(), 'still playing after ' + frames + ' frames');
    slow.draw(1, 500); slow.finish();
    assert.equal(slow.sky(), null, 'faded after ' + (frames + 2) + ' frames');
  }
});

test('the fireworks are in every colour, and they alone: the paper and the sheet stay ink and white', () => {
  const reds = (hex) => hex.match(/[0-9A-F]{2}/gi).map((part) => parseInt(part, 16));
  const shown = (theme) => {
    const page = open({ at: [2027, 0, 1, 10, 0, 0], theme });
    page.advance(1);
    const [fire, paper] = page.layers();
    assert.deepEqual([fire, paper].map((layer) => layer.style.values['mix-blend-mode']), ['normal', 'difference']);
    page.draw(9);
    assert.deepEqual([...paper.used], ['#fff'], 'the paper takes the opposite of the page under it');
    assert.equal(page.card().style.values.background, 'linear-gradient(90deg,#F4F3EF 50%,#141414 50%)');
    assert.ok([...fire.used].every((hex) => Math.max(...reds(hex)) - Math.min(...reds(hex)) > 100), 'nothing black, white or grey: ' + [...fire.used]);
    return [...fire.used];
  };
  const day = shown(null), night = shown('dark');
  assert.equal(day.length, 8, 'twelve bursts go through all eight colours: ' + day);
  assert.equal(night.length, 9, 'over ink their light forms, and the deep gold of the rockets: ' + night);
  assert.deepEqual(night.filter((hex) => day.includes(hex)), ['#E39A00']);
});

test('the greeting is heard: a chime with the sheet, every rocket and every burst; a silent page is woken by the first press', () => {
  const voice = (state) => ({ state, said: [], ready() {}, awake() { return this.state === 'awake'; }, asleep() { return this.state === 'asleep'; }, cue(name, options) { this.said.push([name, options]); } });
  const day = (state) => { const page = open({ at: [2027, 0, 1, 10, 0, 0] }); page.voice = page.window.__bqSound = voice(state); page.advance(1); return page; };
  const count = (page, name) => page.voice.said.filter(([said]) => said === name).length;
  const press = (page, event = {}) => page.fire('window', 'pointerdown', { type: 'pointerdown', ...event });

  const loud = day('awake');
  assert.deepEqual(loud.voice.said.map(([name]) => name), ['newyear'], 'the chime rises with the sheet');
  loud.draw(9);
  assert.deepEqual([count(loud, 'rocket'), count(loud, 'firework')], [12, 12]);
  const sides = loud.voice.said.filter(([name]) => name === 'firework').map(([, { pan }]) => pan);
  assert.ok(Math.min(...sides) < -.3 && Math.max(...sides) > .3 && sides.every((pan) => Math.abs(pan) < 1), 'each from its own side');

  // The browser keeps the page silent: nothing is heard until a press, which does not end the greeting.
  const silent = day('asleep');
  silent.draw(6.5);
  silent.advance(5000);
  assert.deepEqual(silent.voice.said, []);
  press(silent);
  silent.voice.state = 'awake';
  silent.fire('window', 'touchmove', { type: 'touchmove' });
  silent.finish();
  assert.ok(silent.greeting(), 'it goes on');
  assert.deepEqual(silent.holds(), [4600], 'long enough for the fresh volley');
  silent.draw(4);
  assert.deepEqual([count(silent, 'newyear'), count(silent, 'rocket'), count(silent, 'firework')], [1, 5, 5]);
  silent.advance(1000);
  press(silent);
  silent.finish();
  assert.deepEqual([silent.greeting(), silent.sky(), silent.listening()], [null, null, 0], 'the next press ends it');

  // With most of the show still to come, the press only lets it be heard.
  const soon = day('asleep');
  soon.draw(1);
  soon.advance(1000);
  press(soon);
  soon.voice.state = 'awake';
  soon.draw(9);
  assert.ok(count(soon, 'rocket') >= 8 && count(soon, 'rocket') <= 10, 'no second show on top of the first');

  // A press on a control is for the page; and where the visitor turned the sound off, a press ends it as ever.
  for (const [state, event] of [['asleep', { target: { closest: () => ({}) } }], ['off', {}]]) {
    const page = day(state);
    page.draw(1);
    page.advance(1000);
    press(page, event);
    page.finish();
    assert.equal(page.greeting(), null);
    assert.deepEqual(page.voice.said, []);
  }
});

test('the cut of the sheet lies in a space, and its hairline changes colour with it', () => {
  const LEFT = { '/': ['0px', '12.5px'], '/fr': ['0px', '0px'], '/tr': ['0px', '5px'], '/ku': ['0px', '12.5px'] };
  for (const [path, left] of Object.entries(LEFT)) {
    const page = open({ at: [2027, 0, 1, 10, 0, 0], path });
    page.advance(1);
    const [year, words] = page.card().children;
    assert.deepEqual(year.children.map((part) => part.textContent), path === '/ku' ? ['٢٠', '٢٧'] : ['20', '27'], 'the year is cut between its two halves');
    assert.equal(year.style.values.direction, 'ltr', 'and its halves keep their order in a right-to-left sheet');
    assert.deepEqual([year.style.values.left, words.style.values.left], left, path + ': the space nearest the middle stands on the border');
    assert.ok(words.children.every((part) => part.style.values.display === 'inline-block' && !/\s/.test(part.textContent)), 'a word is never cut by a line break');
    const look = page.card().style.values;
    assert.deepEqual([look.background, look['border-image'], look.outline], ['linear-gradient(90deg,#F4F3EF 50%,#141414 50%)', 'linear-gradient(90deg,#141414 50%,#F4F3EF 50%) 1', undefined],
      'one hairline: ink round the paper half, paper round the ink half');
  }
});

test('a browser that lacks a part still gets its greeting, and nothing is left behind', () => {
  // No animations: the sheet appears and leaves at once.
  const plain = open({ at: [2027, 0, 1, 10, 0, 0], plain: true });
  plain.advance(1);
  assert.ok(plain.greeting());
  assert.equal(plain.card().style.values.opacity, '1');
  plain.draw(20);
  plain.advance(6700);
  assert.equal(plain.greeting(), null);
  assert.equal(plain.listening(), 0);

  // No canvas to draw on: the sheet alone.
  const blind = open({ at: [2027, 0, 1, 10, 0, 0], blind: true });
  blind.advance(1);
  assert.ok(blind.greeting());
  assert.equal(blind.sky(), null);
  blind.advance(6700); blind.finish();
  assert.equal(blind.greeting(), null);
  assert.equal(blind.listening(), 0);

  // No media queries: the whole show.
  const old = open({ at: [2027, 0, 1, 10, 0, 0], media: false });
  old.advance(1);
  assert.ok(old.greeting());
  assert.ok(old.sky());

  // The stylesheet is still on its way: the greeting waits for it. A gate that never lifts does not keep it for ever.
  const styling = open({ at: [2027, 0, 1, 10, 0, 0], gates: ['bq-css-pending'] });
  styling.advance(1500);
  assert.equal(styling.greeting(), null);
  styling.gate.clear();
  styling.advance(700);
  assert.ok(styling.greeting());
  const stuck = open({ at: [2027, 0, 1, 10, 0, 0], gates: ['bq-css-pending'] });
  stuck.advance(9000);
  assert.equal(stuck.greeting(), null);
  stuck.advance(700);
  assert.ok(stuck.greeting());
});
