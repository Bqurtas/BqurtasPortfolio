/* =========================================================
   Barakat Qurtas — the Behance projects, as the server writes them

   The browser draws the room's cards and opens the project of the address. To a reader without
   JavaScript (most AI crawlers, a search engine's first pass) the room was empty and the page of
   every project was the same page. Here is what one project is, in the page's language, and the
   list of them all as links, as the Design tabs and the Journal have one. behance.js replaces the
   list with its cards in one step.

   No project is named here: one that the sync brings tonight (scripts/behance-sync.mjs: a title, a
   date and a cover) has its own sentence and its own link at once.
   ========================================================= */

import { BEHANCE_SEGMENT, shortDescription } from './_behance-catalog.js';
import { SEARCH_COPY } from './_search-copy.js';
import { WEBSITES } from './_website-copy.js';

const MOST = 160;      // letters a result page shows of a description
const TAGS = { en: 'en', ku: 'ckb', ar: 'ar' };
const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const countIn = (number, lang) => (lang === 'ku' || lang === 'ar' ? String(number).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : String(number));

/* The kind of work a title names; the first that fits. */
const KINDS = [
  ['certificate', /\bcertificate|بڕوانامە/i],
  ['official', /\bofficial\b|فەرمی/i],
  ['logo', /\blogo|\bwordmark|\bbrand|\bidentit(?:y|ies)\b|لۆگۆ|براند|ناسنامە/i],
  ['posters', /\bposter|پۆستەر/i],
  ['book', /\bbooks?\b|کتێب/i],
  ['social', /\bsocial media\b|\binstagram\b|سۆشیال/i],
  ['stationery', /\bstationery\b|\bbusiness cards?\b|\binvoices?\b|بزنس کارد/i],
  ['video', /\bvideos?\b|\bfilms?\b|\bmotion\b|\breels?\b|ڤیدیۆ/i],
  ['image', /\bphoto|وێنەگری/i],
  ['events', /\bevents?\b|\bconferences?\b|بۆنە/i],
  ['web', /\bweb(?:sites?)?\b|وێبسایت/i],
  ['design', /\bselected works\b|\bportfolio\b/i]
];

/* The site's own sentence for that kind of work, in the page's language and without its call to look
   around. A title that names no kind gets the sentence about him, which is true of every project. */
const opening = (text) => text.split(/(?<=[.!?؟])\s/)[0];
function sentenceFor(title, lang) {
  const [kind] = KINDS.find(([, words]) => words.test(title)) || [];
  const copy = SEARCH_COPY[lang] || SEARCH_COPY.en;
  return opening(kind === 'web' ? (WEBSITES[lang] || WEBSITES.en).description : (copy[kind] || copy.bio).d);
}

/* What he wrote for Behance is English, or Sorani or Arabic: its letters say which. */
function languageOf(text) {
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.filter((letter) => /\p{Script=Arabic}/u.test(letter)).length * 2 <= letters.length) return 'en';
  return /[ەێۆڕڵڤ]/.test(text) ? 'ku' : 'ar';
}

/* His own words where he wrote some in the page's language: the line that says what he did ("Scope: …",
   "Role: …"), or the first two paragraphs, because the first alone is often a motto. */
function said(project, lang) {
  const own = project.about.filter((text) => languageOf(text) === lang);
  const did = own.find((text) => /^(?:Scope|Role):/.test(text));
  const sentence = sentenceFor(project.title, lang);
  /* On Behance some projects carry the very sentence the site has for their kind: then the title keeps them apart here too. */
  const same = own.length && own[0].startsWith(sentence.replace(/[.!?؟]$/, ''));
  return own.length && !did && !same ? { text: own.slice(0, 2).join(' ') } : { text: did || sentence, titled: true };
}

/* At most 160 letters, and what is too long ends where a part of its list ends. */
function shortened(text) {
  if (Array.from(text).length <= MOST) return text;
  const ends = [...text.matchAll(/[,،;]|\s(?:and|û|et|ve|och|و)\s/g)].map(({ index }) => text.slice(0, index)).filter((part) => Array.from(part).length < MOST);
  const part = ends.at(-1) || '';
  return part.length > MOST * 0.6 ? part + '…' : shortDescription(text, MOST);
}

/* The description of a project's page. The title in front keeps two projects of one kind apart. */
export function projectDescription(project, lang) {
  const { text, titled } = said(project, lang);
  return shortened(titled ? `${project.title} — ${text}` : text);
}

/* The list for #behanceGrid. On a project's own page (open) the project stands first, with its text. */
export function projectLinks(projects, lang, open = null) {
  const prefix = lang === 'en' ? '' : '/' + lang;
  const named = ({ title }) => ` lang="${TAGS[languageOf(title)]}" dir="auto">${esc(title)}`;
  const item = (inner) => `<li class="bq-visually-hidden">${inner}</li>`;
  const page = open ? [...(open.about.some((text) => languageOf(text) === lang) ? [] : [`<p>${esc(sentenceFor(open.title, lang))}</p>`]),
    ...open.about.map((text) => `<p lang="${TAGS[languageOf(text)]}" dir="auto">${esc(text)}</p>`)].join('') : '';
  return (open ? item(`<strong${named(open)}</strong>${page}`) : '') + projects.filter((project) => project !== open).map((project) =>
    item(`<a href="${prefix}/behance/${project.segment}" tabindex="-1"${named(project)}</a> ${esc(shortened(said(project, lang).text))}`)).join('');
}

/* The site links to a project by its number (/behance/<id>); the rest of the address follows the title
   on Behance, so it is taken from the catalogue. Without one the link stays as it is written. */
export function projectPath(path, catalogue) {
  const [, id] = BEHANCE_SEGMENT.exec(path.replace('/behance/', '')) || [];
  const project = catalogue && catalogue.byId.get(id);
  return project ? '/behance/' + project.segment : path;
}
