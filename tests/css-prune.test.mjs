import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { emptyNames, isEvidence, isNamed, namesIn, pruneDeadCss, siteNames } from '../scripts/css-prune.mjs';

/* The names a site made of these texts can carry, and a stylesheet pruned against them. */
const site = (...texts) => texts.reduce((names, text) => namesIn(text, names), emptyNames());
const prune = (css, ...texts) => pruneDeadCss(css, { names: site(...texts) });

test('a rule that needs a class or an id no source names goes; a named one stays', () => {
  assert.equal(prune('.kept{color:red}.gone{color:blue}', '<div class="kept">'), '.kept{color:red}');
  assert.equal(prune('#here{order:1}#nowhere{order:2}', '<p id="here">'), '#here{order:1}');
  assert.equal(prune('.kept .gone{order:1}.kept>p{order:2}p .gone{order:3}', 'kept'), '.kept>p{order:2}',
    'every compound of a selector must be able to match');
  assert.equal(prune('[data-room] p,*,::selection{order:1}', ''), '[data-room] p,*,::selection{order:1}',
    'a selector that needs no class or id is never judged');
  assert.equal(pruneDeadCss('.gone{order:1}', {}), '.gone{order:1}', 'without names nothing is known to be dead');
});

test('a class is needed only where the selector cannot match without it', () => {
  assert.equal(prune('.kept:not(.gone){order:1}', 'kept'), '.kept:not(.gone){order:1}', ':not() needs nothing');
  assert.equal(prune('.kept:is(.gone,.also){order:1}', 'kept also'), '.kept:is(.gone,.also){order:1}',
    'one live alternative keeps :is()');
  assert.equal(prune('.kept:is(.gone,.lost){order:1}.kept{order:2}', 'kept'), '.kept{order:2}');
  assert.equal(prune(':where(.gone) .kept{order:1}', 'kept'), '');
  assert.equal(prune('.kept:has(>.gone){order:1}.kept:has(.also){order:2}', 'kept also'), '.kept:has(.also){order:2}');
  assert.equal(prune('.kept:not(:has(.gone)){order:1}', 'kept'), '.kept:not(:has(.gone)){order:1}');
  assert.equal(prune('li:nth-child(2n of .gone){order:1}', ''), 'li:nth-child(2n of .gone){order:1}',
    ':nth-child(… of S) is never judged');
  assert.equal(prune('.\\31 0,.md\\:flex{order:1}', ''), '.\\31 0,.md\\:flex{order:1}', 'an escaped name is kept');
});

test('a list loses a dead selector only when every browser parses that selector', () => {
  assert.equal(prune('.kept,.gone{order:1}', 'kept'), '.kept{order:1}');
  assert.equal(prune('.gone:hover,.kept::before,.gone:not(.x)>a+b~i,.gone a:hover::after,[lang] .gone:nth-child(2n+1){order:1}', 'kept'),
    '.kept::before{order:1}');
  // One selector a browser does not know drops the whole rule there; removing it would switch the rule on.
  for (const dead of ['.gone::-webkit-scrollbar', '.gone:focus-visible', '.gone:is(p)', '.gone::placeholder', '.gone:not(.a.b)',
    '.gone::before .x', '.gone::before::after', '.gone:before:hover', '.gone*', '>.gone']) {
    assert.equal(prune(`${dead},.kept{order:1}`, 'kept'), `${dead},.kept{order:1}`, dead);
  }
  assert.equal(prune('.gone::-webkit-scrollbar,.lost{order:1}', ''), '', 'a rule with no live selector goes whatever it holds');
});

test('at-rules: emptied wrappers go, layers stay, keyframes and the rest are never touched', () => {
  assert.equal(prune('@media (min-width:1px){.gone{order:1}}.kept{order:2}', 'kept'), '.kept{order:2}');
  assert.equal(prune('@media print{.gone{order:1}.kept{order:2}}', 'kept'), '@media print{.kept{order:2}}');
  assert.equal(prune('@supports (display:grid){@media print{.gone{order:1}}}.kept{order:2}', 'kept'), '.kept{order:2}');
  assert.equal(prune('@container side (max-width: 300px){.gone{order:1}}', ''), '');
  assert.equal(prune('@layer base{.gone{order:1}}.kept{order:2}', 'kept'), '@layer base{}.kept{order:2}',
    'a layer block keeps its place in the layer order');
  const whole = '@keyframes spin{from{opacity:0}to{opacity:1}}@font-face{font-family:x;src:url(x.woff2)}'
    + '@property --turn{syntax:"<angle>";inherits:false;initial-value:0deg}@import url(a.css);'
    + ':root{--gone:1;--ink:var(--paper,#fff)}@media print{}';
  assert.equal(prune(whole, ''), whole);
});

test('names made in code count: joined literals, templates and their other end', () => {
  const code = [
    'el.className = `card card--${kind}`;', "tag.classList.add('tag-' + type);", "const ORB = 'sx-orb-';",
    'lamp.className = `${base}-on`;', "lamp.classList.add(base + '-off');"
  ].join('\n');
  const css = '.card--wide{order:1}.tag-news{order:2}.sx-orb-3{order:3}.lamp-on{order:4}.lamp-off{order:5}.lamp-dim{order:6}';
  assert.equal(prune(css, code), css.replace('.lamp-dim{order:6}', ''));
  // A one- or two-letter literal (path data, keys) keeps only the names it continues with a number.
  const short = site("d += 'M' + x + 'h' + w;", 'const id = `c${n}`;');
  assert.equal(isNamed('mark', short), false);
  assert.equal(isNamed('h2', short), true);
  assert.equal(isNamed('c3', short), true);
});

test('words: any case, after an escape, never a fingerprint', () => {
  const names = site("if (/\\bis-open\\b/.test(el.className)) el.classList.add('IsLive');", '<link href="a.css?v=a1b2c3d4e5f6">');
  assert.equal(isNamed('is-open', names), true);
  assert.equal(isNamed('islive', names), true);
  assert.equal(isNamed('a1b2c3d4e5f6', names), false);
});

test('only the removed bytes change, and pruning twice changes nothing more', () => {
  const css = '.kept { color : red }\n.gone { order: 1 }\n@media screen { .kept{order:2} .lost{order:3} }\n';
  const once = prune(css, 'kept');
  assert.equal(once, '.kept { color : red }\n\n@media screen { .kept{order:2}  }\n');
  const names = site('kept');
  const sizes = [names.words.size, names.prefixes.size, names.suffixes.size];
  assert.equal(pruneDeadCss(once, { names }), once);
  assert.equal(pruneDeadCss(css, { names }), once, 'the same text and names give the same text');
  assert.deepEqual([names.words.size, names.prefixes.size, names.suffixes.size], sizes, 'the names are not changed');
});

test('evidence is every tracked text that is not a stylesheet, not content, and not this pruner', () => {
  for (const file of ['preview_site/index.html', 'preview_site/js/main.js', 'preview_site/js/main.v420.min.js',
    'functions/_work-page.js', 'functions/[[route]].js', 'tests/routes.test.mjs', 'README.md']) {
    assert.equal(isEvidence(file), true, file);
  }
  for (const file of ['preview_site/css/style.css', 'preview_site/css/style.v417.min.css', 'preview_site/css/scenes/orbit.css',
    'preview_site/assets/gallery-manifest.json', 'preview_site/assets/behance/projects.json', 'preview_site/archive/books/index.html',
    'preview_site/sitemap-images.xml', 'functions/_media-archive-routes.js', 'Poster/Poster1.webp', 'scripts/css-prune.mjs',
    'tests/css-prune.test.mjs']) {
    assert.equal(isEvidence(file), false, file);
  }
});

test('the names come from the git-tracked files of the checkout that holds the stylesheets', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'bq-css-prune-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.equal(siteNames(root), null, 'outside a git checkout nothing is known');
  const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  await mkdir(path.join(root, 'preview_site/css'), { recursive: true });
  await mkdir(path.join(root, 'preview_site/assets'), { recursive: true });
  await writeFile(path.join(root, 'preview_site/index.html'), '<main class="kept"></main>');
  await writeFile(path.join(root, 'preview_site/css/style.css'), '.only-in-css{order:1}');
  await writeFile(path.join(root, 'preview_site/assets/gallery-manifest.json'), '{"title":"from-content"}');
  git('init', '-q');
  git('add', '.');
  await writeFile(path.join(root, 'preview_site/stray.js'), "el.classList.add('stray');");
  const names = siteNames(path.join(root, 'preview_site'));
  assert.deepEqual(['kept', 'only-in-css', 'from-content', 'stray'].map((name) => isNamed(name, names)), [true, false, false, false]);
});
