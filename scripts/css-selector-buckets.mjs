import { syntax } from 'csso';

/* Selector buckets. Chrome files every style rule under one key taken from
   the last compound of its selector (an id, a class, an attribute, a tag or
   one of a few states such as :focus-visible) and, at each style recalc,
   tries an element only against the rules filed under its own keys. A rule
   whose last compound gives no key, such as
     html body :is(#bio#bio#bio .tl-card h4, #bio#bio#bio .bio-card h4)
   goes to the universal list and is tried on every element, every time.

   Chrome looks inside :is() and :where() only when they hold one argument.
   So the minified bundles split such a list into one selector per argument,
   in the same rule (same place, same @media/@supports/@container/@layer,
   same declarations, same !important):
     html body :is(#bio#bio#bio .tl-card h4),html body :is(#bio#bio#bio .bio-card h4)
   Each piece is filed under its own key. The hand-written stylesheets keep
   the authored lists, with their comments.

   It matches exactly the same elements: :is(A, B) matches what A or B
   matches, wherever its arguments sit, and the outer selector is copied
   whole into every piece.

   It keeps the cascade: :is() counts as its most specific argument, so each
   piece is padded up to that specificity with a negation that is always
   true, :not(#bq-never) for an id, :not(.bq-never) for a class and
   :not(bq-never) for a tag. Nothing on the site uses those names (a test
   checks). When an argument cannot be padded to the maximum (it has more
   classes than the most specific argument, for example), it becomes
   :where(argument), worth nothing, padded to the whole maximum. :where()
   lists stay worth nothing. All pieces of one list stay in the rule's own
   selector list, so they share its position in the cascade.

   It keeps validity: :is() and :where() forgive an argument the browser
   cannot read, a plain selector list does not. Every piece keeps its
   argument inside :is() or :where(), so no piece can invalidate the rule.
   Lists that use anything this file does not model exactly (pseudo-elements
   inside the list, prefixed, unknown or newer pseudo-classes such as :has(),
   namespaces, nesting) are left as they are, so an argument the browser
   drops can never change the specificity of the others.

   Arguments Chrome cannot file under a key either (a last compound such as
   `*` or `:hover`) stay together in one remaining :is() or :where().

   A pure function of its input: the same CSS always gives the same CSS, and
   running it on its own output changes nothing. Everything except the
   rewritten selector lists keeps its exact bytes. */

const { parse, walk } = syntax;

const ZERO = Object.freeze([0, 0, 0]);
const LIST_PSEUDOS = new Set(['is', 'where', 'not', 'has']);
const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);

/* States Chrome gives a bucket of their own. */
const STATE_BUCKETS = new Set(['focus', 'focus-visible', 'link', 'visited', 'any-link', '-webkit-any-link', 'root', 'host', 'host-context']);
const PSEUDO_ELEMENT_BUCKETS = new Set(['placeholder', 'file-selector-button', 'cue', 'part', 'slotted']);

/* Pseudo-classes an argument may use. Each is one that every browser with
   :is() reads (so no forgiving list ever drops the argument, which would
   lower the weight of the list for the others) and is worth one class,
   except the list and nth pseudo-classes, which are measured below. Newer
   ones (:has(), :dir(), :user-valid) are left out, and so are the link
   states: Chrome matches :visited in a mode of its own. */
const SAFE_PSEUDO_CLASSES = new Set([
  'active', 'checked', 'default', 'defined', 'disabled', 'empty', 'enabled',
  'first-child', 'first-of-type', 'focus', 'focus-visible', 'focus-within', 'hover',
  'in-range', 'indeterminate', 'invalid', 'is', 'lang', 'last-child', 'last-of-type', 'not',
  'nth-child', 'nth-last-child', 'nth-last-of-type', 'nth-of-type', 'only-child', 'only-of-type', 'optional',
  'out-of-range', 'placeholder-shown', 'read-only', 'read-write', 'required', 'root', 'target',
  'valid', 'where'
]);

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const maxOf = (specs) => specs.reduce((best, spec) => (compare(spec, best) > 0 ? spec : best), ZERO);
const same = (a, b) => compare(a, b) === 0;
/* Chrome clamps each part of a specificity at 255. Lists that come near it are left alone. */
const inRange = (spec) => spec.every((part) => part >= 0 && part < 200);

const children = (node) => (node && node.children ? node.children.toArray() : []);
const pseudoList = (node) => {
  const first = node.children && node.children.first;
  return first && first.type === 'SelectorList' ? first : null;
};

/* The last compound of a complex selector: the nodes after its last combinator. */
function lastCompound(selector) {
  const nodes = children(selector);
  let start = 0;
  nodes.forEach((node, index) => { if (node.type === 'Combinator') start = index + 1; });
  return nodes.slice(start);
}

/* The specificity Chrome gives a complex selector. With strict, null when the
   selector uses anything not modelled exactly (then it is left alone);
   without, a best effort that is only ever compared with itself. */
function specificity(selector, strict, insideHas = false) {
  let total = ZERO;
  for (const node of children(selector)) {
    const part = simpleSpecificity(node, strict, insideHas);
    if (!part) return null;
    total = add(total, part);
  }
  return total;
}

function listSpecificity(list, strict, insideHas) {
  if (!list || list.type !== 'SelectorList') return strict ? null : ZERO;
  const specs = [];
  for (const selector of children(list)) {
    const spec = specificity(selector, strict, insideHas);
    if (!spec) return null;
    specs.push(spec);
  }
  return maxOf(specs);
}

function simpleSpecificity(node, strict, insideHas) {
  switch (node.type) {
    case 'Combinator': return ZERO;
    case 'IdSelector': return [1, 0, 0];
    case 'ClassSelector': return [0, 1, 0];
    case 'AttributeSelector': return strict && String(node.name && node.name.name).includes('|') ? null : [0, 1, 0];
    case 'TypeSelector':
      if (node.name.includes('|')) return strict ? null : ZERO;
      return node.name === '*' ? ZERO : [0, 0, 1];
    case 'PseudoElementSelector': return strict ? null : [0, 0, 1];
    case 'PseudoClassSelector': {
      const name = node.name.toLowerCase();
      if (LEGACY_PSEUDO_ELEMENTS.has(name)) return strict ? null : [0, 0, 1];
      if (strict && !SAFE_PSEUDO_CLASSES.has(name)) return null;
      if (LIST_PSEUDOS.has(name)) {
        // Chrome does not accept :has() inside :has().
        if (strict && name === 'has' && insideHas) return null;
        const spec = listSpecificity(pseudoList(node), strict, insideHas || name === 'has');
        if (!spec) return null;
        return name === 'where' ? ZERO : spec;
      }
      if (name === 'nth-child' || name === 'nth-last-child') {
        const nth = node.children && node.children.first;
        // The `of S` form came later than :is() in some browsers: left out, like :has().
        if (strict && (!nth || nth.type !== 'Nth' || nth.selector)) return null;
        if (nth && nth.type === 'Nth' && nth.selector) {
          const spec = listSpecificity(nth.selector, strict, insideHas);
          return spec ? add([0, 1, 0], spec) : null;
        }
        return [0, 1, 0];
      }
      if (strict && node.children) {
        // Only :lang() and the nth-of-type forms take an argument here.
        const arg = node.children.first;
        const ok = name === 'lang' ? arg && arg.type === 'Identifier'
          : (name === 'nth-of-type' || name === 'nth-last-of-type') ? arg && arg.type === 'Nth' && !arg.selector
            : false;
        if (!ok) return null;
      }
      return [0, 1, 0];
    }
    case 'NestingSelector': return strict ? null : [0, 0, 0];
    default: return strict ? null : ZERO;
  }
}

/* Does Chrome file an argument of :is()/:where() under a key? Only by the
   first simple selector of its last compound (tested in Chrome 158). */
function argumentKeyed(selector) {
  let compound = lastCompound(selector);
  if (compound.length > 1 && compound[0].type === 'TypeSelector' && compound[0].name === '*') compound = compound.slice(1);
  const first = compound[0];
  if (!first) return false;
  switch (first.type) {
    case 'IdSelector':
    case 'ClassSelector':
    case 'AttributeSelector':
      return true;
    case 'TypeSelector':
      return first.name !== '*' && !first.name.includes('|');
    case 'PseudoClassSelector': {
      const name = first.name.toLowerCase();
      if (STATE_BUCKETS.has(name)) return true;
      if (name === 'is' || name === 'where') {
        const list = pseudoList(first);
        return Boolean(list && list.children.size === 1 && argumentKeyed(list.children.first));
      }
      return false;
    }
    default:
      return false;
  }
}

/* Does Chrome file a whole selector under a key? It takes the best key of
   any simple selector in the last compound. */
function selectorKeyed(compound) {
  return compound.some((node) => {
    switch (node.type) {
      case 'IdSelector':
      case 'ClassSelector':
      case 'AttributeSelector':
        return true;
      case 'TypeSelector':
        return node.name !== '*' && !node.name.includes('|');
      case 'PseudoElementSelector':
        return PSEUDO_ELEMENT_BUCKETS.has(node.name.toLowerCase());
      case 'PseudoClassSelector': {
        const name = node.name.toLowerCase();
        if (STATE_BUCKETS.has(name)) return true;
        if (name === 'is' || name === 'where') {
          const list = pseudoList(node);
          return Boolean(list && list.children.size === 1 && argumentKeyed(list.children.first));
        }
        return false;
      }
      default:
        return false;
    }
  });
}

/* Always-true negations worth exactly `spec`. One compound can hold any
   number of ids and classes but only one tag. */
function padding(spec, never) {
  if (same(spec, ZERO)) return '';
  const [ids, classes, tags] = spec;
  const compound = (tags > 0 ? never : '') + `#${never}`.repeat(ids) + `.${never}`.repeat(classes);
  return (compound ? `:not(${compound})` : '') + `:not(${never})`.repeat(Math.max(0, tags - 1));
}

const readSelector = (text) => parse(text, { context: 'selector', positions: true, onParseError(error) { throw error; } });

/* What one argument stands for: itself, when Chrome can key it; when the
   first simple selector of its last compound is itself a list, as in
     #blog#blog#blog :is(.blog-page,.blog-pager-go button):is(:hover,:focus-visible)
   one alternative per item of that list, each item kept in its own :is()
   (or :where()), which matches the same elements. */
function alternatives(text, depth = 0) {
  const node = readSelector(text);
  if (argumentKeyed(node)) return [{ text, keyed: true }];
  let compound = lastCompound(node);
  if (compound.length > 1 && compound[0].type === 'TypeSelector' && compound[0].name === '*') compound = compound.slice(1);
  const first = compound[0];
  const name = first && first.type === 'PseudoClassSelector' ? first.name.toLowerCase() : '';
  const list = (name === 'is' || name === 'where') ? pseudoList(first) : null;
  if (depth >= 3 || !list || list.children.size < 2 || !first.loc || children(list).some((item) => !item.loc)) return [{ text, keyed: false }];
  const before = text.slice(0, first.loc.start.offset);
  const after = text.slice(first.loc.end.offset);
  return children(list).flatMap((item) =>
    alternatives(`${before}:${name}(${text.slice(item.loc.start.offset, item.loc.end.offset)})${after}`, depth + 1));
}

/* The pieces one selector becomes, or null to keep it as it is. */
function splitSelector(selector, source, never) {
  const compound = lastCompound(selector);
  if (!compound.length || selectorKeyed(compound)) return null;
  const text = (node) => source.slice(node.loc.start.offset, node.loc.end.offset);
  const original = specificity(selector, false);
  for (const node of compound) {
    if (node.type === 'PseudoElementSelector') return null;
    if (node.type !== 'PseudoClassSelector') continue;
    const name = node.name.toLowerCase();
    if (LEGACY_PSEUDO_ELEMENTS.has(name)) return null;
    if (name !== 'is' && name !== 'where') continue;
    const list = pseudoList(node);
    if (!list || list.children.size < 2 || !node.loc) continue;
    const args = children(list);
    const specs = args.map((arg) => specificity(arg, true));
    if (specs.some((spec) => !spec || !inRange(spec)) || args.some((arg) => !arg.loc)) continue;
    const leaves = args.flatMap((arg) => alternatives(text(arg)));
    if (!leaves.some((leaf) => leaf.keyed) || leaves.length > 256) continue;

    const isWhere = name === 'where';
    const target = isWhere ? ZERO : maxOf(specs);
    for (const leaf of leaves) leaf.spec = specificity(readSelector(leaf.text), true);
    // Unfolding a list into its items keeps the most specific alternative.
    if (!isWhere && !same(maxOf(leaves.map((leaf) => leaf.spec)), target)) throw new Error(`css-selector-buckets: lost specificity in ${text(node)}`);
    // Keyed alternatives one by one; the others together, where the first of them stood.
    const groups = [];
    let rest = null;
    for (const leaf of leaves) {
      if (leaf.keyed) groups.push({ leaves: [leaf], keyed: true });
      else if (rest) rest.leaves.push(leaf);
      else { rest = { leaves: [leaf], keyed: false }; groups.push(rest); }
    }
    const before = source.slice(selector.loc.start.offset, node.loc.start.offset);
    const after = source.slice(node.loc.end.offset, selector.loc.end.offset);
    let size = 0;
    const pieces = groups.map((group) => {
      const own = isWhere ? ZERO : maxOf(group.leaves.map((leaf) => leaf.spec));
      let pseudo = isWhere ? 'where' : 'is';
      let pad = sub(target, own);
      if (pad.some((part) => part < 0)) { pseudo = 'where'; pad = target; }
      const piece = `${before}:${pseudo}(${group.leaves.map((leaf) => leaf.text).join(',')})${padding(pad, never)}${after}`;
      // Self-check: the piece reads back, keeps the selector's specificity and gets a key.
      const parsed = parse(piece, { context: 'selector', onParseError(error) { throw error; } });
      if (!same(specificity(parsed, false), original)) throw new Error(`css-selector-buckets: specificity changed for ${piece}`);
      if (group.keyed && !selectorKeyed(lastCompound(parsed))) throw new Error(`css-selector-buckets: no bucket for ${piece}`);
      size += simpleSelectorCount(parsed);
      return piece;
    });
    return { pieces, size, list: text(node) };
  }
  return null;
}

/* Chrome ignores the selectors of a rule past its 8192nd simple selector, so
   a rule is only rewritten while it stays far below that. */
const MAX_RULE_SIZE = 4000;
function simpleSelectorCount(node) {
  let count = 0;
  walk(node, (child) => { if (/Selector$/.test(child.type) && child.type !== 'SelectorList') count += 1; });
  return count;
}

/* The rewritten stylesheet and what changed. */
export function analyzeSelectorBuckets(cssText, { never = 'bq-never' } = {}) {
  if (!/^[a-z][a-z0-9]*-[a-z0-9-]+$/.test(never)) throw new Error(`css-selector-buckets: unusable padding name ${never}`);
  const report = { rules: 0, selectors: 0, pieces: 0, lists: [] };
  const ast = parse(cssText, { positions: true, parseValue: false, parseCustomProperty: false, onParseError() {} });
  const edits = [];
  walk(ast, {
    visit: 'Rule',
    enter(rule) {
      // Keyframe selectors, nested rules and rules holding rules are not style selectors to file.
      if (this.rule || (this.atrule && /keyframes$/i.test(this.atrule.name))) return;
      if (!rule.prelude || rule.prelude.type !== 'SelectorList' || !rule.prelude.loc) return;
      if (children(rule.block).some((node) => node.type === 'Rule' || node.type === 'Atrule')) return;
      const selectors = children(rule.prelude);
      if (selectors.some((selector) => !selector.loc)) return;
      const splits = selectors.map((selector) => splitSelector(selector, cssText, never));
      if (!splits.some(Boolean)) return;
      const size = selectors.reduce((total, selector, index) => total + (splits[index] ? splits[index].size : simpleSelectorCount(selector)), 0);
      if (size > MAX_RULE_SIZE) return;
      const parts = selectors.map((selector, index) => {
        const split = splits[index];
        if (!split) return cssText.slice(selector.loc.start.offset, selector.loc.end.offset);
        report.selectors += 1;
        report.pieces += split.pieces.length;
        report.lists.push(split.list);
        return split.pieces.join(',');
      });
      report.rules += 1;
      edits.push([rule.prelude.loc.start.offset, rule.prelude.loc.end.offset, parts.join(',')]);
    }
  });
  let css = cssText;
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) css = css.slice(0, start) + value + css.slice(end);
  return { css, ...report };
}

export function bucketSelectors(cssText, options) {
  return analyzeSelectorBuckets(cssText, options).css;
}
