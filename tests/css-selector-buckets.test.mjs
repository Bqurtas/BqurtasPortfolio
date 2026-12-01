import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syntax } from 'csso';
import { analyzeSelectorBuckets, bucketSelectors } from '../scripts/css-selector-buckets.mjs';
import { finishStylesheet } from '../scripts/build-assets.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/* An independent specificity count (Selectors Level 4) for the cases below. */
function specificity(selector) {
  let [a, b, c] = [0, 0, 0];
  syntax.walk(syntax.parse(selector, { context: 'selector' }), {
    enter(node) {
      if (node.type === 'IdSelector') a++;
      else if (node.type === 'ClassSelector' || node.type === 'AttributeSelector') b++;
      else if (node.type === 'TypeSelector' && node.name !== '*') c++;
      else if (node.type === 'PseudoElementSelector') c++;
      else if (node.type === 'PseudoClassSelector') {
        const name = node.name.toLowerCase();
        if (name === 'where') return this.skip;
        if (['is', 'not', 'has'].includes(name)) {
          const best = node.children.first.children.toArray().map((item) => specificity(syntax.generate(item)))
            .reduce((x, y) => (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) >= 0 ? x : y);
          a += best[0]; b += best[1]; c += best[2];
          return this.skip;
        }
        b++;
      }
    }
  });
  return [a, b, c];
}
const selectorsOf = (css) => {
  const out = [];
  syntax.walk(syntax.parse(css), { visit: 'Rule', enter(rule) { out.push(rule.prelude.children.toArray().map((s) => syntax.generate(s))); } });
  return out;
};

test('a list that keeps a rule out of every bucket becomes one selector per argument, in the same rule', () => {
  assert.equal(bucketSelectors('html body :is(.a,.b p){color:red}'),
    'html body :is(.a):not(bq-never),html body :is(.b p){color:red}');
  assert.equal(bucketSelectors(':root[lang=ckb] :is(.service-name,.room-hero-title){font-size:1.2em}'),
    ':root[lang=ckb] :is(.service-name),:root[lang=ckb] :is(.room-hero-title){font-size:1.2em}');
  // A list argument may be a whole complex selector; the outer selector is copied into each piece.
  assert.equal(bucketSelectors('html body :is(#p#p .tabs .tab,#d#d .hero-cta)::before{opacity:0}'),
    'html body :is(#p#p .tabs .tab)::before,html body :is(#d#d .hero-cta):not(.bq-never)::before{opacity:0}');
});

test('every piece keeps the specificity of the selector it came from', () => {
  for (const selector of [
    'html body :is(#p#p#p .tabs .tab,#p#p#p .tabs .tab i,#d#d#d .hero-cta,.x)',
    ':is(#a,.b.c)', ':is(.a p,.b)', ':is(ul ol li,i)', ':is(.a .b,span,#c i)', '.wrap>:is(input:not([type=checkbox]),select)',
    'html body :is(#x .a:is(:hover,:focus-visible),#y#y .b)::before'
  ]) {
    const pieces = selectorsOf(bucketSelectors(`${selector}{color:red}`))[0];
    assert.ok(pieces.length > 1, `${selector} is split`);
    for (const piece of pieces) assert.deepEqual(specificity(piece), specificity(selector), `${piece} keeps the weight of ${selector}`);
  }
});

test('padding uses negations that are always true and worth exactly the missing part', () => {
  assert.equal(bucketSelectors(':is(#a,.b){x:y}'), ':is(#a),:where(.b):not(#bq-never){x:y}', 'a class cannot be raised to an id: :where() plus the whole weight');
  assert.equal(bucketSelectors(':is(.a .b,.c){x:y}'), ':is(.a .b),:is(.c):not(.bq-never){x:y}');
  assert.equal(bucketSelectors(':is(.a p,.b){x:y}'), ':is(.a p),:is(.b):not(bq-never){x:y}');
  assert.equal(bucketSelectors(':is(#a .b p,.c){x:y}'), ':is(#a .b p),:is(.c):not(bq-never#bq-never){x:y}');
  assert.equal(bucketSelectors(':is(ul ol li,i){x:y}'), ':is(ul ol li),:is(i):not(bq-never):not(bq-never){x:y}', 'one tag per compound');
  assert.equal(bucketSelectors(':is(.a,.b){x:y}', { never: 'qq-none' }), ':is(.a),:is(.b){x:y}');
  assert.equal(bucketSelectors(':is(#a,.b){x:y}', { never: 'qq-none' }), ':is(#a),:where(.b):not(#qq-none){x:y}');
  assert.throws(() => bucketSelectors('a{b:c}', { never: 'x' }), /padding name/);
});

test(':where() pieces stay worth nothing', () => {
  assert.equal(bucketSelectors('#p>.s>:where(.work,.film-archive){x:y}'), '#p>.s>:where(.work),#p>.s>:where(.film-archive){x:y}');
});

test('arguments Chrome cannot file under a key stay together, where the first of them stood', () => {
  assert.equal(bucketSelectors('#p>:where(.w,.w *,.f,.f *){x:y}'), '#p>:where(.w),#p>:where(.w *,.f *),#p>:where(.f){x:y}');
  assert.equal(bucketSelectors('.g :is(:hover,:focus-within){x:y}'), '.g :is(:hover,:focus-within){x:y}', 'nothing to key: unchanged');
  // Chrome keys a single argument by the first simple selector of its last compound only.
  assert.equal(bucketSelectors(':is(:hover.a,.b){x:y}'), ':is(:hover.a),:is(.b):not(.bq-never){x:y}');
});

test('a list at the start of an argument unfolds into its items', () => {
  assert.equal(bucketSelectors('html body :where(#b :is(.x,.y p):hover,.z){x:y}'),
    'html body :where(#b :is(.x):hover),html body :where(#b :is(.y p):hover),html body :where(.z){x:y}');
  const css = 'html body :is(#b :is(.x,.y p):is(:hover,:focus-visible),#c#c .z){x:y}';
  const pieces = selectorsOf(bucketSelectors(css))[0];
  assert.equal(pieces.length, 3);
  for (const piece of pieces) assert.deepEqual(specificity(piece), specificity(css.slice(0, -5)));
});

test('rules that are already filed under a key, and lists it cannot model, are left exactly as they are', () => {
  for (const css of [
    '.x :is(.a,.b).c{x:y}', ':is(.a,.b) .c{x:y}', '.a:is(:hover,:focus){x:y}', 'a:is(.b,.c){x:y}',
    ':is(.a::before,.b){x:y}', ':is(:-moz-focusring,.b){x:y}', ':is(:unknown-state,.b){x:y}', ':is(svg|a,.b){x:y}',
    '::before:is(.a,.b){x:y}', ':not(.a,.b){x:y}', ':is(a:visited,.b){x:y}', ':is(:has(:has(.a)),.b){x:y}', '*{x:y}', '::selection{x:y}', ':root[lang=ku] *{x:y}',
    // Newer pseudo-classes: a browser with :is() but without them would drop that argument, and with it the list's weight.
    ':is(.a:has(img),.b){x:y}', ':is(:nth-child(2 of .a),.b){x:y}', ':is(:dir(rtl) .a,.b){x:y}', ':is(.a:user-invalid,.b){x:y}',
    '@keyframes k{0%{opacity:0}to{opacity:1}}', '.q{width:calc( 1px + 2px )}'
  ]) assert.equal(bucketSelectors(css), css, css);
});

test('the cascade context, order, importance and declarations are kept', () => {
  const css = '.a{color:red}@media (min-width:1px){@layer q{.p,:is(.b,.c){color:blue!important;margin:0 auto}}}.d{color:green}';
  assert.equal(bucketSelectors(css), '.a{color:red}@media (min-width:1px){@layer q{.p,:is(.b),:is(.c){color:blue!important;margin:0 auto}}}.d{color:green}');
  const rule = '@container rw (max-width: 599px){:root[data-film] :is(.a,.b){x:y}}';
  assert.equal(bucketSelectors(rule), '@container rw (max-width: 599px){:root[data-film] :is(.a),:root[data-film] :is(.b){x:y}}', 'an at-rule csso cannot read keeps its bytes');
});

test('the rewrite is stable: running it again changes nothing', () => {
  const css = 'html body :is(#p .a,.b i,.c *){x:y}#q>:where(.w,.w *){x:z}html body :where(#b :is(.x,.y):hover,.z){x:y}';
  const once = bucketSelectors(css);
  assert.notEqual(once, css);
  assert.equal(bucketSelectors(once), once);
  const report = analyzeSelectorBuckets(css);
  assert.deepEqual([report.rules, report.selectors], [3, 3]);
  assert.equal(report.lists.length, 3);
});

test('a rule that would grow too large for Chrome is left alone', () => {
  const prefix = 'html body ' + 'div '.repeat(18);
  const list = Array.from({ length: 200 }, (_, i) => `.a${i}`).join(',');
  const css = `${prefix}:is(${list}){x:y}`;
  assert.equal(bucketSelectors(css), css);
});

test('the build passes every CSS bundle through the rewrite', () => {
  assert.equal(finishStylesheet('a{b:c}'), 'a{b:c}');
  assert.equal(finishStylesheet('html body :is(.a,.b){c:d}'), 'html body :is(.a),html body :is(.b){c:d}');
});

test('nothing on the site uses the padding names, so the negations are always true', async () => {
  const hits = [];
  const scan = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (!['node_modules', '.git', 'assets', 'images', 'fonts', 'vendor'].includes(entry.name)) await scan(file); continue; }
      if (!/\.(?:html|js|mjs|json)$/.test(entry.name)) continue;
      if ((await readFile(file, 'utf8')).includes('bq-never')) hits.push(path.relative(root, file));
    }
  };
  await scan(path.join(root, 'preview_site'));
  await scan(path.join(root, 'functions'));
  assert.deepEqual(hits, []);
});
