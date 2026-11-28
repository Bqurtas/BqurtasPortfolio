#!/usr/bin/env node
/* rescope-portfolio.mjs — the Design Room becomes a room of its own (#portfolio).

   The gallery card (.section.work#design-work) and the archive chart (#archiveChart)
   moved out of the home room (#design) into the new room #portfolio. Their CSS was
   written against the home room. This script re-scopes it so the two cards look exactly
   as they did at home, and lets the new room share the rules every room shares:

   1. Gallery rules. A selector that reaches into the gallery card or the archive chart
      (a WORK_TOKEN outside :not(), under #design) is rewritten #design → #portfolio, one
      for one, so its repetition count (its specificity) stays the same. Other selectors
      of the same list keep #design. When the gallery is reached only through an :is()
      that also lists home cards, the selector stays and a re-scoped copy joins its list.
   2. Home rules the cards inherited. A home selector without a gallery token that
      matched something inside the two cards at home (the deck's final say, the home
      section frame, the film's title face …) gets a copy for #portfolio limited to the
      two cards with :where(.section.work, .section.work *, .film-archive, .film-archive *),
      which adds no specificity: the cards keep the cascade they had.
   3. Room lists. Every :is()/:where() room list that names #behance gets a #portfolio
      alternative copied from its #behance one (#behance×3 → #portfolio×3) — unless that
      would newly style something inside the two moved cards (room typography, the dock
      band of room papers …): then the rule gets a #portfolio copy that stops at the two
      cards with :where(:not(…)) instead, so the room hero and the room's scene cards are
      styled like every room while the gallery and the archive stay as they were.
   Whether a selector reaches the cards is decided by matching it against a skeleton of
   the two cards (markup from index.html plus the reel, masonry and bars that main.js,
   gallery.js and film.js build), at rest and with every state class at once.
   css-tree only parses and locates; edits are applied to the raw text, so every
   untouched rule keeps its exact bytes.

   Usage:
     node scripts/rescope-portfolio.mjs            rewrite the five legacy sheets in place
     node scripts/rescope-portfolio.mjs --dry      report only, write nothing
     node scripts/rescope-portfolio.mjs --verbose  list every rewritten selector
     node scripts/rescope-portfolio.mjs --check    exit 1 if a sheet still needs a rewrite
   A second run finds nothing to do. */

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import * as csstree from 'css-tree';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SHEETS = ['style.css', 'modern-framer.css', 'experience.css', 'polish.css', 'film.css']
  .map((name) => path.join(ROOT, 'preview_site', 'css', name));

const HOME = 'design';
const ROOM = 'portfolio';
const ROOM_IDS = new Set(['blog', 'bio', 'contact', 'behance', ROOM]);
const LIST_PSEUDOS = new Set(['is', 'where', 'matches', '-webkit-any', '-moz-any']);
const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);
const MOVED = '.section.work, .section.work *, .film-archive, .film-archive *';
const ONLY_MOVED = `:where(${MOVED})`;
const NOT_MOVED = `:where(:not(${MOVED}))`;

/* Tokens that only live inside the gallery card or the archive chart. Shared tokens
   (.section-head, .section-title, .mono, .gallery-loading …) are not here. */
export const WORK_CLASSES = new Set([
  'work', 'work-head', 'work-vp', 'work-reel', 'work-head-flow', 'bq-entry-clipped', 'film-work-under', 'film-pop',
  'tabs-wrap', 'tabs', 'tabs-row', 'tab', 'tab-label',
  'tab-header', 'tab-header-inner', 'tab-header-left', 'tab-header-right', 'tab-header-title',
  'tab-header-desc', 'tab-header-note', 'tab-header-ghost',
  'grid', 'grid-col', 'portfolio-scroll-card', 'portfolio-in',
  'card', 'card--photo', 'card--pending-media', 'card--plate', 'card--media-ready', 'card--media-error',
  'card-media-status', 'card-art', 'card-art--photo', 'card-caption', 'card-hover-shade', 'card-open',
  'card-tag', 'card-title', 'card-video-badge',
  'load-more-wrap', 'load-more-track', 'load-more-info', 'load-more-bar', 'load-more-fill',
  'load-more-actions', 'load-more-btn', 'load-less-btn', 'load-collapse-btn', 'gallery-archive-link',
  'film-archive', 'film-archive-mid', 'film-archive-head', 'film-archive-title', 'film-archive-sum',
  'film-archive-foot', 'film-archive-total', 'film-archive-link', 'film-wall', 'film-bars', 'film-bar',
  'film-bar-name', 'film-bar-track', 'film-bar-fill', 'film-bar-dot', 'film-bar-num',
]);
export const WORK_IDS = new Set([
  'design-work', 'grid', 'archiveChart', 'archiveChartTitle', 'galleryLoading',
  'tabHeader', 'tabHeaderTitle', 'tabHeaderDesc', 'tabHeaderNote', 'tabHeaderGhost',
  'loadMoreWrap', 'loadMoreBtn', 'loadMoreBtnText', 'loadLessBtn', 'loadLessBtnText',
  'loadCollapseBtn', 'loadMoreInfo', 'loadMoreFill',
]);

/* ── a skeleton of the two cards, at home (#design) and in the Design Room ── */
function node(tag, id, cls, attrs, kids = []) {
  const n = { tag, id: id || '', classes: new Set(cls || []), attrs: new Map(Object.entries(attrs || {})), parent: null, kids: [] };
  if (id) n.attrs.set('id', id);
  kids.forEach((k) => { k.parent = n; n.kids.push(k); });
  return n;
}
function skeleton(room, max) {
  const on = (...states) => (max ? states : []);
  const head = () => node('header', '', ['section-head'], {}, [
    node('span', '', ['section-num', 'mono'], {}, [node('i', '', ['fa-solid']), node('span')]),
    node('h2', '', ['section-title'], {}, [node('em')]), node('p', '', ['section-lede'])]);
  const tab = (active) => node('button', '', ['tab', ...(active ? ['is-active'] : on('is-active'))], { role: 'tab', 'data-filter': active ? 'all' : 'logo' },
    [node('i', '', ['fa-solid']), node('span', '', ['tab-label'])]);
  const card = node('article', '', ['card', 'card--photo', ...on('card--pending-media', 'card--plate', 'card--media-ready', 'card--media-error', 'portfolio-scroll-card', 'portfolio-in')], { 'data-cat': 'book' }, [
    node('a', '', ['card-open'], { href: '/design/book/1' }, [
      node('div', '', ['card-art', 'card-art--photo'], {}, [node('img'), node('video'), node('span', '', ['card-hover-shade']),
        node('span', '', ['card-video-badge'], {}, [node('i', '', ['fa-solid'])]), node('span', '', ['card-media-status'])]),
      node('div', '', ['card-caption'], {}, [node('span', '', ['card-tag']), node('span', '', ['card-title'])])])]);
  const work = node('div', 'design-work', ['section', 'work', 'paper-sheet', ...on('is-paper-gone', 'is-tail-sheet', 'film-work-under', 'has-paper-overflow', 'has-paper-natural-overflow', 'film-pop', 'is-in')],
    { 'data-paper': 'work', ...(max ? { 'data-hold-track': '1' } : {}) }, [
      node('div', '', ['paper-scroll', 'bq-entry-clipped', ...on('work-head-flow')], {}, [
        node('div', '', ['work-head'], {}, [head(), node('div', '', ['tabs-wrap'], {}, [node('div', '', ['tabs'], { role: 'tablist' }, [
          node('div', '', ['tabs-row'], { role: 'presentation' }, [tab(true), tab(false)])])])]),
        node('div', '', ['work-vp'], {}, [node('div', '', ['work-reel'], {}, [
          head(),
          node('div', 'tabHeader', ['tab-header'], {}, [node('div', '', ['tab-header-inner'], {}, [
            node('div', '', ['tab-header-left'], {}, [node('h3', 'tabHeaderTitle', ['tab-header-title']), node('p', 'tabHeaderDesc', ['tab-header-desc']), node('span', 'tabHeaderNote', ['mono', 'tab-header-note'])]),
            node('div', '', ['tab-header-right'], {}, [node('span', 'tabHeaderGhost', ['tab-header-ghost'])])])]),
          node('div', 'grid', ['grid'], { role: 'tabpanel', tabindex: '0' }, [node('div', '', ['grid-col'], {}, [card]),
            node('div', 'galleryLoading', ['gallery-loading'], {}, [node('i', '', ['fa-solid']), node('span', '', ['mono'])])]),
          node('div', 'loadMoreWrap', ['load-more-wrap', ...on('is-pending')], {}, [
            node('div', '', ['load-more-track'], {}, [node('span', 'loadMoreInfo', ['mono', 'load-more-info']), node('div', '', ['load-more-bar'], {}, [node('div', 'loadMoreFill', ['load-more-fill'])])]),
            node('div', '', ['load-more-actions'], {}, [
              node('button', 'loadLessBtn', ['load-more-btn', 'load-less-btn', ...on('bq-hidden')], {}, [node('i', '', ['fa-solid']), node('span', 'loadLessBtnText')]),
              node('button', 'loadMoreBtn', ['load-more-btn'], {}, [node('span', 'loadMoreBtnText'), node('i', '', ['fa-solid'])])]),
            node('button', 'loadCollapseBtn', ['load-collapse-btn', 'mono', ...on('bq-hidden')]),
            node('a', '', ['gallery-archive-link', 'mono'], { href: '/archive/' })])])])])]);
  const archive = node('section', 'archiveChart', ['section', 'film-archive', 'paper-sheet', ...on('is-in', 'is-paper-gone', 'is-tail-sheet', 'has-paper-overflow', 'has-paper-natural-overflow')],
    { 'data-paper': 'archive', 'data-paper-fit': '', 'data-paper-scroll': 'inner', 'data-film-manifest': '' }, [
      node('div', '', ['paper-scroll', ...on('is-window-driven', 'is-paper-scrollable')], {}, [
        node('div', '', ['film-archive-mid'], {}, [
          node('div', '', ['film-wall'], { 'data-film-wall': '' }, [node('div', '', [], {}, [node('img')])]),
          node('header', '', ['section-head', 'film-archive-head'], {}, [
            node('span', '', ['section-num', 'mono'], {}, [node('i', '', ['fa-solid']), node('span')]),
            node('h2', 'archiveChartTitle', ['section-title', 'film-archive-title'], {}, [node('em')]),
            node('p', '', ['film-archive-sum', 'mono'])]),
          node('ol', '', ['film-bars'], {}, [node('li', '', ['film-bar'], {}, [node('span', '', ['film-bar-name']),
            node('span', '', ['film-bar-track'], {}, [node('span', '', ['film-bar-fill']), node('img', '', ['film-bar-dot'])]), node('span', '', ['film-bar-num'])])]),
          node('div', '', ['film-archive-foot'], {}, [node('span', '', ['film-archive-total']), node('a', '', ['film-archive-link', 'mono'])])])])]);
  const sheet = (cls) => node('section', '', ['section', 'paper-sheet', ...cls], { 'data-paper-fit': '', 'data-paper-scroll': 'inner' }, [node('div', '', ['paper-scroll'])]);
  const cards = room === HOME
    ? [node('div', '', ['hero', 'hero-editorial', 'paper-sheet'], { 'data-paper': 'hero', 'data-paper-fit': '' }, [node('div', '', ['paper-scroll'])]),
      sheet(['statement']), sheet(['recent-work']), work, archive, sheet(['sites-sheet']), sheet(['behance-teaser'])]
    : [node('div', '', ['room-hero', 'paper-sheet'], { 'data-paper': 'portfolio-1', 'data-paper-fit': '' }, [node('div', '', ['paper-scroll'])]),
      sheet(['sx-card']), archive, sheet(['sx-card']), work];
  const roomEl = node('section', room, ['room', 'paper-stack', ...(room === HOME ? [] : ['room-paper'])], { 'data-room': room }, cards);
  const html = node('html', '', ['bq-css-ready', 'bq-film-js', ...on('bq-scrolling', 'bq-reactive-motion', 'bq-compact', 'bq-enhanced')],
    { lang: max ? 'ckb' : 'en', dir: max ? 'rtl' : 'ltr', 'data-lang': max ? 'ku' : 'en', 'data-theme': max ? 'dark' : 'light', 'data-film': '', 'data-scenes': '', 'data-room': room }, [
      node('body', '', [], { 'data-room': room }, [node('div', 'bqPageStage', ['bq-page-stage'], {}, [
        node('main', 'top', ['main'], {}, [roomEl, node('footer', '', ['footer', 'footer-v249', 'paper-sheet', 'paper-sheet--footer'])])])])]);
  /* the same element of a card has the same key in both rooms */
  const moved = [];
  const keys = new Map();
  const keyOf = (n) => {
    const parts = [];
    for (let a = n; a; a = a.parent) {
      if (a === work || a === archive) { parts.unshift(a === work ? 'work' : 'archive'); break; }
      parts.unshift(a.tag + (a.id ? '#' + a.id : '') + '.' + [...a.classes].sort().join('.') + '@' + a.parent.kids.indexOf(a));
    }
    return parts.join('>');
  };
  const collectMoved = (n) => { moved.push(n); n.kids.forEach(collectMoved); };
  [work, archive].forEach(collectMoved);
  moved.forEach((n) => keys.set(n, keyOf(n)));
  return { html, moved, keys };
}
const SKELETONS = {
  home: [skeleton(HOME, false), skeleton(HOME, true)],
  room: [skeleton(ROOM, false), skeleton(ROOM, true)],
};

/* ── a small selector matcher (dynamic states such as :hover count as possible) ── */
const lower = (s) => String(s).toLowerCase();
const prevSiblings = (n) => (n.parent ? n.parent.kids.slice(0, n.parent.kids.indexOf(n)) : []);
function attrMatches(sel, el) {
  const name = sel.name.name || sel.name.value;
  if (!el.attrs.has(name)) return false;
  if (!sel.matcher) return true;
  let want = sel.value ? (sel.value.value !== undefined ? sel.value.value : sel.value.name) : '';
  let have = el.attrs.get(name);
  if (sel.flags === 'i') { want = lower(want); have = lower(have); }
  switch (sel.matcher) {
    case '=': return have === want;
    case '~=': return have.split(/\s+/).includes(want);
    case '^=': return have.startsWith(want);
    case '$=': return have.endsWith(want);
    case '*=': return have.includes(want);
    case '|=': return have === want || have.startsWith(want + '-');
    default: return true;
  }
}
function simpleMatches(sel, el) {
  switch (sel.type) {
    case 'TypeSelector': return sel.name === '*' || lower(sel.name) === el.tag;
    case 'IdSelector': return el.id === sel.name;
    case 'ClassSelector': return el.classes.has(sel.name);
    case 'AttributeSelector': return attrMatches(sel, el);
    case 'PseudoClassSelector': {
      const list = sel.children && sel.children.first && sel.children.first.type === 'SelectorList' ? sel.children.first : null;
      if (sel.name === 'not') return list ? !list.children.toArray().some((alt) => selectorMatches(alt, el)) : true;
      if (LIST_PSEUDOS.has(sel.name)) return list ? list.children.toArray().some((alt) => selectorMatches(alt, el)) : true;
      if (sel.name === 'root') return el.tag === 'html';
      return true;
    }
    default: return true;
  }
}
function selectorMatches(selector, el) {
  const parts = [[]];
  const combinators = [];
  selector.children.forEach((n) => { if (n.type === 'Combinator') { combinators.push(n.name); parts.push([]); } else parts[parts.length - 1].push(n); });
  const from = (i, e) => {
    if (!e || !parts[i].every((n) => simpleMatches(n, e))) return false;
    if (i === 0) return true;
    const c = combinators[i - 1];
    if (c === '>') return from(i - 1, e.parent);
    if (c === ' ') { for (let a = e.parent; a; a = a.parent) if (from(i - 1, a)) return true; return false; }
    if (c === '+') { const p = prevSiblings(e); return p.length ? from(i - 1, p[p.length - 1]) : false; }
    if (c === '~') return prevSiblings(e).some((p) => from(i - 1, p));
    return false;
  };
  return from(parts.length - 1, el);
}
const parseSelector = (text) => csstree.parse(text, { context: 'selector' });
/* the keys of the moved-card elements a selector matches, in a set of skeletons */
function movedHits(selector, skeletons) {
  const hits = new Set();
  skeletons.forEach((sk, variant) => sk.moved.forEach((el) => { if (selectorMatches(selector, el)) hits.add(variant + ':' + sk.keys.get(el)); }));
  return hits;
}

/* ── classification ── */
const attrName = (n) => (n.name && (n.name.name || n.name.value)) || '';
const attrValue = (n) => (n.value ? (n.value.value !== undefined ? n.value.value : n.value.name) : null);
const isWorkToken = (n) => (n.type === 'ClassSelector' && WORK_CLASSES.has(n.name)) || (n.type === 'IdSelector' && WORK_IDS.has(n.name));
const isListPseudo = (n) => n && n.type === 'PseudoClassSelector' && LIST_PSEUDOS.has(n.name)
  && n.children && n.children.first && n.children.first.type === 'SelectorList';
const alternativesOf = (pseudo) => pseudo.children.first.children.toArray();
const isComplex = (selector) => selector.children.toArray().some((n) => n.type === 'Combinator');
function flat(n, out = []) {
  if (!n) return out;
  if (n.type === 'IdSelector' || n.type === 'ClassSelector' || n.type === 'AttributeSelector') out.push(n);
  else if (n.children && typeof n.children.forEach === 'function') n.children.forEach((c) => flat(c, out));
  return out;
}
const namesRoom = (set, name) => set.some((n) => n.type === 'IdSelector' && n.name === name);
/* :is(#design, #blog, …) — compound alternatives that each name a room, one at least not home */
function isRoomList(pseudo) {
  if (!isListPseudo(pseudo)) return false;
  const alternatives = alternativesOf(pseudo);
  if (alternatives.some(isComplex)) return false;
  const sets = alternatives.map((alt) => flat(alt));
  return sets.every((set) => namesRoom(set, HOME) || [...ROOM_IDS].some((r) => namesRoom(set, r)))
    && sets.some((set) => [...ROOM_IDS].some((r) => namesRoom(set, r)));
}
/* One level of a selector: its simple selectors with context (negated: inside :not()/:has();
   inRoomList; inMixedList: an :is() of compound alternatives only partly gallery tokens),
   its room lists, and the :is() lists of complex alternatives below it (each alternative
   is a selector of its own: html body :is(#design .tabs .tab, #blog .blog-filter)). */
function collectLevel(selector) {
  const tokens = [];
  const nested = [];
  const roomLists = [];
  const visit = (n, ctx) => {
    if (!n) return;
    if (n.type === 'IdSelector' || n.type === 'ClassSelector' || n.type === 'AttributeSelector') { tokens.push({ node: n, ...ctx }); return; }
    if (n.type === 'PseudoClassSelector' && n.children) {
      if (isListPseudo(n) && !ctx.negated && alternativesOf(n).some(isComplex)) { nested.push(n); return; }
      const next = { ...ctx };
      if (n.name === 'not' || n.name === 'has') next.negated = true;
      if (isRoomList(n)) { next.inRoomList = true; if (!ctx.negated) roomLists.push(n); }
      if (isListPseudo(n)) {
        const sets = alternativesOf(n).map((alt) => flat(alt));
        const withWork = sets.filter((set) => set.some(isWorkToken)).length;
        if (withWork > 0 && withWork < sets.length) next.inMixedList = true;
      }
      n.children.forEach((c) => visit(c, next));
      return;
    }
    if (n.children && typeof n.children.forEach === 'function') n.children.forEach((c) => visit(c, ctx));
  };
  visit(selector, { negated: false, inRoomList: false, inMixedList: false });
  return { tokens, nested, roomLists };
}
const isHomeScope = (t) => !t.negated && !t.inRoomList && (
  (t.node.type === 'IdSelector' && t.node.name === HOME)
  || (t.node.type === 'AttributeSelector' && attrName(t.node) === 'data-room' && attrValue(t.node) === HOME));
function kindOf(tokens) {
  if (!tokens.some(isHomeScope)) return null;
  const work = tokens.filter((t) => !t.negated && isWorkToken(t.node));
  if (!work.length) return null;
  return work.some((t) => !t.inMixedList) ? 'pure' : 'mixed';
}
export const workKind = (selector) => kindOf(collectLevel(selector).tokens);

/* ── text edits ── */
export function applyEdits(text, edits) {
  const sorted = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
  let out = text;
  let guard = Infinity;
  for (const edit of sorted) {
    if (edit.end > guard) throw new Error(`overlapping edits at ${edit.start}`);
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
    guard = edit.start;
  }
  return out;
}
function homeEdits(css, tokens) {
  return tokens.filter(isHomeScope).map(({ node: n }) => (n.type === 'IdSelector'
    ? { start: n.loc.start.offset, end: n.loc.end.offset, text: '#' + ROOM }
    : { start: n.value.loc.start.offset, end: n.value.loc.end.offset, text: css.slice(n.value.loc.start.offset, n.value.loc.end.offset).replace(HOME, ROOM) }));
}
/* where a :where() joins the subject compound: before its pseudo-element, else at its end */
function subjectInsertAt(selector) {
  const nodes = selector.children.toArray();
  let start = 0;
  nodes.forEach((n, i) => { if (n.type === 'Combinator') start = i + 1; });
  const subject = nodes.slice(start);
  const pseudo = subject.find((n) => n.type === 'PseudoElementSelector'
    || (n.type === 'PseudoClassSelector' && LEGACY_PSEUDO_ELEMENTS.has(n.name)));
  return pseudo ? pseudo.loc.start.offset : subject[subject.length - 1].loc.end.offset;
}
/* a copy of one selector's text with edits (offsets in the sheet) and a :where() on its subject */
function copyOf(css, selector, edits, where) {
  const base = selector.loc.start.offset;
  const local = edits.map((e) => ({ ...e, start: e.start - base, end: e.end - base }));
  if (where) local.push({ start: subjectInsertAt(selector) - base, end: subjectInsertAt(selector) - base, text: where });
  return applyEdits(css.slice(base, selector.loc.end.offset), local);
}

/* ── the plan for one sheet ── */
export function planSheet(css) {
  const ast = csstree.parse(css, { positions: true, parseValue: false, parseAtrulePrelude: false, parseCustomProperty: false });
  const edits = [];
  const report = { workSelectors: [], copiedSelectors: [], homeCopies: [], roomLists: [], roomGuards: [], rawPreludes: [], notLists: [], otherRoomLists: [] };
  const lineOf = (offset) => css.slice(0, offset).split('\n').length;
  const separator = (items) => (items.length > 1 ? css.slice(items[0].loc.end.offset, items[1].loc.start.offset) : ', ');
  const flatSep = (items) => { const gap = separator(items); return /\n/.test(gap) ? ', ' : gap; };

  const planList = (selectors) => {
    const copies = [];
    selectors.forEach((selector) => {
      const { tokens, nested, roomLists } = collectLevel(selector);
      const kind = kindOf(tokens);
      const before = css.slice(selector.loc.start.offset, selector.loc.end.offset).replace(/\s+/g, ' ');
      const line = lineOf(selector.loc.start.offset);
      if (kind === 'pure') {
        edits.push(...homeEdits(css, tokens));
        report.workSelectors.push({ line, before });
      } else if (kind === 'mixed') {
        copies.push(copyOf(css, selector, homeEdits(css, tokens), ''));
        report.copiedSelectors.push({ line, before });
      } else if (tokens.some(isHomeScope) && movedHits(selector, SKELETONS.home).size) {
        /* 2. a home rule the moved cards inherited: keep it for home, copy it for them */
        copies.push(copyOf(css, selector, homeEdits(css, tokens), ONLY_MOVED));
        report.homeCopies.push({ line, before });
      }
      /* 3. room lists of this level */
      const extend = [];
      roomLists.forEach((pseudo) => {
        const alternatives = alternativesOf(pseudo);
        const sets = alternatives.map((alt) => flat(alt));
        const at = sets.findIndex((set) => namesRoom(set, 'behance'));
        if (at < 0) { report.otherRoomLists.push({ line: lineOf(pseudo.loc.start.offset) }); return; }
        if (sets.some((set) => namesRoom(set, ROOM))) return;
        const behance = alternatives[at];
        extend.push({ pseudo, alternatives, copy: css.slice(behance.loc.start.offset, behance.loc.end.offset).replace(/#behance(?![-\w])/g, '#' + ROOM) });
      });
      if (extend.length) {
        /* the #portfolio form of the selector: each extended list becomes its #portfolio alternative */
        const formEdits = extend.map(({ pseudo, copy }) => ({ start: pseudo.loc.start.offset, end: pseudo.loc.end.offset, text: copy }));
        const formText = copyOf(css, selector, formEdits, '');
        let gains = false;
        try {
          const form = parseSelector(formText);
          const room = movedHits(form, SKELETONS.room);
          const home = movedHits(selector, SKELETONS.home);
          gains = [...room].some((key) => !home.has(key));
        } catch (e) { gains = false; }
        if (gains) {
          copies.push(copyOf(css, selector, formEdits, NOT_MOVED));
          report.roomGuards.push({ line, before });
        } else {
          extend.forEach(({ alternatives, copy }) => {
            const last = alternatives[alternatives.length - 1];
            edits.push({ start: last.loc.end.offset, end: last.loc.end.offset, text: flatSep(alternatives) + copy });
            report.roomLists.push({ line, added: copy });
          });
        }
      }
      nested.forEach((pseudo) => planList(alternativesOf(pseudo)));
    });
    if (copies.length) {
      const last = selectors[selectors.length - 1];
      const sep = separator(selectors);
      edits.push({ start: last.loc.end.offset, end: last.loc.end.offset, text: copies.map((c) => sep + c).join('') });
    }
  };

  csstree.walk(ast, {
    visit: 'Rule',
    enter(rule) {
      const prelude = rule.prelude;
      if (!prelude) return;
      if (prelude.type === 'Raw') {
        if (/#design\b|#behance\b/.test(prelude.value)) report.rawPreludes.push({ line: lineOf(rule.loc.start.offset), text: prelude.value.slice(0, 160) });
        return;
      }
      if (prelude.type !== 'SelectorList') return;
      /* a sheet already re-scoped: nothing to do for this rule */
      if (/#portfolio(?![-\w])/.test(css.slice(prelude.loc.start.offset, prelude.loc.end.offset))) return;
      planList(prelude.children.toArray());
      csstree.walk(prelude, {
        visit: 'PseudoClassSelector',
        enter(pseudo) {
          if (pseudo.name !== 'not' || !pseudo.children || !pseudo.children.first || pseudo.children.first.type !== 'SelectorList') return;
          if (alternativesOf(pseudo).some((alt) => namesRoom(flat(alt), 'behance'))) report.notLists.push({ line: lineOf(pseudo.loc.start.offset) });
        },
      });
    },
  });
  return { edits, report };
}

/* Brace depth outside comments and strings: a sheet must stay balanced (an unclosed brace
   silently drops every later rule of a sheet). */
export function braceBalance(css) {
  let open = 0, close = 0, i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '/' && css[i + 1] === '*') { const end = css.indexOf('*/', i + 2); i = end < 0 ? css.length : end + 2; continue; }
    if (ch === '"' || ch === "'") { let j = i + 1; while (j < css.length && css[j] !== ch) j += css[j] === '\\' ? 2 : 1; i = j + 1; continue; }
    if (ch === '{') open++;
    else if (ch === '}') close++;
    i++;
  }
  return { open, close, balanced: open === close };
}

export function rescope(css) {
  const { edits, report } = planSheet(css);
  return { css: applyEdits(css, edits), edits, report };
}

const countRules = (css) => {
  let n = 0;
  csstree.walk(csstree.parse(css, { parseValue: false, parseAtrulePrelude: false, parseCustomProperty: false }), { visit: 'Rule', enter() { n++; } });
  return n;
};

async function main(argv) {
  const dry = argv.includes('--dry');
  const check = argv.includes('--check');
  const verbose = argv.includes('--verbose');
  const files = argv.filter((a) => !a.startsWith('--'));
  const targets = files.length ? files.map((f) => path.resolve(f)) : SHEETS;
  let pending = 0;
  let failed = false;
  for (const file of targets) {
    const css = await readFile(file, 'utf8');
    const before = braceBalance(css);
    const { css: out, edits, report } = rescope(css);
    const after = braceBalance(out);
    const rulesBefore = countRules(css);
    const rulesAfter = edits.length ? countRules(out) : rulesBefore;
    const ok = before.balanced && after.balanced && before.open === after.open && rulesBefore === rulesAfter;
    const name = path.relative(ROOT, file);
    console.log(`${name}: ${report.workSelectors.length} gallery selectors re-scoped, ${report.copiedSelectors.length} mixed copied,`
      + ` ${report.homeCopies.length} home selectors copied for the moved cards, ${report.roomLists.length} room lists extended,`
      + ` ${report.roomGuards.length} room rules guarded · braces ${after.open}/${after.close}${ok ? ' balanced' : ' NOT BALANCED'} · rules ${rulesBefore}→${rulesAfter}`);
    if (report.rawPreludes.length) console.log(`  ! ${report.rawPreludes.length} unparsed preludes name a room:`, report.rawPreludes);
    if (report.notLists.length) console.log(`  · ${report.notLists.length} :not() room lists left as they are (lines ${report.notLists.map((n) => n.line).join(', ')})`);
    if (report.otherRoomLists.length) console.log(`  · ${report.otherRoomLists.length} room lists without #behance left as they are (lines ${report.otherRoomLists.map((n) => n.line).join(', ')})`);
    if (verbose) {
      report.workSelectors.forEach((s) => console.log(`  ${s.line}: re-scoped  ${s.before}`));
      report.copiedSelectors.forEach((s) => console.log(`  ${s.line}: mixed+copy ${s.before}`));
      report.homeCopies.forEach((s) => console.log(`  ${s.line}: home copy  ${s.before}`));
      report.roomLists.forEach((s) => console.log(`  ${s.line}: + ${s.added}`));
      report.roomGuards.forEach((s) => console.log(`  ${s.line}: room guard ${s.before}`));
    }
    if (!ok) { failed = true; continue; }
    if (edits.length) pending++;
    if (!dry && !check && edits.length) await writeFile(file, out);
  }
  if (failed) { console.error('rescope-portfolio: a sheet would be left unbalanced; nothing written for it'); process.exitCode = 1; }
  else if (check && pending) { console.error(`rescope-portfolio: ${pending} sheet(s) still need the re-scope`); process.exitCode = 1; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main(process.argv.slice(2));
}
