/* =========================================================
   Barakat Qurtas — the Answers page
   https://bqurtas.com/answers   (and /ku /kmr /ar /fr /tr /sv)

   What people ask a search engine or an assistant before they hire a designer:
   what it costs in Erbil, how long it takes, who owns the files, whose work to
   compare. The site knew all of it, but only inside the chat, where no crawler
   and no answer engine could read it. Here every question is a heading, every
   answer is text under it, and the same words are the page's FAQPage data.

   The answers are generated from the chat's own list (scripts/generate-answers.mjs),
   so the two cannot disagree. The document around them is _page-shell.js.
   ========================================================= */
import { ANSWERS, ANSWERS_UPDATED } from './_answers-data.js';
import { SITE, PERSON_ID } from './_gallery-catalog.js';
import { LANGUAGES, WEBSITE_ID, esc, pageAddress, plainText, prefixOf, servePage, siteNodes } from './_page-shell.js';

/* The other addresses are the ones people and agents try first. */
const address = pageAddress('answers', new Set(['faq', 'prices', 'pricing', 'services']));
export const answersPath = address.pathOf;
export const parseAnswersPath = address.parse;
export { plainText };

function structuredData(lang, page, canon) {
  return [
    {
      '@type': 'FAQPage', '@id': canon + '#webpage', url: canon,
      name: page.title, description: page.description, inLanguage: LANGUAGES[lang].tag,
      dateModified: ANSWERS_UPDATED,
      isPartOf: { '@id': WEBSITE_ID }, about: { '@id': PERSON_ID }, author: { '@id': PERSON_ID },
      breadcrumb: { '@id': canon + '#breadcrumb' },
      mainEntity: page.groups.flatMap((group) => group.items).map((item) => ({
        '@type': 'Question', '@id': `${canon}#${item.id}`, name: plainText(item.q),
        acceptedAnswer: { '@type': 'Answer', text: plainText(item.html), url: `${canon}#${item.id}` }
      }))
    },
    ...siteNodes(lang, page.labels, canon, page.h1)
  ];
}

function content(lang, page) {
  const { labels } = page;
  const contents = page.groups.map((group) => `<li><a href="#${group.id}">${esc(group.title)}</a></li>`).join('');
  const groups = page.groups.map((group) => `
    <section class="group" id="${group.id}" aria-labelledby="heading-${group.id}">
      <h2 id="heading-${group.id}">${esc(group.title)}</h2>
      <div>${group.items.map((item) => `
        <article class="qa" id="${item.id}">
          <h3>${esc(item.q)}</h3>
          <div class="answer">${item.html}</div>${item.link ? `
          <p class="go"><a href="${esc(item.link.href)}">${esc(item.link.label)}</a></p>` : ''}
        </article>`).join('')}
      </div>
    </section>`).join('');
  return `<header class="intro">
      <h1>${esc(page.h1)}</h1>
      <p class="lede">${esc(page.lede)}</p>
      <p class="updated mono"><time datetime="${ANSWERS_UPDATED}">${esc(page.updated)}</time></p>
      <nav class="toc" aria-label="${esc(labels.toc)}"><p class="mono">${esc(labels.toc)}</p><ol class="chips">${contents}</ol></nav>
    </header>${groups}
    <p class="actions mono"><a class="btn btn--ink" href="${prefixOf(lang)}/contact">${esc(labels.start)}</a></p>`;
}

export function serveAnswersPage(request, lang, helpers) {
  const page = ANSWERS[lang];
  return servePage({
    lang, pathOf: answersPath, id: 'answers',
    title: page.title, description: page.description, h1: page.h1, labels: page.labels,
    cover: `${SITE}/assets/covers/${lang}-answers.jpg?v=10`,
    graph: structuredData(lang, page, SITE + answersPath(lang)),
    content: content(lang, page)
  }, helpers);
}
