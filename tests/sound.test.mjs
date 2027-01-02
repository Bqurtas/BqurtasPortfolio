import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const site = new URL('../preview_site/', import.meta.url);
const read = (name) => readFile(new URL(name, site), 'utf8');
const source = await read('js/sound.js');
/* the tables of sound.js, read as it reads them */
const table = (name) => {
  const from = source.indexOf(`const ${name} = {`);
  return Function(`return ${source.slice(source.indexOf('{', from), source.indexOf('\n  };', from) + 4)}`)();
};
const TAKES = table('TAKES'), LOOPS = table('LOOPS'), SCORE = table('SCORE'), ROOMS = table('ROOMS'), TABS = table('TABS');
const TOUCH = Function(`return ${source.slice(source.indexOf('[', source.indexOf('const TOUCH = [')), source.indexOf('\n  ];', source.indexOf('const TOUCH = [')) + 4)}`)();
const known = new Set([...Object.keys(TAKES), ...Object.keys(LOOPS)]);

test('every sound has its recording, and every recording its sound', async () => {
  const named = [...Object.values(TAKES), ...Object.values(LOOPS)].map(([address]) => address.split('?')[0].split('/').pop()).sort();
  assert.deepEqual(named, (await readdir(new URL('assets/sound/', site))).filter((name) => !name.startsWith('.')).sort());
});

test('every card that plays in time has a sound, and no card asks for one that does not exist', async () => {
  const scenes = (await readdir(new URL('js/scenes/', site))).filter((name) => name.endsWith('.js'));
  const code = (await Promise.all([...scenes.map((name) => `js/scenes/${name}`), 'js/main.js', 'js/enhance.js', 'js/film.js', 'js/behance.js'].map(read))).join('\n');
  const asked = [...code.matchAll(/(?:ctx|__bqSound)\??\.(?:cue|hold)(?:\?\.)?\(\s*(\[[^\]]+\]|'[a-z]+'|\w+ \? '[a-z]+' : '[a-z]+')/g)].flatMap(([, names]) => [...names.matchAll(/'([a-z]+)'/g)].map(([, name]) => name));
  assert.ok(asked.length > 25);
  const scored = Object.values(SCORE).flatMap((score) => [score.pin, score.rest, score.loop?.[0], ...(score.at || []).map(([, name]) => name), ...(score.also || [])]).filter(Boolean);
  for (const name of [...asked, ...scored, ...Object.values(ROOMS)]) assert.ok(known.has(name), `no recording is called ${name}`);

  const html = await read('index.html');
  const cards = [...html.matchAll(/<[a-z]+\b[^>]*\bdata-scene="([^"]+)"[^>]*>/g)];
  assert.ok(cards.length > 30);
  for (const [tag, scene] of cards) {
    const names = [/\bid="([^"]+)"/.exec(tag)?.[1], ...(/\bclass="([^"]+)"/.exec(tag)?.[1].split(' ') || []), scene];
    assert.ok(names.some((name) => SCORE[name]), `${scene} (${names[0] || names[1]}) makes no sound`);
  }
});

test('one button on each bar turns the sound off; until somebody does, it is on', async () => {
  const html = await read('index.html');
  for (const id of ['soundToggle', 'soundToggleM']) assert.match(html, new RegExp(`<button[^>]*id="${id}"[^>]*role="switch"|<button[^>]*role="switch"[^>]*id="${id}"`));
  assert.match(source, /let on = !\(word === 'off' && Date\.now\(\) - seen < VISIT\)/);
});

test('whatever a visitor presses is heard: every tab as its own kind of work, every other control by the first line that fits it', async () => {
  const html = await read('index.html');
  const tabs = [...html.matchAll(/<button class="tab[^"]*"[^>]*data-filter="([a-z]+)"/g)].map(([, kind]) => kind);
  assert.equal(tabs.length, 12);
  assert.deepEqual(Object.keys(TABS).sort(), [...tabs].sort());
  assert.equal(new Set(Object.values(TABS)).size, tabs.length, 'no two tabs sound the same');
  for (const name of [...Object.values(TABS), ...TOUCH.map(([, name]) => name).filter(Boolean)]) assert.ok(known.has(name), `no recording is called ${name}`);
  for (const [control, name] of [['#loadMoreBtn', 'deal'], ['#loadLessBtn', 'gather'], ['#loadCollapseBtn', 'gather'], ['#langPopBtn', 'type']]) {
    assert.ok(html.includes(`id="${control.slice(1)}"`), control);
    assert.equal(TOUCH.find(([selector]) => selector.split(', ').includes(control))?.[1], name);
  }
  assert.match(TOUCH.at(-1)[0], /a\[href\], button/, 'and everything else clicks');
  assert.match(await read('js/main.js'), /__bqSound\?\.tab\(tab\.dataset\.filter\)/);
});

test('the New Year greeting asks only for sounds that exist', async () => {
  const { NEW_YEAR_JS } = await import('../functions/_new-year.js');
  const asked = [...NEW_YEAR_JS.matchAll(/(?:heard|cue)\('([a-z]+)'/g)].map(([, name]) => name);
  assert.deepEqual([...new Set(asked)].sort(), ['firework', 'newyear', 'rocket']);
  for (const name of asked) assert.ok(TAKES[name], name);
});

test('his name is heard as the splash writes it, and never in the hero, which writes it again every few seconds', async () => {
  const splash = (await read('js/film.js')).match(/__bqSound\?\.hold\('pen'/g) || [];
  assert.equal(splash.length, 2, 'both writers of the splash');
  assert.doesNotMatch(await read('js/scenes/ai-build.js'), /'pen'[^:;]*\)|__bqSound/);
  assert.equal(JSON.stringify(SCORE.aiBuild).includes('"pen"'), false);
  assert.equal(ROOMS.design, undefined, 'nor a pencil as the visitor comes home');
});

/* The engine itself in a small stand-in for an iPhone's Safari: sound begins only inside a press that counts
   (the finger coming down does not), and a timer runs fifty times as fast. */
const visit = async (kept = {}, { safari = true, allows = false, phone = true } = {}) => {
  const contexts = [], asked = [], heard = [], plain = [], listeners = {};
  let now = 1000, counts = allows, finger = false;
  const param = () => ({ value: 1, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = (more) => ({ gain: param(), connect() {}, disconnect() {}, ...more });
  class AudioContext {
    constructor() { this.state = 'suspended'; contexts.push(this); }
    get currentTime() { return this.stuck ?? now / 1000; }
    createGain() { return node(); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBufferSource() { const source = node({ playbackRate: param(), start() { heard.push(source.buffer.name); }, stop() {} }); return source; }
    decodeAudioData({ name }, done) { done({ name, duration: 1, numberOfChannels: 1, sampleRate: 1000, getChannelData: () => new Float32Array(9000) }); }
    resume() { return new Promise((done) => { if (this.freed ||= counts) { this.state = 'running'; done(); } }); }
    async suspend() { this.state = 'suspended'; }
    async close() { this.state = 'closed'; }
  }
  const control = (selector) => { const own = []; const it = { own, setAttribute() {}, addEventListener: (type, work) => own.push(work), closest: (wanted) => (wanted.split(', ').includes(selector) ? it : null) }; return it; };
  const button = control('#soundToggleM'), link = control('a[href]');
  const document = { documentElement: { dataset: {} }, readyState: 'interactive', hidden: false, getElementById: (id) => (id === 'soundToggleM' ? button : null), addEventListener: (type, work) => (listeners[type] ||= []).push(work) };
  const navigator = { ...(safari ? { audioSession: { type: 'auto' } } : {}), userActivation: { get isActive() { return counts; } } };
  /* an <audio> element: Safari opens it for a finger that is only set down, Android's Chrome does not; plain = the seconds of what it played */
  class Audio {
    constructor(src) { this.src = src; }
    async play() { this.open ||= counts || (finger && safari); if (!this.open) throw Object.assign(new Error('no gesture'), { name: 'NotAllowedError' }); if (this.src !== 'blob:0.48') plain.push(Number(this.src.slice(5))); }
    pause() {}
  }
  class Blob { constructor([bytes]) { this.seconds = (bytes.byteLength - 44) / 2000; } }
  const URL = { createObjectURL: (blob) => `blob:${blob.seconds}`, revokeObjectURL() {} };
  const every = (work, ms) => setInterval(work, ms / 50).unref();
  const fetch = async (address) => { const name = address.split('/').pop().split('.')[0]; asked.push(name); return { ok: true, arrayBuffer: async () => ({ name }) }; };
  const later = (work, ms = 0, ...rest) => setTimeout(work, ms / 50, ...rest);
  const rest = (ms = 20) => new Promise((done) => setTimeout(done, ms));
  const window = { AudioContext, Audio, fetch, addEventListener() {}, matchMedia: () => ({ matches: phone }) };
  /* a film with its sound on; gone() = its window is closed as it plays: only the film itself hears it stop */
  class Film {
    constructor() { Object.assign(this, { paused: false, ended: false, muted: false, volume: 1, own: {} }); }
    addEventListener(type, work) { (this.own[type] ||= new Set()).add(work); }
    gone() { this.paused = true; this.own.pause?.forEach((work) => work({ type: 'pause', target: this })); }
  }
  Function('window', 'document', 'navigator', 'localStorage', 'performance', 'fetch', 'setTimeout', 'HTMLMediaElement', 'URL', 'Blob', 'setInterval', source)(window, document, navigator,
    { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } }, { now: () => now }, fetch, later, Film, URL, Blob, every);
  const fire = (type, target) => listeners[type]?.forEach((work) => work({ type, target, isTrusted: true }));
  const press = async (target, types = ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click']) => {
    for (const type of types) { counts = allows || !['pointerdown', 'touchstart'].includes(type); finger = true; fire(type, target); finger = false; await null; await null; }
    target.own.forEach((work) => work());
    counts = allows;
    await rest();
    now += 1000;
  };
  /* a finger set down that moves the page: no press comes of it, but a card comes into its place */
  const scroll = async (name) => {
    finger = true;
    for (const type of ['pointerdown', 'touchstart']) fire(type, document);
    finger = false;
    await rest();
    const sheet = { id: '', classList: [] };
    window.__bqSound.scene(sheet, name, { active: false });
    window.__bqSound.scene(sheet, name, { p: .1, pace: .6, active: true });
    await rest();
    now += 2000;
  };
  await rest(60);
  const film = () => { const it = new Film(); fire('play', it); return it; };
  return { contexts, asked, heard, plain, kept, button, link, press, scroll, film, session: navigator.audioSession, sound: () => document.documentElement.dataset.sound };
};

test('the sound begins by itself with the first press, whose files are there before it', async () => {
  const page = await visit();
  assert.deepEqual([...page.asked].sort(), ['click', 'key', 'page', 'pop', 'switch']);
  assert.equal(page.contexts.length, 1, 'asked for at once, in case the browser allows it');
  assert.deepEqual(page.heard, [], 'this one does not');
  await page.press(page.link);
  assert.equal(page.contexts[0].state, 'running');
  assert.deepEqual(page.heard, ['click'], 'the press that wakes the page is heard');
  assert.equal(page.asked.length, 5, 'and nothing is fetched twice');
});

test('an iPhone whose silent switch is on lets it be heard, until the visitor turns it off', async () => {
  const page = await visit();
  assert.equal(page.session.type, 'playback');
  await page.press(page.link);
  await page.press(page.button);
  assert.deepEqual([page.sound(), page.kept.bq_sound.split(' ')[0], page.contexts[0].state, page.session.type], ['off', 'off', 'suspended', 'auto']);
  const next = await visit(page.kept);
  await next.press(next.link);
  assert.deepEqual([next.sound(), next.contexts.length, next.asked.length, next.session.type], ['off', 0, 0, 'auto'], 'a visitor who wants silence has it, and fetches nothing');
  await next.press(next.button);
  assert.deepEqual([next.sound(), next.contexts[0].state, next.heard.join(), next.session.type], ['on', 'running', 'switch', 'playback']);
});

test('the sound button pressed in a page that is still silent is heard, and does not turn the sound off', async () => {
  for (const types of [undefined, ['click']]) {   // a finger; a screen reader, which sends the click alone
    const page = await visit();
    await page.press(page.button, types);
    assert.deepEqual([page.sound(), page.heard.join()], ['on', 'switch']);
    await page.press(page.button, types);
    assert.equal(page.sound(), 'off', 'the second press does');
  }
});

test('after a call that leaves the phone\'s sound standing still, the next press brings it back', async () => {
  const page = await visit();
  await page.press(page.link);
  page.contexts[0].stuck = page.contexts[0].currentTime;
  await page.press(page.link);
  await page.press(page.link);
  assert.deepEqual(page.contexts.map(({ state }) => state), ['closed', 'running']);
  const before = page.heard.length;
  await page.press(page.link);
  assert.deepEqual([page.contexts.length, page.heard.length], [2, before + 1], 'and it stays');
});

test('on an iPhone the first finger set down is heard, even when it only scrolls, and the first tap hands over', async () => {
  const phone = await visit();
  await phone.scroll('statement');
  assert.deepEqual(phone.plain, [1.13], 'the card that came into its place, by an <audio> element');
  assert.deepEqual(phone.heard, []);
  await phone.press(phone.link);
  assert.deepEqual(phone.heard, ['click']);
  await phone.scroll('pages');
  assert.deepEqual(phone.heard, ['click', 'page']);
  assert.equal(phone.plain.length, 1, 'nothing is played twice');
});

test('whoever has heard it while scrolling turns it off with the first press of its button', async () => {
  const phone = await visit();
  await phone.scroll('statement');
  await phone.press(phone.button);
  assert.equal(phone.sound(), 'off');
  await phone.scroll('pages');
  assert.deepEqual([phone.plain, phone.heard], [[1.13], []]);
});

test('a phone that waits for a tap is not asked twice, and its tap is heard as before', async () => {
  const phone = await visit({}, { safari: false });
  await phone.scroll('statement');
  await phone.scroll('pages');
  assert.deepEqual([phone.plain, phone.heard], [[], []]);
  await phone.press(phone.link);
  assert.deepEqual(phone.heard, ['click']);
});

test('where the browser or an app allows it, the sound begins with the page, on a phone and on a computer, from the first visit', async () => {
  for (const phone of [true, false]) assert.equal((await visit({}, { safari: false, allows: true, phone })).contexts[0]?.state, 'running');
});

test('a visitor\'s silence lasts for the visit, and the next visit begins with its sound', async () => {
  const minutes = (count) => `off ${Date.now() - count * 6e4}`;
  for (const [stored, sound] of [[minutes(1), 'off'], [minutes(29), 'off'], [minutes(31), 'on'], ['off', 'on'], ['on', 'on']]) {
    assert.equal((await visit({ bq_sound: stored })).sound(), sound, stored);
  }
});

test('a film silences the site only while it plays, also when its window is closed in the middle of it', async () => {
  const page = await visit();
  await page.press(page.link);
  const film = page.film();
  await page.press(page.link);
  assert.equal(page.heard.length, 1, 'nothing over the film');
  film.gone();
  await page.press(page.link);
  assert.equal(page.heard.length, 2, 'and the site is heard again');
});

test('a finger that slides over the opening is a touch like any other, so an Android phone is heard from it', async () => {
  const css = await readFile(new URL('../preview_site/css/film.css', import.meta.url), 'utf8');
  assert.match(css, /:root\.film-splashing \.film-splash \{[^}]*touch-action: pinch-zoom;/);
});
