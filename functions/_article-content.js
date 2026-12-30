/* Render a published journal row into the existing reader. The client fills
   these same elements after /api/journal loads; no crawler-only copy is added. */
import { coverOf, nextCards, readNext, tagKey } from './_journal.js';

const SITE = 'https://bqurtas.com';
const LANGS = new Set(['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv']);
const text = value => typeof value === 'string' ? value : '';
const hasText = value => text(value).trim().length > 0;
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function coverUrl(value) {
  const source = text(value).trim();
  // Match the CMS media policy, including legacy assets/ paths. Resolve those
  // paths from the site root, not from the current /blog/<id> URL.
  if (!/^(?:https:\/\/|\/(?!\/)|assets\/)/i.test(source)
    || /[\\\u0000-\u001f\u007f]/.test(source)) return '';
  try {
    const url = new URL(source, SITE + '/');
    const repository = url.origin === 'https://raw.githubusercontent.com'
      && /^\/Bqurtas\/BqurtasPortfolio\/[^/]+\/.+/.test(url.pathname);
    return !url.username && !url.password && (url.origin === SITE || repository) ? url.href : '';
  } catch { return ''; }
}

/* "Jun 2026", as the journal keeps it: the month and the digits as the page's language writes
   them, the same as dateIn in enhance.js. The names come from the dictionaries (blog.months).
   An opened article says the day too, when the day it went out lies in that month. */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const digitsIn = (value, language) => /^(?:ku|ar)$/.test(language)
  ? String(value).replace(/[0-9]/g, digit => '٠١٢٣٤٥٦٧٨٩'[digit]) : String(value);
function dateIn(value, names, language, day) {
  const found = /^\s*([a-z]{3,9})\.?\s+(\d{4})\s*$/i.exec(value);
  const at = found ? MONTHS.indexOf(found[1].slice(0, 3).toLowerCase()) : -1, month = text(names).split('|')[at];
  const first = day.startsWith(found?.[2] + '-' + String(at + 1).padStart(2, '0') + '-') ? Number(day.slice(8)) + ' ' : '';
  return (month ? digitsIn(first, language) + month + ' ' + digitsIn(found[2], language) : value).toLocaleUpperCase(language === 'tr' ? 'tr' : 'en');
}

export function articleContent(post, lang = 'en', dictionary = {}) {
  if (!post || typeof post !== 'object' || Array.isArray(post)) throw new TypeError('published article required');
  const language = LANGS.has(lang) ? lang : 'en';
  const translation = post.i18n?.[language];
  // Keep the same field-by-field fallback as L(p) in enhance.js. A translation
  // with only a subtitle does not replace the original article.
  const localized = translation && (hasText(translation.title) || hasText(translation.body));
  const field = name => localized && hasText(translation[name]) ? translation[name] : text(post[name]);
  const title = field('title');
  const date = text(post.date) || (text(post.created_at) && Number.isFinite(Date.parse(post.created_at))
    ? new Date(post.created_at).toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
  const day = Number.isFinite(Date.parse(text(post.created_at))) ? new Date(post.created_at).toISOString().slice(0, 10) : '';
  const minutes = Number.isInteger(post.read_minutes) && post.read_minutes > 0 ? post.read_minutes : 4;
  return {
    id: String(post.id ?? ''),
    title,
    subtitle: field('subtitle'),
    paragraphs: field('body').split(/\n\s*\n/).map(value => value.trim()).filter(Boolean),
    tag: text(dictionary[tagKey(post.tag)]) || text(post.tag) || 'Note',
    date: dateIn(date, dictionary['blog.months'], language, day),
    day,
    read: (text(dictionary['blog.minRead']) || '{n} MIN READ').replace('{n}', digitsIn(minutes, language)),
    cover: coverUrl(post.cover),
    back: text(dictionary['rd.back']) || 'Back',
    blogUrl: (language === 'en' ? '' : '/' + language) + '/blog'
  };
}

/* html: the words of one of the journal's own articles, written by the build (scripts/journal-format.mjs).
   A note from the Studio never has it: its text is escaped here, paragraph by paragraph. */
export function rewriteArticleContent(rewriter, post, lang = 'en', { nonce = '', dictionary = {}, html = '' } = {}) {
  const article = articleContent(post, lang, dictionary);
  /* the lone Sorani «و» stays with the word before it, as the reader writes it (keepWaw, enhance.js) */
  if (lang === 'ku') {
    const keepWaw = value => value.replace(/ و (?=\S)/g, '\u00a0و ');
    Object.assign(article, { title: keepWaw(article.title), subtitle: keepWaw(article.subtitle), paragraphs: article.paragraphs.map(keepWaw) });
  }
  const setText = value => ({ element(el) { el.setInnerContent(value); } });
  /* On its own page the article comes first: it shows as soon as the styles are in (the gate in
     index.html), and the rooms behind it are not laid out, nor their pictures fetched, until the
     reader has taken the page over (roomsBehind, enhance.js). */
  rewriter.on('html', { element(el) { el.setAttribute('data-article', ''); } });
  rewriter.on('#reader', { element(el) {
    const classes = new Set((el.getAttribute('class') || '').split(/\s+/).filter(Boolean));
    classes.add('is-open');
    el.setAttribute('class', [...classes].join(' '));
    /* On its own page the article is the page, not a window over it: programs that take the text out
       of a page (Mozilla's Readability and the many AI tools built on it) throw a modal dialog away. */
    el.removeAttribute('aria-hidden');
    el.removeAttribute('inert');
    el.setAttribute('data-server-post', article.id);
  } });
  /* The rooms behind the article stay in the page, closed to keyboards, screen readers and to
     programs that look for the main text; Google takes no snippet from them. The reader opens
     them again when it closes (siteBehind, enhance.js). */
  rewriter.on('#bqPageStage', { element(el) {
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('inert', '');
    el.setAttribute('data-nosnippet', '');
  } });
  rewriter.on('#rdTitle', { element(el) {
    el.tagName = 'h1';
    el.setInnerContent(article.title);
  } });
  for (const [id, value] of Object.entries({ rdTag: article.tag,
    rdRead: article.read, rdHighlight: article.subtitle })) rewriter.on('#' + id, setText(value));
  rewriter.on('#rdDate', { element(el) {
    if (article.day) el.setAttribute('datetime', article.day);
    el.setInnerContent(article.date);
  } });
  /* the words' name (slug.language) tells the browser that they are here already: it keeps them */
  rewriter.on('#rdText', { element(el) {
    if (html) el.setAttribute('data-words', post.slug + '.' + lang);
    el.setInnerContent(html || article.paragraphs.map(paragraph => '<p>' + escape(paragraph) + '</p>').join(''), { html: true });
  } });
  rewriter.on('#rdMoreGrid', { element(el) {
    el.setInnerContent(nextCards(readNext(post.slug, post.tag), lang, dictionary), { html: true });
  } });
  rewriter.on('#rdImg', { element(el) {
    /* the journal's own cover is a drawing under a title that says it already; a note's picture may be anything */
    el.setAttribute('alt', html ? '' : article.title);
    if (article.cover) {
      el.setAttribute('src', article.cover);
      if (html) {
        el.setAttribute('srcset', coverOf(post.slug, '-800.webp') + ' 800w, ' + coverOf(post.slug) + ' 1600w');
        el.setAttribute('sizes', '(max-width: 760px) 92vw, 720px');
      }
      el.removeAttribute('hidden');
    } else {
      el.removeAttribute('src');
      el.setAttribute('hidden', '');
    }
  } });
  rewriter.on('#readerBack', { element(el) {
    el.tagName = 'a';
    el.removeAttribute('type');
    el.setAttribute('href', article.blogUrl);
    el.setAttribute('aria-label', article.back);
  } });
  // This follows the reader's existing is-open state, so closing it restores
  // page scrolling even before the client has fetched its copy of the post.
  if (/^[A-Za-z0-9_-]+$/.test(nonce)) rewriter.on('head', { element(el) {
    el.append('<style nonce="' + nonce + '">body:has(#reader.is-open){overflow:hidden}html[data-article] #bqPageStage{display:none}</style>', { html: true });
  } });
  return rewriter;
}
