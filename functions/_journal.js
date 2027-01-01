/* The journal's own articles (content/journal). Their list is a module of this release, their
   words are files it carries (/journal/<slug>.<lang>.json), so they are read without the database.
   Notes published from the Studio stay in D1 and join the same list. */
import { JOURNAL, QUESTIONS } from './_journal-index.js';

const bySlug = new Map(JOURNAL.map((article) => [article.slug, article]));
const ids = new Set(JOURNAL.map((article) => article.id));
const LANGS = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
const SITE = 'https://bqurtas.com';

export const journalArticle = (slug) => bySlug.get(slug) || null;
export const isJournalId = (id) => ids.has(Number(id));
export const coverOf = (slug, kind = '.webp') => `/assets/journal/${slug}${kind}`;
/* What a sent link shows: the same drawing with the article's name, in the page's language
   (scripts/generate-share-covers.mjs). Search engines ask for a picture without words: they get the cover. */
export const shareCoverOf = (slug, lang) => `/assets/journal/${slug}-${LANGS.includes(lang) ? lang : 'en'}.jpg`;

/* A row of the public list, in the shape of a Studio note. */
export const listedArticle = ({ id, slug, tag, created_at, updated_at, voice, i18n }) => ({
  id, slug, article: true, tag, created_at, ...(updated_at ? { updated_at } : {}), ...(voice ? { voice } : {}),
  title: i18n.en.title, subtitle: i18n.en.subtitle, read_minutes: i18n.en.read_minutes,
  cover: coverOf(slug), i18n
});

/* The articles keep the order they were given; the Studio's notes keep theirs. A note stands
   before the articles that are older than it and after the ones that came later. */
export function journalList(notes, articles = JOURNAL) {
  const rows = articles.map(listedArticle), list = [];
  for (const note of notes) {
    while (rows.length && Date.parse(rows[0].created_at) >= Date.parse(note.created_at)) list.push(rows.shift());
    list.push(note);
  }
  return [...list, ...rows];
}

/* An article with its words, in one language. A file that cannot be read is an outage, not a missing page. */
export async function loadArticle(env, origin, article, lang) {
  const language = LANGS.includes(lang) ? lang : 'en';
  const response = await env.ASSETS.fetch(new URL(`/journal/${article.slug}.${language}.json`, origin));
  if (!response.ok) throw new Error(`journal-file-${response.status}`);
  const words = await response.json();
  if (typeof words?.html !== 'string' || !words.html || typeof words.title !== 'string') throw new Error('journal-file-invalid');
  const { i18n, ...row } = listedArticle(article);
  return { ...row, title: words.title, subtitle: words.subtitle, read_minutes: words.minutes, words };
}

/* Four to read next: the same subject first, then the ones that follow in the list. */
export function readNext(slug, tag, count = 4) {
  const at = JOURNAL.findIndex((article) => article.slug === slug);
  const following = JOURNAL.map((_, i) => JOURNAL[(at + 1 + i) % JOURNAL.length]).filter((article) => article.slug !== slug);
  return [...following.filter((article) => article.tag === tag), ...following.filter((article) => article.tag !== tag)].slice(0, count);
}

const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* A note from the Studio comes here in the page's language already. */
const said = (article, lang) => (article.i18n ? article.i18n[lang] || article.i18n.en : article);
const address = (slug, lang) => `${lang === 'en' ? '' : '/' + lang}/blog/${slug}`;
export const tagKey = (tag) => 'blog.tag.' + String(tag || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');

/* The journal's page leaves the server with its articles as links: the browser draws the list, so a
   reader without JavaScript (most AI crawlers, a search engine's first pass) found it empty. The
   browser takes this list away before it writes its own rows (enhance.js), as on the Design tabs. */
export const journalLinks = (lang, notes = []) => '<ul class="journal-links bq-visually-hidden">' + journalList(notes).map((article) =>
  `<li><a href="${address(article.slug, lang)}" tabindex="-1">${escape(said(article, lang).title)}</a> ${escape(said(article, lang).subtitle)}</li>`).join('') + '</ul>';

/* The journal in the page's data: whose it is and which articles stand in it. */
const journalId = (lang) => `${SITE}${lang === 'en' ? '' : '/' + lang}/blog`;
export const journalNode = (lang, name = 'The Journal') => ({ '@type': 'Blog', '@id': journalId(lang) + '#blog', name, url: journalId(lang) });
export const journalPosts = (lang, author, notes = []) => journalList(notes).map((article) => {
  const url = SITE + address(article.slug, lang), { title, subtitle } = said(article, lang);
  const { datePublished = article.created_at, dateModified = article.updated_at, picture = SITE + coverOf(article.slug, '.jpg') } = article;
  return { '@type': 'BlogPosting', '@id': url + '#article', headline: title, description: subtitle, url,
    datePublished, ...(dateModified ? { dateModified } : {}), ...(picture ? { image: picture } : {}), author };
});

/* The cards under an article, as the browser writes them (renderMore in enhance.js). */
export const nextCards = (articles, lang, copy = {}) => articles.map((article) =>
  `<a class="reader-more-card" href="${address(article.slug, lang)}" data-slug="${article.slug}"><span class="rm-img"><img src="${coverOf(article.slug, '-800.webp')}" alt="" loading="lazy"></span>`
  + `<span class="rm-t"><span class="rm-tag">${escape(copy[tagKey(article.tag)] || article.tag)}</span><span class="rm-title">${escape(said(article, lang).title)}</span></span></a>`).join('');

/* The studio assistant answers from the journal too: it gets every article with its address and,
   for the three that lie nearest to the visitor's question, the answers those articles give. A word
   that few articles share says most; endings may differ («ملیمەتر», «ملیمەترەی»), and so may
   the English of America. */
const wordsOf = (text) => [...new Set(String(text).normalize('NFC').toLowerCase().replace(/color/g, 'colour').match(/[\p{L}\p{M}\p{N}]{2,}/gu) || [])];
const alike = (a, b) => a === b || (Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a)));

export function nearestArticles(question, lang, count = 3) {
  const rows = JOURNAL.map((article) => [article, wordsOf([article.slug, ...['en', lang].map((l) => `${said(article, l).title} ${said(article, l).subtitle} ${QUESTIONS[article.slug][l] || ''}`)].join(' '))]);
  const points = new Map();
  for (const word of wordsOf(question)) {
    const hits = rows.filter(([, own]) => own.some((other) => alike(word, other)));
    for (const [article] of hits) points.set(article, (points.get(article) || 0) + 1 / hits.length);
  }
  return [...points].filter(([, sum]) => sum >= .3).sort((a, b) => b[1] - a[1]).slice(0, count).map(([article]) => article);
}

export async function journalNotes(env, origin, question, lang) {
  const answers = await Promise.all(nearestArticles(question, lang).map((article) => loadArticle(env, origin, article, lang)
    .then(({ title, words }) => `\nFrom «${title}», ${SITE}${address(article.slug, lang)}\n${words.faq.map(({ q, a }) => `Q: ${q}\nA: ${a}`).join('\n')}\n`)
    .catch(() => '')));
  return JOURNAL.map((article) => `- ${article.i18n.en.title}: ${SITE}${address(article.slug, lang)}`).join('\n') + '\n' + answers.join('');
}
