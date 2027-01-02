/* The journal's own articles: content/journal/<slug>/<lang>.json.

   This file knows what an article may look like and writes its HTML. The build
   (scripts/generate-journal.mjs) and the tests use both halves; an author runs
   `node scripts/journal-format.mjs <slug>` and reads what is still wrong.

   An article is the same in every language: the same blocks in the same order, the
   same number of list items and table cells, the same links and technical values.
   Only the words differ, so a drawing, a number and a source belong to all of them. */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { typeset } from '../functions/_typeset.js';

export const LANGS = ['ku', 'en', 'kmr', 'ar', 'fr', 'tr', 'sv'];
const ROOT = fileURLToPath(new URL('../content/journal/', import.meta.url));
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;
const PAGES = ['/design', '/answers', '/website-design', '/bio', '/contact'];
const MAIN = ['p', 'h', 'ul', 'ol', 'q', 'note', 'table', 'fig', 'chips', 'specimen', 'prompt'];
const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/;
const length = (value) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(value)].length;
const words = (value) => value.split(/\s+/).filter(Boolean).length;
const rtl = (lang) => lang === 'ku' || lang === 'ar';
const kind = (block) => MAIN.find((key) => Object.hasOwn(block || {}, key));

/* Every sentence of a block, in reading order. */
const texts = (block) => {
  const key = kind(block);
  if (key === 'ul' || key === 'ol') return block[key];
  if (key === 'table') return [...block.table.head, ...block.table.rows.flat()];
  if (key === 'fig') return [block.caption, ...(block.legend || [])];
  if (key === 'chips') return block.chips.map((chip) => chip.t);
  return key === 'specimen' || key === 'prompt' ? [] : [block[key]];
};
/* What may not differ from one language to the next. */
const shape = (block) => {
  const key = kind(block);
  if (key === 'ul' || key === 'ol') return `${key}${block[key].length}`;
  if (key === 'table') return `table${block.table.head.length}x${block.table.rows.length}`;
  if (key === 'fig') return `fig:${block.fig}:${(block.legend || []).length}`;
  if (key === 'chips') return 'chips:' + block.chips.map((chip) => chip.w + chip.hex).join();
  return key === 'specimen' ? 'specimen:' + block.specimen : key === 'prompt' ? 'prompt:' + block.prompt.join('|') : key;
};
const values = (text) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
const links = (text) => [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]);
const EASTERN = '٠١٢٣٤٥٦٧٨٩';
/* The numbers of a text as plain figures, whatever digits and separators its language uses. */
export const numbers = (text, lang) => {
  let plain = text.replace(/\]\([^)]*\)/g, ']').replace(/[٠-٩]/g, (digit) => EASTERN.indexOf(digit)).replace(/٫/g, '.').replace(/٬/g, '');
  plain = lang === 'en' ? plain.replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    : rtl(lang) ? plain : plain.replace(/(\d)[ \u00a0\u202f.](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
  return (plain.match(/\d+(?:\.\d+)*/g) || []).map((found) => found.replace(/^0+(?=\d)/, '')).sort();
};

export function validate(article, lang, master = null) {
  const wrong = [], look = [];
  const bad = (where, what) => wrong.push(`${where}: ${what}`);
  const wide = lang === 'en' || rtl(lang) ? 1 : 1.12;
  const known = lang === 'en' ? ['title', 'subtitle', 'short', 'body', 'faq', 'sources'] : ['title', 'subtitle', 'short', 'body', 'faq'];
  for (const key of known) if (!(key in article)) bad(key, 'missing');
  for (const key of Object.keys(article)) if (!known.includes(key)) bad(key, 'not a part of an article');
  if (wrong.length) return { wrong, look };
  const all = [['title', article.title], ['subtitle', article.subtitle], ...article.short.map((text, i) => [`short ${i + 1}`, text])];
  if (length(article.title) > 52 * wide) bad('title', `${length(article.title)} characters, at most ${Math.floor(52 * wide)}`);
  if (length(article.subtitle) < 60 || length(article.subtitle) > 155 * wide) bad('subtitle', `${length(article.subtitle)} characters, 60 to ${Math.floor(155 * wide)}`);
  if (article.short.length !== 3) bad('short', 'exactly three');
  article.short.forEach((text, i) => { if (length(text) > 190 * wide + 10) bad(`short ${i + 1}`, `${length(text)} characters, at most ${Math.floor(190 * wide)}`); });
  article.body.forEach((block, i) => {
    const key = kind(block), at = `block ${i + 1}`;
    if (!key) return bad(at, 'unknown block ' + Object.keys(block || {}));
    const extra = Object.keys(block).filter((name) => name !== key && !(key === 'fig' && ['caption', 'legend'].includes(name)));
    if (extra.length) bad(at, 'unknown part ' + extra);
    if (key === 'p' && (words(block.p) < 12 || words(block.p) > 115)) bad(at, `a paragraph of ${words(block.p)} words`);
    if (key === 'h' && length(block.h) > 60 * wide) bad(at, `heading of ${length(block.h)} characters`);
    if (key === 'q' && length(block.q) > 125 * wide) bad(at, `line of ${length(block.q)} characters`);
    if (key === 'table') {
      const wideTable = block.table.head.length;
      if (wideTable < 2 || wideTable > 4) bad(at, 'a table has 2 to 4 columns');
      if (block.table.rows.some((row) => row.length !== wideTable)) bad(at, 'a row of another length');
    }
    if (key === 'fig' && !block.caption) bad(at, 'a figure needs its caption');
    if (key === 'chips' && !block.chips.every((chip) => chip.w && chip.t && /^#[0-9A-F]{6}$/.test(chip.hex))) bad(at, 'chips are {w, t, hex} with #RRGGBB in capitals');
    texts(block).forEach((text, n) => all.push([`${at} (${key}${n ? ' ' + (n + 1) : ''})`, text]));
  });
  if (article.body[0] && kind(article.body[0]) !== 'p') bad('block 1', 'an article opens with a paragraph');
  const count = (key) => article.body.filter((block) => kind(block) === key).length;
  if (count('h') < 4 || count('h') > 9) bad('body', `${count('h')} headings, 5 to 8`);
  if (count('q') > 1) bad('body', 'more than one quotation line');
  if (count('note') > 2) bad('body', 'more than two notes');
  if (article.faq.length < 2 || article.faq.length > 3) bad('faq', 'two or three questions');
  article.faq.forEach((item, i) => all.push([`faq ${i + 1} question`, item.q], [`faq ${i + 1} answer`, item.a]));

  for (const [at, text] of all) {
    if (typeof text !== 'string' || !text.trim()) { bad(at, 'empty'); continue; }
    if (text !== text.trim() || /\s{2,}|\n|\t/.test(text)) bad(at, 'stray spaces or a line break');
    if (/<\/?[a-z]/i.test(text)) bad(at, 'HTML is not allowed');
    if (/"/.test(text)) bad(at, 'straight quotation marks');
    if ((text.match(/`/g) || []).length % 2) bad(at, 'an open backtick');
    if ((text.match(/\*\*/g) || []).length % 2) bad(at, 'an open **');
    for (const link of links(text)) {
      const own = /^\/blog\/(.+)$/.exec(link);
      if (own ? !SLUG.test(own[1]) : link.startsWith('/') ? !PAGES.includes(link) : !/^https:\/\/[^\s]+$/.test(link)) bad(at, 'unknown link ' + link);
    }
    const prose = text.replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']');
    if (rtl(lang)) {
      if (/[0-9]/.test(prose)) bad(at, `digits 0-9 outside backticks: ${prose.match(/\S*[0-9]\S*/g).slice(0, 4).join('  ')}`);
      if (/[۰-۹]/.test(prose)) bad(at, 'digits ۰-۹');
      if (/[,;?]/.test(prose)) bad(at, `Latin punctuation: ${prose.match(/\S*[,;?]\S*/g).slice(0, 3).join('  ')}`);
    }
    if (lang === 'ku') {
      const foreign = prose.match(/\S*[يكىةھإأ]\S*/g);
      if (foreign) bad(at, `letters that are not Sorani: ${foreign.slice(0, 4).join('  ')}`);
      if (/^و[\s\u00a0]/.test(text)) bad(at, '«و» starts the line');
      if (/(^|[\s«(])ر/.test(prose)) bad(at, `a word that begins with ر instead of ڕ: ${prose.match(/(^|[\s«(])ر\S*/g).slice(0, 3).join(' ')}`);
    }
    if (lang === 'ar' && /[یکەێۆڕڵ]/.test(prose)) look.push(`${at}: Kurdish letters in Arabic: ${prose.match(/\S*[یکەێۆڕڵ]\S*/g).slice(0, 4).join('  ')}`);
    if (lang === 'kmr' && /[ığöüäåœ]/i.test(prose.replace(/[Iİi]/g, ''))) look.push(`${at}: letters Kurmanji does not have: ${prose.match(/\S*[ığöüäå]\S*/gi).slice(0, 4).join('  ')}`);
  }
  const dashes = all.reduce((sum, [, text]) => sum + (text?.match(/—/g) || []).length, 0);
  if (dashes > 3) bad('text', `${dashes} long dashes, at most 3`);
  if (lang === 'en') {
    const total = all.reduce((sum, [, text]) => sum + words(text || ''), 0);
    if (total < 950 || total > 1500) bad('text', `${total} words, 1,000 to 1,400`);
    if (article.sources.length < 3 || article.sources.length > 7) bad('sources', 'three to seven');
    for (const source of article.sources) if (!source.t || !source.by || !/^https:\/\/\S+$/.test(source.url)) bad('sources', JSON.stringify(source));
  } else if (master) {
    if (article.body.length !== master.body.length) bad('body', `${article.body.length} blocks, English has ${master.body.length}`);
    if (article.faq.length !== master.faq.length) bad('faq', 'another number of questions than English');
    article.body.forEach((block, i) => {
      const original = master.body[i];
      if (!original || !kind(block)) return;
      if (shape(block) !== shape(original)) return bad(`block ${i + 1}`, `is ${shape(block)}, English has ${shape(original)}`);
      const mine = texts(block).join(' '), theirs = texts(original).join(' ');
      if (links(mine).sort().join() !== links(theirs).sort().join()) bad(`block ${i + 1}`, 'other links than English');
      const lost = values(theirs).filter((value) => !values(mine).includes(value));
      if (lost.length) bad(`block ${i + 1}`, 'missing values: ' + lost.join('  '));
      const a = numbers(mine, lang).join(' '), b = numbers(theirs, 'en').join(' ');
      if (a !== b) look.push(`block ${i + 1}: numbers ${a || 'none'} · English ${b || 'none'}`);
    });
    for (const [name, mine, theirs] of [['short', article.short, master.short], ['faq', article.faq.map((item) => item.q + ' ' + item.a), master.faq.map((item) => item.q + ' ' + item.a)]]) {
      mine.forEach((text, i) => {
        const a = numbers(text, lang).join(' '), b = numbers(theirs[i] || '', 'en').join(' ');
        if (a !== b) look.push(`${name} ${i + 1}: numbers ${a || 'none'} · English ${b || 'none'}`);
      });
    }
  }
  return { wrong, look };
}

/* ---------- HTML ---------- */
const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const prefix = (lang) => (lang === 'en' ? '' : '/' + lang);
export const inline = (text, lang) => typeset(text, lang).split(INLINE).map((part) => {
  /* a long web address may turn at its dots, or a phone cannot hold it in the larger sizes */
  if (/^`[^`]+`$/.test(part)) return `<bdi class="j-val" dir="ltr">${escape(part.slice(1, -1)).replace(/^[a-z0-9.-]{21,}$/, (host) => host.replaceAll('.', '.<wbr>'))}</bdi>`;
  if (/^\*\*[^*]+\*\*$/.test(part)) return `<strong>${inline(part.slice(2, -2), lang)}</strong>`;
  const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
  if (!link) return escape(part);
  return link[2].startsWith('/') ? `<a href="${escape(prefix(lang) + link[2])}">${inline(link[1], lang)}</a>`
    : `<a href="${escape(link[2])}" target="_blank" rel="noopener">${inline(link[1], lang)}</a>`;
}).join('');

export const LABELS = {
  en: { short: 'In short', faq: 'Questions', sources: 'Sources', table: 'Table' },
  ku: { short: 'بە کورتی', faq: 'پرسیار و وەڵام', sources: 'سەرچاوەکان', table: 'خشتە' },
  kmr: { short: 'Bi kurtî', faq: 'Pirs û bersiv', sources: 'Çavkanî', table: 'Tablo' },
  ar: { short: 'باختصار', faq: 'أسئلة وأجوبة', sources: 'المصادر', table: 'جدول' },
  fr: { short: 'En bref', faq: 'Questions', sources: 'Sources', table: 'Tableau' },
  tr: { short: 'Kısaca', faq: 'Sorular', sources: 'Kaynaklar', table: 'Tablo' },
  sv: { short: 'I korthet', faq: 'Frågor', sources: 'Källor', table: 'Tabell' }
};

/* The words of an article as the reader shows them. figure(name, lang) draws a figure. A note is no
   <aside>: programs that take the main text out of a page leave every aside behind. */
export function render(article, lang, { sources = [], figure = () => '' } = {}) {
  const say = LABELS[lang], text = (value) => inline(value, lang);
  let section = 0;
  const block = (item) => {
    switch (kind(item)) {
      case 'p': return `<p>${text(item.p)}</p>`;
      case 'h': section += 1; return `<h2 id="s${section}">${text(item.h)}</h2>`;
      case 'ul': return `<ul>${item.ul.map((entry) => `<li>${text(entry)}</li>`).join('')}</ul>`;
      case 'ol': return `<ol>${item.ol.map((entry) => `<li>${text(entry)}</li>`).join('')}</ol>`;
      case 'q': return `<blockquote><p>${text(item.q)}</p></blockquote>`;
      case 'note': return `<div class="j-note" role="note"><p>${text(item.note)}</p></div>`;
      case 'table': return `<div class="j-table" role="region" ${section ? `aria-labelledby="s${section}"` : `aria-label="${escape(say.table)}"`} tabindex="0"><table><thead><tr>${item.table.head.map((cell) => `<th scope="col">${text(cell)}</th>`).join('')}</tr></thead><tbody>${item.table.rows.map((row) => `<tr>${row.map((cell, i) => (i ? `<td>${text(cell)}</td>` : `<th scope="row">${text(cell)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
      case 'fig': return `<figure class="j-fig" data-fig="${escape(item.fig)}">${figure(item.fig, lang)}<figcaption><p>${text(item.caption)}</p>${item.legend?.length ? `<ol>${item.legend.map((entry) => `<li>${text(entry)}</li>`).join('')}</ol>` : ''}</figcaption></figure>`;
      case 'chips': return `<ul class="j-chips">${item.chips.map((chip) => `<li><svg viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true"><rect width="10" height="10" fill="${chip.hex}"/></svg><b lang="ckb" dir="rtl">${escape(chip.w)}</b><span>${text(chip.t)}</span><bdi class="j-val" dir="ltr">${chip.hex}</bdi></li>`).join('')}</ul>`;
      case 'specimen': return `<p class="j-specimen" lang="ckb" dir="rtl">${escape(typeset(item.specimen, 'ku'))}</p>`;
      case 'prompt': return `<ol class="j-prompt" lang="en" dir="ltr">${item.prompt.map((entry) => `<li>${escape(typeset(entry, 'en'))}</li>`).join('')}</ol>`;
      default: throw new TypeError('unknown block');
    }
  };
  const [first, ...rest] = article.body;
  return [
    block(first),
    `<section class="j-short"><h2>${say.short}</h2><ul>${article.short.map((entry) => `<li>${text(entry)}</li>`).join('')}</ul></section>`,
    ...rest.map(block),
    `<section class="j-faq" id="questions"><h2>${say.faq}</h2>${article.faq.map((item) => `<h3>${text(item.q)}</h3><p>${text(item.a)}</p>`).join('')}</section>`,
    sources.length ? `<section class="j-sources" id="sources"><h2>${say.sources}</h2><ol>${sources.map((source) => `<li><a href="${escape(source.url)}" target="_blank" rel="noopener"><bdi>${escape(source.t)}</bdi></a> <span>${escape(source.by)}</span></li>`).join('')}</ol></section>` : ''
  ].join('');
}

/* The words a reader meets, and the time they take at a calm 200 a minute. */
export const countWords = (article) => [
  ...article.short, ...article.body.flatMap(texts), ...article.faq.flatMap((item) => [item.q, item.a])
].reduce((sum, value) => sum + words(value), 0);
export const minutes = (article) => Math.max(2, Math.round(countWords(article) / 200));

export const read = (slug, lang) => {
  const file = `${ROOT}${slug}/${lang}.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [slug, ...only] = process.argv.slice(2);
  if (!SLUG.test(slug || '')) { console.error('node scripts/journal-format.mjs <slug> [lang …]'); process.exit(2); }
  const master = read(slug, 'en');
  let failed = !master;
  if (!master) console.log('en.json is missing');
  for (const lang of only.length ? only : LANGS) {
    let article;
    try { article = read(slug, lang); } catch (error) { console.log(`${lang}: ${error.message}`); failed = true; continue; }
    if (!article) { if (only.length) { console.log(`${lang}.json is missing`); failed = true; } continue; }
    const { wrong, look } = validate(article, lang, master);
    wrong.forEach((line) => console.log(`${lang}  WRONG  ${line}`));
    look.forEach((line) => console.log(`${lang}  look   ${line}`));
    if (wrong.length) failed = true;
  }
  console.log(failed ? 'not yet' : 'ok');
  process.exit(failed ? 1 : 0);
}
