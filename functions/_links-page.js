/* =========================================================
   Barakat Qurtas — all his profiles on one page
   https://bqurtas.com/links   (and /ku /kmr /ar /fr /tr /sv)

   The short address to give on Instagram and on a card. A sitemap may not name
   pages of other sites, so this page is also where a search engine finds every
   profile: a visible link with its name and rel="me", beside the same identity
   (Person, sameAs) as on the rest of the site.
   The words and the list are in _links-copy.js, the document around them in _page-shell.js.
   ========================================================= */
import { CONTACT, LINKS, LINKS_UPDATED, PROFILES } from './_links-copy.js';
import { ANSWERS } from './_answers-data.js';
import { LOCALIZED_COPY } from './_localized-copy.js';
import { SITE, PERSON_ID } from './_gallery-catalog.js';
import { LANGUAGES, WEBSITE_ID, esc, pageAddress, prefixOf, servePage, siteNodes } from './_page-shell.js';

const address = pageAddress('links', new Set());
export const linksPath = address.pathOf;
export const parseLinksPath = address.parse;

const LINKS_STYLE = `
.ln{margin:0;padding:0;list-style:none}
.ln li+li{border-top:1px solid var(--line)}
.ln a{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 24px;padding:14px 0}
.ln b{font-weight:600;font-size:19px;line-height:1.4}
.ln span{color:var(--muted);font-size:15px;line-height:1.5;overflow-wrap:anywhere;text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:transparent;text-underline-offset:.32em;transition:color .2s,text-decoration-color .2s}
.ln a:hover span{color:var(--ink);text-decoration-color:currentColor}
@media (min-width:901px){.ln li:first-child a{padding-top:0}}
@media (prefers-reduced-motion:reduce){.ln span{transition:none}}
`;

/* The address as a person writes it; a card's long number stays out. */
export function shownAddress(href) {
  const { host, pathname } = new URL(href);
  const shown = host.replace(/^www\./, '') + pathname.replace(/\/$/, '');
  return shown.length > 40 ? host : shown;
}

function structuredData(lang, page, labels, canon, cover) {
  return [
    {
      '@type': 'ProfilePage', '@id': canon + '#webpage', url: canon,
      name: page.title, description: page.description, inLanguage: LANGUAGES[lang].tag,
      dateModified: LINKS_UPDATED, primaryImageOfPage: { '@type': 'ImageObject', url: cover, width: 1200, height: 630 },
      isPartOf: { '@id': WEBSITE_ID }, mainEntity: { '@id': PERSON_ID },
      breadcrumb: { '@id': canon + '#breadcrumb' }
    },
    ...siteNodes(lang, labels, canon, page.h1)
  ];
}

function content(lang, page, labels) {
  const group = (id, rows) => `
    <section class="group" id="${id}" aria-labelledby="heading-${id}">
      <h2 id="heading-${id}">${esc(page.groups[id])}</h2>
      <ul class="ln" translate="no">${rows.map(([href, rel, name, shown]) => `
        <li><a href="${esc(href)}" rel="${rel}"><b lang="en" dir="ltr">${esc(name)}</b>${shown}</a></li>`).join('')}
      </ul>
    </section>`;
  const latin = (text) => `<span lang="en" dir="ltr">${esc(text)}</span>`;
  const groups = Object.entries(PROFILES).map(([id, profiles]) => group(id, profiles.map(([name, href]) => [href, 'me noopener', name, latin(shownAddress(href))]))).join('')
    + group('contact', CONTACT.map(([name, href, shown]) => [href, 'noopener', name, shown ? latin(shown) : `<span>${esc(LOCALIZED_COPY[lang]['id.addr'])}</span>`]));
  return `<header class="intro">
      <h1>${esc(page.h1)}</h1>
      <p class="lede">${esc(page.lede).replace('@Bqurtas', '<bdi lang="en" dir="ltr" translate="no">@Bqurtas</bdi>')}</p>
    </header>${groups}
    <p class="actions mono"><a class="btn btn--ink" href="${prefixOf(lang)}/contact">${esc(labels.start)}</a><a class="btn" href="${prefixOf(lang)}/bio">${esc(labels.about)}</a></p>`;
}

export function serveLinksPage(request, lang, helpers) {
  const page = LINKS[lang];
  const labels = { ...ANSWERS[lang].labels, skip: page.skip };
  const cover = `${SITE}/assets/covers/${lang}-links.jpg?v=10`;
  return servePage({
    lang, pathOf: linksPath, id: 'links', title: page.title, description: page.description, h1: page.h1, labels, cover,
    style: LINKS_STYLE, graph: structuredData(lang, page, labels, SITE + linksPath(lang), cover), content: content(lang, page, labels)
  }, helpers);
}
