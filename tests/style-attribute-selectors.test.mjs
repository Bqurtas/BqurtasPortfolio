import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* A selector keyed on the style attribute ([style*="--pos: 0"]) gives Chrome a whole-subtree
   invalidation set for that attribute. It is applied to every element whose inline style
   changes, anywhere on the page: every scroll frame then re-styles the written element's
   whole subtree (the wall grid, the gallery reel, the covered card at each hand-over).
   Key such state on a data attribute or a class instead. */
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'preview_site', 'css');

const sources = (dir) => readdirSync(dir).flatMap((name) => {
  const file = path.join(dir, name);
  if (statSync(file).isDirectory()) return sources(file);
  return name.endsWith('.css') && !name.endsWith('.min.css') ? [file] : [];
});

const STYLE_ATTRIBUTE = /\[\s*style\s*(?:[~|^$*]?=[^\]]*)?\]/i;

test('no stylesheet selects on the style attribute', () => {
  const found = [];
  for (const file of sources(root)) {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
    css.split('\n').forEach((line, i) => {
      if (STYLE_ATTRIBUTE.test(line)) found.push(`${path.relative(root, file)}:${i + 1}`);
    });
  }
  assert.deepEqual(found, [], 'selectors keyed on the style attribute re-style whole subtrees on every inline write');
});

test('the check sees the forms that cost', () => {
  for (const sel of ['.a[style*="--pos: 0"]', '.a:not([style*="x"]) > *', '[style]', '[ style^="b" ]']) {
    assert.ok(STYLE_ATTRIBUTE.test(sel), sel);
  }
  for (const sel of ['[data-style="x"]', '.a[data-pos="0"]', '[styled]']) {
    assert.ok(!STYLE_ATTRIBUTE.test(sel), sel);
  }
});
