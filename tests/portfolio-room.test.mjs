import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { onRequest } from '../functions/[[route]].js';
import { SHEETS, planSheet } from '../scripts/rescope-portfolio.mjs';

/* The Design Room is a room of its own: #portfolio owns /design and /design/<tab>,
   home (#design) owns '/', and the gallery card and archive chart moved with it. */

const html = await readFile(new URL('../preview_site/index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');

/* What the edge rewrites, applied to stand-in elements (as routes.test.mjs does). */
function recordRewrites(t) {
  const original = globalThis.HTMLRewriter;
  const record = { handlers: [] };
  globalThis.HTMLRewriter = class {
    constructor() { record.handlers = []; }
    on(selector, handler) { record.handlers.push([selector, handler]); return this; }
    transform(response) { return response; }
  };
  t.after(() => {
    if (original === undefined) delete globalThis.HTMLRewriter;
    else globalThis.HTMLRewriter = original;
  });
  record.apply = (selector, attrs = {}) => {
    const element = {
      attrs: { ...attrs }, content: undefined,
      getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
      setAttribute(name, value) { this.attrs[name] = String(value); },
      setInnerContent(value) { this.content = value; },
      append() {},
    };
    for (const [registered, handler] of record.handlers) if (registered === selector && handler.element) handler.element(element);
    return element;
  };
  return record;
}
const assets = {
  fetch: async (input) => {
    const pathname = new URL(String(input && input.url ? input.url : input)).pathname;
    if (pathname === '/index.html') return new Response('<!doctype html><html><head><title>shell</title></head></html>', { headers: { 'Content-Type': 'text/html' } });
    return new Response('missing', { status: 404 });
  },
};
const edge = (path) => onRequest({
  request: new Request(`https://bqurtas.com${path}`, { headers: { Accept: 'text/html' } }),
  env: { ASSETS: assets },
  next: () => new Response(null, { status: 204 }),
});
const roomClass = (page, id, initial) => page.apply(`#${id}.room`, { class: initial }).attrs.class;

test('/design and /ku/design/logo open the Design Room for visitors and crawlers alike', async (t) => {
  for (const path of ['/design', '/ku/design', '/ku/design/logo', '/ar/design/book', '/sv/design/certificate']) {
    const page = recordRewrites(t);
    const response = await edge(path);
    assert.equal(response.status, 200, path);
    const root = page.apply('html');
    assert.equal(root.attrs['data-room'], 'portfolio', path);
    assert.equal(root.attrs['data-initial-route'], 'portfolio', path);
    assert.doesNotMatch(roomClass(page, 'portfolio', 'room paper-stack room-paper is-hidden'), /is-hidden/, `${path} shows #portfolio`);
    assert.match(roomClass(page, 'design', 'room paper-stack'), /is-hidden/, `${path} hides home`);
    assert.match(roomClass(page, 'bio', 'room paper-stack room-paper is-hidden'), /is-hidden/);
  }
});

test('/ opens home (#design) with the Design Room hidden', async (t) => {
  for (const path of ['/', '/ku', '/fr']) {
    const page = recordRewrites(t);
    assert.equal((await edge(path)).status, 200, path);
    const root = page.apply('html');
    assert.equal(root.attrs['data-room'], 'design', path);
    assert.equal(root.attrs['data-initial-route'], 'home', path);
    assert.doesNotMatch(roomClass(page, 'design', 'room paper-stack'), /is-hidden/, `${path} shows home`);
    assert.match(roomClass(page, 'portfolio', 'room paper-stack room-paper is-hidden'), /is-hidden/, `${path} hides the Design Room`);
  }
  const page = recordRewrites(t);
  await edge('/bio');
  assert.match(roomClass(page, 'portfolio', 'room paper-stack room-paper is-hidden'), /is-hidden/, 'another room hides it too');
});

test('/portfolio is only a way into /design', async () => {
  for (const [path, location] of [['/portfolio', '/design'], ['/ku/portfolio?ref=x', '/ku/design?ref=x']]) {
    const response = await edge(path);
    assert.equal(response.status, 301, path);
    assert.equal(response.headers.get('location'), 'https://bqurtas.com' + location, path);
  }
});

test('the head script routes /design to the Design Room before style calculation; the opening plays only where the studio switched it on', () => {
  const script = html.match(/<script>\s*\(function \(\) \{\s*var root = document\.documentElement;\s*var langs[\s\S]*?<\/script>/)[0]
    .replace(/^<script>|<\/script>$/g, '');
  const run = (pathname, { splashOn = false, reduced = false } = {}) => {
    const classes = new Set();
    const root = { dataset: {}, style: {}, hasAttribute: (name) => name === 'data-film', classList: { add: (...names) => names.forEach((name) => classes.add(name)), toggle() {} } };
    vm.runInNewContext(script, {
      document: { documentElement: root, querySelector: () => null },
      location: { pathname }, history: { replaceState() {} },
      localStorage: { removeItem() {}, getItem: (key) => (splashOn && key === 'bq_splash' ? 'on' : null) }, sessionStorage: { getItem: () => null },
      window: { matchMedia: (query) => ({ matches: reduced && /prefers-reduced-motion/.test(query), addEventListener() {} }) },
    });
    return { room: root.dataset.room, initial: root.dataset.initialRoute, lang: root.dataset.lang, splash: classes.has('film-splashing'), direct: classes.has('bq-direct-route') };
  };
  assert.deepEqual(run('/design'), { room: 'portfolio', initial: 'portfolio', lang: 'en', splash: false, direct: true });
  assert.deepEqual(run('/ku/design/logo'), { room: 'portfolio', initial: 'portfolio', lang: 'ku', splash: false, direct: true });
  // Visitors open straight on the first card: the opening is off (owner, 2026-11-30, for speed 100).
  assert.deepEqual(run('/'), { room: 'design', initial: 'home', lang: 'en', splash: false, direct: false });
  assert.deepEqual(run('/ku'), { room: 'design', initial: 'home', lang: 'ku', splash: false, direct: false });
  assert.deepEqual(run('/ar/bio'), { room: 'bio', initial: 'bio', lang: 'ar', splash: false, direct: true });
  assert.equal(run('/', { splashOn: true }).splash, true, 'the studio can switch the opening on for its own device');
  assert.equal(run('/design', { splashOn: true }).splash, false, 'and only on the homepage');
  assert.equal(run('/', { splashOn: true, reduced: true }).splash, false, 'never with reduced motion');
});

test('the router maps /design to the Design Room and writes its addresses back', () => {
  const source = main.slice(main.indexOf('  const parseRoute = () => {'), main.indexOf('\n  const showRoom = '));
  const pushes = [], replaces = [];
  const context = {
    URL_LANGS: ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'], routerReady: true, restoringHistory: false,
    currentLang: 'en', currentFilter: 'all',
    location: { pathname: '/', hash: '', href: 'https://bqurtas.com/' },
    document: { body: { dataset: { room: 'design' } } },
    window: { scrollY: 1200 },
    history: {
      state: null,
      pushState(state, _title, path) { pushes.push(path); context.location.pathname = path; this.state = state; },
      replaceState(state, _title, path) { replaces.push([path, state]); this.state = state; },
    },
  };
  vm.runInNewContext(`${source}\nthis.parseRoute = parseRoute; this.syncURL = syncURL;`, context);
  for (const [pathname, expected] of [
    ['/design', { lang: 'en', room: 'portfolio', tab: undefined }],
    ['/ku/design/logo', { lang: 'ku', room: 'portfolio', tab: 'logo' }],
    ['/', { lang: 'en', room: '', tab: undefined }],
    ['/fr/bio', { lang: 'fr', room: 'bio', tab: undefined }],
  ]) {
    context.location.pathname = pathname;
    assert.deepEqual({ ...context.parseRoute() }, expected, pathname);
  }
  context.location.pathname = '/';
  context.document.body.dataset.room = 'portfolio';
  context.currentFilter = 'logo';
  context.syncURL(true, 3400);
  assert.deepEqual(pushes, ['/design/logo']);
  assert.equal(replaces[0][1].bqY, 3400, 'the entry being left keeps its reader\'s place for Back');
  context.currentFilter = 'all';
  context.currentLang = 'ku';
  context.syncURL(false);
  assert.equal(replaces.at(-1)[0], '/ku/design');
  context.document.body.dataset.room = 'design';
  context.currentFilter = 'book';
  context.syncURL(false);
  assert.equal(replaces.at(-1)[0], '/ku', 'home ignores the gallery filter');
});

test('the Design Room follows home in the shell: its hero, the scene slots, the archive, the gallery last', () => {
  const designStart = html.indexOf('<section class="room paper-stack" id="design"');
  const portfolioStart = html.indexOf('<section class="room paper-stack room-paper is-hidden" id="portfolio" data-room="portfolio" data-scene-src="js/scene-portfolio.min.js');
  const blogStart = html.indexOf('id="blog" data-room="blog"');
  assert.ok(designStart > 0 && portfolioStart > designStart && blogStart > portfolioStart, 'home, then the Design Room, then the Journal');
  const home = html.slice(designStart, portfolioStart);
  const room = html.slice(portfolioStart, blogStart);
  assert.doesNotMatch(home, /id="design-work"|id="archiveChart"/, 'the gallery and the archive left home');
  const order = ['class="room-hero paper-sheet" data-paper="portfolio-1" data-paper-fit', '<!-- scenes:portfolio -->', 'id="archiveChart"',
    '<!-- scenes:portfolio-after-archive -->', 'id="design-work"'].map((needle) => room.indexOf(needle));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), `room order ${order}`);
  assert.match(room, /<h1 class="room-hero-title" data-i18n="rh\.portfolio\.title">/);
  assert.match(room, /<span class="room-hero-ghost" aria-hidden="true">01<\/span>/);
  assert.match(room, /<a class="room-hero-cta mono" href="\/design" data-route="portfolio" data-route-tab="all"><span data-i18n="sx\.pf\.all">/);
  // every discipline is a real address for crawlers (the tabs are buttons)
  for (const tab of ['logo', 'official', 'book', 'posters', 'social', 'events', 'stationery', 'image', 'video', 'other', 'certificate']) {
    assert.match(room, new RegExp(`<a href="/design/${tab}" data-route="portfolio" data-route-tab="${tab}" tabindex="-1" data-i18n="tab\\.${tab}">`), tab);
  }
});

test('home is the front door and 01 is the Design Room everywhere it is named', () => {
  assert.match(html, /<html lang="en" data-theme="light" data-film data-scenes>/);
  assert.match(html, /<main class="main" id="top" data-scene-common="js\/scene-common\.min\.js/);
  assert.match(html, /<a href="\/" class="rail-logo" id="railLogo" data-route="design"/);
  assert.match(html, /<a class="mm-logo mm-menu-brand" href="\/" data-route="design"/);
  assert.match(html, /<a href="\/design" class="rail-link" data-route="portfolio" aria-label="Design" data-i18n-aria="nav\.design">/);
  assert.match(html, /<a href="\/design" class="mm-link" data-route="portfolio">/);
  assert.match(html, /<a class="sx-cta sx-flight-cta" href="\/design" data-route="portfolio">/, 'the home archive card opens the Design Room');
  assert.doesNotMatch(html, /data-work-jump|data-hero-cta|href="#design-work"/, 'no in-page jump into a room that is not on the page');
  const returns = [...html.matchAll(/<a class="room-hero-return" href="([^"]+)" data-route="([^"]+)"/g)];
  assert.equal(returns.length, 5, 'every room hero returns home');
  assert.ok(returns.every(([, href, route]) => href === '/' && route === 'design'));
  for (const [room, chunk] of [['design', 'home'], ['portfolio', 'portfolio'], ['blog', 'rooms'], ['bio', 'bio'], ['contact', 'contact'], ['behance', 'rooms']]) {
    assert.match(html, new RegExp(`id="${room}" data-room="${room}" data-scene-src="js/scene-${chunk}\\.min\\.js`), room);
  }
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g)].map((m) => m[1]);
  assert.equal(sheets.at(-1), 'css/scenes.min.css', 'the scene sheet is the last stylesheet of the cascade');
  assert.doesNotMatch(html, /<script[^>]+src="js\/scene-/, 'the engine loads the scene chunks itself');
});

test('the gallery and archive selectors now live in the Design Room and every room list names it', async () => {
  for (const file of SHEETS) {
    const css = await readFile(file, 'utf8');
    const { edits, report } = planSheet(css);
    assert.deepEqual(report.workSelectors.map((s) => s.line), [], `${file}: no gallery selector is left under #design`);
    assert.equal(edits.length, 0, `${file}: the re-scope has nothing left to do`);
  }
  const framer = await readFile(new URL('../preview_site/css/modern-framer.css', import.meta.url), 'utf8');
  assert.match(framer, /#portfolio#portfolio\.paper-stack > \.section\.work\.paper-sheet,\n:root\[data-theme\] #portfolio#portfolio\.paper-stack > \.section\.work\.paper-sheet \{\n  position: relative !important;/,
    'the gallery track keeps its two-id rule, re-scoped');
  const film = await readFile(new URL('../preview_site/css/film.css', import.meta.url), 'utf8');
  assert.match(film, /#behance#behance#behance#behance#behance#behance, #portfolio#portfolio#portfolio#portfolio#portfolio#portfolio\) > \.room-hero\.paper-sheet/,
    'the Design Room opens on the same film cut as every room');
  assert.match(film, /\.film-menu-stage\.is-on\[data-room="portfolio"\] \.film-mc\[data-room="portfolio"\]/, 'the menu deals the Design Room its hand of works');
  const experience = await readFile(new URL('../preview_site/css/experience.css', import.meta.url), 'utf8');
  assert.match(experience, /\.room\.room\.paper-stack:not\(#design\) > \.paper-sheet:where\(:not\(\.work\)\) > \.paper-scroll/,
    'the gallery card keeps its own frame, without the room papers\' rim');
  const critical = html.match(/<style id="bqCriticalGuards">([\s\S]*?)<\/style>/)[1];
  assert.match(critical, /:is\(#design,#blog,#bio,#contact,#behance,#portfolio\)\.paper-stack\{--bq-stack-top:/);
});
