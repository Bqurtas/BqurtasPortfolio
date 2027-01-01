import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

/* Where the keyboard stands while an article is open. The real helpers of main.js and the reader's
   own opening and closing run here, against a page of a skip link, a bar, a list and the reader. */
const read = (name) => readFile(new URL(`../preview_site/${name}`, import.meta.url), 'utf8');
const [main, enhance, html] = await Promise.all(['js/main.js', 'js/enhance.js', 'index.html'].map(read));
function cut(source, from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `the actual code is there: ${from.trim()}`);
  return source.slice(start, end);
}
const helpers = cut(main, 'window.__bqRing = ', "\ndocument.addEventListener('DOMContentLoaded'");
const reading = cut(enhance, '    let curSlug = null, pendingSlug = null;', "    /* The open note in the page's language. */")
  + cut(enhance, '    const closeReaderDom = ', '    rd.prev?.addEventListener')
  + cut(enhance, '    window.__bqOpenPostSlug = ', '    /* opened straight at /blog/<slug>')
  + '\n window.open = openReader;';

function fixture({ path = '/blog', open = false, late = false } = {}) {
  let focused, hidden = 0;
  const frames = [];
  const node = (name, parent = null) => {
    const classes = new Set(), listeners = {};
    const self = {
      name, parent, inert: false, isConnected: true, dataset: {}, style: {}, attrs: {}, given: {},
      classList: { add: (value) => classes.add(value), remove: (value) => classes.delete(value), contains: (value) => classes.has(value) },
      setAttribute(key, value) { self.attrs[key] = value; }, removeAttribute(key) { delete self.attrs[key]; },
      getAttribute: (key) => self.attrs[key] ?? null,
      addEventListener(type, callback) { (listeners[type] ||= []).push(callback); },
      fire(type, event = {}) { (listeners[type] || []).forEach((callback) => callback({ target: self, preventDefault() {}, ...event })); },
      contains(other) { for (let at = other; at; at = at.parent) if (at === self) return true; return false; },
      closest(selector) { for (let at = self; at; at = at.parent) if (selector === '[inert]' && at.inert) return at; return null; },
      matches: (selector) => selector === ':focus-visible' && focused === self && self.given.focusVisible === true,
      focus(options) { if (hidden > 0) { hidden -= 1; return; } if (!self.closest('[inert]')) { focused = self; self.given = options; } },
      blur() { if (focused === self) focused = body; },
    };
    return self;
  };
  const body = node('body'), window = node('window');
  const [skip, bar, stage, reader] = ['skip', 'bar', 'stage', 'reader'].map((name) => node(name, body));
  const [title, close, back] = ['title', 'close', 'back'].map((name) => node(name, reader));
  const privacy = Object.assign(node('privacy', body), { hidden: true, inert: true });
  const row = (slug) => Object.assign(node(slug, stage), { attrs: { href: '/blog/' + slug } });
  const rows = [row('one'), row('two')];
  focused = body;
  const document = Object.assign(node('document'), {
    body, documentElement: { dataset: { lang: 'en' } },
    querySelectorAll: (selector) => (selector === '.index-row' ? rows : [skip, bar]),
  });
  /* what is closed or gone loses the focus to the page */
  Object.defineProperty(document, 'activeElement', { get: () => (focused.closest('[inert]') || !focused.isConnected ? body : focused) });
  const POSTS = [{ num: '1', slug: 'one' }, { num: '2', slug: 'two' }];
  const location = { pathname: path }, history = { state: null, length: 1,
    replaceState(state, unused, next) { location.pathname = next; }, pushState(state, unused, next) { this.state = state; location.pathname = next; } };
  reader.inert = true;
  if (open) { reader.inert = false; stage.inert = true; reader.classList.add('is-open'); reader.dataset.serverPost = path.split('/').at(-1); }
  const context = {
    window, document, location, history, reader, rd: { title }, POSTS, slugify: String, blogBase: () => '/blog', profile: () => ({}),
    $: (selector) => ({ '#bqPageStage': stage, '#readerClose': close, '#readerBack': back, '#cookieCard': privacy })[selector] || null,
    writeReader() {}, voice: { stop() {} }, loadEngagement() {}, renderMore() {}, requestAnimationFrame: (callback) => frames.push(callback), setTimeout() {},
  };
  vm.createContext(context);
  if (!late) vm.runInContext(helpers, context);
  vm.runInContext(reading, context);
  return {
    window, document, location, history, reader, title, close, back, rows, row, frames, POSTS, privacy,
    open: (post) => window.open(post),
    /* the visitor's own focus: a key shows a ring, a click does not */
    visit(target, ring) { focused = target; target.given = { focusVisible: ring }; },
    hide(times) { hidden = times; },
    frame() { frames.splice(0).forEach((callback) => callback()); },
    behind: () => [skip, bar, stage].map((item) => item.inert),
    /* main.js stands in the defer row: it has run when the page is ready */
    arrive() { vm.runInContext(helpers, context); document.fire('DOMContentLoaded'); },
  };
}

test('an article on its own page closes the skip link, the bar and the rooms at once, and gives them back in every way it can close', () => {
  const ways = [
    (page) => page.close.fire('click'),
    (page) => page.back.fire('click'),
    (page) => page.document.fire('keydown', { key: 'Escape' }),
    (page) => page.reader.fire('click'),
    (page) => { page.location.pathname = '/blog'; page.window.fire('popstate'); },
    (page) => page.window.__bqCloseReader(),
  ];
  for (const leave of ways) {
    const page = fixture({ path: '/blog/one', open: true });
    assert.deepEqual(page.behind(), [true, true, true]);
    assert.equal(page.document.activeElement, page.title, 'Space and Page Down read the article, not the page behind it');
    assert.deepEqual({ ...page.title.given }, { preventScroll: true, focusVisible: false }, 'nobody pressed a key yet');
    leave(page);
    assert.deepEqual(page.behind(), [false, false, false]);
    assert.equal(page.reader.inert, true);
  }
});

test('the privacy card under an open article is closed to the keyboard, and open again after it only if it still stands there', () => {
  const page = fixture();
  Object.assign(page.privacy, { hidden: false, inert: false });
  page.open(page.POSTS[0]);
  assert.equal(page.privacy.inert, true);
  page.close.fire('click');
  assert.equal(page.privacy.inert, false);
  page.open(page.POSTS[0]);
  page.privacy.hidden = true;   // its fifteen seconds are over
  page.close.fire('click');
  assert.equal(page.privacy.inert, true);
});

test('on an article\u2019s own page the reader can be there before main.js: nothing of it is lost, and the title takes the focus later', () => {
  const page = fixture({ path: '/blog/one', open: true, late: true });
  assert.deepEqual(page.behind(), [true, true, true]);
  assert.notEqual(page.document.activeElement, page.title);
  page.arrive();
  assert.equal(page.document.activeElement, page.title);
  page.close.fire('click');
  assert.deepEqual(page.behind(), [false, false, false]);

  const impatient = fixture({ path: '/blog/one', open: true, late: true });
  impatient.close.fire('click');
  assert.deepEqual(impatient.behind(), [false, false, false], 'closed before main.js came');
  impatient.open(impatient.POSTS[1]);
  assert.equal(impatient.location.pathname, '/blog/two');
});

test('the focus goes into the reader and back to the card that was used; only a keyboard sees a ring', () => {
  for (const ring of [true, false]) {
    const page = fixture();
    page.visit(page.rows[1], ring);
    page.open(page.POSTS[1]);
    assert.equal(page.document.activeElement, page.title);
    assert.deepEqual({ ...page.title.given }, { preventScroll: true, focusVisible: ring });
    page.open(page.POSTS[0]);
    assert.equal(page.document.activeElement, page.title, 'the next article starts at its title too');
    page.close.fire('click');
    assert.equal(page.document.activeElement, page.rows[1], 'the first card, not the last article');
    assert.deepEqual({ ...page.rows[1].given }, { preventScroll: true, focusVisible: ring });
  }
});

test('a list that was written anew meanwhile has the card again; a room chosen instead keeps its own focus', () => {
  const page = fixture();
  page.visit(page.rows[1], true);
  page.open(page.POSTS[1]);
  page.rows[1].isConnected = false;
  page.rows[1] = page.row('two');
  page.location.pathname = '/blog';
  page.window.fire('popstate');
  assert.equal(page.document.activeElement, page.rows[1]);

  page.open(page.POSTS[1]);
  page.window.__bqCloseReader();
  assert.equal(page.document.activeElement.name, 'body', 'the router closes the reader before it shows another room');
});

test('what is just opening takes the focus as soon as it can, and nothing is taken away from the visitor meanwhile', () => {
  const page = fixture();
  page.hide(2);
  page.window.__bqFocus(page.rows[0], true);
  assert.equal(page.document.activeElement.name, 'body');
  page.frame(); page.frame();
  assert.equal(page.document.activeElement, page.rows[0]);
  assert.equal(page.frames.length, 0);

  page.visit(page.document.body, false);
  page.hide(2);
  page.window.__bqFocus(page.rows[0], true);
  page.visit(page.rows[1], true);
  page.frame(); page.frame();
  assert.equal(page.document.activeElement, page.rows[1], 'the visitor went on already');

  page.visit(page.document.body, false);
  page.hide(Infinity);
  page.window.__bqFocus(page.rows[0], true);
  for (let index = 0; index < 20; index += 1) page.frame();
  assert.equal(page.frames.length, 0, 'it gives up after a few frames');
});

test('an engine that draws a ring for every focus of a script gives it back after a click or a tap', () => {
  const page = fixture();
  const [row] = page.rows;
  row.matches = (selector) => selector === ':focus-visible';
  page.window.__bqFocus(row, false);
  assert.equal(page.document.activeElement.name, 'body');
  page.window.__bqFocus(row, true);
  assert.equal(page.document.activeElement, row);
});

test('the reader is a landmark, and the form under an article asks for the name, then the message, then sends', () => {
  const [tag] = html.match(/<div class="reader" id="reader"[^>]*>/);
  assert.match(tag, / role="region"/);
  assert.match(tag, / data-i18n-aria="nav\.blog"/);
  const form = cut(html, '<form class="reader-comment-form"', '</form>');
  assert.deepEqual([...form.matchAll(/<(input|textarea|button)\b/g)].map((match) => match[1]), ['input', 'textarea', 'button']);
});

test('the names screen readers say follow the language of the page', () => {
  for (const [id, key] of [['subEmail', 'cf.email'], ['latestPanel', 'tip.latest'], ['chat', 'tip.chat']]) {
    const [tag] = html.match(new RegExp(`<[a-z]+ [^>]*\\bid="${id}"[^>]*>`));
    assert.ok(tag.includes(` data-i18n-aria="${key}"`), id);
  }
});
