import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

/* The assistant greets in the language of the page. Its words come with a dictionary that is only
   asked for when somebody reaches for the assistant (chat-kb.js). On a slow line the greeting did
   not wait for it: a Kurdish or Arabic page said hello in English, and the saved conversation
   brought that greeting back on every page for an hour. */
const [source, knowledge] = await Promise.all(['enhance.js', 'chat-kb.js']
  .map((name) => readFile(new URL(`../preview_site/js/${name}`, import.meta.url), 'utf8')));
function section(from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `application section exists: ${from}`);
  return source.slice(start, end);
}

function assistant(lang, { saved, dictionary = false } = {}) {
  let now = 0;
  const timers = [], messages = [], said = [], chips = [], store = new Map();
  if (saved) store.set('bq_chat_history', JSON.stringify({ ts: Date.now(), msgs: saved }));
  class Node {
    names = new Set();
    html = '';
    classList = { add: (name) => this.names.add(name), remove: (name) => this.names.delete(name), contains: (name) => this.names.has(name) };
    set className(names) { this.names = new Set(names.split(' ')); }
    set innerHTML(html) { this.html = html; said.push(html); }
    get innerHTML() { return this.html; }
    set textContent(text) { this.html = text; }
    get textContent() { return this.html; }
    addEventListener() {}
  }
  const put = (el, at) => { if (messages.includes(el)) messages.splice(messages.indexOf(el), 1); messages.splice(at(), 0, el); };
  const body = {
    scrollTop: 0, scrollHeight: 0,
    appendChild: (el) => put(el, () => messages.length), prepend: (el) => put(el, () => 0),
    querySelectorAll(selector) {
      assert.equal(selector, '.chat-msg:not(.is-typing)');
      return messages.filter((el) => !el.classList.contains('is-typing'));
    },
  };
  const window = new EventTarget();
  window.__bqLangCb = [];
  const context = vm.createContext({
    window, body, input: null, send() {}, setPending() {}, chatStatus() {}, fitChatField() {}, pending: false,
    document: { documentElement: { dataset: { lang } }, createElement: () => new Node() },
    quick: { set innerHTML(_) { chips.length = 0; }, appendChild: (chip) => chips.push(chip.textContent) },
    localStorage: { getItem: (name) => store.get(name) ?? null, setItem: (name, value) => store.set(name, value), removeItem: (name) => store.delete(name) },
    safeChatHTML: (html) => String(html ?? ''), legacyChatText: (html) => String(html ?? ''), keepWaw: (html) => html,
    setTimeout: (callback, delay) => timers.push({ callback, at: now + delay }),
  });
  const page = {
    messages, said, chips,
    get shown() { return messages.map((el) => (el.classList.contains('is-typing') ? '…' : el.innerHTML)); },
    get saved() { return JSON.parse(store.get('bq_chat_history')).msgs.map((message) => message.content); },
    words: (of = lang) => window.CHAT_I18N[of],
    arrive() { vm.runInContext(knowledge, context); window.dispatchEvent(new Event('bq:chat-ready')); },
    speak(to) { context.document.documentElement.dataset.lang = to; window.__bqLangCb.forEach((callback) => callback()); },
    wait(duration) {
      const end = now + duration;
      for (;;) {
        const next = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers.splice(timers.indexOf(next), 1); now = next.at; next.callback();
      }
      now = end;
    },
  };
  if (dictionary) vm.runInContext(knowledge, context);
  vm.runInContext(section('    /* language-aware knowledge base */', '    const reply = ')
    + section("    const HKEY = ", '    const plainChatHTML = ')
    + section('    const QUICK = ', '    const send = ')
    + section('    let greeting = null', '    let greeted = false;')
    + 'let greeted = false;'
    + section('    const refreshChatKnowledge = ', '    chatStatus();\n')
    + 'this.api = { add, open() { greeted = true; welcome(); } };', context);
  return Object.assign(page, context.api);
}
const ENGLISH = /studio assistant/i;

test('the greeting waits for the words of the page, in every language', () => {
  for (const lang of ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv', 'en']) {
    const page = assistant(lang);
    page.open(); page.wait(3000);
    assert.deepEqual(page.shown, ['…'], `${lang}: three dots, as before an answer`);
    assert.deepEqual(page.chips, [], `${lang}: no English questions`);
    page.arrive();
    assert.deepEqual(page.shown, [page.words().greet], lang);
    assert.deepEqual(page.chips, Array.from(page.words().quick, (item) => item.label), lang);
    page.wait(10000);
    assert.deepEqual(page.shown, [page.words().greet], lang);
    if (lang !== 'en') assert.equal(page.said.filter((html) => ENGLISH.test(html) && html !== page.words().greet).length, 0, `${lang}: never a word of English`);
  }
});

test('with its words here already, it greets after a quarter of a second, as it always did', () => {
  const page = assistant('ar', { dictionary: true });
  page.open(); page.wait(249);
  assert.deepEqual(page.shown, []);
  assert.equal(page.chips.length, page.words().quick.length);
  page.wait(1);
  assert.deepEqual(page.shown, [page.words().greet]);
});

test('after four seconds the built-in words have to do, and words that come later put them right', () => {
  const page = assistant('ku');
  page.open(); page.wait(3999);
  assert.deepEqual(page.shown, ['…']);
  page.wait(1);
  assert.match(page.shown[0], ENGLISH);
  assert.equal(page.chips.length, 4);
  page.arrive();
  assert.deepEqual(page.shown, [page.words().greet]);
  assert.deepEqual(page.chips, Array.from(page.words().quick, (item) => item.label));
});

test('a greeting is never saved, and one that an earlier version saved does not come back', () => {
  const hello = { who: 'bot', content: 'Hi! I\'m the studio assistant.' };
  const alone = assistant('ku', { saved: [hello], dictionary: true });
  alone.open(); alone.wait(250);
  assert.deepEqual(alone.shown, [alone.words().greet]);

  const talk = [{ who: 'me', content: 'نرخی لۆگۆ؟' }, { who: 'bot', content: 'وەڵامێک' }];
  for (const saved of [[hello, ...talk], talk]) {
    const page = assistant('ku', { saved, dictionary: true });
    page.open(); page.wait(250);
    assert.deepEqual(page.shown, [page.words().greet, 'نرخی لۆگۆ؟', 'وەڵامێک'], 'the conversation itself stays');
    page.add('me', 'سوپاس');
    assert.deepEqual(page.saved, ['نرخی لۆگۆ؟', 'وەڵامێک', 'سوپاس']);
  }
});

test('the greeting follows the language of the page', () => {
  const page = assistant('ku', { dictionary: true });
  page.open(); page.wait(250);
  page.speak('fr');
  assert.deepEqual(page.shown, [page.words('fr').greet]);
});
