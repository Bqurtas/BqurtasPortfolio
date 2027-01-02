/* =========================================================
   Barakat Qurtas — one page per work
   https://bqurtas.com/design/<collection>/<n>

   The gallery is a JavaScript reel: a crawler fetching /design/book saw at
   most the first batch of cards, and every original was hosted on GitHub.
   Each work now has a small, server-rendered page whose main content is that
   one image (or film), served from bqurtas.com/media, with its own title,
   alt text, ImageObject / VideoObject data and links to its neighbours. That
   is the page Google Images and video search can credit to Barakat Qurtas.

   No application JavaScript, no external requests: one inline nonce'd style
   block, nonce'd page-guard, back-to-top and first-party analytics scripts,
   the play mark of a film with its own cover, the locally hosted Noto Kufi
   Arabic face, and the media itself.
   ========================================================= */

import {
  SITE, PERSON_ID, AUTHOR, COLLECTIONS, collectionLabel, collectionPath, describe, displayTitle,
  isoDuration, loadCatalog, mediaPath, mediaType, mediaUrl, pad2, titleOf, workPath, workUrl
} from './_gallery-catalog.js';
import { KUFI_FACES } from './_font-faces.js';
import { PAGE_GUARD_JS } from './_page-guard.js';
import { BACK_TO_TOP_HTML, BACK_TO_TOP_JS, BACK_TO_TOP_STYLE } from './_back-to-top.js';
import { APPEARANCE_JS, THEME_BUTTON } from './_appearance.js';
import { newYearScript, siteYear } from './_new-year.js';
import { ANALYTICS_CLIENT_JS } from './_analytics-client.js';
import { workCover } from './_share-covers.js';

const LANG_PREFIXES = ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
const SIBLINGS = 12;

const esc = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const easternDigits = (value) => String(value).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const jsonLd = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
/* A name is printed in the language of the work: Sorani, sometimes Arabic or English. */
const scriptOf = (text) => /[ەێۆڕڵڤپچژگ]/.test(text) ? 'ckb' : /[\u0600-\u06ff]/.test(text) ? 'ar' : 'en';

/* Classify a path shaped like a work page.
   null                      -> not a work URL; the caller carries on
   { status: 404 }           -> a work-shaped URL that can never exist
   { redirect: '/design/…' } -> a language-prefixed or trailing-slash variant
   { coll, index }           -> canonical; the index is range-checked later */
export function parseWorkPath(pathname) {
  const match = /^\/(?:([a-z]+)\/)?design\/([a-z]+)\/([^/]+)(\/?)$/.exec(String(pathname || ''));
  if (!match) return null;
  const [, lang, coll, number, slash] = match;
  if (lang && !LANG_PREFIXES.includes(lang)) return null;
  if (!Object.prototype.hasOwnProperty.call(COLLECTIONS, coll)) return null;
  // No leading zeros, no signs, a sane ceiling: /design/book/07 is not /design/book/7.
  if (!/^[1-9]\d{0,4}$/.test(number)) return { status: 404 };
  if (lang || slash) return { redirect: workPath(coll, Number(number)) };
  return { coll, index: Number(number) };
}

function siblingsOf(list, index) {
  const at = Math.max(0, list.findIndex((item) => item.index === index));
  const start = Math.max(0, Math.min(at - SIBLINGS / 2, list.length - SIBLINGS - 1));
  return list.slice(start, start + SIBLINGS + 1).filter((item) => item.index !== index).slice(0, SIBLINGS);
}

function fmtDuration(seconds) {
  const total = Math.max(1, Math.round(seconds));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function structuredData(item, copy, canon, list) {
  const c = COLLECTIONS[item.coll];
  const media = mediaUrl(item.path);
  const person = { '@type': 'Person', '@id': PERSON_ID, name: AUTHOR, url: SITE + '/' };
  const px = (value) => ({ '@type': 'QuantitativeValue', value, unitCode: 'E37' });
  const crumbs = [['Home', SITE + '/'], ['Design', SITE + '/design']];
  if (c.tab) crumbs.push([collectionLabel(item.coll), SITE + collectionPath(item.coll)]);
  crumbs.push([copy.title, canon]);
  const common = {
    '@id': canon + '#media',
    name: copy.title,
    ...(item.names ? { alternateName: [item.names[0], displayTitle(item.coll, item.index)].filter((name) => name !== copy.title) } : {}),
    description: copy.sentence,
    contentUrl: media,
    width: px(item.width),
    height: px(item.height),
    encodingFormat: mediaType(item.path),
    /* Certificates are awarded to him by others: they are about him, not
       authored or licensable by him. */
    ...(c.rel === 'archive'
      ? { about: { '@id': PERSON_ID } }
      : {
          creator: person,
          copyrightHolder: { '@id': PERSON_ID },
          creditText: AUTHOR,
          copyrightNotice: `© ${AUTHOR}`,
          acquireLicensePage: SITE + '/contact'
        }),
    isPartOf: { '@id': canon }
  };
  const node = item.type === 'video'
    ? {
        '@type': 'VideoObject', ...common,
        ...(item.poster ? { thumbnailUrl: [SITE + item.poster] } : {}),
        ...(item.date ? { uploadDate: item.date } : {}),
        ...(item.duration ? { duration: isoDuration(item.duration) } : {}),
        inLanguage: 'en'
      }
    : { '@type': 'ImageObject', ...common, url: media, caption: copy.alt, representativeOfPage: true };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemPage', '@id': canon, url: canon, name: copy.title + ' — ' + AUTHOR,
        description: copy.description, inLanguage: 'en',
        isPartOf: { '@id': SITE + '/#website' },
        about: { '@id': PERSON_ID },
        breadcrumb: { '@id': canon + '#breadcrumb' },
        ...(item.type === 'video' ? { video: { '@id': canon + '#media' } } : { primaryImageOfPage: { '@id': canon + '#media' } })
      },
      node,
      {
        '@type': 'BreadcrumbList', '@id': canon + '#breadcrumb',
        itemListElement: crumbs.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url }))
      },
      /* Named above by @id: a reader that takes one page at a time finds both here. */
      { '@type': 'WebSite', '@id': SITE + '/#website', name: AUTHOR, url: SITE + '/' },
      person
    ]
  };
}

/* A film stands in its own proportion. One with its own cover opens with the cover alone: the
   browser's controls would lie over the signature, and the iPhone's large button over the title.
   They come with the first touch, and without JavaScript they are there from the start. The mark
   stands on the ink under the title's first letter, as in the gallery (css/polish.css). */
const FILM_STYLE = ({ width, height }) => `
.film{--film:${Number(width)}/${Number(height)};position:relative;width:min(100%,var(--tall) * var(--film));margin-inline:auto;container-type:inline-size}
.film video{max-height:none;aspect-ratio:var(--film)}
.film--cover video:not(:fullscreen){background:none;object-fit:fill;box-shadow:0 0 0 1px var(--line)}
.play{--mark:clamp(44px,14cqw,76px);--edge:clamp(6.8cqw,8.9cqw / (var(--film)),8.9cqw);position:absolute;left:var(--edge);bottom:min(var(--edge),(38.2cqw / (var(--film)) - var(--mark)) / 2);display:grid;place-items:center;width:var(--mark);height:var(--mark);padding:0;border:0;border-radius:50%;background:#F4F3EF;color:#141414;cursor:pointer}
.play[hidden]{display:none}.play svg{width:34%;margin-left:8%;fill:currentColor}.play:focus-visible{outline:2px solid #F4F3EF;outline-offset:4px}
`;
const FILM_JS = `(()=>{const v=document.querySelector('.film--cover video'),b=document.querySelector('.play');if(!v||!b)return;
v.controls=false;b.hidden=false;const on=()=>{b.hidden=true;v.controls=true};
const start=()=>{if(b.hidden)return;on();v.focus({preventScroll:true});const p=v.play();if(p)p.catch(()=>{})};
b.addEventListener('click',start);v.addEventListener('click',start);v.addEventListener('play',on,{once:true})})()`;

export const STYLE = `
${KUFI_FACES}
:root{--bed:#141414;--paper:#F4F3EF;--plate:#F4F3EF;--ink:#141414;--ink-2:#141414;--muted:#5C5C5C;--line:rgba(20,20,20,.14);--bed-ink:#F4F3EF;--bed-muted:#B6B6B6;--sans:'Noto Kufi Arabic', sans-serif;--mono:'Noto Kufi Arabic', sans-serif;color-scheme:light}
:root[data-theme="dark"]{--bed:#F4F3EF;--paper:#141414;--plate:#1F1F1F;--ink:#F4F3EF;--ink-2:#F4F3EF;--muted:#B6B6B6;--line:rgba(244,243,239,.16);--bed-ink:#141414;--bed-muted:#5C5C5C;color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px);background:var(--bed);color:var(--ink);font:400 16px/1.6 var(--sans);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;overflow-x:hidden}
a{color:inherit;text-decoration:none}
a:focus-visible{outline:2px solid currentColor;outline-offset:3px;border-radius:8px}
.mono{font-family:var(--mono);font-size:11px;font-weight:500;letter-spacing:.14em;text-transform:uppercase}
.skip{position:absolute;left:12px;top:-60px;z-index:9;padding:10px 16px;border-radius:999px;background:var(--paper);color:var(--ink)}
.skip:focus{top:12px}
:root{--grow:1}@media (min-width:1920px) and (min-height:1000px){:root{--grow:1.2}}@media (min-width:2400px) and (min-height:1300px),(min-width:2100px) and (min-height:2400px){:root{--grow:1.45}}@media (min-width:3400px) and (min-height:1900px){:root{--grow:2.2}}@media (min-width:4800px) and (min-height:2700px){:root{--grow:3}}@media (min-width:7200px) and (min-height:4000px){:root{--grow:4.4}}
.bed{zoom:var(--grow);min-height:calc(100vh / var(--grow));min-height:calc(100dvh / var(--grow));display:flex;flex-direction:column;gap:clamp(10px,1.6vw,18px);padding:clamp(10px,1.6vw,18px);max-width:1520px;margin:0 auto}@media (min-width:1920px) and (min-height:1000px){.bed{max-width:1800px}}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 18px;padding:6px clamp(6px,1.4vw,14px);color:var(--bed-ink);--line:color-mix(in srgb,var(--bed-ink) 28%,transparent)}
.brand{display:flex;flex-direction:column;gap:2px;line-height:1.2}
.brand b{font-size:17px;font-weight:600;letter-spacing:-.01em}
.brand span{color:var(--bed-muted)}
.top nav{display:flex;flex-wrap:wrap;gap:6px}
.top nav a,.top nav button{padding:9px 14px;border:1px solid var(--line);border-radius:999px;color:var(--bed-ink);transition:background .2s,color .2s}
.top nav button{font:inherit;background:none;cursor:pointer}.top nav button:focus-visible{outline:2px solid currentColor;outline-offset:3px}.top nav a:hover,.top nav button:hover{background:var(--bed-ink);color:var(--bed)}
.sheet{flex:1;background:var(--paper);border-radius:28px;padding:clamp(18px,4vw,56px);min-width:0}
.crumbs ol{display:flex;flex-wrap:wrap;gap:6px 10px;margin:0;padding:0;list-style:none;color:var(--muted)}
.crumbs li{display:flex;gap:10px;min-width:0}
.crumbs li+li::before{content:'/';opacity:.45}
.crumbs a{display:inline-block;padding:13px 6px;margin:-13px -6px}
.crumbs a:hover{color:var(--ink)}
.crumbs [aria-current]{color:var(--ink)}
.work{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:clamp(24px,4.4vw,72px);align-items:start;margin-top:clamp(18px,3vw,40px)}
.plate{--tall:min(calc(78vh / var(--grow)),1180px);margin:0;min-width:0}
.plate-frame{background:var(--plate);border:1px solid var(--line);border-radius:20px;padding:clamp(10px,2.2vw,28px)}
.plate img,.plate video{display:block;width:100%;height:auto;max-height:var(--tall);object-fit:contain;border-radius:6px;background:var(--plate)}
.plate video{background:#141414}
.plate img,.plate video{-webkit-touch-callout:none;-webkit-user-drag:none;-webkit-user-select:none;user-select:none}
.plate figcaption{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 16px;margin-top:14px;padding:0 4px;color:var(--muted)}
.meta{min-width:0;position:sticky;top:24px}
.eyebrow{margin:0 0 14px;color:var(--muted)}
h1{margin:0;font-size:clamp(34px,5.2vw,68px);line-height:1.02;font-weight:600;letter-spacing:-.025em;overflow-wrap:anywhere}
h1.name{font-size:clamp(28px,3.6vw,50px);line-height:1.12;overflow-wrap:break-word;text-wrap:balance}
h1.name--long{font-size:clamp(24px,2.7vw,38px);line-height:1.18;letter-spacing:-.018em}
.lede{margin:clamp(16px,2vw,24px) 0 0;max-width:46ch;color:var(--ink-2);font-size:17px}
.local{margin:18px 0 0;padding-top:16px;border-top:1px solid var(--line);display:grid;gap:8px}
.local p{margin:0;color:var(--ink-2);font-size:15.5px;line-height:1.9}
.local strong{font-weight:600;color:var(--ink)}
.facts{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px 18px;margin:24px 0 0;padding:18px 0 0;border-top:1px solid var(--line)}
.facts dt{color:var(--muted);padding-top:3px}
.facts dd{margin:0;font-size:15px;overflow-wrap:anywhere}
.facts dd a{border-bottom:1px solid var(--line)}
.facts dd a:hover{border-color:var(--ink)}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:12px 20px;border:1px solid var(--ink);border-radius:999px;text-align:center;transition:background .2s,color .2s}
.btn--ink{background:var(--ink);color:var(--paper)}
.btn--ink:hover{background:transparent;color:var(--ink)}
.btn:not(.btn--ink):hover{background:var(--ink);color:var(--paper)}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:28px;padding-top:18px;border-top:1px solid var(--line)}
.pager a{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--ink) 5%,transparent);min-width:0;transition:background .2s}
.pager a:hover{background:color-mix(in srgb,var(--ink) 10%,transparent)}
.pager a span{color:var(--muted)}
.pager a b{font-weight:600;font-size:15px;overflow-wrap:anywhere}
.pager .next{grid-column:2;text-align:end}
.more{margin-top:clamp(36px,5vw,72px);padding-top:clamp(20px,2.4vw,28px);border-top:1px solid var(--line)}
.more h2{margin:0 0 16px;color:var(--muted)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.chips a{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:8px 14px;border:1px solid var(--line);border-radius:21px;font-size:14px;transition:border-color .2s,background .2s}
.chips a:hover{border-color:var(--ink);background:var(--plate)}
.chips .all{background:var(--ink);border-color:var(--ink);color:var(--paper)}
.chips .all:hover{background:transparent;color:var(--ink)}
.foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 18px;padding:6px clamp(6px,1.4vw,14px) 10px;color:var(--bed-muted)}
.foot a:hover{color:var(--bed-ink)}
.foot nav{display:flex;flex-wrap:wrap;gap:6px 16px}
@media (max-width:900px) and (min-height:561px),(max-width:559px){.work{grid-template-columns:minmax(0,1fr)}.meta{position:static}.plate{--tall:92vh}}
@media (max-width:480px){.sheet{border-radius:22px}.plate-frame{border-radius:16px}.btn{flex:1 1 100%}.pager{grid-template-columns:1fr}.pager .next{grid-column:auto}.facts{grid-template-columns:minmax(0,1fr);gap:2px 0}.facts dd{margin-bottom:10px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
${BACK_TO_TOP_STYLE}
`;

export function renderWorkPage({ item, list, nonce, now = Date.now() }) {
  const c = COLLECTIONS[item.coll];
  const copy = describe(item);
  const canon = workUrl(item.coll, item.index);
  const media = mediaUrl(item.path);
  /* The body loads media root-relative so Pages preview hosts pass the
     page's own img-src/media-src 'self'; canonical, Open Graph and JSON-LD
     keep the absolute bqurtas.com URLs. */
  const mediaSrc = mediaPath(item.path);
  const label = collectionLabel(item.coll);
  const collectionHref = collectionPath(item.coll);
  const isVideo = item.type === 'video';
  const poster = isVideo && item.poster ? SITE + item.poster : '';
  /* A link shows the work on his sheet (scripts/generate-share-covers.mjs); a work that has no such
     cover yet is shown by its own picture. The page and its data keep the work itself. */
  const cover = workCover(item);
  const shareImage = cover ? SITE + cover : isVideo ? poster : media;
  const kuNumber = easternDigits(pad2(item.index));
  /* Under a name, the kind of work and its number move into the sentence. */
  const kuTail = c.rel === 'archive'
    ? 'لە ئەرشیفی بەرەکات قورتاس، دیزاینەری گرافیکی کورد لە هەولێر، هەرێمی کوردستان.'
    : 'کارێکی بەرەکات قورتاس، دیزاینەری گرافیکی کورد لە هەولێر، هەرێمی کوردستان.';
  const arTail = c.rel === 'archive'
    ? 'من أرشيف بركات قرطاس، مصمم جرافيك كردي في أربيل، إقليم كردستان.'
    : 'من أعمال بركات قرطاس، مصمم جرافيك كردي في أربيل، إقليم كردستان.';
  const own = item.names && `<strong><bdi lang="${scriptOf(item.names[0])}">${esc(item.names[0])}</bdi></strong> — `;
  const local = (kind, tail) => (own ? `${own}${esc(`${kind} ${kuNumber}، ${tail}`)}` : esc(`${kind} ${kuNumber} — ${tail}`));
  // Duplicate copies redirect, so the pager and sibling list skip them.
  const works = list.filter((entry) => !entry.canonical);
  const at = works.indexOf(item);
  const prev = at > 0 ? works[at - 1] : null;
  const next = at >= 0 && at < works.length - 1 ? works[at + 1] : null;
  const { pageTitle } = copy;
  const format = isVideo
    ? `${item.width} × ${item.height} px · MP4${item.duration ? ' · ' + fmtDuration(item.duration) : ''}`
    : `${item.width} × ${item.height} px · ${(item.path.split('.').pop() || '').toUpperCase()}`;

  const covered = isVideo && item.poster.endsWith('.cover.jpg');
  const mediaHtml = isVideo
    ? `<div class="film${covered ? ' film--cover' : ''}"><video controls controlslist="nodownload" playsinline preload="metadata"${item.poster ? ` poster="${esc(item.poster)}"` : ''} width="${item.width}" height="${item.height}" aria-label="${esc(copy.alt)}">
          <source src="${esc(mediaSrc)}" type="video/mp4">
          <a href="${esc(mediaSrc)}">${esc(copy.title)} (MP4)</a>
        </video>${covered ? `<button class="play" type="button" hidden aria-label="${esc(`Play ${copy.title}`)}"><svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1 1.2v13.6L13 8z"/></svg></button>` : ''}</div>`
    : `<img src="${esc(mediaSrc)}" width="${item.width}" height="${item.height}" alt="${esc(copy.alt)}" loading="eager" decoding="async" fetchpriority="high">`;

  const og = [
    ['og:type', isVideo ? 'video.other' : 'website'],
    ['og:site_name', AUTHOR],
    ['og:locale', 'en_US'],
    ['og:title', pageTitle],
    ['og:description', copy.description],
    ['og:url', item.better ? workUrl(item.better.coll, item.better.index) : canon],
    ...(shareImage ? [
      ['og:image', shareImage],
      ...(cover ? [['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:type', 'image/jpeg']]
        : isVideo ? [['og:image:type', 'image/jpeg']] : [
          ['og:image:width', String(item.width)],
          ['og:image:height', String(item.height)],
          ['og:image:type', mediaType(item.path)]
        ]),
      ['og:image:alt', copy.alt]
    ] : []),
    ...(isVideo ? [
      ['og:video', media], ['og:video:type', 'video/mp4'],
      ['og:video:width', String(item.width)], ['og:video:height', String(item.height)]
    ] : [])
  ].map(([property, content]) => `<meta property="${property}" content="${esc(content)}">`).join('\n');

  const twitter = [
    ['twitter:card', 'summary_large_image'],
    ['twitter:title', pageTitle],
    ['twitter:description', copy.description],
    ...(shareImage ? [['twitter:image', shareImage], ['twitter:image:alt', copy.alt]] : [])
  ].map(([name, content]) => `<meta name="${name}" content="${esc(content)}">`).join('\n');

  const crumbs = [`<li><a href="/">Home</a></li>`, `<li><a href="/design">Design</a></li>`];
  if (c.tab) crumbs.push(`<li><a href="${esc(collectionHref)}">${esc(label)}</a></li>`);
  crumbs.push(`<li aria-current="page">${esc(copy.title)}</li>`);

  const siblings = siblingsOf(works, item.index).map((s) =>
    `<li><a href="${esc(workPath(s.coll, s.index))}">${esc(titleOf(s))}</a></li>`).join('');
  const year = siteYear(now);

  return `<!doctype html>
<html lang="en" dir="ltr" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(copy.description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="author" content="${esc(AUTHOR)}">
<meta name="theme-color" content="#F4F3EF">
<link rel="canonical" href="${esc(item.better ? workUrl(item.better.coll, item.better.index) : canon)}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
${og}
${twitter}
<script nonce="${esc(nonce)}">${APPEARANCE_JS}</script>
<style nonce="${esc(nonce)}">${STYLE}${isVideo ? FILM_STYLE(item) : ''}</style>
<script nonce="${esc(nonce)}">${PAGE_GUARD_JS}</script>
<script type="application/ld+json">${jsonLd(structuredData(item, copy, canon, list))}</script>
</head>
<body id="page-top">
<a class="skip mono" href="#work">Skip to the work</a>
<div class="bed">
  <header class="top">
    <a class="brand" href="/"><b>${esc(AUTHOR)}</b><span class="mono">Graphic designer · Erbil (Hewlêr)</span></a>
    <nav class="mono" aria-label="Site"><a href="/design">Work</a><a href="/bio">About</a><a href="/contact">Contact</a>${THEME_BUTTON}</nav>
  </header>
  <main class="sheet" id="work">
    <nav class="crumbs mono" aria-label="Breadcrumb"><ol>${crumbs.join('')}</ol></nav>
    <article class="work">
      <figure class="plate">
        <div class="plate-frame">
        ${mediaHtml}
        </div>
        <figcaption class="mono"><span>${esc(copy.title)} — ${esc(AUTHOR)}</span><span>${esc(format)}</span></figcaption>
      </figure>
      <div class="meta">
        <p class="eyebrow mono">No. ${esc(pad2(at + 1))} of ${esc(pad2(works.length))} · ${esc(c.title)}</p>
        <h1${item.names ? ` class="name${copy.title.length > 28 ? ' name--long' : ''}"` : ''}>${esc(copy.title)}</h1>
        <p class="lede">${esc(copy.sentence)}</p>
        <div class="local">
          <p lang="ckb" dir="rtl">${local(c.ku, kuTail)}</p>
          <p lang="ar" dir="rtl">${local(c.ar, arTail)}</p>
        </div>
        <dl class="facts">
          <dt class="mono">${c.rel === 'archive' ? 'Holder' : 'Designer'}</dt><dd><a href="/bio">${esc(AUTHOR)}</a></dd>
          <dt class="mono">Based in</dt><dd>Erbil (Hewlêr), Kurdistan Region of Iraq</dd>
          <dt class="mono">Collection</dt><dd><a href="${esc(collectionHref)}">${esc(label)}</a></dd>
          <dt class="mono">Format</dt><dd>${esc(format)}</dd>
        </dl>
        <div class="actions mono">
          <a class="btn btn--ink" href="/contact">Start a project <span aria-hidden="true">→</span></a>
          <a class="btn" href="${esc(collectionHref)}">${c.tab ? `View the ${esc(label)} collection` : 'View all work'}</a>
        </div>
        ${prev || next ? `<nav class="pager" aria-label="Previous and next ${esc(c.title)} works">
          ${prev ? `<a class="prev" href="${esc(workPath(prev.coll, prev.index))}"><span class="mono">← Previous</span><b>${esc(titleOf(prev))}</b></a>` : ''}
          ${next ? `<a class="next" href="${esc(workPath(next.coll, next.index))}"><span class="mono">Next →</span><b>${esc(titleOf(next))}</b></a>` : ''}
        </nav>` : ''}
      </div>
    </article>
    ${siblings ? `<section class="more" aria-labelledby="more-title">
      <h2 class="mono" id="more-title">More ${esc(c.title)} works · ${esc(String(works.length))}</h2>
      <ol class="chips">${siblings}<li><a class="all mono" href="${esc(collectionHref)}">View collection <span aria-hidden="true">→</span></a></li></ol>
    </section>` : ''}
  </main>
  <footer class="foot mono">
    <span>© 2014–<span data-year>${year}</span> ${esc(AUTHOR)} · Hewlêr, Kurdistan</span>
    <nav aria-label="Footer"><a href="/">Home</a><a href="/design">All work</a><a href="/answers">Prices &amp; answers</a><a href="/website-design">Website design</a><a href="/contact">Start a project</a></nav>
  </footer>
</div>
${BACK_TO_TOP_HTML}
${covered ? `<script nonce="${esc(nonce)}">${FILM_JS}</script>
` : ''}<script nonce="${esc(nonce)}">${BACK_TO_TOP_JS}</script>
<script nonce="${esc(nonce)}">${ANALYTICS_CLIENT_JS}</script>${newYearScript(esc(nonce), now)}
</body>
</html>
`;
}

/* helpers: { notFound(), unavailable(), securityHeaders(), next() } from the
   catch-all, so the 404/503 pages and document headers stay identical. */
export async function serveWorkPage(request, url, env, route, helpers) {
  if (!env || !env.ASSETS) return helpers.next();
  let catalog;
  try { catalog = await loadCatalog(env, url.origin); }
  catch (e) { return helpers.unavailable(); }
  const list = catalog.byColl[route.coll] || [];
  const item = list.find(item => item.index === route.index);
  if (!item) return helpers.notFound();
  /* The same artwork filed under a second collection: send the visitor (and
     Google) to the one canonical page for that image. */
  if (item.canonical) {
    const target = new URL(workPath(item.canonical.coll, item.canonical.index), url.origin);
    return Response.redirect(target.toString(), 301);
  }

  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = [
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'self'",
    "form-action 'self'", "img-src 'self' data:", "media-src 'self'", "font-src 'self'", "connect-src 'self' https://gateway.umami.is/api/send",
    "style-src 'nonce-" + nonce + "'", "script-src 'nonce-" + nonce + "'", 'upgrade-insecure-requests'
  ].join('; ');
  const headers = new Headers({
    ...helpers.securityHeaders(),
    'Content-Type': 'text/html; charset=UTF-8',
    'Content-Language': 'en',
    'Content-Security-Policy': csp,
    'Cache-Control': 'no-store, max-age=0',
    'CDN-Cache-Control': 'no-store',
    'Cloudflare-CDN-Cache-Control': 'no-store',
    'Pragma': 'no-cache',
    'Access-Control-Allow-Origin': SITE
  });
  const body = request.method === 'HEAD' ? null : renderWorkPage({ item, list, nonce, now: helpers.now });
  return new Response(body, { status: 200, headers });
}
