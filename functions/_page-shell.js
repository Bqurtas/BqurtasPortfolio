/* =========================================================
   Barakat Qurtas — the document around a standalone page

   /answers, /website-design and /links (and their /ku /kmr /ar /fr /tr /sv versions) are
   one family: the same head, header, list of languages and footer, the style of the
   work pages, and one strict policy. Each is a small document rendered at the edge:
   inline nonce'd style and scripts, the local Kufi face, no external request.
   What a page says stays in its own file.
   ========================================================= */
import { SITE, PERSON_ID } from './_gallery-catalog.js';
import { SITE_SCHEMA } from './_site-schema-data.js';
import { STYLE } from './_work-page.js';
import { KUFI_FACES } from './_font-faces.js';
import { APPEARANCE_JS, THEME_BUTTON } from './_appearance.js';
import { newYearScript, siteYear } from './_new-year.js';
import { BACK_TO_TOP_HTML, BACK_TO_TOP_JS } from './_back-to-top.js';
import { ANALYTICS_CLIENT_JS } from './_analytics-client.js';

export const LANGUAGES = {
  en: { tag: 'en', name: 'English', locale: 'en_US' },
  ku: { tag: 'ckb', name: 'کوردی', locale: 'ckb_IQ', rtl: true },
  kmr: { tag: 'ku', name: 'Kurmancî', locale: 'kmr_TR' },
  ar: { tag: 'ar', name: 'العربية', locale: 'ar_IQ', rtl: true },
  fr: { tag: 'fr', name: 'Français', locale: 'fr_FR' },
  tr: { tag: 'tr', name: 'Türkçe', locale: 'tr_TR' },
  sv: { tag: 'sv', name: 'Svenska', locale: 'sv_SE' }
};

/* Sorani and Arabic text comes with its letters. Asked for only once the text was laid out, the two
   faces arrived after the first paint and moved the whole page. */
const FACES = ['arabic', 'latin'].map((part) => (KUFI_FACES.match(new RegExp('url\\((/font-assets/[^)]*noto-kufi-' + part + '[^)]*\\.woff2)\\)')) || [])[1])
  .filter(Boolean).map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>\n`).join('');

export const esc = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const jsonLd = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
export const prefixOf = (lang) => (lang === 'en' ? '' : '/' + lang);

/* Text as a machine reads it: the visible words, without the markup. */
export const plainText = (html) => String(html)
  .replace(/<li>/g, '• ').replace(/<\/(?:p|li)>/g, '\n').replace(/<[^>]*>/g, '')
  .replace(/\u00a0/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .trim();

/* A page's address in each language, and what a requested path means:
   null -> not this page; { redirect } -> an alias or a trailing slash; { lang } -> the page */
export function pageAddress(page, aliases) {
  const pathOf = (lang) => `${prefixOf(lang)}/${page}`;
  const parse = (pathname) => {
    const match = /^\/(?:(ku|kmr|ar|fr|tr|sv)\/)?([a-z-]+)(\/?)$/.exec(String(pathname || ''));
    if (!match) return null;
    const [, lang = 'en', name, slash] = match;
    if (name !== page && !aliases.has(name)) return null;
    return name !== page || slash ? { lang, redirect: pathOf(lang) } : { lang };
  };
  return { pathOf, parse };
}

const nodeOf = (test) => SITE_SCHEMA['@graph'].find(test);
export const WEBSITE_ID = nodeOf((node) => node['@type'] === 'WebSite')['@id'];

/* The three nodes every page of the family ends with: where it stands, the site, the person. */
export function siteNodes(lang, labels, canon, heading) {
  const site = nodeOf((node) => node['@type'] === 'WebSite');
  const person = nodeOf((node) => node['@id'] === PERSON_ID);
  return [
    {
      '@type': 'BreadcrumbList', '@id': canon + '#breadcrumb',
      itemListElement: [[labels.home, SITE + (prefixOf(lang) || '/')], [plainText(heading), canon]]
        .map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item }))
    },
    { '@type': 'WebSite', '@id': site['@id'], name: site.name, url: site.url },
    {
      '@type': 'Person', '@id': PERSON_ID, name: labels.name, alternateName: person.alternateName,
      // Prices and freelance work do not name his employer.
      jobTitle: person.jobTitle.filter((title) => !title.includes('Presidency')), url: person.url, image: person.image, sameAs: person.sameAs
    }
  ];
}

const PAGE_STYLE = `
.intro{margin-top:clamp(18px,3vw,40px);padding-bottom:clamp(28px,4vw,56px)}
.intro h1{overflow-wrap:break-word}
.intro .lede{max-width:62ch}
.updated{margin:18px 0 0;color:var(--muted)}
.toc{margin-top:clamp(24px,3vw,36px)}
.toc p,.langs p{margin:0 0 12px;color:var(--muted)}
.group{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr);gap:18px clamp(24px,4.4vw,72px);padding:clamp(28px,3.6vw,52px) 0;border-top:1px solid var(--line);scroll-margin-top:12px}
.group>h2{position:sticky;top:24px;align-self:start;margin:0;font-size:clamp(22px,2.3vw,32px);line-height:1.2;font-weight:600;letter-spacing:-.015em}
.qa{scroll-margin-top:20px}
.qa+.qa{margin-top:28px;padding-top:28px;border-top:1px solid var(--line)}
.qa h3{margin:0 0 10px;font-size:19px;line-height:1.4;font-weight:600}
.qa p,.qa ul{max-width:66ch;margin:0 0 12px;color:var(--ink-2)}
.qa ul{padding:0;list-style:none}
.qa li{padding:8px 0;border-bottom:1px solid var(--line)}
.qa li:last-child{border-bottom:0}
.qa b{font-weight:600;color:var(--ink)}
.qa .answer a,.qa .go a{text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:var(--muted);text-underline-offset:.32em}
.qa .answer a:hover,.qa .go a:hover{text-decoration-color:var(--ink)}
.qa .go{margin:0}
.qa .answer>:last-child{margin-bottom:0}
.qa .go{margin-top:14px}
.langs{padding-top:clamp(24px,3vw,36px);border-top:1px solid var(--line)}
.sheet .actions{margin:0 0 clamp(28px,3.6vw,52px)}
[dir="rtl"] .mono{font-family:var(--sans);font-size:13px;letter-spacing:0;text-transform:none}
[dir="rtl"] body{line-height:1.9}
[dir="rtl"] h1{line-height:1.4;letter-spacing:0;font-size:clamp(32px,4.6vw,60px)}
[dir="rtl"] .group>h2,[dir="rtl"] .qa h3{line-height:1.6;letter-spacing:0}
[dir="rtl"] .brand b{letter-spacing:0}
@media (max-width:900px){.group{grid-template-columns:minmax(0,1fr)}.group>h2{position:static}}
`;

/* page: { lang, pathOf, id (of <main>), title, description, h1, cover, labels, graph, style, content } */
function renderPage(page, nonce, now = Date.now()) {
  const { lang, pathOf, id, title, description, h1, cover, labels } = page;
  const language = LANGUAGES[lang];
  const prefix = prefixOf(lang);
  const home = prefix || '/';
  const canon = SITE + pathOf(lang);
  // Google knows two-letter codes only: beside ckb it reads ku-Arab, Kurdish in Arabic letters.
  const alternates = Object.entries(LANGUAGES).flatMap(([key, value]) => (key === 'ku' ? [value.tag, 'ku-Arab'] : [value.tag]).map((tag) => [tag, SITE + pathOf(key)]));
  alternates.push(['x-default', SITE + pathOf('en')]);
  const theme = lang === 'en' ? THEME_BUTTON
    : `<button type="button" data-site-theme data-label="${esc(labels.theme)}" aria-label="${esc(labels.themeLabel)}" aria-pressed="false">${esc(labels.theme)}</button>`;
  const toTop = BACK_TO_TOP_HTML.replaceAll('Back to top', esc(labels.top));
  const year = siteYear(now);
  /* the lone Sorani «و» stays with the word before it and never begins a line */
  const content = lang === 'ku' ? page.content.replace(/ و (?=\S)/g, '\u00a0و ') : page.content;
  const languages = Object.entries(LANGUAGES).map(([key, value]) =>
    `<li><a href="${pathOf(key)}" hreflang="${value.tag}" lang="${value.tag}"${value.rtl ? ' dir="rtl"' : ' dir="ltr"'}${key === lang ? ' aria-current="page"' : ''}>${value.name}</a></li>`).join('');

  return `<!doctype html>
<html lang="${language.tag}" dir="${language.rtl ? 'rtl' : 'ltr'}" data-lang="${lang}" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${language.rtl ? FACES : ''}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="author" content="${esc(labels.name)}">
<meta name="theme-color" content="#F4F3EF">
<link rel="canonical" href="${canon}">
${alternates.map(([tag, href]) => `<link rel="alternate" hreflang="${tag}" href="${href}">`).join('\n')}
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Barakat Qurtas">
<meta property="og:locale" content="${language.locale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${cover}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${cover}">
<script nonce="${nonce}">${APPEARANCE_JS}</script>
<style nonce="${nonce}">${STYLE}${PAGE_STYLE}${page.style || ''}</style>
<script type="application/ld+json">${jsonLd({ '@context': 'https://schema.org', '@graph': page.graph })}</script>
</head>
<body id="page-top">
<a class="skip mono" href="#${id}">${esc(labels.skip)}</a>
<div class="bed">
  <header class="top">
    <a class="brand" href="${home}"><b>${esc(labels.name)}</b><span class="mono">${esc(labels.role)} · ${esc(labels.place)}</span></a>
    <nav class="mono"><a href="${prefix}/design">${esc(labels.work)}</a><a href="${prefix}/bio">${esc(labels.about)}</a><a href="${prefix}/contact">${esc(labels.contact)}</a>${theme}</nav>
  </header>
  <main class="sheet" id="${id}">
    <nav class="crumbs mono"><ol><li><a href="${home}">${esc(labels.home)}</a></li><li aria-current="page">${esc(h1)}</li></ol></nav>
    ${content}
    <nav class="langs" aria-label="${esc(labels.languages)}"><p class="mono">${esc(labels.languages)}</p><ol class="chips">${languages}</ol></nav>
  </main>
  <footer class="foot mono">
    <span>© 2014–<span data-year>${year}</span> ${esc(labels.name)}</span>
    <nav><a href="${home}">${esc(labels.home)}</a><a href="${prefix}/design">${esc(labels.work)}</a><a href="${prefix}/contact">${esc(labels.contact)}</a></nav>
  </footer>
</div>
${toTop}
<script nonce="${nonce}">${BACK_TO_TOP_JS}</script>
<script nonce="${nonce}">${ANALYTICS_CLIENT_JS}</script>${newYearScript(nonce, now)}
</body>
</html>`;
}

export function servePage(page, helpers) {
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = [
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'self'", "form-action 'self'",
    "img-src 'self' data:", "font-src 'self'", "connect-src 'self' https://gateway.umami.is/api/send",
    `style-src 'nonce-${nonce}'`, `script-src 'nonce-${nonce}'`, 'upgrade-insecure-requests'
  ].join('; ');
  return new Response(renderPage(page, nonce, helpers.now), {
    status: 200,
    headers: {
      ...helpers.securityHeaders(),
      'Content-Type': 'text/html; charset=UTF-8',
      'Content-Language': LANGUAGES[page.lang].tag,
      'Content-Security-Policy': csp,
      // The nonce makes every response its own; the page is small and rendered at the edge.
      'Cache-Control': 'no-store, max-age=0', 'CDN-Cache-Control': 'no-store', 'Cloudflare-CDN-Cache-Control': 'no-store',
      Pragma: 'no-cache',
      'Access-Control-Allow-Origin': SITE
    }
  });
}
