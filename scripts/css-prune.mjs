import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { syntax } from 'csso';

/* =========================================================
   Dead CSS, left out of the minified bundles
   A selector that needs a class or an id which nothing on the site can ever
   put on an element never matches, yet every visitor's browser still parses
   it and tries it against the page. The bundles leave such selectors out.
   The hand-written stylesheets keep every one of them, with their comments.

   "Can ever put on an element" is generous on purpose. A name is alive when
   it is a word in any git-tracked file that is not a stylesheet (the page,
   every script, Function and template, the tests and the notes), compared
   without case, or when code builds it by joining a literal and a value:
   `card--${kind}`, 'tag-' + kind, a literal kept for a later join ('sx-orb-'),
   and the same from the other end (`${base}-on`, base + '-on'). Only tracked
   files count, so a clean checkout in CI builds the same bytes as a laptop
   (a new file's names count once it is added to git).

   Content is left out: the gallery manifest the Studio commits, the Behance
   copy the sync job commits, and the archive pages, routes and sitemaps the
   build derives from them. No code makes a class or an id from their values
   (titles, captions, paths, tones and numbers, shown with textContent), and
   leaving them out means a content commit can never change a stylesheet:
   the sync job and CI compare every bundle with HEAD.

   Only what cannot match goes, and nothing that could change how a page
   looks. A class or an id is needed where the selector cannot match without
   it: in every compound, in one alternative of :is()/:where() only if every
   alternative needs a missing name, and in :has() the same. Inside :not()
   nothing is needed. A rule goes when none of its selectors can match; a
   selector list loses a dead selector only when every browser parses that
   selector (one invalid selector drops the whole rule, so removing it could
   switch a rule on). Keyframes, font faces, @property, custom properties and
   every declaration of a kept rule stay as written; an @media, @supports or
   @container that loses all its rules goes with them, and an @layer block
   always stays, because its first appearance sets the layer order. Every
   byte that is not removed is the minifier's own.
   ========================================================= */

const { parse } = syntax;

/* ---- What the site can name ---- */

const BINARY = /\.(?:avif|bin|bmp|eot|gif|glb|gz|heic|ico|jpe?g|m4a|m4v|mov|mp3|mp4|ogg|otf|pdf|png|psd|ttf|wav|webm|webp|woff2?|zip)$/i;
const NOT_EVIDENCE = [
  /\.css$/i,
  BINARY,
  // This pruner and its test only describe names; their examples are not the site's.
  /^scripts\/css-prune\.mjs$/,
  /^tests\/css-prune\.test\.mjs$/
];
const CONTENT = [
  /^preview_site\/assets\/gallery-manifest\.json$/,
  /^preview_site\/assets\/behance\//,
  /^preview_site\/archive\//,
  /^preview_site\/sitemap[^/]*\.xml$/,
  /^functions\/_media-archive-routes\.js$/,
  /^content\/journal\//,
  /^preview_site\/journal\//,
  /^functions\/_journal-index\.js$/
];

/* A tracked file (path relative to the checkout) whose words can name a class or an id. */
export function isEvidence(file) {
  return !NOT_EVIDENCE.some((pattern) => pattern.test(file)) && !CONTENT.some((pattern) => pattern.test(file));
}

const RUN = /[A-Za-z0-9_-]+/g;
/* A content fingerprint (?v= keys, the service worker's stamp, hashed file
   names) changes with every release and never names an element. */
const FINGERPRINT = /^(?=[^\d]*\d)[a-f0-9]{8,}$/i;
const fromLetter = (run) => run.replace(/^[^A-Za-z_]+/, '');

export function emptyNames() {
  return { words: new Set(), prefixes: new Set(), suffixes: new Set() };
}

/* What one text names: its words, and the literals it joins onto values. */
export function namesIn(text, names = emptyNames()) {
  const word = (run) => {
    if (FINGERPRINT.test(run)) return;
    names.words.add(run.toLowerCase());
    const name = fromLetter(run);
    if (name) names.words.add(name.toLowerCase());
  };
  for (const match of text.matchAll(RUN)) {
    word(match[0]);
    // After an escape (\n, \b, \u…) the class may start one letter later.
    if (match.index > 0 && text[match.index - 1] === '\\' && match[0].length > 1) word(match[0].slice(1));
  }
  const prefix = (run) => {
    const name = fromLetter(run).toLowerCase();
    if (name && !FINGERPRINT.test(name)) names.prefixes.add(name);
  };
  const suffix = (run) => {
    if (/^[-_]+[A-Za-z0-9]/.test(run)) names.suffixes.add(run.toLowerCase());
  };
  // `card card--${kind}`, `col${i}`: the run just before an interpolation.
  for (const match of text.matchAll(/([A-Za-z0-9_-]+)\$\{/g)) prefix(match[1]);
  // 'tag tag-' + kind: the run that ends a quoted literal followed by +.
  for (const match of text.matchAll(/([A-Za-z0-9_-]+)["'`]\s*\+/g)) prefix(match[1]);
  // A quoted literal that ends in a joiner, kept for a later join: 'sx-orb-'.
  for (const match of text.matchAll(/["'`]([A-Za-z0-9_-]*[-_])["'`]/g)) prefix(match[1]);
  // `${base}-on`, base + '-on', and a literal kept for a later join: '-on'.
  for (const match of text.matchAll(/\}([-_][A-Za-z0-9_-]*)/g)) suffix(match[1]);
  for (const match of text.matchAll(/\+\s*["'`]([-_][A-Za-z0-9_-]*)/g)) suffix(match[1]);
  for (const match of text.matchAll(/["'`]([-_][A-Za-z0-9_-]*)["'`]/g)) suffix(match[1]);
  return names;
}

/* Every name the git-tracked sources of the checkout that holds `root` can put
   on an element, or null when `root` is not in a git checkout (then nothing is
   known to be dead, and nothing is removed). */
export function siteNames(root) {
  let top;
  try {
    top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: top, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    .split('\0').filter(Boolean).filter(isEvidence).sort();
  const names = emptyNames();
  for (const file of files) {
    let bytes;
    try { bytes = readFileSync(path.join(top, file)); } catch (error) {
      // A tracked file deleted in the working tree, or a submodule folder, names nothing.
      if (error?.code === 'ENOENT' || error?.code === 'EISDIR') continue;
      throw error;
    }
    if (bytes.subarray(0, 8000).includes(0)) continue;
    namesIn(bytes.toString('utf8'), names);
  }
  return names;
}

const SIMPLE_NAME = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;

/* `'M' + x`, `'h' + w` and `c${id}` build path data, keys and ids far more
   often than classes. A joined literal shorter than three letters that does
   not end in a joiner keeps only the names it continues with a number (h2). */
function joins(prefix, name) {
  return prefix.length >= 3 || /[-_]$/.test(prefix) || /^\d/.test(name.slice(prefix.length));
}

export function isNamed(name, names) {
  // An escaped or unusual name cannot be compared with words: keep it.
  if (!SIMPLE_NAME.test(name)) return true;
  const lower = name.toLowerCase();
  if (names.words.has(lower)) return true;
  for (const prefix of names.prefixes) if (lower.startsWith(prefix) && joins(prefix, lower)) return true;
  for (const suffix of names.suffixes) if (lower.endsWith(suffix)) return true;
  return false;
}

/* ---- Which selectors can match ---- */

/* :is(), :where() (and their old names) and :has() match only through one of
   their selectors. :not(), :nth-child(… of S) and the shadow-DOM functions are
   never judged: whatever is inside them, the selector is kept. */
const ONE_OF = new Set(['is', 'where', 'matches', '-webkit-any', '-moz-any', 'has']);

/* Can this selector (csso's syntax tree) match, when `named(name)` says which
   classes and ids the page can carry? */
export function canMatch(selector, named) {
  for (const node of selector.children) {
    if (node.type === 'ClassSelector' || node.type === 'IdSelector') {
      if (!named(node.name)) return false;
    } else if (node.type === 'PseudoClassSelector' && node.children && ONE_OF.has(node.name.toLowerCase())) {
      for (const argument of node.children) {
        if (argument.type !== 'SelectorList' || !argument.children.size) continue;
        let any = false;
        for (const inner of argument.children) {
          if (inner.type !== 'Selector' || canMatch(inner, named)) { any = true; break; }
        }
        if (!any) return false;
      }
    }
  }
  return true;
}

/* A selector every browser parses: simple selectors in a valid order, the four
   combinators between compounds, pseudo-classes as old as CSS 3, and at most
   one CSS 2 pseudo-element, last. Only such a dead selector may leave a list
   that keeps live ones; a dead selector with anything newer or prefixed
   (:is(), :has(), :focus-visible, ::-webkit-scrollbar, ::placeholder), or one
   a browser would reject (::before .x, .a*), stays where it is, so a rule that
   a browser drops today is still dropped. */
const PLAIN_PSEUDO_CLASSES = new Set([
  'active', 'checked', 'disabled', 'empty', 'enabled', 'first-child', 'first-of-type', 'focus', 'hover',
  'last-child', 'last-of-type', 'link', 'only-child', 'only-of-type', 'root', 'target', 'visited'
]);
const PLAIN_FUNCTIONS = new Set(['lang', 'not', 'nth-child', 'nth-last-child', 'nth-of-type', 'nth-last-of-type']);
const CSS2_PSEUDO_ELEMENTS = new Set(['after', 'before', 'first-letter', 'first-line']);
const PLAIN_COMBINATORS = new Set([' ', '>', '+', '~']);
const PLAIN_MATCHERS = new Set(['=', '~=', '|=', '^=', '$=', '*=']);

export function isPlain(selector, inNot = false) {
  let compoundStart = true;
  let pseudoElement = false;
  for (const node of selector.children) {
    // Nothing may follow a pseudo-element.
    if (pseudoElement) return false;
    switch (node.type) {
      case 'Combinator':
        if (inNot || compoundStart || !PLAIN_COMBINATORS.has(node.name)) return false;
        compoundStart = true;
        continue;
      case 'ClassSelector':
      case 'IdSelector':
        break;
      case 'TypeSelector':
        // A type (or *) comes first in its compound.
        if (!compoundStart || node.name.includes('|')) return false;
        break;
      case 'AttributeSelector':
        if (node.flags || node.name.type !== 'Identifier' || node.name.name.includes('|')
          || (node.matcher && !PLAIN_MATCHERS.has(node.matcher))) return false;
        break;
      case 'PseudoElementSelector':
        if (inNot || node.children || !CSS2_PSEUDO_ELEMENTS.has(node.name.toLowerCase())) return false;
        pseudoElement = true;
        break;
      case 'PseudoClassSelector': {
        const name = node.name.toLowerCase();
        if (!node.children) {
          if (PLAIN_PSEUDO_CLASSES.has(name)) break;
          // :before, written with one colon, is the CSS 2 pseudo-element.
          if (!inNot && CSS2_PSEUDO_ELEMENTS.has(name)) { pseudoElement = true; break; }
          return false;
        }
        if (!PLAIN_FUNCTIONS.has(name) || node.children.size !== 1) return false;
        const argument = node.children.first;
        if (name === 'not') {
          // CSS 3 :not() takes one simple selector.
          if (inNot || argument.type !== 'SelectorList' || argument.children.size !== 1) return false;
          const inner = argument.children.first;
          if (inner.type !== 'Selector' || inner.children.size !== 1 || !isPlain(inner, true)) return false;
        } else if (name === 'lang') {
          if (argument.type !== 'Identifier') return false;
        } else if (argument.type !== 'Nth' || argument.selector) {
          return false;
        }
        break;
      }
      default:
        return false;
    }
    compoundStart = false;
  }
  // Not empty, and not ending in a combinator.
  return !compoundStart;
}

/* ---- The transform ---- */

/* Blocks whose rules are pruned. An @media, @supports, @container, @scope or
   @starting-style left empty goes; @layer stays (see above). Every other
   at-rule (keyframes, font faces, @property, @page) is kept whole. */
const RULE_BLOCKS = new Set(['media', 'supports', 'container', 'scope', 'starting-style', 'document', '-moz-document', 'layer']);

/* The stylesheet without the selectors that cannot match, given the names the
   site can carry (siteNames). Without names it is returned unchanged. Pure:
   the same text and names always give the same text. */
export function pruneDeadCss(css, { names } = {}) {
  if (!names || !css) return css;
  const known = new Map();
  const named = (name) => {
    let alive = known.get(name);
    if (alive === undefined) known.set(name, alive = isNamed(name, names));
    return alive;
  };
  const tree = parse(css, { positions: true, parseValue: false, parseCustomProperty: false, parseAtrulePrelude: false });
  const edits = [];
  const range = (node) => [node.loc.start.offset, node.loc.end.offset];

  /* Prunes one block's children; returns how many stay. */
  const prune = (children) => {
    let kept = 0;
    for (const node of children) {
      if (node.type === 'Rule' && node.prelude.type === 'SelectorList') {
        const selectors = node.prelude.children.toArray();
        const alive = selectors.map((selector) => selector.type !== 'Selector' || canMatch(selector, named));
        if (!alive.includes(true)) {
          edits.push([...range(node), '']);
          continue;
        }
        kept++;
        const stay = selectors.filter((selector, index) => alive[index] || !isPlain(selector));
        if (stay.length < selectors.length) {
          edits.push([...range(node.prelude), stay.map((selector) => css.slice(...range(selector))).join(',')]);
        }
      } else if (node.type === 'Atrule' && node.block && RULE_BLOCKS.has(node.name.toLowerCase())) {
        const mark = edits.length;
        const before = node.block.children.size;
        if (prune(node.block.children) === 0 && before > 0 && node.name.toLowerCase() !== 'layer') {
          edits.length = mark;
          edits.push([...range(node), '']);
          continue;
        }
        kept++;
      } else {
        kept++;
      }
    }
    return kept;
  };
  prune(tree.children);
  if (!edits.length) return css;
  edits.sort((a, b) => a[0] - b[0]);
  let out = '';
  let at = 0;
  for (const [start, end, text] of edits) {
    out += css.slice(at, start) + text;
    at = end;
  }
  return out + css.slice(at);
}
