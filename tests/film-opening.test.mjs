import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { buildDrawMap } from '../scripts/generate-logo-draw.mjs';

const site = new URL('../preview_site/', import.meta.url);
const film = await readFile(new URL('js/film.js', site), 'utf8');
const css = await readFile(new URL('css/film.css', site), 'utf8');
const html = await readFile(new URL('index.html', site), 'utf8');
const main = await readFile(new URL('js/main.js', site), 'utf8');
const splashPart = film.slice(film.indexOf('/* ═════ part: splash ═════ */'), film.indexOf('/* ═════ part: evidence ═════ */'));

/* A stand-in page for the opening: a class list, events, a clip whose play() we
   control, frames on demand and a clock we move by hand. */
function page({ pending = true, visible = true, play = 'ok', theme = 'light', splashVisibility = 'visible' } = {}) {
  let now = 0, frames = [], timers = [];
  const classes = (...names) => {
    const set = new Set(names);
    return { add: (...n) => n.forEach(x => set.add(x)), remove: (...n) => n.forEach(x => set.delete(x)),
      contains: x => set.has(x), toggle: (x, on) => (on ?? !set.has(x)) ? set.add(x) : set.delete(x), set };
  };
  const listeners = new Map();
  const on = target => ({
    addEventListener(type, fn) { const key = target + type; if (!listeners.has(key)) listeners.set(key, new Set()); listeners.get(key).add(fn); },
    removeEventListener(type, fn) { listeners.get(target + type)?.delete(fn); }
  });
  const fire = (target, type, event = {}) => [...(listeners.get(target + type) || [])].forEach(fn => fn(event));
  const root = { classList: classes('film-splashing', ...(pending ? ['bq-css-pending'] : [])), dataset: { theme } };
  const painted = [];
  const ctx = { putImageData() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }), createImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  const video = { ...on('video:'), currentTime: 0, readyState: 0, paused: true, ended: false, plays: 0, setAttribute() {}, load() {},
    pause() { this.paused = true; },
    play() {
      this.plays++;
      if (play === 'refuse') return Promise.reject(Object.assign(new Error('autoplay refused'), { name: 'NotAllowedError' }));
      this.paused = false; this.readyState = 4;
      return Promise.resolve();
    } };
  const holder = { dataset: { src: 'logo-write.mp4', draw: 'logo-draw.bin' }, classList: classes(), append() {} };
  const el = { ...on('el:'), classList: classes(), style: { setProperty() {} }, removed: false,
    querySelector: () => holder, remove() { this.removed = true; } };
  const doc = { ...on('doc:'), visibilityState: visible ? 'visible' : 'hidden', hidden: !visible, prerendering: false,
    getElementById: id => (id === 'filmSplash' ? el : null),
    createElement: tag => (tag === 'video' ? video : { width: 0, height: 0, getContext: () => ctx }) };
  let begun = 0;
  const F = {
    doc, root,
    raf2: fn => frames.push(() => frames.push(fn)),
    beginHero: () => { begun++; }, keyFrame: frame => frame,
    loadDrawMap: () => Promise.resolve({ W: 900, H: 200, n: 0, idx: [], tq: [], al: [] }),
    PAPER: [244, 243, 239], INK: [20, 20, 20],
    namePainter: () => (p, tone) => painted.push([Math.round(p * 1000) / 1000, tone])
  };
  const context = {
    window: { __bqFilm: F }, performance: { now: () => now },
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; }, cancelAnimationFrame() {},
    setTimeout: (fn, ms = 0) => { timers.push({ at: now + ms, fn }); return timers.length; }, clearTimeout() {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: node => ({ visibility: node === el ? splashVisibility : 'visible', getPropertyValue: () => '61.8' }),
    addEventListener: on('win:').addEventListener, removeEventListener: on('win:').removeEventListener
  };
  vm.runInNewContext(splashPart, context);
  const flush = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
  return {
    root, el, holder, video, doc, F, painted, fire, get begun() { return begun; },
    async frame() { const list = frames; frames = []; list.forEach(fn => fn(now)); await flush(); },
    async advance(ms) {
      const until = now + ms;
      while (true) {
        timers.sort((a, b) => a.at - b.at);
        const due = timers[0] && timers[0].at <= until ? timers.shift() : null;
        const step = Math.min(until, due ? due.at : until, now + 16);
        now = step;
        if (due && due.at <= now) due.fn(); else timers.unshift(...(due ? [due] : []));
        await this.frame();
        if (now >= until && !(timers[0] && timers[0].at <= until)) break;
      }
    },
    async reveal() { root.classList.remove('bq-css-pending'); fire('win:', 'bq:css-ready'); await this.frame(); await this.frame(); }
  };
}

test('the opening starts on sight: nothing plays behind the startup gate or out of sight', async () => {
  const gated = page({ pending: true });
  await gated.advance(3000);
  assert.equal(gated.video.plays, 0, 'no clip and no clock while the page is still gated');
  assert.equal(gated.el.classList.contains('is-open'), false, 'the window cannot open unseen');
  await gated.reveal();
  assert.equal(gated.video.plays, 1, 'the clip starts on the first visible frames');

  const hidden = page({ pending: false, visible: false });
  await hidden.advance(3000);
  assert.equal(hidden.video.plays, 0);
  hidden.doc.visibilityState = 'visible'; hidden.doc.hidden = false;
  hidden.fire('doc:', 'visibilitychange');
  await hidden.frame(); await hidden.frame();
  assert.equal(hidden.video.plays, 1);
});

test('refused autoplay writes the name stroke by stroke from the map, never a still', async () => {
  const p = page({ pending: false, play: 'refuse' });
  await p.frame(); await p.frame();
  await p.advance(1200);
  const progress = p.painted.map(([value]) => value);
  assert.ok(progress.length > 20, 'many frames of writing, not one');
  assert.ok(progress.some(v => v > 0 && v < 0.5) && progress.some(v => v >= 0.5 && v < 1), 'the name grows over time');
  await p.advance(1500);
  assert.equal(Math.max(...progress, ...p.painted.map(([value]) => value)), 1);
  assert.equal(p.el.classList.contains('is-open'), true, 'the window opens once the name is written');
  assert.equal(p.holder.classList.contains('is-still'), false);
  assert.ok(p.painted.every(([, tone]) => tone === p.F.INK), 'ink on paper in light mode');
  await p.advance(100);
  assert.equal(p.begun, 0, 'the home opens on its first card: there is no hero to start');
  await p.advance(800);
  assert.equal(p.el.removed, true, 'the opening leaves the page');
  assert.equal(p.root.classList.contains('film-splashing'), false, 'and the scene engine is free to draw the first card');
});

test('a theme change during the opening writes in the new tone', async () => {
  const p = page({ pending: false, play: 'refuse' });
  await p.frame(); await p.frame();
  await p.advance(400);
  p.root.dataset.theme = 'dark';
  await p.advance(300);
  assert.equal(p.painted.at(-1)[1], p.F.PAPER);
});

test('the opening never shows a finished still; its markup, its paper and its place in the page', () => {
  assert.doesNotMatch(splashPart, /is-still|data-still|dataset\.still/);
  assert.doesNotMatch(css, /film-splash-write|\.is-still/);
  assert.match(html, /<span class="film-splash-name" data-src="assets\/film\/logo-write\.mp4\?v=[a-f0-9]{12}" data-draw="assets\/film\/logo-draw\.bin\?v=[a-f0-9]{12}">/);
  assert.ok(html.indexOf('id="filmSplash"') > html.indexOf('<body>') && html.indexOf('id="filmSplash"') < html.indexOf('<main'), 'the first thing in the page');
  // the shutters wear the brand's own white and black (Brand Kit 2026), never a new tint
  assert.match(css, /:root\.film-splashing \.film-splash \{\s*--fs-bg: #F4F3EF;/);
  assert.match(css, /:root\.film-splashing\[data-theme="dark"\] \.film-splash \{ --fs-bg: #141414; \}/);
  assert.match(film, /const PAPER = \[244, 243, 239\], INK = \[20, 20, 20\];/);
  assert.match(css, /\.film-splash > b:nth-child\(1\) \{ inset-block: 0 auto; block-size: calc\(var\(--film-splash-cut, var\(--film-cut, 61\.8%\)\) \+ 1px\); \}/);
  // the home has no hero any more: the opening starts none and reads no cut from one
  assert.doesNotMatch(splashPart, /beginHero|F\.hero/);
});

test('light visits never start dark, and the homepage alone starts the opening', () => {
  assert.match(html, /<meta name="color-scheme" content="light" \/>/);
  assert.match(html, /if \(root\.hasAttribute\('data-film'\) && !route\s+&& !\/\^#\(blog\|bio\|contact\|behance\|portfolio\)\\b\/\.test\(location\.hash\)\s+&& localStorage\.getItem\('bq_splash'\) !== 'off'\s+&& !window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\) \{\s+root\.classList\.add\('film-splashing'\);/);
  // the page never waits on film.js: main.js lifts an opening nobody claimed, or one whose failsafe ran out
  assert.match(main, /document\.addEventListener\('DOMContentLoaded', \(\) => \{\s+if \(!window\.__bqFilmSplash\) liftOpening\(\);/);
  assert.match(main, /event\.animationName === 'film-splash-failsafe-seen' \|\| !window\.__bqFilmSplash\) liftOpening\(\)/);
  // the name is centred in every language: a physical inset, no right-to-left flip
  assert.match(css, /\.film-splash-name \{\s+position: absolute;\s+left: 50%;/);
  assert.doesNotMatch(css, /\[dir="rtl"\] \.film-splash-name/);
  assert.match(css, /:root\.film-splashing body \{ overflow: hidden; \}/);
});

test('the failsafe counts from the first frame the opening can be seen', async () => {
  const gated = page({ pending: true });
  await gated.advance(2000);
  assert.equal(gated.el.classList.contains('is-seen'), false, 'not while gated');
  await gated.reveal();
  assert.equal(gated.el.classList.contains('is-seen'), true);
  const hidden = page({ pending: false, visible: false });
  await hidden.advance(8000);
  assert.equal(hidden.el.classList.contains('is-seen'), false, 'not while out of sight');
  hidden.doc.visibilityState = 'visible'; hidden.doc.hidden = false;
  hidden.fire('doc:', 'visibilitychange');
  assert.equal(hidden.el.classList.contains('is-seen'), true, 'in the same task as the tab is shown');
  assert.match(css, /:root\.film-splashing \.film-splash\.is-seen \{ animation-name: film-splash-failsafe-seen; \}/);
  assert.match(css, /@keyframes film-splash-failsafe-seen \{ to \{ visibility: hidden; pointer-events: none; \} \}/);
});

test('an opening the CSS failsafe already hid is retired at once, never brought back over the page', async () => {
  const late = page({ pending: false, splashVisibility: 'hidden' });   // film.js arrived after the 6.5 s failsafe
  assert.equal(late.el.removed, true);
  assert.equal(late.root.classList.contains('film-splashing'), false, 'the page is free to scroll');
  assert.equal(late.el.classList.contains('is-seen'), false, 'the failsafe is not restarted');
  await late.advance(3000);
  assert.equal(late.video.plays, 0, 'no opening plays over a page already in view');
  // behind the startup gate the body is hidden, so a hidden splash there is the normal case
  const gated = page({ pending: true, splashVisibility: 'hidden' });
  assert.equal(gated.el.removed, false);
  assert.equal(gated.root.classList.contains('film-splashing'), true);
  await gated.reveal();
  assert.equal(gated.video.plays, 1, 'the opening still plays on sight');
});

test('a clip still buffering at the first look hands the name to the map at once', async () => {
  const p = page({ pending: false });
  await p.frame(); await p.frame();                 // start(): play() resolves, readyState 4
  p.video.readyState = 2; p.video.currentTime = 0.3; // moving a little, but waiting for data
  await p.advance(650);
  assert.equal(p.video.paused, true, 'the clip is let go at 600 ms, as before');
  assert.ok(p.painted.length > 0 && p.painted[0][0] > 0.09 && p.painted[0][0] < 0.11, "the map starts at the clip's own time (0.3/3)");
});

test('a clip that stalls mid-name is finished by the map from where it stopped', async () => {
  const p = page({ pending: false });
  await p.frame(); await p.frame();                 // start(): the clip plays
  p.video.currentTime = 0.5; await p.advance(650);  // 600 ms: moving
  p.video.currentTime = 1.1; await p.advance(300);  // still moving
  await p.advance(300);                             // frozen at 1.1 s: stalled
  assert.equal(p.video.paused, true, 'the clip is let go');
  assert.ok(p.painted[0][0] > 0.35 && p.painted[0][0] < 0.4, "the map starts at the clip's own time (1.1/3)");
  await p.advance(2000);
  assert.equal(Math.max(...p.painted.map(([x]) => x)), 1);
  assert.equal(p.el.classList.contains('is-open'), true);
});

test('the write map records each pixel\'s keyed alpha and the moment it is first half lit', () => {
  const N = 900 * 200, count = 181;
  const frames = new Uint8Array(N * count).fill(20);
  // pixel 7 lights at frame 60 (1.0 s), pixel 9 at frame 150 (2.5 s), pixel 11 never
  for (let f = 60; f < count; f++) frames[f * N + 7] = 255;
  for (let f = 150; f < count; f++) frames[f * N + 9] = 140;
  const { rgb, ink } = buildDrawMap(frames, count);
  assert.equal(ink, 2);
  const at = i => ({ alpha: rgb[i * 3], q: (rgb[i * 3 + 1] << 2) | Math.round(rgb[i * 3 + 2] / 85) });
  assert.deepEqual(at(7), { alpha: 255, q: Math.round(1 / 3 * 1023) });
  assert.deepEqual(at(9), { alpha: Math.round(120 * 1.085), q: Math.round(2.5 / 3 * 1023) });
  assert.deepEqual(at(11), { alpha: 0, q: 0 });
});

test('the clip at the foot of every page is an ornament, never the page\'s own video', () => {
  const outro = html.match(/<div class="film-outro" data-film-outro hidden>\s*<video ([^>]*)>/)[1];
  assert.match(outro, /data-src="assets\/film\/logo-write\.mp4\?v=[a-f0-9]{12}"/);
  assert.doesNotMatch(outro, /(?:^|\s)src=/, 'an address here made Google list 71 pages under a video that is not theirs');
  // the address is given in one place, and only a visitor can lead there: a tap, a hand on the button, or the foot of the page coming near after a hand, a wheel or a key
  assert.equal(film.split('video.src = video.dataset.src').length, 2);
  const tap = film.slice(film.indexOf("button.addEventListener('click'"), film.indexOf('const p = video.play();'));
  assert.match(tap, /\n\s+clip\(\);[^\n]*\n\s+try \{/, 'the clip and the music are asked for together');
  const before = film.slice(film.indexOf('const ready = () => { music()'), film.indexOf("button.addEventListener('click'"));
  assert.match(before, /const come = \(\) => \{ someone = true; if \(near\) ready\(\); \};/);
  assert.match(before, /near = true;\n\s+if \(someone\) ready\(\);/, 'a robot with a very tall window sees the foot at once, and must not be handed the clip');
  assert.equal(before.split('ready()').length, 3);
});
