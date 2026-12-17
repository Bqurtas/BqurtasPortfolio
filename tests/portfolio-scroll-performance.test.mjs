import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
function moduleSource(name, indentation = '') {
  const start = main.indexOf(`(function ${name}() {`);
  const end = main.indexOf(`\n${indentation}})();`, start);
  assert.ok(start >= 0 && end > start, `${name} is available in the actual application`);
  return main.slice(start, end + indentation.length + 7);
}

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      const list = listeners.get(type) || [];
      list.push(callback);
      listeners.set(type, list);
    },
    fire(type, event = {}) { for (const callback of listeners.get(type) || []) callback({ type, ...event }); }
  };
}

function frames() {
  const queued = new Map();
  let id = 0;
  return {
    request(callback) { queued.set(++id, callback); return id; },
    cancel(key) { queued.delete(key); },
    flush() {
      for (let pass = 0; queued.size && pass < 10; pass++) {
        const pending = [...queued.keys()];
        pending.forEach(key => {
          const callback = queued.get(key);
          queued.delete(key);
          callback?.(16 * (pass + 1));
        });
      }
      assert.equal(queued.size, 0, 'scroll work should settle without a permanent animation loop');
    }
  };
}

function classList(initial = []) {
  const values = new Set(initial);
  return {
    add(...items) { items.forEach(item => values.add(item)); },
    remove(...items) { items.forEach(item => values.delete(item)); },
    contains(value) { return values.has(value); },
    toggle(value, force) {
      const on = force === undefined ? !values.has(value) : force;
      if (on) values.add(value); else values.delete(value);
      return on;
    }
  };
}

function style() {
  return {
    setProperty(name, value) { this[name] = value; },
    removeProperty(name) { delete this[name]; },
    getPropertyValue(name) { return this[name] || ''; }
  };
}

for (const room of ['design', 'portfolio', 'bio', 'blog', 'contact']) test(`${room} progress uses measured anchors without scroll-time geometry reads`, () => {
  const animation = frames();
  const pin = 16, height = 800;
  const starts = [0, 1000, 3000, 4500];
  const outerSheets = starts.map(start => ({
    top: `${pin}px`,
    scroller: { top: 'auto', dataset: { paperStart: String(start) } },
    querySelector() { return this.scroller; },
    getBoundingClientRect() { throw new Error('progress must not force sheet layout'); }
  }));
  let styleReads = 0;
  const ring = { style: style() };
  const button = { ...eventTarget(), classList: classList() };
  const root = { scrollHeight: 6000, clientHeight: height };
  const document = {
    ...eventTarget(), documentElement: root, body: { dataset: { room } },
    getElementById: id => ({ toTop: button, toTopProg: ring, [room]: { querySelectorAll: () => outerSheets } })[id],
    querySelector: () => null
  };
  const window = {
    ...eventTarget(), scrollY: 650, innerHeight: height, __bqTopClickBound: true,
    matchMedia: () => ({ matches: false })
  };
  vm.runInNewContext(moduleSource('globalGoUp'), {
    window, document, requestAnimationFrame: callback => animation.request(callback),
    getComputedStyle: element => { styleReads++; return { top: element.top, getPropertyValue: () => String(pin) }; }
  });

  // The incoming sheet is at y=366. Its 434px reveal occupies 434/783 of
  // the available handoff, and that handoff is one of four equal ring steps.
  const expected = (434 / 783) / 4;
  const actual = 1 - Number(ring.style.strokeDashoffset) / (2 * Math.PI * 20);
  assert.ok(Math.abs(actual - expected) < 1e-10, `expected ${expected}, received ${actual}`);

  window.scrollY = 1600;
  window.fire('scroll');
  animation.flush();
  assert.ok(Math.abs(1 - Number(ring.style.strokeDashoffset) / (2 * Math.PI * 20) - .25) < 1e-10,
    'reading a long gallery keeps the same sheet step until the next sheet arrives');
  assert.equal(styleReads, 1, 'style is read only when the deck is measured');
});

test('behind the stylesheet gate the go-up control reads no layout until a frame asks', () => {
  const animation = frames();
  const pin = 16, height = 800;
  const outerSheets = [0, 1000, 3000, 4500].map(start => ({
    top: `${pin}px`,
    scroller: { top: 'auto', dataset: { paperStart: String(start) } },
    querySelector() { return this.scroller; }
  }));
  let reads = 0;
  const ring = { style: style() };
  const button = { ...eventTarget(), classList: classList() };
  const root = {
    classList: classList(['bq-css-pending']),
    get scrollHeight() { reads++; return 6000; },
    get clientHeight() { reads++; return height; }
  };
  const document = {
    ...eventTarget(), documentElement: root, body: { dataset: { room: 'bio' } },
    getElementById: id => ({ toTop: button, toTopProg: ring, bio: { querySelectorAll: () => outerSheets } })[id],
    querySelector: () => null
  };
  const window = {
    ...eventTarget(), innerHeight: height, __bqTopClickBound: true,
    get scrollY() { reads++; return 650; },
    matchMedia: () => ({ matches: false })
  };
  vm.runInNewContext(moduleSource('globalGoUp'), {
    window, document, requestAnimationFrame: callback => animation.request(callback),
    getComputedStyle: element => { reads++; return { top: element.top }; }
  });
  assert.equal(reads, 0, 'the hidden page is not laid out while the control starts');
  document.fire('bq:route');
  assert.equal(reads, 0, 'the start-up room is read in its frame, not in its event');
  animation.flush();
  const expected = (434 / 783) / 4;
  const actual = 1 - Number(ring.style.strokeDashoffset) / (2 * Math.PI * 20);
  assert.ok(Math.abs(actual - expected) < 1e-10, `expected ${expected}, received ${actual}`);
});

function workFixture({ scale = 1, viewportGate = false, lastCard = false } = {}) {
  const animation = frames();
  const scrollCalls = [];
  const reads = { track: 0, card: 0 };
  const timers = new Map();
  let timerId = 0;
  const setTimer = callback => { timers.set(++timerId, callback); return timerId; };
  const clearTimer = id => timers.delete(id);
  let visualShift = 0, documentTop = 1000;
  const window = {
    ...eventTarget(), scrollY: 0, innerWidth: 390, innerHeight: 632, visualViewport: eventTarget(), __bqViewportScale: scale,
    matchMedia: query => ({ matches: viewportGate && query.includes('pointer: coarse') }),
    scrollTo(options) { scrollCalls.push(options.top); this.scrollY = options.top; }
  };
  if (viewportGate) vm.runInNewContext(moduleSource('viewportLayoutScheduler'), {
    window, setTimeout: setTimer, clearTimeout: clearTimer,
    // Its initial reading runs as a microtask, before any event can arrive.
    queueMicrotask(callback) { callback(); },
  });
  const body = { dataset: { room: 'portfolio' }, classList: classList() };
  const stage = { parentElement: body };
  const design = { id: 'portfolio', parentElement: stage, classList: classList() };
  const reel = { style: style(), scrollHeight: 2600, contains: () => false };
  const viewport = { clientHeight: 600, querySelector: () => reel };
  const track = {
    dataset: {}, style: style(), parentElement: design, classList: classList(['paper-sheet', 'work']),
    nextElementSibling: lastCard ? null : { style: style(), classList: classList(['paper-sheet']) },
    getBoundingClientRect() { reads.track++; return { top: documentTop - window.scrollY + visualShift }; },
    closest: () => design
  };
  const card = {
    dataset: {}, style: style(), clientHeight: 600, classList: classList(),
    parentElement: track,
    querySelector: selector => selector.includes('.work-vp') ? viewport : null,
    getBoundingClientRect() { reads.card++; return { top: Math.max(16, documentTop - window.scrollY) + visualShift }; }
  };
  track.querySelector = () => card;
  const document = {
    ...eventTarget(), body, documentElement: { classList: classList(), scrollHeight: 10000, clientHeight: 632 },
    querySelector: selector => selector.includes('.section.work') ? track : null,
    getElementById: id => ({ portfolio: design, bqPageStage: stage })[id]
  };
  vm.runInNewContext(moduleSource('portfolioMagicScroll', '  '), {
    window, document, clamp01: value => Math.min(1, Math.max(0, value)),
    getComputedStyle: element => ({ top: element === card ? '16px' : '0px', position: 'relative' }),
    requestAnimationFrame: callback => animation.request(callback), cancelAnimationFrame: id => animation.cancel(id),
    performance: { now: () => 0 }, setTimeout: () => 1, clearTimeout() {}
  });
  return {
    window, document, body, stage, design, track, card, reel, scrollCalls, reads,
    flush: () => animation.flush(),
    settleViewport() { const pending = [...timers.values()]; timers.clear(); pending.forEach(callback => callback()); },
    requestFrame: callback => animation.request(callback),
    setVisualShift(value) { visualShift = value; },
    setDocumentTop(value) { documentTop = value; },
    scrollTo(top) { window.scrollY = top; window.fire('scroll'); animation.flush(); }
  };
}

test('viewport height scales content and restores it without scroll-time writes', () => {
  const writes = [];
  let smallViewportHeight = 720;
  const window = { ...eventTarget(), innerHeight: 720 };
  const probe = { style: {}, setAttribute() {}, getBoundingClientRect: () => ({ height: smallViewportHeight }) };
  const document = {
    createElement: () => probe,
    body: { appendChild() {} },
    documentElement: { style: { setProperty: (name, value) => writes.push([name, value]) } }
  };
  // The first reading runs as a microtask, before any event can arrive.
  vm.runInNewContext(moduleSource('viewportContentScale'), { window, document, queueMicrotask: callback => callback() });
  assert.equal(window.__bqViewportScale, 1);
  assert.deepEqual(writes, [], 'scale 1 is the stylesheet default: <html> is not restyled for it');
  window.innerHeight = smallViewportHeight = 480;
  window.fire('resize');
  assert.equal(window.__bqViewportScale, .82, 'a short window stops at the reading floor');
  window.fire('resize');
  window.fire('scroll');
  assert.equal(writes.length, 1, 'unchanged dimensions and native scrolling do not write styles');
  window.innerHeight = 560;
  window.fire('resize');
  assert.equal(window.__bqViewportScale, .82, 'hiding phone browser chrome keeps the existing scale');
  assert.equal(writes.length, 1, 'chrome-only resize cannot rescale the reel after a scroll frame');
  window.innerHeight = smallViewportHeight = 320;
  window.fire('resize');
  assert.equal(window.__bqViewportScale, .82, 'the reading floor keeps controls usable');
  window.innerHeight = smallViewportHeight = 900;
  window.fire('resize');
  assert.equal(window.__bqViewportScale, 1, 'expanding restores the original composition');
  assert.deepEqual(writes.at(-1), ['--bq-viewport-scale', '1'], 'and writes it back');
});

test('a CSS viewport that settles after resize refreshes the fitted papers without a second resize', () => {
  let smallViewportHeight = 844, observeSize, refreshes = 0;
  const window = { ...eventTarget(), innerHeight: 844 };
  const probe = { style: {}, setAttribute() {}, getBoundingClientRect: () => ({ height: smallViewportHeight }) };
  const document = {
    createElement: () => probe,
    body: { appendChild() {} },
    documentElement: { style: { setProperty() {} } },
  };
  class ResizeObserver {
    constructor(callback) { observeSize = callback; }
    observe(target) { assert.equal(target, probe); }
  }
  vm.runInNewContext(moduleSource('viewportContentScale'), { window, document, ResizeObserver, queueMicrotask: callback => callback() });
  window.__bqViewportLayout = { refresh() { refreshes++; } };
  window.innerHeight = 568;
  window.fire('resize');
  assert.equal(window.__bqViewportScale, 1, 'the browser still reports the previous CSS height');
  smallViewportHeight = 568;
  observeSize();
  assert.equal(window.__bqViewportScale, .82, 'a 568 px viewport stops at the reading floor');
  assert.equal(refreshes, 1, 'all subscribed papers and the gallery refit after CSS settles');
  observeSize();
  window.fire('scroll');
  assert.equal(refreshes, 1, 'observer echoes and scrolling do not repeat fitting');
  smallViewportHeight = window.innerHeight = 844;
  observeSize();
  assert.equal(window.__bqViewportScale, 1, 'rotation back restores the full composition');
  assert.equal(refreshes, 2);
});

test('scroll blur suspension refreshes gallery controls without touching fixed navigation surfaces', () => {
  const timers = new Map();
  let id = 0;
  const controls = [{ style: style(), closest: () => null }, { style: style(), closest: () => null }];
  const dockWrites = [];
  const fixedStyle = () => ({
    setProperty(name, value) { dockWrites.push(['set', name, value]); },
    removeProperty(name) { dockWrites.push(['remove', name]); }
  });
  const dock = { style: fixedStyle(), closest: () => true };
  const dockCta = { style: fixedStyle(), closest: () => true };
  const window = eventTarget();
  const document = { ...eventTarget(), documentElement: { classList: classList() },
    querySelectorAll(selector) {
      assert.ok(selector.includes('.tab-card') && selector.includes('.load-more-btn'));
      assert.ok(!selector.includes('.to-top'), 'the opaque go-up control never rebuilds a blur layer during scrolling');
      return [...controls, dock, dockCta];
    }
  };
  const start = main.indexOf('  (function scrollState() {');
  const end = main.indexOf('\n\n  (function portfolioMagicScroll()', start);
  vm.runInNewContext(main.slice(start, end), {
    window, document,
    setTimeout: callback => { timers.set(++id, callback); return id; },
    clearTimeout: key => timers.delete(key)
  });
  window.fire('wheel');
  assert.ok(controls.every(el => el.style['backdrop-filter'] === 'none'));
  controls.push({ style: style(), closest: () => null });
  window.fire('bq:gallery-built');
  assert.ok(controls.every(el => el.style['backdrop-filter'] === 'none'), 'new controls remain unblurred during the same gesture');
  [...timers.values()].forEach(callback => callback());
  assert.ok(controls.every(el => !el.style['backdrop-filter']), 'the authored glass returns only at rest');
  assert.equal(document.documentElement.classList.contains('bq-scrolling'), false);
  for (let i = 0; i < 3; i++) {
    window.fire('wheel');
    [...timers.values()].forEach(callback => callback());
  }
  assert.deepEqual(dockWrites, [], 'scrolling, idle, reversals and gallery rebuilds never recreate the dock or its CTA filter surface');
});

test('a scaled gallery scrolls one physical pixel per native pixel and reaches its real end', () => {
  const page = workFixture({ scale: .5 });
  assert.equal(page.track.style['--work-track-h'], '1900px', '2600 logical pixels draw as 1300 physical pixels');
  page.scrollTo(1484);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0) scale(0.5)');
  page.scrollTo(1734);
  assert.equal(page.reel.style.transform, 'translate3d(0,-700px,0) scale(0.5)', 'the reel stops after its last visible pixel');
});

test('height shrink and restore preserve the same logical gallery reading position', () => {
  const page = workFixture();
  page.scrollTo(1484);
  page.window.__bqViewportScale = .5;
  page.window.fire('resize');
  page.flush();
  assert.equal(page.window.scrollY, 1234);
  assert.equal(page.reel.style.transform, 'translate3d(0,-250px,0) scale(0.5)');
  page.window.__bqViewportScale = 1;
  page.window.fire('resize');
  page.flush();
  assert.equal(page.window.scrollY, 1484);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
});

test('scaling during native movement does not rewind mobile scrolling', () => {
  const page = workFixture();
  page.scrollTo(1484);
  page.window.__bqViewportScale = .75;
  page.window.scrollY = 1564;
  page.window.fire('resize');
  page.window.fire('scroll');
  page.flush();
  assert.equal(page.window.scrollY, 1564);
  assert.equal(page.reel.style.transform, 'translate3d(0,-580px,0) scale(0.75)');
  assert.deepEqual(page.scrollCalls, [], 'browser chrome changes must not interrupt momentum');
});

test('Load more preserves the reading offset at a reduced height', () => {
  const page = workFixture({ scale: .5 });
  page.scrollTo(1734); // 50px into the end hold after the scaled 700px reel.
  page.window.__bqPrepareWorkAppend();
  page.reel.scrollHeight = 4600;
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '2900px');
  assert.equal(page.window.scrollY, 1684);
  assert.equal(page.reel.style.transform, 'translate3d(0,-700px,0) scale(0.5)');
  page.scrollTo(1934);
  assert.equal(page.reel.style.transform, 'translate3d(0,-950px,0) scale(0.5)');
});

for (const resizeFirst of [true, false]) {
  test(`mobile resize and scroll share one portfolio paint with ${resizeFirst ? 'resize' : 'scroll'} first`, () => {
    const page = workFixture();
    page.scrollTo(1484);
    page.reads.track = 0;
    page.reads.card = 0;
    page.window.scrollY = 1564;
    const resize = () => page.window.visualViewport.fire('resize');
    const scroll = () => page.window.fire('scroll');
    if (resizeFirst) { resize(); scroll(); }
    else { scroll(); resize(); }
    // Window resize and a media correction may join the same mobile frame.
    page.window.fire('resize');
    page.window.fire('bq:gallery-dimensions');
    page.flush();
    assert.equal(page.reads.card, 0, 'visibility uses the measured sticky bounds');
    assert.equal(page.reads.track, 2, 'only resize preservation and the new origin need layout');
    assert.equal(page.reel.style.transform, 'translate3d(0,-580px,0)');
    assert.equal(page.window.scrollY, 1564, 'coalescing must preserve live native scroll momentum');
    assert.deepEqual(page.scrollCalls, []);
  });
}

function focusedGalleryControl({ keyboard }) {
  const page = workFixture();
  const loadMore = {
    contentTop: 1950,
    closest: selector => selector.includes('.section.work') ? page.track : null,
    matches: selector => selector === ':focus-visible' && keyboard,
    getBoundingClientRect() { return { top: this.contentTop, height: 48 }; }
  };
  page.reel.contains = target => target === loadMore;
  page.reel.getBoundingClientRect = () => ({ top: 0 });
  // Allow the complete appended gallery in the real mapper, with the reader
  // still at their old position and the button initially visible there.
  page.reel.scrollHeight = 4600;
  page.window.fire('bq:gallery-built');
  page.flush();
  page.scrollTo(2484);
  const start = main.indexOf("  document.addEventListener('focusin', (event) => {", main.indexOf('(function featuredPaperStack() {'));
  const end = main.indexOf('\n  const bindStack =', start);
  assert.ok(start >= 0 && end > start, 'the actual paper focus listener is available');
  vm.runInNewContext(main.slice(start, end), {
    window: page.window, document: page.document, requestAnimationFrame: page.requestFrame
  });
  return { page, loadMore };
}

test('pointer focus does not follow Load more after appended cards move the button', () => {
  const { page, loadMore } = focusedGalleryControl({ keyboard: false });
  page.document.fire('focusin', { target: loadMore });
  // The click appends new cards before a queued focus frame could run.
  loadMore.contentTop += 2000;
  page.flush();
  assert.equal(page.window.scrollY, 2484, 'pointer activation must keep the current gallery reading position');
  assert.deepEqual(page.scrollCalls, [], 'pointer focus must not issue a second scroll to the moved Load more button');
});

for (const scale of [1, .5]) test(`native gallery scrolling at scale ${scale} uses no geometry reads and preserves its handoff`, () => {
  const page = workFixture({ scale });
  page.reads.track = page.reads.card = 0;
  const overflow = 2600 * scale - 600;
  for (let offset = 0; offset <= overflow; offset += 50) {
    page.scrollTo(984 + offset);
    assert.equal(page.track.querySelector().style.visibility, 'visible');
    assert.equal(page.reel.style.transform, `translate3d(0,${-offset}px,0)${scale === 1 ? '' : ` scale(${scale})`}`);
  }
  page.scrollTo(984 + overflow + 599);
  assert.equal(page.track.querySelector().style.visibility, 'visible', 'the card remains pinned through the next paper rise');
  page.scrollTo(984 + overflow + 610);
  assert.equal(page.track.querySelector().style.visibility, 'hidden', 'the carrier hides only after it unpins');
  page.scrollTo(984 + overflow + 300);
  assert.equal(page.track.querySelector().style.visibility, 'visible', 'reverse scrolling restores the held gallery');
  assert.deepEqual(page.reads, { track: 0, card: 0 }, 'the hot scroll path performs arithmetic only');
});

test('keyboard focus still maps an offscreen gallery control into view', () => {
  const { page, loadMore } = focusedGalleryControl({ keyboard: true });
  page.document.fire('focusin', { target: loadMore });
  loadMore.contentTop += 2000;
  page.flush();
  // Button bottom 3998 minus the viewport's safe bottom 504 gives a reel
  // offset of 3494; the work track starts at document y=984.
  assert.equal(page.window.scrollY, 4478, 'keyboard navigation must reveal its focused control');
  assert.deepEqual(page.scrollCalls, [4478]);
});

test('Load more during the end hold preserves the old images instead of jumping to the new reel end', () => {
  const page = workFixture();
  page.scrollTo(3034); // 50px into the hold after the old 2000px reel end.
  assert.equal(page.reel.style.transform, 'translate3d(0,-2000px,0)');
  const loadMore = eventTarget();
  page.window.__bqRenderGallery = () => { page.reel.scrollHeight = 4600; };
  const start = main.indexOf("  document.getElementById('loadMoreBtn')?.addEventListener('click', () => {");
  const end = main.indexOf('\n  /* Show fewer', start);
  assert.ok(start >= 0 && end > start, 'the actual Load more click handler is available');
  vm.runInNewContext(main.slice(start, end), {
    window: page.window,
    document: { getElementById: id => id === 'loadMoreBtn' ? loadMore : null },
    clearWorkOverflowFloor() {}
  });
  loadMore.fire('click');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '5200px', 'the appended cards extend the gallery track');
  assert.equal(page.reel.style.transform, 'translate3d(0,-2000px,0)', 'the same images remain under the reader after append');
  assert.equal(page.window.scrollY, 2984, 'only the old 50px hold is released, without jumping to the new bottom');
  assert.deepEqual(page.scrollCalls, [2984]);

  page.scrollTo(3234);
  page.reel.scrollHeight = 4800;
  page.window.fire('bq:gallery-counts');
  page.flush();
  assert.equal(page.window.scrollY, 3234, 'later measurements must preserve the new reading position, not reuse the append snapshot');
  assert.equal(page.reel.style.transform, 'translate3d(0,-2250px,0)');
});

test('resetting the gallery clears a pending append reading position', () => {
  const page = workFixture();
  page.scrollTo(2484);
  page.window.__bqPrepareWorkAppend();
  page.window.__bqResetWorkReel();
  page.reel.scrollHeight = 4600;
  page.flush();
  assert.equal(page.window.scrollY, 984, 'a category reset must retain the start of the reel');
  assert.equal(page.reel.style.transform, 'translate3d(0,0px,0)');
});

test('Load more preserves native movement that has not reached its animation frame', () => {
  const page = workFixture();
  page.scrollTo(1484);
  page.window.scrollY = 1564;
  page.window.fire('scroll');
  page.window.__bqPrepareWorkAppend();
  page.reel.scrollHeight = 4600;
  page.flush();
  assert.equal(page.window.scrollY, 1564, 'append must not rewind the latest native movement to the previous frame');
  assert.equal(page.reel.style.transform, 'translate3d(0,-580px,0)');
  assert.deepEqual(page.scrollCalls, []);
});

for (const { from, to, reelY, phase } of [
  { from: 1484, to: 1564, reelY: 580, phase: 'reading' },
  { from: 2964, to: 3034, reelY: 2000, phase: 'entering the end hold' },
  { from: 1484, to: 5000, reelY: 2000, phase: 'leaving the gallery' },
]) test(`a viewport resize cannot rewind native scrolling while ${phase}`, () => {
  const page = workFixture();
  page.scrollTo(from);
  page.window.visualViewport.fire('resize');
  // Browser chrome can resize before the scroll event from the same touch
  // movement. The pending remeasure must not restore the last painted offset.
  page.window.scrollY = to;
  page.window.fire('scroll');
  page.flush();
  assert.equal(page.window.scrollY, to);
  assert.equal(page.reel.style.transform, `translate3d(0,-${reelY}px,0)`);
  assert.deepEqual(page.scrollCalls, [], 'unchanged geometry must leave native scroll momentum alone');
});

test('a layout resize still preserves the reading image when no native scroll is pending', () => {
  const page = workFixture();
  page.scrollTo(1484);
  page.setDocumentTop(1200);
  page.window.visualViewport.fire('resize');
  page.flush();
  assert.equal(page.window.scrollY, 1684);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
});

test('a corrected gallery media size refreshes the reel height without moving the reader', () => {
  const page = workFixture();
  page.scrollTo(1484);
  page.reel.scrollHeight = 2800;
  page.window.fire('bq:gallery-dimensions');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3400px');
  assert.equal(page.window.scrollY, 1484);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
});

test('a queued gallery measurement deferred by a toolbar resize resumes after settling', () => {
  const page = workFixture({ viewportGate: true });
  page.scrollTo(1484);
  page.reel.scrollHeight = 2800;
  page.window.fire('bq:gallery-dimensions');
  // Content queued a frame first. The toolbar starts resizing before that
  // frame runs, so remeasure itself must defer and release its queued id.
  page.window.innerHeight += 30;
  page.window.visualViewport.fire('resize');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3200px');
  page.scrollTo(1564);
  page.settleViewport();
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3400px', 'the deferred RAF must not leave the measure queue latched');
  assert.equal(page.window.scrollY, 1564, 'native movement during the toolbar animation stays authoritative');
  assert.equal(page.reel.style.transform, 'translate3d(0,-580px,0)');
  assert.deepEqual(page.scrollCalls, []);
  page.reel.scrollHeight = 3000;
  page.window.fire('bq:gallery-dimensions');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3600px', 'later content updates still measure normally');
});

test('menu transitions freeze portfolio geometry and refresh it after closure', () => {
  const page = workFixture();
  page.scrollTo(1484);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
  page.body.classList.add('menu-open', 'menu-revealed');
  page.setVisualShift(-240);
  page.reel.scrollHeight = 3000;
  page.window.fire('resize');
  page.window.visualViewport.fire('resize');
  page.window.fire('scroll');
  page.flush();
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)', 'the transformed menu preview must retain its reading position');
  assert.equal(page.track.style['--work-track-h'], '3200px', 'menu geometry must not be measured during the transition');
  assert.deepEqual(page.scrollCalls, [], 'resizing the menu must not compensate for its temporary visual shift');
  page.body.classList.remove('menu-open', 'menu-revealed');
  page.body.classList.add('menu-closing');
  page.window.fire('resize');
  page.window.fire('scroll');
  page.flush();
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
  assert.equal(page.track.style['--work-track-h'], '3200px');
  assert.deepEqual(page.scrollCalls, []);
  page.body.classList.remove('menu-closing');
  page.setVisualShift(0);
  page.document.fire('bq:menu-closed');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3600px', 'closing the menu must measure gallery content that changed while it was open');
  assert.equal(page.window.scrollY, 1484, 'closing the menu must preserve the same gallery image under the reader');
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
  page.scrollTo(1564);
  assert.equal(page.reel.style.transform, 'translate3d(0,-580px,0)', 'the reel must not retain a rectangle measured while the menu was transformed');
});

for (const menuState of ['menu-open', 'menu-closing']) {
  test(`a scroll frame cancelled while ${menuState} cannot replace the saved gallery reading offset`, () => {
    const page = workFixture();
    page.scrollTo(1484);
    page.body.classList.add(menuState);
    page.window.fire('scroll');
    page.window.fire('resize');
    page.flush();
    // A viewport/layout change while the menu is visible moves the track.
    // Its ignored scroll event must not survive into the close measurement.
    page.setDocumentTop(1200);
    page.body.classList.remove(menuState);
    page.document.fire('bq:menu-closed');
    page.flush();
    assert.equal(page.window.scrollY, 1684);
    assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)');
    assert.deepEqual(page.scrollCalls, [1684], 'closing must restore the same image after the origin changed');
  });
}

test('returning to the Design Room refreshes work offsets without waiting for a ResizeObserver', () => {
  const page = workFixture();
  page.body.dataset.room = 'bio';
  page.design.classList.add('is-hidden');
  page.reel.scrollHeight = 0;
  page.document.fire('bq:route', { detail: { room: 'bio' } });
  page.window.fire('resize');
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3200px', 'hidden route geometry must not replace the visible gallery measurement');
  page.setDocumentTop(1200);
  page.reel.scrollHeight = 3000;
  page.body.dataset.room = 'portfolio';
  page.design.classList.remove('is-hidden');
  page.document.fire('bq:route', { detail: { room: 'portfolio' } });
  page.flush();
  assert.equal(page.track.style['--work-track-h'], '3600px', 'route entry must measure the updated gallery height without an observer');
  page.scrollTo(1684);
  assert.equal(page.reel.style.transform, 'translate3d(0,-500px,0)', 'route entry must refresh the 200px origin change');
  page.scrollTo(3384);
  assert.equal(page.reel.style.transform, 'translate3d(0,-2200px,0)', 'new gallery content must remain reachable beyond the previous scroll limit');
});

test('the arriving footer toggles its classes only on a change and never restyles the page through <html>', () => {
  const animation = frames();
  const writes = [], classChanges = [];
  let footerTop = 3000;
  const footer = { getBoundingClientRect: () => ({ top: footerTop }) };
  const root = { style: { setProperty(name, value) { writes.push([name, value]); } } };
  const body = { classList: { toggle(name, value) { classChanges.push([name, value]); } } };
  const document = { ...eventTarget(), documentElement: root, body, querySelector: () => footer };
  const window = { ...eventTarget(), innerHeight: 800, matchMedia: () => ({ matches: false }) };
  vm.runInNewContext(moduleSource('footerColourScene'), {
    window, document, requestAnimationFrame: callback => animation.request(callback), setTimeout: () => 1
  });
  const initialWrites = writes.length, initialClasses = classChanges.length;
  for (let index = 0; index < 20; index++) { window.fire('scroll'); animation.flush(); }
  assert.equal(writes.length, initialWrites);
  assert.equal(classChanges.length, initialClasses);
  footerTop = 624;
  window.fire('scroll'); animation.flush();
  assert.equal(writes.length, 0, 'the colour variables are invisible (polish.css makes their readers transparent): no <html> writes');
  assert.ok(classChanges.some(([name, on]) => name === 'footer-arriving' && on === true), 'the arriving state still turns on');
  const changedClasses = classChanges.length;
  window.fire('scroll'); animation.flush();
  assert.equal(classChanges.length, changedClasses);
});

test('as the last card of the Design Room the gallery ends with its reel and stays painted as it leaves', () => {
  const page = workFixture({ lastCard: true });
  assert.equal(page.track.style['--work-track-h'], '2600px', 'card + reel only: no hold for a next sheet that does not exist');
  page.scrollTo(2984);
  assert.equal(page.reel.style.transform, 'translate3d(0,-2000px,0)', 'the reel reaches its last image while the card is pinned');
  page.scrollTo(3284);
  assert.equal(page.reel.style.transform, 'translate3d(0,-2000px,0)', 'leaving the room keeps the last images in place');
  assert.notEqual(page.card.style.visibility, 'hidden', 'nothing covers the last card, so it is never hidden while it leaves');
  assert.deepEqual(page.scrollCalls, [], 'native scrolling only');
});
