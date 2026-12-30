/* =========================================================
   Barakat Qurtas — website design in Erbil
   https://bqurtas.com/website-design   (and /ku /kmr /ar /fr /tr /sv)

   For somebody who searches for a website, not for a logo: three real sites to
   open, what to look for in them, how the work runs and what decides the price.
   The words are in _website-copy.js, the document around them in _page-shell.js.
   Every picture is the site itself, photographed on a computer and on a phone.
   ========================================================= */
import { projectPath } from './_behance-room.js';
import { WEBSITES, WEBSITES_UPDATED } from './_website-copy.js';
import { ANSWERS } from './_answers-data.js';
import { ASSET_VERSIONS } from './_asset-versions.js';
import { SITE, PERSON_ID } from './_gallery-catalog.js';
import { SITE_SCHEMA } from './_site-schema-data.js';
import { LANGUAGES, WEBSITE_ID, esc, pageAddress, plainText, prefixOf, servePage, siteNodes } from './_page-shell.js';

/* The other addresses are the ones people and agents try first. */
const address = pageAddress('website-design', new Set(['web-design', 'webdesign', 'websites', 'website']));
export const websitePath = address.pathOf;
export const parseWebsitePath = address.parse;

const picture = (name) => {
  const path = '/assets/sites/' + name;
  return path + (ASSET_VERSIONS[path] ? '?v=' + ASSET_VERSIONS[path] : '');
};

/* Kosan Holding opens in the reader's language where it has one. */
export const SITES = [
  {
    id: 'kosan', shown: 'kosanh.com', picture: 'kosanh-desktop.webp', languages: ['ckb', 'ar', 'en'],
    url: (lang) => 'https://www.kosanh.com/' + ({ ku: 'ku/', ar: 'ar/' }[lang] || ''),
    project: '/behance/258104193'
  },
  {
    id: 'bq', shown: 'bqurtas.com', picture: 'bqurtas-books-desktop.webp', languages: Object.values(LANGUAGES).map(({ tag }) => tag),
    url: (lang) => prefixOf(lang) || '/',
    project: '/behance/258101757'
  },
  { id: 'sun', shown: 'sunoferbil.com', picture: 'sunoferbil-desktop.webp', languages: ['en'], url: () => 'https://sunoferbil.com/' }
];
const PHONES = [
  { lang: 'ku', picture: 'bqurtas-ku-mobile.webp', alt: 'phoneKu' },
  { lang: 'ar', picture: 'kosanh-ar-mobile.webp', alt: 'phoneAr' },
  { lang: 'en', picture: 'sunoferbil-mobile.webp', alt: 'phoneEn' }
];

const WEBSITE_STYLE = `
.wd-hello{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:clamp(32px,5vw,84px);align-items:center;padding-bottom:clamp(36px,5vw,76px)}
.wd-hello h1{text-wrap:balance}
.wd-hello .actions{margin:clamp(22px,2.6vw,34px) 0 0}
.wd-phones{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(10px,1.5vw,22px);margin:0;padding:0;list-style:none}
.wd-phones li:nth-child(2){margin-top:clamp(18px,3.6vw,56px)}
.wd-phones li:nth-child(3){margin-top:clamp(9px,1.8vw,28px)}
.wd-phones span{display:block;margin-top:12px;color:var(--muted);font-size:14px;text-align:center}
.wd-phone{padding:clamp(3px,.45vw,6px);border:1px solid var(--line);border-radius:clamp(15px,1.95vw,28px);background:#0d0d0d;box-shadow:0 26px 48px -30px rgba(0,0,0,.55)}
.wd-phone img{display:block;width:100%;height:auto;border-radius:clamp(11px,1.5vw,22px)}
.wd-sites{padding:clamp(28px,3.6vw,52px) 0 0;border-top:1px solid var(--line);scroll-margin-top:12px}
.wd-sites>h2{margin:0;font-size:clamp(26px,3.2vw,46px);line-height:1.15;font-weight:600;letter-spacing:-.02em}
.wd-site{display:grid;grid-template-columns:minmax(0,1.62fr) minmax(0,1fr);gap:clamp(24px,4.4vw,72px);align-items:center;padding:clamp(28px,4vw,60px) 0}
.wd-site+.wd-site{border-top:1px solid var(--line)}
.wd-window{display:block;overflow:hidden;border:1px solid var(--line);border-radius:clamp(12px,1.3vw,18px);background:var(--plate);box-shadow:0 34px 60px -44px rgba(0,0,0,.5);transition:border-color .2s}
.wd-window:hover{border-color:var(--muted)}
.wd-bar{display:flex;align-items:center;justify-content:center;position:relative;height:clamp(28px,2.6vw,38px);color:var(--muted);font-size:13px;direction:ltr}
.wd-bar::before{content:'';position:absolute;left:16px;width:7px;height:7px;border-radius:50%;background:var(--line);box-shadow:13px 0 0 var(--line),26px 0 0 var(--line)}
.wd-window img{display:block;width:100%;height:auto;border-top:1px solid var(--line)}
.wd-site h3{margin:0;font-size:clamp(24px,2.5vw,36px);line-height:1.2;font-weight:600;letter-spacing:-.02em}
.wd-site p{margin:14px 0 0;color:var(--ink-2)}
.wd-site .eyebrow{margin:0 0 10px;color:var(--muted)}
.wd-site .actions{margin:24px 0 0}
.wd-pairs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(24px,3vw,44px) clamp(24px,3.6vw,56px)}
.wd-pairs h3,.wd-steps h3{margin:0 0 8px;font-size:19px;line-height:1.4;font-weight:600}
.wd-pairs p,.wd-steps p{max-width:58ch;margin:0;color:var(--ink-2)}
.wd-steps{margin:0;padding:0;list-style:none;counter-reset:step}
.wd-steps li{display:grid;grid-template-columns:clamp(40px,4.4vw,68px) minmax(0,1fr);padding:clamp(18px,1.9vw,26px) 0;border-top:1px solid var(--line);counter-increment:step}
.wd-steps li:first-child{padding-top:0;border-top:0}
.wd-steps li::before{content:counter(step);color:var(--muted);font-size:clamp(26px,2.5vw,36px);line-height:1;font-weight:400}
.wd-last{padding-top:clamp(28px,3.6vw,52px);border-top:1px solid var(--line)}
[dir="rtl"] .wd-steps li::before{content:counter(step,arabic-indic);line-height:1.2}
[dir="rtl"] .wd-sites>h2,[dir="rtl"] .wd-site h3{line-height:1.5;letter-spacing:0}
[dir="rtl"] .wd-pairs h3,[dir="rtl"] .wd-steps h3{line-height:1.6}
@media (max-width:1100px){.wd-hello{grid-template-columns:minmax(0,1fr)}.wd-phones{max-width:560px}}
@media (max-width:900px){.wd-site{grid-template-columns:minmax(0,1fr)}}
@media (max-width:620px){.wd-pairs{grid-template-columns:minmax(0,1fr)}.wd-hello .btn,.wd-site .btn,.wd-last .btn{flex:1 1 auto}}
@media (prefers-reduced-motion:reduce){.wd-window{transition:none}}
`;

const labelsOf = (lang) => ({ ...ANSWERS[lang].labels, skip: WEBSITES[lang].skip });
/* What somebody without a logo reads next: its prices on the answers page. */
const LOGO_PRICES = (lang) => `${prefixOf(lang)}/answers#logo-price`;
const coverOf = (lang) => `${SITE}/assets/covers/${lang}-websites.jpg?v=3`;

function structuredData(lang, page, canon) {
  const area = SITE_SCHEMA['@graph'].find((node) => node['@type'] === 'ProfessionalService').areaServed;
  return [
    {
      // One page that describes a service and answers questions about it.
      '@type': ['WebPage', 'FAQPage'], '@id': canon + '#webpage', url: canon,
      name: page.title, description: page.description, inLanguage: LANGUAGES[lang].tag,
      dateModified: WEBSITES_UPDATED, primaryImageOfPage: { '@type': 'ImageObject', url: coverOf(lang), width: 1200, height: 630 },
      isPartOf: { '@id': WEBSITE_ID }, about: { '@id': canon + '#service' }, author: { '@id': PERSON_ID },
      breadcrumb: { '@id': canon + '#breadcrumb' },
      mainEntity: Object.entries(page.questions).map(([id, [question, answer]]) => ({
        '@type': 'Question', '@id': `${canon}#${id}`, name: plainText(question),
        acceptedAnswer: { '@type': 'Answer', text: plainText(answer), url: `${canon}#${id}` }
      }))
    },
    {
      '@type': 'Service', '@id': canon + '#service', name: plainText(page.h1), serviceType: 'Website design', url: canon,
      description: plainText(page.lede), provider: { '@id': PERSON_ID }, areaServed: area, subjectOf: { '@id': canon + '#sites' }
    },
    {
      '@type': 'ItemList', '@id': canon + '#sites', name: plainText(page.sitesTitle), numberOfItems: SITES.length,
      itemListElement: SITES.map((site, index) => ({
        '@type': 'ListItem', position: index + 1,
        item: site.id === 'bq' ? { '@id': WEBSITE_ID } : {
          '@type': 'WebSite', '@id': site.url('en'), name: plainText(page.sites[site.id].name), url: site.url('en'),
          description: plainText(page.sites[site.id].text), inLanguage: site.languages, creator: { '@id': PERSON_ID }
        }
      }))
    },
    ...siteNodes(lang, labelsOf(lang), canon, page.h1)
  ];
}

const outside = (href) => (href.startsWith('https://') ? ' rel="noopener"' : '');

function siteArticle(site, lang, page, projects) {
  const copy = page.sites[site.id];
  const href = esc(site.url(lang));
  const facts = copy.facts.map(([name, value]) => `<dt class="mono">${esc(name)}</dt><dd>${esc(value)}</dd>`).join('');
  return `
      <article class="wd-site">
        <a class="wd-window" href="${href}"${outside(href)}><span class="wd-bar">${site.shown}</span><img src="${picture(site.picture)}" alt="${esc(page.alt[site.id])}" width="1440" height="900" loading="lazy" decoding="async"></a>
        <div>
          <p class="eyebrow mono">${esc(copy.kind)}</p>
          <h3>${esc(copy.name)}</h3>
          <p>${esc(copy.text)}</p>
          <dl class="facts">${facts}</dl>
          <p class="actions mono"><a class="btn btn--ink" href="${href}"${outside(href)}><span>${esc(copy.open).replace(site.shown, `<span lang="en">${site.shown}</span>`)}</span></a>${site.project ? `<a class="btn" href="${prefixOf(lang)}${projectPath(site.project, projects)}">${esc(copy.project)}</a>` : ''}</p>
        </div>
      </article>`;
}

function content(lang, page, projects) {
  const contact = `${prefixOf(lang)}/contact`;
  const { start } = labelsOf(lang);
  const phones = PHONES.map((phone) => {
    const { tag, name, rtl } = LANGUAGES[phone.lang];
    return `<li><div class="wd-phone"><img src="${picture(phone.picture)}" alt="${esc(page.alt[phone.alt])}" width="390" height="844" decoding="async"></div><span lang="${tag}" dir="${rtl ? 'rtl' : 'ltr'}">${name}</span></li>`;
  }).join('');
  const checks = page.checks.map(([title, text]) => `
        <div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`).join('');
  const steps = page.steps.map(([title, text]) => `
        <li><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`).join('');
  const questions = Object.entries(page.questions).map(([id, [question, answer, link]]) => `
        <article class="qa" id="${id}">
          <h3>${esc(question)}</h3>
          <div class="answer"><p>${esc(answer)}</p></div>${link ? `
          <p class="go"><a href="${LOGO_PRICES(lang)}">${esc(link)}</a></p>` : ''}
        </article>`).join('');
  const group = (id, title, body) => `
    <section class="group" id="${id}" aria-labelledby="heading-${id}">
      <h2 id="heading-${id}">${esc(title)}</h2>
      ${body}
    </section>`;

  return `<header class="intro wd-hello">
      <div>
        <h1>${esc(page.h1)}</h1>
        <p class="lede">${esc(page.lede)}</p>
        <p class="actions mono"><a class="btn btn--ink" href="${contact}">${esc(start)}</a><a class="btn" href="#sites">${esc(page.see)}</a></p>
        <p class="updated mono"><time datetime="${WEBSITES_UPDATED}">${esc(page.updated)}</time></p>
      </div>
      <ul class="wd-phones">${phones}</ul>
    </header>
    <section class="wd-sites" id="sites" aria-labelledby="heading-sites">
      <h2 id="heading-sites">${esc(page.sitesTitle)}</h2>${SITES.map((site) => siteArticle(site, lang, page, projects)).join('')}
    </section>${group('check', page.checksTitle, `<div class="wd-pairs">${checks}
      </div>`)}${group('steps', page.stepsTitle, `<ol class="wd-steps">${steps}
      </ol>`)}${group('questions', page.questionsTitle, `<div>${questions}
      </div>`)}
    <p class="actions mono wd-last"><a class="btn btn--ink" href="${contact}">${esc(start)}</a><a class="btn" href="${prefixOf(lang)}/answers">${esc(page.prices)}</a></p>`;
}

export function serveWebsitePage(request, lang, helpers) {
  const page = WEBSITES[lang];
  return servePage({
    lang, pathOf: websitePath, id: 'content',
    title: page.title, description: page.description, h1: page.h1, labels: labelsOf(lang),
    cover: coverOf(lang), style: WEBSITE_STYLE,
    graph: structuredData(lang, page, SITE + websitePath(lang)),
    content: content(lang, page, helpers.projects)
  }, helpers);
}
