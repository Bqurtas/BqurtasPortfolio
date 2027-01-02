import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const authored = await readFile(new URL('../preview_site/js/enhance.js', import.meta.url), 'utf8');
const shared = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
const focusHelpers = shared.slice(shared.indexOf('window.__bqRing = '), shared.indexOf("document.addEventListener('DOMContentLoaded'"));
const start = authored.indexOf('  (function blog() {');
const reader = authored.indexOf('    /* ----- reader (', start);
const readerState = authored.indexOf('    let curSlug = null, pendingSlug = null;', reader);
const readerOpen = authored.indexOf('    const openReader =', readerState);
const readerClose = authored.indexOf('    const closeReaderDom =', readerOpen);
const readerNavigation = authored.indexOf('    rd.prev?.addEventListener', readerClose);
const readerRoutes = authored.indexOf('    /* deep-link + back/forward:', readerNavigation);
const readerReady = authored.indexOf('\n    renderPage();', readerRoutes);
const load = authored.indexOf('    const loadCmsPosts = () => {', reader);
const loaded = authored.indexOf('\n    try { window.__bqBlogCount = POSTS.length; } catch (e) {}   // initial', load);
assert.ok(start >= 0 && reader > start && load > reader && loaded > load);
assert.ok(readerState > reader && readerOpen > readerState && readerClose > readerOpen
  && readerNavigation > readerClose && readerRoutes > readerNavigation && readerReady > readerRoutes);
// Run the real index, preview, feed and reader dismissal/routing paths. Reader
// painting is replaced by a spy so no simulated layout or network is needed.
const source = authored.match(/^ {2}const keepWaw = .+$/m)[0] + '\n'
  + authored.slice(start, reader) + authored.slice(readerState, readerOpen)
  + authored.slice(readerClose, readerNavigation) + authored.slice(readerRoutes, readerReady)
  + authored.slice(load, loaded) + `
    renderPage();
    const initialLoad = loadCmsPosts();
    window.journal = { renderPage, loadCmsPosts, initialLoad };
  })();`;

function element(tagName = 'div') {
  const attributes = new Map(), listeners = new Map();
  let html = '', content = '';
  const el = {
    tagName: tagName.toUpperCase(), attributes, children: [], className: '',
    hidden: false, disabled: false, dataset: {}, style: {}, value: '',
    setAttribute(name, value) { attributes.set(name, String(value)); },
    removeAttribute(name) { attributes.delete(name); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    fire(type, options = {}) {
      const event = { button: 0, preventDefault() {}, ...options };
      return (listeners.get(type) || []).map(callback => callback(event));
    },
    appendChild(child) { child.parentNode = child.parentElement = el; el.children.push(child); return child; },
    insertBefore(child, before) {
      child.parentNode = child.parentElement = el;
      el.children.splice(el.children.indexOf(before), 0, child);
    },
    after(child) {
      child.parentNode = child.parentElement = el.parentNode;
      el.parentNode.children.splice(el.parentNode.children.indexOf(el) + 1, 0, child);
    },
    contains(node) { return node === el || el.children.some(child => child.contains(node)); },
    remove() {
      if (el.parentNode) el.parentNode.children.splice(el.parentNode.children.indexOf(el), 1);
      el.parentNode = el.parentElement = null;
    },
    querySelectorAll(selector) {
      const matches = child => selector.split(',').some(part => {
        const names = part.trim().split('.').filter(Boolean);
        return names.length && names.every(name => child.classList.contains(name));
      });
      return el.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
    },
    querySelector(selector) { return el.querySelectorAll(selector)[0] || null; },
    get nextElementSibling() {
      return el.parentNode?.children[el.parentNode.children.indexOf(el) + 1] || null;
    },
    get textContent() { return content; },
    set textContent(value) { content = String(value); el.children = []; },
    get innerHTML() { return html; },
    set innerHTML(value) {
      html = String(value); content = html.replace(/<[^>]+>/g, ''); el.children = [];
      for (const match of html.matchAll(/<button class="([^"]+)"(?: data-cat="([^"]*)")?[^>]*>/g)) {
        const button = element('button');
        button.className = match[1];
        if (match[2] != null) button.setAttribute('data-cat', match[2]);
        el.appendChild(button);
      }
    }
  };
  el.classList = {
    contains: name => el.className.split(/\s+/).includes(name),
    add(...names) { el.className = [...new Set([...el.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
    remove(...names) { el.className = el.className.split(/\s+/).filter(name => !names.includes(name)).join(' '); }
  };
  return el;
}

/* The card the list stands in, as the deck measures it: its height, the height of all that is not
   the list, and rows as tall as their titles need. */
function measured(nodes, card) {
  const sheet = element(), paper = element(), mid = element(), written = {};
  sheet.querySelector = selector => (selector.endsWith('.paper-scroll') ? paper : null);
  paper.querySelector = () => mid;
  Object.defineProperty(paper, 'clientHeight', { get: () => card.height });
  Object.assign(mid, { offsetHeight: card.rest }); Object.assign(nodes.blogIndex, { offsetHeight: 0, closest: () => sheet });
  nodes.blogIndex.style = { setProperty(name, value) { written[name] = value; }, removeProperty(name) { delete written[name]; } };
  nodes.blogList.offsetWidth = 640; nodes.blogPager.clientWidth = 400;
  let watch = () => {};
  return { sheet, written, watch(callback) { watch = callback; }, createElement(tagName) {
    const el = Object.assign(element(tagName), { offsetWidth: 30 });
    watch(el);
    return Object.defineProperty(el, 'offsetHeight', { get: () => (/index-row-title">[^<]*long/.test(el.innerHTML) ? 120 : 80) });
  } };
}

function fixture({ mobile = false, lang = 'en', path = '/blog', serverRendered = false, card = null } = {}) {
  const ids = ['blogIndex', 'blogList', 'blogGhost', 'blogCard', 'bcImg', 'bcTag', 'bcTitle', 'bcSub', 'bcMeta', 'bcRead',
    'blogPager', 'blogPageStatus', 'blogPages', 'blogPrev', 'blogNext', 'blogGoForm', 'blogGoInput', 'reader', 'readerBack', 'readerClose', 'bqPageStage'];
  const nodes = Object.fromEntries(ids.map(id => [id, element()]));
  const section = element(), preview = element(), foot = element(), cta = element();
  section.appendChild(nodes.blogIndex);
  section.appendChild(nodes.blogPager);
  nodes.blogIndex.appendChild(nodes.blogList);
  nodes.blogIndex.appendChild(preview);
  nodes.blogList.appendChild(nodes.blogGhost);
  preview.appendChild(nodes.blogCard);
  foot.className = 'blog-card-foot'; cta.className = 'blog-card-cta';
  nodes.blogCard.appendChild(foot); nodes.blogCard.appendChild(cta);
  nodes.bcTitle.textContent = 'On the architecture of meaning';
  nodes.bcRead.textContent = '6 MIN';
  const deck = card && measured(nodes, card);
  const document = Object.assign(element('document'), {
    createElement: deck?.createElement || element, documentElement: { dataset: { lang } }, body: element('body')
  });
  const window = Object.assign(element('window'), { matchMedia: () => ({ matches: mobile }) });
  const location = { pathname: path };
  const history = { state: null, length: 1, replaceState(state, title, next) { location.pathname = next; } };
  if (serverRendered) {
    nodes.reader.classList.add('is-open');
    nodes.reader.dataset.serverPost = path.split('/').at(-1);
    nodes.bqPageStage.inert = true;
    nodes.bqPageStage.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = 'hidden';
  }
  const requests = [], timers = new Map(), opened = [];
  let timer = 0;
  document.activeElement = document.body;
  vm.runInNewContext(focusHelpers, { window, document });
  vm.runInNewContext(source, {
    $: selector => nodes[selector.slice(1)] || null,
    document, window, location, history, AbortSignal, CDN: '', getComputedStyle: () => ({}),
    blogBase: () => (lang === 'en' ? '' : '/' + lang) + '/blog', scrollTarget() {},
    openReader: post => opened.push(post), renderLatest() {}, rd: {}, voice: { stop() {} },
    setTimeout(callback) { timers.set(++timer, callback); return timer; },
    clearTimeout: id => timers.delete(id),
    fetch: (url, options) => new Promise((resolve, reject) => requests.push({ url, options, resolve, reject }))
  });
  const flushPreview = () => {
    const scheduled = [...timers.values()];
    timers.clear();
    scheduled.forEach(callback => callback());
  };
  const rows = () => nodes.blogList.querySelectorAll('.index-row');
  return { nodes, section, document, window, location, requests, timers, opened, foot, cta, rows, flushPreview, deck,
    status: () => nodes.blogList.querySelector('.blog-feed-status'),
    async complete(data, index = 0, ok = true, promise = window.journal.initialLoad) {
      requests[index].resolve({ ok, json: async () => data });
      await promise;
    }
  };
}
const post = (id, tag = 'Type') => ({ id, title: `Note ${id}`, subtitle: `Summary ${id}`, tag, date: 'OCT 2026', read_minutes: 4, body: 'A real published note.' });

test('loading and confirmed empty feeds never expose a fictional or interactive post', async () => {
  const f = fixture();
  assert.equal(f.requests[0].url, '/api/journal');
  assert.equal(f.requests[0].options.credentials, 'same-origin');
  assert.equal(f.requests[0].options.headers, undefined, 'published content needs no third-party key');
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'loading');
  assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'true');
  assert.match(f.status().textContent, /Loading the journal/);
  assert.equal(f.nodes.blogCard.getAttribute('role'), null);
  assert.equal(f.nodes.blogCard.getAttribute('tabindex'), null);
  assert.equal(f.nodes.bcRead.textContent, '');
  assert.equal(f.nodes.blogPager.hidden, true);
  assert.equal(f.cta.hidden, true);
  f.nodes.blogCard.fire('click');
  assert.equal(f.opened.length, 0);
  await f.complete([]);
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'empty');
  assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'false');
  assert.match(f.nodes.bcTitle.textContent, /No notes published/);
  assert.equal(f.status().getAttribute('role'), 'status');
  assert.equal(f.status().getAttribute('aria-live'), 'polite');
});

test('published previews follow keyboard focus and activate the visible post', async () => {
  const f = fixture();
  await f.complete([post(1), post(2)]);
  f.flushPreview();
  assert.equal(f.status().hidden, true);
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'ready');
  assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'false');
  assert.equal(f.nodes.blogCard.getAttribute('role'), 'button');
  assert.equal(f.nodes.blogCard.getAttribute('tabindex'), '0');
  assert.equal(f.nodes.blogCard.getAttribute('aria-labelledby'), 'bcTitle');
  assert.equal(f.cta.hidden, false);
  f.rows()[1].fire('focus');
  f.flushPreview();
  assert.equal(f.nodes.bcTitle.textContent, 'Note 2');
  let prevented = false;
  f.nodes.blogCard.fire('keydown', { key: 'Enter', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(f.opened[0].id, 2);
});

test('mobile article taps open the reader without changing pinned-sheet geometry', async () => {
  const f = fixture({ mobile: true });
  await f.complete(Array.from({ length: 10 }, (_, i) => post(i + 1, i < 8 ? 'Type' : 'Place')));
  const childCount = f.nodes.blogList.children.length;
  f.rows()[0].fire('click');
  assert.equal(f.opened.at(-1).id, 1);
  assert.equal(f.nodes.blogList.children.length, childCount, 'no tall preview is inserted beneath the sticky paper');
  assert.equal(f.nodes.blogList.querySelectorAll('.index-inline').length, 0);
  f.nodes.blogNext.fire('click');
  assert.equal(f.nodes.blogList.querySelectorAll('.index-inline').length, 0);
  /* ten notes are two even pages of five, never eight and a page of two */
  assert.match(f.rows()[0].href, /\/6$/);
  f.rows()[0].fire('click');
  assert.equal(f.opened.at(-1).id, 6);
  const filter = f.section.querySelectorAll('.blog-filter').find(button => button.getAttribute('data-cat') === 'type');
  filter.fire('click');
  assert.equal(f.nodes.blogList.querySelectorAll('.index-inline').length, 0);
  assert.match(f.rows()[0].href, /\/1$/);
  f.rows()[0].fire('click');
  f.window.journal.renderPage(); // Language changes use the same renderer.
  assert.equal(f.nodes.blogList.querySelectorAll('.index-inline').length, 0);
});

const numbers = f => f.rows().map(row => Number(/index-row-num">(\d+)/.exec(row.innerHTML)[1]));
const heights = f => f.rows().reduce((sum, row) => sum + row.offsetHeight, 0);

test('a page holds the notes that stand in its card, and the others go to the next pages', async () => {
  const card = { height: 600, rest: 200 };
  const f = fixture({ card });
  await f.complete(Array.from({ length: 10 }, (_, i) => ({ ...post(i + 1, i < 5 ? 'Type' : 'Place'), title: i === 1 ? 'A long note 2' : `Note ${i + 1}` })));
  f.deck.sheet.__bqFitPages(1);
  /* five rows of eighty do not stand in the 398 that are left */
  const pages = [];
  for (let n = 0; n < 3; n += 1) { pages.push(numbers(f)); assert.ok(heights(f) <= 398); f.nodes.blogNext.fire('click'); }
  assert.deepEqual(pages, [[1, 2, 3, 4], [5, 6, 7], [8, 9, 10]]);
  assert.equal(f.nodes.blogNext.disabled, true);
  assert.equal(f.nodes.blogPages.children.length, 3);
  assert.equal(f.nodes.blogPages.children[2].getAttribute('aria-current'), 'page');
  assert.equal(f.nodes.blogPageStatus.textContent, '03 / 03', 'the page turned to is said aloud');
  /* the list keeps one height, so the filters over it and the pager under it stay in place */
  const stage = f.deck.written['--blog-stage'];
  assert.equal(stage, '399px');
  f.section.querySelectorAll('.blog-filter').find(button => button.getAttribute('data-cat') === 'place').fire('click');
  assert.deepEqual(numbers(f), [1, 2, 3], 'five notes of one subject are pages of three and two');
  assert.equal(f.nodes.blogPager.dataset.pages, '2');
  f.deck.sheet.__bqFitPages(1);
  assert.equal(f.deck.written['--blog-stage'], stage);
});

test('a smaller window turns to the page that has the note being read', async () => {
  const card = { height: 600, rest: 200 };
  const f = fixture({ card });
  await f.complete(Array.from({ length: 10 }, (_, i) => post(i + 1)));
  f.deck.sheet.__bqFitPages(1);
  f.nodes.blogNext.fire('click'); f.nodes.blogNext.fire('click');
  assert.deepEqual(numbers(f), [8, 9, 10]);
  /* a window dragged smaller and larger again ends where it began, not some pages earlier */
  for (const [height, notes] of [[380, [7, 8]], [900, [6, 7, 8, 9, 10]], [380, [7, 8]], [600, [8, 9, 10]]]) {
    card.height = height;
    f.deck.sheet.__bqFitPages(1);
    assert.deepEqual(numbers(f), notes);
  }
  /* the keyboard is on note 10: it stays there, whatever page that note is on now */
  let focused = null;
  f.document.activeElement = f.rows()[2];
  f.deck.watch(row => { row.focus = () => { focused = row; }; });
  card.height = 380;
  f.deck.sheet.__bqFitPages(1);
  assert.deepEqual(numbers(f), [9, 10]);
  assert.equal(focused, f.rows()[1]);
  f.document.activeElement = null;
  /* less than two notes is no page: such a window reads its last line by scrolling */
  card.height = 250;
  f.deck.sheet.__bqFitPages(1);
  assert.equal(f.rows().length, 2);
});

test('a subject that lost its last note gives way to the whole journal', async () => {
  const f = fixture();
  await f.complete([post(1), post(2, 'Place'), post(3)]);
  f.section.querySelectorAll('.blog-filter').find(button => button.getAttribute('data-cat') === 'place').fire('click');
  assert.deepEqual(numbers(f), [1]);
  const again = f.window.journal.loadCmsPosts();
  await f.complete([post(1), post(3)], 1, true, again);
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'ready');
  assert.deepEqual(numbers(f), [1, 2]);
});

for (const mobile of [false, true]) test(`${mobile ? 'touch' : 'desktop'} journal links keep native modified-click navigation`, async () => {
  const f = fixture({ mobile, lang: 'ku' });
  await f.complete([post(27)]);
  const row = f.rows()[0];
  assert.equal(row.href, '/ku/blog/27');
  for (const event of [{ button: 1 }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }]) {
    row.fire('click', { ...event, preventDefault() { assert.fail('native new-tab/window navigation must remain available'); } });
  }
  assert.equal(f.opened.length, 0);
  let prevented = false;
  row.fire('click', { preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(f.opened.at(-1).id, 27);
});

test('a Sorani note keeps the lone «و» with the word before it, and no other language is touched', async () => {
  for (const [lang, expected] of [['ku', 'کتێب\u00a0و وێنە'], ['ar', 'کتێب و وێنە']]) {
    const f = fixture({ lang });
    await f.complete([{ ...post(1), title: 'کتێب و وێنە' }]);
    assert.ok(f.nodes.blogList.innerHTML.includes(expected) || f.rows().some(row => row.innerHTML.includes(expected)), lang);
  }
});

test('an empty refresh cancels a pending preview before it can revive an old post', async () => {
  const f = fixture();
  await f.complete([post(1)]);
  assert.equal(f.timers.size, 1);
  const refresh = f.window.journal.loadCmsPosts();
  await f.complete([], 1, true, refresh);
  f.flushPreview();
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'empty');
  assert.equal(f.nodes.blogCard.getAttribute('tabindex'), null);
  assert.match(f.nodes.bcTitle.textContent, /No notes published/);
  f.nodes.blogCard.fire('click');
  assert.equal(f.opened.length, 0);
});

test('HTTP and malformed feed failures are errors, not confirmed empty journals', async () => {
  for (const [data, ok] of [[{ message: 'Unavailable' }, false], [{ unexpected: true }, true]]) {
    const f = fixture({ lang: 'ku' });
    await f.complete(data, 0, ok);
    assert.equal(f.nodes.blogIndex.dataset.blogState, 'error');
    assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'false');
    assert.match(f.nodes.bcTitle.textContent, /نەتوانرا/);
    assert.equal(f.nodes.blogCard.getAttribute('role'), null);
  }
  const missing = fixture();
  missing.requests[0].reject(new Error('connection lost'));
  await missing.window.journal.initialLoad;
  assert.equal(missing.nodes.blogIndex.dataset.blogState, 'error');
  assert.equal(missing.nodes.blogIndex.getAttribute('aria-busy'), 'false');
});

test('a late older request cannot overwrite a newer feed, and a failed refresh keeps published notes', async () => {
  const f = fixture();
  const newest = f.window.journal.loadCmsPosts();
  await f.complete([post(2)], 1, true, newest);
  await f.complete([post(1)]);
  f.flushPreview();
  assert.equal(f.nodes.bcTitle.textContent, 'Note 2');
  const refresh = f.window.journal.loadCmsPosts();
  assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'true');
  f.requests[2].reject(new Error('network'));
  await refresh;
  f.flushPreview();
  assert.equal(f.nodes.blogIndex.dataset.blogState, 'ready');
  assert.equal(f.nodes.blogIndex.getAttribute('aria-busy'), 'false');
  assert.equal(f.nodes.bcTitle.textContent, 'Note 2');
});

test('dismissing a server-rendered article cancels pending feed hydration', async () => {
  const dismissals = [
    f => f.nodes.readerClose.fire('click'),
    f => f.nodes.readerBack.fire('click'),
    f => f.document.fire('keydown', { key: 'Escape' }),
    f => f.nodes.reader.fire('click', { target: f.nodes.reader })
  ];
  for (const dismiss of dismissals) {
    const f = fixture({ lang: 'ku', path: '/ku/blog/27', serverRendered: true });
    dismiss(f);
    assert.equal(f.nodes.reader.classList.contains('is-open'), false);
    assert.equal(f.nodes.reader.dataset.serverPost, undefined);
    assert.equal(f.document.body.style.overflow, '');
    assert.equal(f.nodes.bqPageStage.inert, false, 'the rooms are open again');
    assert.equal(f.nodes.bqPageStage.getAttribute('aria-hidden'), null);
    assert.equal(f.location.pathname, '/ku/blog');
    await f.complete([post(27)]);
    assert.deepEqual(f.opened, [], 'the late feed must not reopen the dismissed article');
  }
});

test('an open article keeps its own page title, and the room gets its title back afterwards', async () => {
  const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
  const from = main.indexOf('  const setDocTitle = () => {'), to = main.indexOf('  window.__bqRoomTitle = setDocTitle;', from);
  assert.ok(from > 0 && to > from);
  const reader = element(), window = { BQ_DICT: { 'meta.title.blog': 'The journal', 'meta.title.bio': 'The biography' } };
  const document = { title: 'An article', documentElement: { dataset: { room: 'blog' } }, body: { dataset: {} }, getElementById: (id) => (id === 'reader' ? reader : null), querySelector: () => null };
  const name = vm.runInNewContext(`${main.slice(from, to)} setDocTitle;`, { window, document });
  reader.classList.add('is-open');
  name();
  assert.equal(document.title, 'An article', 'the language is set before the router has opened the room');
  document.body.dataset.room = 'blog';
  name();
  assert.equal(document.title, 'An article', 'the list may come late or not at all');
  reader.classList.remove('is-open');
  name();
  assert.equal(document.title, 'The journal');
  document.body.dataset.room = 'bio';
  name();
  assert.equal(document.title, 'The biography');
});

test('an open Behance project keeps its own page title, also when this script comes late', async () => {
  const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
  const from = main.indexOf('  const setDocTitle = () => {'), to = main.indexOf('  window.__bqRoomTitle = setDocTitle;', from);
  const open = new Set(), location = { pathname: '/ku/behance/243843115-a-project' };
  const document = { title: 'A project', documentElement: { dataset: { room: 'behance' }, classList: { contains: (name) => open.has(name) } }, body: { dataset: {} }, getElementById: () => null, querySelector: () => null };
  const name = vm.runInNewContext(`${main.slice(from, to)} setDocTitle;`, { document, location, window: { BQ_DICT: { 'meta.title.behance': 'The Behance room' } } });
  name();
  assert.equal(document.title, 'A project', 'the title the server gave to the address of the project');
  location.pathname = '/ku/behance';
  open.add('bh-viewer-open');
  name();
  assert.equal(document.title, 'A project', 'opened in the room, before the address follows');
  open.clear();
  name();
  assert.equal(document.title, 'The Behance room');
});

test('leaving a pending article cancels it even before its reader is visible', async () => {
  const f = fixture({ path: '/blog/27' });
  f.window.__bqCloseReader();
  // The route transition can finish after this request; closing itself must
  // invalidate the pending article even while the old pathname is still set.
  await f.complete([post(27)]);
  assert.deepEqual(f.opened, []);
});

test('late reader hydration must still match the current article route', async () => {
  for (const nextPath of ['/bio', '/blog', '/blog/28']) {
    const f = fixture({ path: '/blog/27', serverRendered: true });
    f.location.pathname = nextPath;
    await f.complete([post(27), post(28)]);
    assert.deepEqual(f.opened, [], nextPath);
  }
  const unchanged = fixture({ path: '/blog/27', serverRendered: true });
  await unchanged.complete([post(27)]);
  assert.equal(unchanged.opened[0].id, 27, 'an unchanged deep link still hydrates');

  const restored = fixture({ path: '/blog/27', serverRendered: true });
  restored.location.pathname = '/blog/28';
  restored.window.fire('popstate');
  await restored.complete([post(27), post(28)]);
  assert.equal(restored.opened[0].id, 28, 'history can replace the pending article');
});
