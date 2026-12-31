import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {
  bundleSceneScripts, bundleSceneStyles, contentHash, fingerprintQuotedAssets, sceneScriptBundles, sceneStyleBundle,
} from '../scripts/build-assets.mjs';

/* The scene engine (window.__bqScenes, createScene and the bindStack hooks) runs
   here as the real code: the sceneEngine IIFE and the whole featuredPaperStack
   IIFE, against one stubbed room deck. */
const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
function iife(name) {
  const start = main.indexOf(`(function ${name}() {`);
  const end = main.indexOf('\n})();', start);
  assert.ok(start >= 0 && end > start, `the actual ${name} module exists`);
  return main.slice(start, end + '\n})();'.length);
}
const engineSource = iife('sceneEngine');
const deckSource = iife('featuredPaperStack');

function classes(...initial) {
  const values = new Set(initial);
  return {
    values, writes: 0,
    add(...names) { names.forEach((name) => { if (!values.has(name)) { values.add(name); this.writes += 1; } }); },
    remove(...names) { names.forEach((name) => { if (values.delete(name)) this.writes += 1; }); },
    contains: (name) => values.has(name),
    toggle(name, force) {
      const on = force === undefined ? !values.has(name) : Boolean(force);
      if (on !== values.has(name)) this.writes += 1;
      if (on) values.add(name); else values.delete(name);
      return on;
    },
  };
}
function styles() {
  return {
    props: {}, writes: 0,
    setProperty(name, value) { this.props[name] = String(value); this.writes += 1; },
    removeProperty(name) { delete this.props[name]; this.writes += 1; },
    getPropertyValue(name) { return this.props[name] || ''; },
  };
}
function events() {
  const handlers = new Map();
  return {
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    removeEventListener(type, fn) { handlers.set(type, (handlers.get(type) || []).filter((each) => each !== fn)); },
    dispatchEvent(event) { (handlers.get(event.type) || []).slice().forEach((fn) => fn(event)); return true; },
    fire(type, detail) {
      const event = { type, detail, preventDefault() { throw new Error('scenes must never cancel native input'); } };
      (handlers.get(type) || []).slice().forEach((fn) => fn(event));
    },
  };
}

/* One room ('contact') of five cards, 800px tall on an 820px window, pinned at
   10px with a 10px gap: hero 0 + 400 · alpha 1210 + 800/200 · plain 3020 ·
   beta 3830 + 1600/160 (in a reading-track sibling) · last 6400. */
const standardCards = [
  { id: 'hero', kind: 'room-hero', scene: 'lead', length: '0.5' },
  { id: 'alpha', kind: 'section', scene: 'alpha', length: '1' },
  { id: 'plain', kind: 'section' },
  { id: 'beta', kind: 'section', scene: 'beta', length: '2', hold: '0.2' },
  { id: 'last', kind: 'section' },
];

function fixture({ cards = standardCards, fine = false, reduced = false, splashing = false, cssReady = false } = {}) {
  const media = { fine, reduced, phone: false };
  const clock = { now: 1000 };
  const frames = new Map();
  const appended = [];
  const observers = [];
  const errors = [];
  const scrollCalls = [];
  let frameId = 0;
  let locked = false;
  let scrollPermit = false;
  const layout = (value) => {
    if (locked) throw new Error('a scroll frame must not read layout');
    return value;
  };

  const win = events();
  const doc = events();
  const html = { classList: classes(), dataset: { lang: 'en', room: 'contact' }, dir: 'ltr', style: styles(), scrollHeight: 100000 };
  if (splashing) html.classList.add('film-splashing');
  if (cssReady) html.classList.add('bq-css-ready');
  const body = { classList: classes(), dataset: { room: 'contact' }, style: styles() };
  const mainElement = {
    getAttribute: (name) => (name === 'data-scene-common' ? 'js/scene-common.min.js?v=abcdefabcdef' : null),
  };
  const roomStub = (id, src) => ({
    id, children: [], classList: classes('room'), style: styles(), lastElementChild: null,
    attributes: src ? { 'data-scene-src': src } : {},
    hasAttribute(name) { return name in this.attributes; },
    getAttribute(name) { return this.attributes[name] ?? null; },
    getBoundingClientRect: () => layout({ top: -win.scrollY }),
    get offsetHeight() { return 0; },
    querySelector(selector) {
      if (selector === ':scope > .paper-tail-track') return this.children.find((node) => node.className === 'paper-tail-track') || null;
      return null;
    },
    querySelectorAll(selector) {
      if (selector === ':scope > .paper-sheet[data-scene]') {
        return this.children.filter((node) => node.classList?.contains('paper-sheet') && 'scene' in node.dataset);
      }
      return [];
    },
    appendChild(node) { this.children.push(node); this.lastElementChild = node; return node; },
  });
  const room = roomStub('contact', 'js/scene-contact.min.js?v=0123456789ab');
  const blog = roomStub('blog', 'js/scene-rooms.min.js?v=fedcba987654');

  const sheets = cards.map((spec) => {
    const dataset = {};
    if (spec.scene) dataset.scene = spec.scene;
    if (spec.length !== undefined) dataset.sceneLength = spec.length;
    if (spec.hold !== undefined) dataset.sceneHold = spec.hold;
    const stage = { nodeType: 1, classList: classes('sx-stage') };
    const meter = { dataset: {}, style: styles(), clientHeight: 200 };
    const spacer = { style: styles(), classList: classes('paper-reading-spacer') };
    const panels = spec.kind === 'services' ? Array.from({ length: 4 }, () => {
      const trigger = { setAttribute() {}, addEventListener() {} };
      return { dataset: {}, classList: classes(), querySelector: () => trigger };
    }) : [];
    const sheet = {
      id: spec.id, nodeType: 1, dataset, style: styles(), parentElement: room, inert: false,
      classList: classes(...(spec.kind === 'services' ? ['section', 'service-showcase'] : [spec.kind])),
      nextElementSibling: null, height: 800,
      get offsetHeight() { return layout(this.height); },
      get clientHeight() { return layout(this.height); },
      get clientWidth() { return layout(1420); },
      hasAttribute(name) {
        const key = { 'data-paper-fit': 'paperFit', 'data-scene': 'scene' }[name];
        return key ? key in dataset : false;
      },
      querySelector(selector) {
        if (selector === ':scope > .paper-scroll') return this.scroller;
        if (selector === ':scope > .paper-scroll-meter') return meter;
        return null;
      },
      closest(selector) {
        if (selector === '.room') return room;
        if (selector.includes('.paper-sheet') || selector.includes('.section')) return sheet;
        return null;
      },
      matches: (selector) => selector === '.paper-sheet',
      getBoundingClientRect() { return layout({ top: 0, bottom: this.height }); },
      after(node) { this.nextElementSibling = node; },
      appendChild: (node) => node,
    };
    sheet.scroller = {
      nodeType: 1, dataset: {}, style: styles(), classList: classes('paper-scroll'), parentElement: sheet,
      children: [], scrollTop: 0, content: 800, stage, attrs: {},
      get clientHeight() { return layout(sheet.height); },
      get scrollHeight() { return layout(Math.max(sheet.height, this.content)); },
      get clientWidth() { return layout(1400); },
      get scrollWidth() { return layout(1400); },
      querySelector(selector) {
        if (selector === ':scope > .paper-reading-spacer') return spacer;
        if (selector === '[data-scene-stage]') return stage;
        return null;
      },
      querySelectorAll: (selector) => (selector === '.service-panel' ? panels : []),
      addEventListener() {},
      removeAttribute(name) { delete this.attrs[name]; },
      setAttribute(name, value) { this.attrs[name] = value; },
      getBoundingClientRect: () => layout({ top: 0, height: sheet.height }),
      matches: (selector) => selector === '.paper-scroll',
    };
    return sheet;
  });
  room.children.push(...sheets);
  const byId = Object.fromEntries(sheets.map((sheet) => [sheet.id, sheet]));

  const document = Object.assign(doc, {
    documentElement: html, body, readyState: 'complete', currentScript: { nonce: 'n0nce' },
    head: { appendChild(node) { appended.push(node); return node; } },
    getElementById: (id) => ({ contact: room, blog }[id] || null),
    querySelector(selector) {
      if (selector === 'main[data-scene-common]') return mainElement;
      if (selector === '.room:not(.is-hidden)') return room.classList.contains('is-hidden') ? null : room;
      return null;
    },
    querySelectorAll: (selector) => (selector === '[data-scene]' ? sheets.filter((sheet) => 'scene' in sheet.dataset) : []),
    createElement(tag) {
      return Object.assign(events(), {
        tagName: tag.toUpperCase(), className: '', style: styles(), attrs: {}, async: true, nonce: '', src: '',
        setAttribute(name, value) { this.attrs[name] = value; },
        remove() { this.removed = true; },
      });
    },
  });
  const matchMedia = (query) => ({
    get matches() {
      if (query.includes('pointer: fine')) return media.fine;
      if (query.includes('reduce')) return media.reduced;
      if (query.includes('max-width: 820px')) return media.phone;
      return false;
    },
    addEventListener() {}, removeEventListener() {}, addListener() {},
  });
  Object.assign(win, {
    scrollY: 0, innerHeight: 820, innerWidth: 1440, devicePixelRatio: 2.5, BQ_DICT: {},
    __bqWorks: { all: () => [] }, __bqFilm: { loadDrawMap() {} }, matchMedia,
    console: { error: (...args) => errors.push(args) },
    scrollTo(options) {
      if (!scrollPermit) throw new Error('scenes must never replace native scrolling');
      scrollCalls.push(options);
      win.scrollY = options.top;
    },
  });
  class MutationObserver {
    constructor(callback) { this.callback = callback; this.targets = []; observers.push(this); }
    observe(node, options) { this.targets.push({ node, options }); }
    disconnect() { this.disconnected = true; this.targets = []; }
  }
  class ResizeObserver { observe() {} unobserve() {} disconnect() {} }
  class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } }
  vm.runInNewContext(`${engineSource}\n${deckSource}`, {
    window: win, document, MutationObserver, ResizeObserver, CustomEvent,
    performance: { now: () => clock.now },
    requestAnimationFrame(callback) { frameId += 1; frames.set(frameId, callback); return frameId; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout: () => 0, clearTimeout() {},
    getComputedStyle(node) {
      if (locked) throw new Error('a scroll frame must not read computed style');
      if (node === room) return { borderTopWidth: '0px', paddingTop: '10px' };
      const extra = parseFloat(node.style?.props?.['--bq-flow-extra']) || 0;
      return { top: '10px', marginTop: '0px', marginBottom: `${10 + extra}px` };
    },
  });

  return {
    win, document, html, body, room, sheets, byId, media, clock, frames, appended, observers, errors, scrollCalls,
    scenes: win.__bqScenes,
    flush(limit = 400) {
      let passes = 0;
      while (frames.size && passes < limit) {
        passes += 1;
        clock.now += 16;
        const batch = [...frames.values()];
        frames.clear();
        batch.forEach((callback) => callback(clock.now));
      }
      return passes;
    },
    scroll(y, times = 1) {
      win.scrollY = y;
      for (let index = 0; index < times; index += 1) win.fire('scroll');
    },
    lock(value = true) { locked = value; },
    permitScroll(value = true) { scrollPermit = value; },
    resize(height) {
      sheets.forEach((sheet) => { sheet.height = height; sheet.scroller.content = height; });
      win.fire('resize');
    },
    sheetWrites() {
      return sheets.reduce((sum, sheet) => sum + sheet.style.writes + sheet.classList.writes, 0);
    },
    watching(attribute) {
      return observers.find((observer) => observer.targets.some(({ node, options }) => (
        node === html && options?.attributeFilter?.includes(attribute)
      )));
    },
  };
}

function recorder(log, { methods = {}, more } = {}) {
  return (sheet, ctx) => {
    const calls = { sheet, ctx, measures: [], renders: [], resets: 0 };
    log.push(calls);
    return {
      measure(geom) { calls.measures.push(geom); },
      render(state) { calls.renders.push(state); return more ? more(state, calls) : undefined; },
      reset() { calls.resets += 1; },
      ...methods,
    };
  };
}

/* The standard deck with a recording renderer on each of its three scene cards. */
function boundDeck(options) {
  const page = fixture(options);
  const log = {};
  for (const name of ['lead', 'alpha', 'beta']) {
    log[name] = [];
    page.scenes.define(name, recorder(log[name]));
  }
  page.flush();
  const count = (name) => log[name][0].renders.length;
  return { page, log, count, last: (name) => log[name][0].renders.at(-1) };
}

test('scene cards take their distance where reading would, and keep every deck anchor', () => {
  const { page } = boundDeck();
  const { byId } = page;
  assert.equal(byId.hero.scroller.dataset.paperOverflow, '400', 'the hero holds L only: its hold defaults to 0');
  assert.equal(byId.alpha.scroller.dataset.paperOverflow, '1000', 'L 800 plus the default hold, 0.25 x 800');
  assert.equal(byId.alpha.style.props['--bq-flow-extra'], '1000px');
  assert.equal(byId.beta.nextElementSibling?.className, 'paper-reading-track', 'the card before the last keeps its time in a sibling');
  assert.equal(byId.beta.nextElementSibling.style.props.height, '1760px');
  assert.deepEqual(page.sheets.map((sheet) => sheet.scroller.dataset.paperStart), ['0', '1210', '3020', '3830', '6400']);
  for (const id of ['hero', 'alpha', 'beta']) {
    assert.equal(byId[id].scroller.classList.contains('is-scene-driven'), true);
    assert.equal(byId[id].scroller.classList.contains('is-window-driven'), false, 'a scene card never scrolls inside');
    assert.equal(byId[id].scroller.attrs.role, undefined, 'scene time is not a reading region');
  }
  assert.equal(byId.plain.scroller.classList.contains('is-scene-driven'), false);
  assert.deepEqual({ ...page.scenes.info(byId.beta) }, { name: 'beta', start: 3830, length: 1600, hold: 160, p: 0 });
  assert.equal(page.scenes.info(byId.hero).start, 0, 'the hero’s time starts at the top of the page');
  assert.equal(page.scenes.info(byId.plain), null);
  assert.deepEqual(Array.from(page.scenes.cards('contact'), (sheet) => sheet.id), ['hero', 'alpha', 'beta']);
  assert.equal(page.scenes.cards('nowhere').length, 0);
  assert.equal(page.scenes.version, 1);
  assert.equal(typeof page.scenes.get('alpha'), 'function');
  assert.equal(page.scenes.get('missing'), undefined);
});

test('after the first measure every scene card of the room is drawn once with its true state', () => {
  const { page, log } = boundDeck();
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [1, 1, 1]);
  const [hero, alpha] = [log.lead[0].renders[0], log.alpha[0].renders[0]];
  assert.deepEqual({ p: hero.p, active: hero.active, enter: hero.enter, exit: hero.exit }, { p: 0, active: true, enter: 1, exit: 0 });
  assert.deepEqual({ p: alpha.p, active: alpha.active, enter: alpha.enter }, { p: 0, active: false, enter: 0 });
  assert.deepEqual({ ...log.alpha[0].measures[0] }, { cardW: 1400, cardH: 800, fit: 1, rtl: false, phone: false, wide: false, dpr: 2 });
  assert.equal(page.byId.hero.classList.contains('is-scene-active'), true);
  assert.equal(page.byId.hero.__bqScene.active, true, 'the public state is current');
  assert.equal(page.frames.size, 0, 'a settled deck keeps no frame');
});

test('a renderer defined after its cards were bound is built, measured and drawn, with the whole ctx', () => {
  const page = fixture();
  page.flush();
  page.win.BQ_DICT = { 'sx.alpha.title': 'Every work' };
  const log = [];
  page.scenes.define('alpha', recorder(log));
  page.scenes.define('alpha', () => { throw new Error('a second definition must be ignored'); });
  const [{ sheet, ctx, measures }] = log;
  assert.equal(sheet, page.byId.alpha);
  assert.equal(measures.length, 1, 'measured on arrival');
  assert.equal(page.frames.size, 1, 'and drawn on the next frame');
  page.flush();
  assert.equal(log[0].renders.length, 1);
  assert.equal(ctx.paper, page.byId.alpha.scroller);
  assert.equal(ctx.stage, page.byId.alpha.scroller.stage);
  assert.equal(ctx.room, 'contact');
  assert.equal(ctx.lang(), 'en');
  page.html.dataset.lang = 'ku';
  page.html.dir = 'rtl';
  assert.equal(ctx.lang(), 'ku');
  assert.equal(ctx.rtl(), true);
  assert.equal(ctx.t('sx.alpha.title', 'fallback'), 'Every work');
  assert.equal(ctx.t('sx.alpha.missing', 'fallback'), 'fallback');
  assert.equal(ctx.fine, false);
  page.media.fine = true;
  assert.equal(ctx.fine, true, 'fine is a live getter');
  assert.equal(ctx.phone(), false);
  assert.equal(ctx.reduced(), false);
  assert.equal(ctx.works, page.win.__bqWorks);
  assert.equal(ctx.film, page.win.__bqFilm);
  const heard = [];
  const stop = ctx.onLanguage((lang) => heard.push(lang));
  page.document.fire('bq:language', { lang: 'ar' });
  stop();
  page.document.fire('bq:language', { lang: 'fr' });
  assert.deepEqual(heard, ['ar'], 'onLanguage returns its unsubscribe');
  page.flush();
  assert.equal(log[0].measures.length, 2, 'a language change measures the scene again');
  assert.equal(log[0].renders.length, 2, 'and draws it again');
  ctx.wake();
  page.flush();
  assert.equal(log[0].renders.length, 3, 'wake() draws it even though nothing moved');
  page.flush();
  assert.equal(log[0].renders.length, 3);
});

test('scroll bursts share one frame, and the frame reads no layout and never moves the page', () => {
  const { page, last, count } = boundDeck();
  page.lock();
  page.scroll(1610, 40);
  assert.equal(page.frames.size, 1, '40 scroll events, one frame');
  page.flush();
  const state = last('alpha');
  assert.deepEqual({ p: state.p, ps: state.ps, active: state.active, enter: state.enter, exit: state.exit },
    { p: 0.5, ps: 0.5, active: true, enter: 1, exit: 0 });
  assert.equal(page.byId.alpha.classList.contains('is-scene-active'), true);
  assert.equal(page.byId.hero.classList.contains('is-scene-active'), false, 'the covered hero is no longer active');
  assert.equal(page.byId.hero.inert, true, 'the deck still retires the covered card');
  assert.equal(count('beta'), 1, 'a card far below its window is not drawn while scrolling');
  assert.deepEqual(page.scrollCalls, []);
  assert.equal(page.html.style.writes, 0, 'nothing is written on <html>');
  assert.equal(page.body.style.writes, 0, 'nothing is written on <body>');
});

test('an unchanged position writes nothing and draws nothing', () => {
  const { page, count } = boundDeck();
  page.lock();
  page.scroll(1610);
  page.flush();
  const drawn = count('alpha');
  const writes = page.sheetWrites();
  for (let index = 0; index < 10; index += 1) {
    page.scroll(1610);
    page.flush();
  }
  assert.equal(count('alpha'), drawn);
  assert.equal(page.sheetWrites(), writes, 'no style or class write on any card');
});

test('a card is drawn from one card height before it pins until it is covered, then once more inactive', () => {
  const { page, count, last } = boundDeck();
  page.lock();
  page.scroll(3029);
  page.flush();
  assert.equal(count('beta'), 1, 'one pixel short of its window');
  page.scroll(3030);
  page.flush();
  assert.deepEqual({ p: last('beta').p, active: last('beta').active, enter: last('beta').enter }, { p: 0, active: false, enter: 0 });
  page.scroll(3830 + 800);
  page.flush();
  assert.deepEqual({ p: last('beta').p, active: last('beta').active, enter: last('beta').enter }, { p: 0.5, active: true, enter: 1 });
  page.scroll(3830 + 1760 + 410);
  page.flush();
  assert.equal(last('beta').p, 1, 'the hold keeps p at 1');
  assert.equal(last('beta').exit, 0.5, 'the next card is half way over it');
  page.scroll(6404);
  page.flush();
  assert.deepEqual({ active: last('beta').active, exit: last('beta').exit }, { active: false, exit: 1 }, 'the last call says it is covered');
  assert.equal(page.byId.beta.classList.contains('is-scene-active'), false);
  const drawn = count('beta');
  page.scroll(7104);
  page.flush();
  assert.equal(count('beta'), drawn, 'nothing more once covered');
});

test('fine pointers get engine smoothing that settles and stops; touch keeps the raw progress', () => {
  const smooth = boundDeck({ fine: true });
  smooth.page.lock();
  smooth.page.scroll(1210 - 100);
  smooth.page.flush();
  const settled = smooth.log.alpha[0].renders.length;
  assert.equal(smooth.log.alpha[0].renders.at(-1).ps, 0, 'a card entering its window starts from its own p');
  smooth.page.scroll(1210 + 800);
  const passes = smooth.page.flush();
  const renders = smooth.log.alpha[0].renders;
  const moving = renders.slice(settled);
  assert.ok(moving.length > 3, 'ps eases in over several frames');
  assert.ok(moving[0].ps > 0 && moving[0].ps < 1, 'ps lags p on the first frame');
  assert.ok(moving.every((state, index) => index === 0 || state.ps >= moving[index - 1].ps), 'ps only moves towards p');
  assert.ok(moving[0].v > 0, 'v follows the direction of travel');
  assert.deepEqual({ p: renders.at(-1).p, ps: renders.at(-1).ps, v: renders.at(-1).v }, { p: 1, ps: 1, v: 0 });
  assert.ok(passes < 120, 'the engine stops its frames once ps and v settle');
  assert.equal(smooth.page.frames.size, 0);

  const touch = boundDeck({ fine: false });
  touch.page.lock();
  touch.page.scroll(1210 + 600);
  touch.page.flush();
  assert.ok(touch.log.alpha[0].renders.slice(1).every((state) => state.ps === state.p), 'coarse pointers: ps = p');
});

test('a renderer that is still moving gets frames until it says it is done', () => {
  const page = fixture();
  const log = [];
  let remaining = 5;
  page.scenes.define('lead', recorder(log, { more: () => (remaining-- > 0) }));
  page.flush();
  assert.equal(log[0].renders.length, 6, 'the first render and five requested frames');
  assert.equal(page.frames.size, 0);
  assert.ok(log[0].renders.slice(1).every((state) => state.dt === 16), 'dt is the time between frames, in ms');
});

test('Reduce Motion never stops the scroll-driven progress', () => {
  const { page, last } = boundDeck({ reduced: true });
  page.scroll(1210 + 200);
  page.flush();
  assert.equal(last('alpha').p, 0.25);
  assert.equal(page.byId.alpha.classList.contains('is-scene-active'), true);
});

test('an open menu writes nothing, and its close redraws every card', () => {
  const { page, log } = boundDeck();
  page.body.classList.add('menu-open');
  const writes = page.sheetWrites();
  page.scroll(1610, 5);
  page.flush();
  assert.equal(page.sheetWrites(), writes);
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [1, 1, 1]);
  page.body.classList.remove('menu-open');
  page.document.fire('bq:menu-closed');
  page.flush();
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [2, 2, 2], 'one full render after the closing measure');
  assert.equal(log.alpha[0].renders.at(-1).p, 0.5);
});

test('a hidden room resets each scene once, stays quiet, and is drawn again when it returns', () => {
  const { page, log } = boundDeck();
  page.room.classList.add('is-hidden');
  for (let index = 0; index < 4; index += 1) {
    page.scroll(index * 50);
    page.flush();
  }
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].resets), [1, 1, 1]);
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [1, 1, 1]);
  assert.equal(page.byId.hero.classList.contains('is-scene-active'), false);
  page.room.classList.remove('is-hidden');
  page.scroll(0);
  page.document.fire('bq:route', { room: 'contact' });
  page.flush();
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [2, 2, 2]);
  assert.equal(page.byId.hero.classList.contains('is-scene-active'), true);
});

test('papers three or more below the one being read are not painted; going up paints ahead; a wavering scroll flips nothing', () => {
  const { page } = boundDeck();
  const deep = () => page.sheets.filter((sheet) => sheet.classList.contains('is-paper-deep')).map((sheet) => sheet.id);
  assert.deepEqual(deep(), [], 'nothing is hidden at the top of the page');
  page.scroll(3020);
  page.flush();
  assert.deepEqual(deep(), [], 'the two papers below the one in view keep their surface');
  page.scroll(3830);
  page.flush();
  assert.deepEqual(deep(), ['hero'], 'three below: hidden');
  page.scroll(6400);
  page.flush();
  assert.deepEqual(deep(), ['hero', 'alpha'], 'a jump down marks every paper it passed');
  assert.equal(page.byId.beta.classList.contains('is-paper-gone'), true, 'the paper directly below is covered, not hidden');
  const writes = page.sheetWrites();
  for (let index = 0; index < 5; index += 1) {
    page.scroll(6400);
    page.flush();
  }
  assert.equal(page.sheetWrites(), writes, 'a frame that reaches no new paper writes no mark');
  page.scroll(6500);
  page.flush();
  assert.deepEqual(deep(), ['hero', 'alpha']);
  page.scroll(6480);
  page.flush();
  assert.deepEqual(deep(), ['hero'], 'the first frame back up paints the paper the page is heading for');
  const turned = page.sheetWrites();
  for (const y of [6500, 6480, 6500, 6470, 6500]) {
    page.scroll(y);
    page.flush();
  }
  assert.equal(page.sheetWrites(), turned, 'a scroll that wavers on one paper flips no mark');
  assert.deepEqual(deep(), ['hero'], 'hiding waits for the next paper reached going down');
  page.clock.now += 400;
  page.scroll(6500);
  page.flush();
  assert.deepEqual(deep(), ['hero', 'alpha'], '... or for the page to rest: a flight up leaves no extra paper painted');
  page.scroll(3800);
  page.flush();
  assert.deepEqual(deep(), [], 'a flight up paints every paper it will meet');
  page.scroll(3830);
  page.flush();
  assert.deepEqual(deep(), ['hero'], 'the next paper reached going down hides again');
  page.scroll(0);
  page.flush();
  assert.deepEqual(deep(), []);
  page.scroll(6400);
  page.flush();
  assert.deepEqual(deep(), ['hero', 'alpha']);
  page.room.classList.add('is-hidden');
  page.scroll(6400);
  page.flush();
  assert.deepEqual(deep(), [], 'a hidden room drops its marks with its other visuals');
});

test('the stylesheet hides a deep paper and everything in it, above every other visibility rule', async () => {
  const css = await readFile(new URL('../preview_site/css/experience.css', import.meta.url), 'utf8');
  const start = css.indexOf('@layer bq-deck-deep {');
  assert.ok(start >= 0, 'the rule lives in its own cascade layer, so its !important wins whatever the ids');
  const block = css.slice(start, css.indexOf('\n}\n', start));
  for (const target of ['', '::before', '::after', ' *', ' *::before', ' *::after']) {
    assert.ok(block.includes(`.paper-stack > .paper-sheet.is-paper-deep:not(.is-paper-measuring)${target}`), `covers "${target || 'the paper'}"`);
  }
  assert.match(block, /visibility:\s*hidden\s*!important/);
  /* any layer beats every unlayered !important; the other layers (bq-flat, bq-whole-words) must
     never declare visibility, or their order against this one would start to matter */
  for (const file of ['css/experience.css', 'css/polish.css', 'index.html']) {
    const text = await readFile(new URL(`../preview_site/${file}`, import.meta.url), 'utf8');
    for (const other of text.matchAll(/@layer\s+(bq-flat|bq-whole-words)\s*\{([\s\S]*?)\n\}/g)) {
      assert.doesNotMatch(other[2], /visibility\s*:/, `${file}: @layer ${other[1]} leaves visibility alone`);
    }
  }
});

test('nothing renders during the opening; once it lifts the room chunk loads and every card is drawn', async () => {
  const page = fixture({ splashing: true });
  page.flush();
  const log = [];
  page.scenes.define('alpha', recorder(log));
  page.flush();
  page.scroll(1610);
  page.flush();
  assert.equal(log[0].renders.length, 0, 'the opening owns the page');
  assert.equal(log[0].measures.length, 1, 'a late renderer is still measured at once');
  page.win.fire('bq:css-ready');
  assert.equal(page.appended.length, 0, 'the chunks wait for the end of the opening');
  const watch = page.watching('class');
  assert.ok(watch, 'the opening is watched through the class on <html>');
  page.html.classList.remove('film-splashing');
  watch.callback([]);
  assert.equal(watch.disconnected, true, 'the watch ends with the opening; no timer is left behind');
  assert.deepEqual(page.appended.map((script) => [script.src, script.async, script.nonce]), [
    ['js/scene-common.min.js?v=abcdefabcdef', false, 'n0nce'],
    ['js/scene-contact.min.js?v=0123456789ab', false, 'n0nce'],
  ], 'the common chunk first, then the room, as written in index.html');
  page.flush();
  assert.equal(log[0].renders.length, 1, 'the woken card is drawn with its true state');
  assert.equal(log[0].renders[0].p, 0.5);
  const loading = page.scenes.load('contact');
  page.appended.forEach((script) => script.dispatchEvent({ type: 'load' }));
  assert.equal(await loading, true, 'load() resolves once both chunks have loaded');
  assert.equal(page.appended.length, 2, 'each URL once');
  page.document.fire('bq:route', { room: 'blog' });
  assert.deepEqual(page.appended.map((script) => script.src).slice(2), ['js/scene-rooms.min.js?v=fedcba987654'],
    'a route loads the new room’s chunk, never the common one again');
  page.document.fire('bq:route', { room: 'blog' });
  assert.equal(page.appended.length, 3);
});

test('without an opening the first room loads as soon as the stylesheet gate opens; routes before it wait', () => {
  const early = fixture();
  early.document.fire('bq:route', { room: 'contact' });
  assert.equal(early.appended.length, 0, 'the initial route comes before the gate');
  early.win.fire('bq:css-ready');
  assert.equal(early.appended.length, 2);
  const late = fixture({ cssReady: true });
  assert.equal(late.appended.length, 2, 'an already open gate loads at once');
  assert.equal(late.watching('class'), undefined, 'and watches nothing');
});

test('a theme change measures the scenes again and draws them, without refitting the deck', () => {
  const { page, log } = boundDeck();
  const theme = page.watching('data-theme');
  assert.ok(theme, 'one observer for the whole page, on html[data-theme]');
  const fits = page.byId.alpha.style.writes;
  page.html.dataset.theme = 'dark';
  theme.callback([]);
  page.flush();
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].measures.length), [2, 2, 2]);
  assert.deepEqual(['lead', 'alpha', 'beta'].map((name) => log[name][0].renders.length), [2, 2, 2]);
  assert.equal(page.byId.alpha.style.writes, fits, 'no fitting pass ran');
  page.room.classList.add('is-hidden');
  page.scroll(10);
  page.flush();
  theme.callback([]);
  page.flush();
  assert.equal(log.alpha[0].measures.length, 2, 'a hidden room waits for its own next measure');
});

test('a renderer that throws is dropped; the deck frame and the other scenes carry on', () => {
  const page = fixture();
  const good = [];
  let calls = 0;
  page.scenes.define('alpha', () => ({ render() { calls += 1; throw new Error('broken scene'); } }));
  page.scenes.define('beta', recorder(good));
  page.flush();
  page.scroll(1610);
  page.flush();
  page.scroll(1700);
  page.flush();
  assert.equal(calls, 1, 'a failing renderer is not called again');
  assert.equal(page.errors.length, 1, 'the failure is reported once');
  assert.equal(page.byId.hero.inert, true, 'the deck still retires the covered hero');
  assert.equal(good[0].renders.length, 1, 'the other scene keeps its own state');
});

test('a card whose content overflows after fitting reads instead of playing its scene', () => {
  const { page, log } = boundDeck();
  page.scroll(1610);
  page.flush();
  page.byId.alpha.scroller.content = 900;
  page.permitScroll();
  page.win.fire('resize');
  page.flush();
  const { scroller } = page.byId.alpha;
  assert.equal(scroller.dataset.paperOverflow, '100', 'its overflow is a reading distance again');
  assert.equal(scroller.classList.contains('is-window-driven'), true);
  assert.equal(scroller.classList.contains('is-scene-driven'), false);
  assert.equal(log.alpha[0].resets, 1, 'its renderer returns the card to the CSS rest state');
  assert.equal(page.byId.alpha.classList.contains('is-scene-active'), false);
  const info = page.scenes.info(page.byId.alpha);
  assert.deepEqual({ length: info.length, hold: info.hold }, { length: 0, hold: 0 });
  const drawn = log.alpha[0].renders.length;
  page.scroll(1700);
  page.flush();
  assert.equal(log.alpha[0].renders.length, drawn, 'no scene frame while it reads');
});

test('a refit keeps the reader at the same fraction of scene time', () => {
  const { page } = boundDeck();
  page.scroll(1210 + 250);
  page.flush();
  page.permitScroll();
  page.resize(600);
  page.flush();
  assert.equal(page.byId.alpha.scroller.dataset.paperStart, '910');
  assert.equal(page.byId.alpha.scroller.dataset.paperOverflow, '750');
  assert.deepEqual(page.scrollCalls.map((call) => call.top), [910 + 0.25 * 750], 'a quarter of the scene stays a quarter');
});

test('keyboard focus inside a scene lands at its focus progress; pointer focus never moves the page', () => {
  const page = fixture();
  page.scenes.define('beta', recorder([], { methods: { focusProgress: () => 0.5 } }));
  page.flush();
  page.permitScroll();
  const link = {
    nodeType: 1, keyboard: true,
    closest(selector) {
      if (selector === '.section.work > .paper-scroll' || selector === '.service-panel') return null;
      if (selector.includes('.paper-scroll.is-scene-driven')) return page.byId.beta.scroller;
      if (selector === '.paper-sheet') return page.byId.beta;
      return null;
    },
    matches(selector) { return selector === ':focus-visible' ? this.keyboard : false; },
  };
  const focus = () => {
    page.document.dispatchEvent({ type: 'focusin', target: link });
    page.flush();
  };
  link.keyboard = false;
  focus();
  assert.deepEqual(page.scrollCalls, [], 'a click already targets what is on screen');
  link.keyboard = true;
  focus();
  assert.deepEqual(page.scrollCalls.map(({ top, behavior }) => ({ top, behavior })), [{ top: 3830 + 1760 * 0.5, behavior: 'auto' }],
    'start + scene distance x focusProgress');
  focus();
  assert.equal(page.scrollCalls.length, 1, 'a card already showing that point stays where it is');
});

test('a press of the mouse on a sheet that is still rising never moves the page under the hand', () => {
  const { page } = boundDeck();
  const { alpha } = page.byId;
  page.scroll(700);
  page.flush();
  alpha.scroller.content = 900;
  page.permitScroll();
  page.win.fire('resize');
  page.flush();
  assert.equal(alpha.scroller.classList.contains('is-window-driven'), true, 'an ordinary sheet that reads');
  const link = {
    nodeType: 1, keyboard: false,
    closest(selector) {
      if (selector === '.section.work > .paper-scroll' || selector === '.service-panel') return null;
      if (selector.includes('.paper-scroll.is-window-driven')) return alpha.scroller;
      return selector === '.paper-sheet' ? alpha : null;
    },
    matches(selector) { return selector === ':focus-visible' && this.keyboard; },
    getBoundingClientRect: () => ({ top: 0, bottom: 40, height: 40 }),
  };
  alpha.scroller.getBoundingClientRect ||= () => ({ top: 0, bottom: 800, height: 800 });
  const before = page.scrollCalls.length;
  const focus = () => { page.document.dispatchEvent({ type: 'focusin', target: link }); page.flush(); return page.scrollCalls.length - before; };
  assert.equal(focus(), 0, 'the button would leave the pointer before it is let go, and the click is lost');
  link.keyboard = true;
  assert.equal(focus(), 1, 'the keyboard still brings the sheet to its place');
});

test('a scene whose pieces pass by brings each piece back, also from further down the same scene', () => {
  const page = fixture();
  let at = 0.75;
  page.scenes.define('beta', recorder([], { methods: { focusExact: true, focusProgress: () => at } }));
  page.flush();
  page.permitScroll();
  const link = {
    nodeType: 1,
    closest(selector) {
      if (selector === '.section.work > .paper-scroll' || selector === '.service-panel') return null;
      if (selector.includes('.paper-scroll.is-scene-driven')) return page.byId.beta.scroller;
      return selector === '.paper-sheet' ? page.byId.beta : null;
    },
    matches: (selector) => selector === ':focus-visible',
  };
  const focus = (progress) => {
    at = progress;
    page.document.dispatchEvent({ type: 'focusin', target: link });
    page.flush();
    return page.scrollCalls.at(-1).top - 3830;
  };
  const far = focus(0.75), near = focus(0.25);
  assert.ok(near < far, 'back to the piece that has passed');
  assert.equal(near * 3, far, 'both on their own point of the scene');
});

test('every scene whose pieces pass by or take turns brings the keyboard to the piece itself', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const name of ['before-after', 'book-flip', 'books-strip', 'cinema', 'flight', 'orbit', 'posters-liquid', 'split', 'zoom']) {
    const source = await readFile(new URL(`../preview_site/js/scenes/${name}.js`, import.meta.url), 'utf8');
    assert.match(source, /^      focusExact: true,$/m, `${name}: a page already past the piece would stay where it is hidden`);
  }
});

test('the sketch-to-finish scene takes the pointer for a drag only, so a click still opens the work', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../preview_site/js/scenes/before-after.js', import.meta.url), 'utf8');
  const down = source.slice(source.indexOf('function onDown('), source.indexOf('function onMove('));
  const move = source.slice(source.indexOf('function onMove('), source.indexOf('function onUp('));
  assert.ok(down.length && move.length);
  assert.doesNotMatch(down, /setPointerCapture\(/);
  assert.ok(move.indexOf('< 4) return;') > 0 && move.indexOf('< 4) return;') < move.indexOf('setPointerCapture('));
});

test('a focus that is taken back before the next frame moves nothing', () => {
  const page = fixture();
  page.scenes.define('beta', recorder([], { methods: { focusProgress: () => 0.75 } }));
  page.flush();
  page.permitScroll();
  const link = {
    nodeType: 1,
    closest(selector) {
      if (selector === '.section.work > .paper-scroll' || selector === '.service-panel') return null;
      if (selector.includes('.paper-scroll.is-scene-driven')) return page.byId.beta.scroller;
      return selector === '.paper-sheet' ? page.byId.beta : null;
    },
    matches: (selector) => selector === ':focus-visible',
  };
  const focus = (then) => {
    page.document.dispatchEvent({ type: 'focusin', target: link });
    page.document.activeElement = then;
    page.flush();
    return page.scrollCalls.length;
  };
  assert.equal(focus({ closest: () => null }), 0);
  assert.equal(focus(link), 1);
});

test('Shift+Tab opens the covered cards for its own key press, so the browser can go back into them', () => {
  const { page } = boundDeck();
  const { hero, alpha, plain, beta } = page.byId;
  page.scroll(3830);
  page.flush();
  const covered = () => [hero, alpha, plain, beta].map((sheet) => sheet.inert);
  const press = (event) => page.document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true, defaultPrevented: false, ...event });
  assert.deepEqual(covered(), [true, true, true, false]);
  page.document.activeElement = { closest: () => null };
  press();
  assert.deepEqual(covered(), [true, true, true, false], 'a dialog, the bar or the reader has its own order');
  page.document.activeElement = { closest: (selector) => (selector === '.paper-sheet' ? beta : null) };
  press({ shiftKey: false });
  press({ defaultPrevented: true });
  assert.deepEqual(covered(), [true, true, true, false]);
  press();
  assert.deepEqual(covered(), [false, false, false, false]);
  assert.equal(hero.classList.contains('is-paper-open'), true, 'no transition holds its contents back');
  assert.equal(beta.classList.contains('is-paper-open'), false, 'the card on screen stays as it is');
  page.flush();
  assert.deepEqual(covered(), [true, true, true, false], 'closed again where the page did not follow');
  assert.equal(hero.classList.contains('is-paper-open'), false);
  assert.deepEqual(page.scrollCalls, [], 'the key itself never moves the page');
});

test('without a focus progress, focus lands on the resting look: the hero at p = 0, other cards at p = 1', () => {
  const page = fixture();
  page.flush();
  page.permitScroll();
  const inside = (sheet) => ({
    nodeType: 1,
    closest: (selector) => (selector === '.paper-sheet' ? sheet : null),
    matches: () => false,
  });
  assert.equal(page.win.__bqScrollPaperTarget(inside(page.byId.hero), { behavior: 'auto' }), true);
  assert.deepEqual(page.scrollCalls, [], 'the first Tab of a visit never moves the page');
  page.win.__bqScrollPaperTarget(inside(page.byId.alpha), { behavior: 'auto' });
  assert.deepEqual(page.scrollCalls.map((call) => call.top), [1210 + 1000]);
  page.win.__bqScrollPaperTarget(page.byId.beta, { behavior: 'auto' });
  assert.equal(page.scrollCalls.at(-1).top, 3830, 'the card itself is brought to where its scene begins');
});

test('services keep their sequence track: "seq" reads its time from it and adds no distance', () => {
  const page = fixture({ cards: [
    { id: 'hero', kind: 'room-hero' },
    { id: 'services', kind: 'services', scene: 'orbit', length: 'seq' },
    { id: 'last', kind: 'section' },
  ] });
  const log = [];
  page.scenes.define('orbit', recorder(log));
  page.flush();
  const { services, last } = page.byId;
  assert.equal(services.nextElementSibling?.className, 'paper-sequence-track');
  assert.equal(services.scroller.dataset.paperOverflow, '768', 'four chapters of 192px each');
  assert.equal(services.scroller.classList.contains('is-scene-driven'), false, 'the sequence keeps its reading path');
  assert.equal(last.scroller.dataset.paperStart, String(810 + 800 + 10 + 768), 'nothing beyond the sequence track');
  page.scroll(810 + 384);
  page.flush();
  assert.equal(log[0].renders.at(-1).p, 0.5);
  const info = page.scenes.info(services);
  assert.deepEqual({ length: info.length, hold: info.hold }, { length: 768, hold: 0 });
});

test('the build joins every scene source into exactly one chunk', async () => {
  const listed = sceneScriptBundles.flatMap(([, files]) => files);
  assert.equal(new Set(listed).size, listed.length, 'no source is shipped twice');
  assert.equal(sceneScriptBundles[0][0], 'js/scene-common.min.js');
  assert.equal(sceneScriptBundles[0][1][0], 'js/works.js', 'the works helper loads before every scene');
  let onDisk = [];
  try {
    onDisk = (await readdir(new URL('../preview_site/js/scenes/', import.meta.url))).filter((name) => name.endsWith('.js'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  for (const name of onDisk) {
    assert.ok(listed.includes(`js/scenes/${name}`), `js/scenes/${name} belongs to a chunk in scripts/build-assets.mjs`);
  }
  assert.deepEqual(sceneStyleBundle.slice(1), [['_base.css', '_engine.css'], 'css/scenes.min.css']);
});

test('a chunk skips sources not written yet, keeps their order, and names a source that does not parse', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'bq-scene-build-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'js/scenes'), { recursive: true });
  await mkdir(path.join(root, 'css/scenes'), { recursive: true });
  await writeFile(path.join(root, 'js/works.js'), "(function works() { 'use strict'; window.order = ['works']; })()");
  await writeFile(path.join(root, 'js/scenes/tilt.js'), "(function tilt() { 'use strict'; window.order.push('tilt'); })();\n");
  const [, commonFiles] = sceneScriptBundles[0];
  const code = await bundleSceneScripts(commonFiles, root);
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  assert.deepEqual(Array.from(sandbox.window.order), ['works', 'tilt'], 'a source without a final semicolon cannot swallow the next one');
  assert.equal(await bundleSceneScripts(sceneScriptBundles[1][1], root), '', 'a chunk with no source yet is empty');
  await writeFile(path.join(root, 'js/scenes/dock.js'), '(function dock() { const = ; })();');
  await assert.rejects(bundleSceneScripts(commonFiles, root), /js\/scenes\/dock\.js/);
  for (const [name, rule] of [['zeta.css', '.z{opacity:.1}'], ['_engine.css', '.e{opacity:.2}'], ['alpha.css', '.a{opacity:.3}'], ['_base.css', '.b{opacity:.4}']]) {
    await writeFile(path.join(root, 'css/scenes', name), `:root[data-scenes] ${rule}\n`);
  }
  const css = await bundleSceneStyles(root);
  assert.deepEqual([...css.matchAll(/\.(\w)\{/g)].map((match) => match[1]), ['b', 'e', 'a', 'z'], 'base, engine, then alphabetical');
});

test('index.html’s scene chunk references are versioned like every other script', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'bq-scene-print-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'js'), { recursive: true });
  await writeFile(path.join(root, 'js/scene-common.min.js'), 'common\n');
  await writeFile(path.join(root, 'js/scene-home.min.js'), 'home\n');
  const html = '<main class="main" data-scene-common="js/scene-common.min.js">'
    + '<section id="design" class="room" data-scene-src="js/scene-home.min.js?v=000000000000">';
  const printed = await fingerprintQuotedAssets(html, root);
  assert.ok(printed.includes(`data-scene-common="js/scene-common.min.js?v=${contentHash('common\n')}"`),
    'a chunk URL is cached for a year, so it must change with its bytes');
  assert.ok(printed.includes(`data-scene-src="js/scene-home.min.js?v=${contentHash('home\n')}"`));
});

/* csso, the minifier, deletes native nesting and range media queries without a
   word, so a rule written that way would silently never ship. */
function nestedRule(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  const blocks = [];
  let prelude = '';
  for (const char of text) {
    if (char === '{') {
      if (blocks.at(-1) === 'rule') return prelude.trim();
      blocks.push(prelude.trim().startsWith('@') ? 'at' : 'rule');
      prelude = '';
    } else if (char === '}') {
      blocks.pop();
      prelude = '';
    } else if (char === ';') {
      prelude = '';
    } else {
      prelude += char;
    }
  }
  return null;
}

test('scene stylesheets survive the minifier: no nesting and no range media queries', async () => {
  assert.equal(nestedRule('.a{color:red;&:hover{color:blue}}'), '&:hover', 'the check sees nesting');
  assert.equal(nestedRule('@media (max-width: 820px){.a{color:red}}@keyframes k{from{opacity:0}to{opacity:1}}'), null);
  const folder = new URL('../preview_site/css/scenes/', import.meta.url);
  let names = [];
  try {
    names = (await readdir(folder)).filter((name) => name.endsWith('.css'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  assert.ok(names.includes('_engine.css'));
  for (const name of names) {
    const css = await readFile(new URL(name, folder), 'utf8');
    assert.equal(nestedRule(css), null, `css/scenes/${name} nests a rule, which csso would delete`);
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /@media[^{]*\([^)]*[<>=][^)]*\)/,
      `css/scenes/${name} uses a range media query, which csso would delete`);
  }
});
