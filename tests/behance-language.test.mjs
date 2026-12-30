import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

/* A project opened from the room has its own entry in the history, so its cross goes one step back. After a
   change of language that step led to the room of the former language, and the project stayed open. */
const source = await readFile(new URL('../preview_site/js/behance.js', import.meta.url), 'utf8');
const start = source.indexOf("document.addEventListener('bq:language'");
const listener = source.slice(start, source.indexOf("document.addEventListener('bq:route'", start));

function page(pathname, { open = true, state = { bhProject: '7', bhPushed: true, bqY: 40 } } = {}) {
  let speak = null;
  const calls = [];
  const context = {
    pushed: true, current: 0, projects: [{ id: '7' }], location: { pathname, search: '' },
    history: { state, replaceState(next, unused, path) { this.state = next; context.location.pathname = path; calls.push(path); } },
    document: { title: '', addEventListener(name, callback) { speak = callback; } },
    renderGrid() {}, renderProject() {}, isOpen: () => open, projectTitle: () => 'Seven',
    base: () => '/behance', projectPath: () => '/behance/7-seven',
    idFromPath: (path) => (path.match(/\/behance\/(\d+)/) || [])[1] || '',
  };
  vm.createContext(context);
  vm.runInContext(listener, context);
  speak();
  return { ...context, calls };
}

test('a project whose language was changed is closed where it is, by one press', () => {
  const { pushed, history, calls } = page('/ku/behance/7-seven');
  assert.deepEqual(calls, ['/behance/7-seven']);
  assert.equal(pushed, false);
  assert.deepEqual({ ...history.state }, { bhProject: '7', bhPushed: false, bqY: 40 }, 'the entry keeps the rest of its state');
});

test('going back to the room of the former language gives the project no address there', () => {
  assert.deepEqual(page('/ku/behance', { state: null }).calls, []);
  assert.deepEqual(page('/behance/7-seven').calls, [], 'nothing to write when the address is right');
  assert.deepEqual(page('/ku/behance/7-seven', { open: false }).calls, []);
});
