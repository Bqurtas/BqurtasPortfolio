/* Writes preview_site/sitemap-images.xml and sitemap-videos.xml from the gallery manifest.

   The file used to be maintained by hand and listed every original on
   raw.githubusercontent.com under a gallery tab that renders only its first
   batch of cards — a host Search Console cannot verify, on pages that did not
   show the image. Now every work has its own page and a same-origin /media
   URL, and both sitemaps are generated from the same catalogue the Pages
   Function uses: one <url> per work page, with its image in the first file, or
   for a film with its <video:video> block in the second. The journal's articles
   follow the images, each language's page with the cover it shows. Every <url>
   says the day its page last changed, in one form: YYYY-MM-DD.

   Output is deterministic (manifest order, dates from the manifest, the journal's
   list and scripts/route-dates.json), so CI rebuilding it never produces a diff. */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS } from './journal-format.mjs';
import {
  SITE, AUTHOR, COLLECTIONS, ORDER, catalogFromManifest, changedOn, describe, mediaUrl, workUrl
} from '../functions/_gallery-catalog.js';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const siteRoot = path.join(projectRoot, 'preview_site');

/* The homepage lists only the portraits its shell really renders, at the
   exact URL it renders them (the portrait carries a ?v= fingerprint). Google
   associates an image with a page only when that page shows that URL. */
export function homeImages(html) {
  const found = new Set();
  for (const match of String(html).matchAll(/<img\b[^>]*\bsrc="(assets\/(?:portrait|avatar|hero-sketch)\.webp(?:\?v=[A-Za-z0-9._-]+)?)"/g)) {
    found.add(SITE + '/' + match[1]);
  }
  return [...found];
}

export const xmlEscape = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const imageBlock = (loc) => `    <image:image>\n      <image:loc>${xmlEscape(loc)}</image:loc>\n    </image:image>`;

function videoBlock(item, copy) {
  const lines = [
    '    <video:video>',
    item.poster ? `      <video:thumbnail_loc>${xmlEscape(SITE + item.poster)}</video:thumbnail_loc>` : '',
    `      <video:title>${xmlEscape(`${copy.title} — ${AUTHOR}`)}</video:title>`,
    `      <video:description>${xmlEscape(copy.sentence)}</video:description>`,
    `      <video:content_loc>${xmlEscape(mediaUrl(item.path))}</video:content_loc>`,
    item.duration ? `      <video:duration>${Math.min(28800, Math.max(1, Math.round(item.duration)))}</video:duration>` : '',
    item.date ? `      <video:publication_date>${xmlEscape(item.date)}</video:publication_date>` : '',
    '      <video:family_friendly>yes</video:family_friendly>',
    `      <video:uploader info="${xmlEscape(SITE + '/bio')}">${xmlEscape(AUTHOR)}</video:uploader>`,
    '    </video:video>'
  ];
  return lines.filter(Boolean).join('\n');
}

/* Every work page once. A duplicate copy's page redirects to its canonical work; a copy in another size names the better one. */
function workBlocks(manifest, films) {
  const catalog = catalogFromManifest(manifest);
  return ORDER.flatMap((coll) => catalog.byColl[coll] || [])
    .filter((item) => !item.canonical && !item.better && (item.type === 'video') === films)
    .map((item) => [
      '  <url>',
      `    <loc>${xmlEscape(workUrl(item.coll, item.index))}</loc>`,
      // Its first day, or the day it got its own name: its title and heading changed.
      `    <lastmod>${changedOn(item)}</lastmod>`,
      films ? videoBlock(item, describe(item)) : imageBlock(mediaUrl(item.path)),
      '  </url>'
    ].join('\n'));
}

const document = (kind, blocks) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
  `        xmlns:${kind}="http://www.google.com/schemas/sitemap-${kind}/1.1">`,
  ...blocks,
  '</urlset>',
  ''
].join('\n');

export const buildVideoSitemap = (manifest) => document('video', workBlocks(manifest, true));

/* homeDay: the day the home's words last changed (scripts/route-dates.json). */
export function buildImageSitemap(manifest, html = '', articles = [], homeDay = '') {
  const blocks = [];

  const home = homeImages(html);
  if (home.length) {
    blocks.push([
      '  <url>',
      `    <loc>${xmlEscape(SITE)}/</loc>`,
      ...(homeDay ? [`    <lastmod>${homeDay}</lastmod>`] : []),
      ...home.map(imageBlock),
      '  </url>'
    ].join('\n'));
  }

  blocks.push(...workBlocks(manifest, false));

  for (const { slug, date, updated } of articles) for (const lang of LANGS) {
    blocks.push(['  <url>', `    <loc>${SITE}${lang === 'en' ? '' : '/' + lang}/blog/${slug}</loc>`, `    <lastmod>${updated || date}</lastmod>`, imageBlock(`${SITE}/assets/journal/${slug}.webp`), '  </url>'].join('\n'));
  }

  const missing = Object.keys(COLLECTIONS).filter((key) => !ORDER.includes(key));
  if (missing.length) throw new Error(`Collections missing from the sitemap order: ${missing.join(', ')}`);

  return document('image', blocks);
}

/* Both files; says which of them changed. */
export async function generateMediaSitemaps() {
  const json = async (file) => JSON.parse(await readFile(path.join(projectRoot, file), 'utf8'));
  const [manifest, articles, days, html] = await Promise.all([
    json('preview_site/assets/gallery-manifest.json'), json('content/journal/index.json'), json('scripts/route-dates.json'),
    readFile(path.join(siteRoot, 'index.html'), 'utf8')
  ]);
  const files = {
    'sitemap-images.xml': buildImageSitemap(manifest, html, articles, days['/'].date),
    'sitemap-videos.xml': buildVideoSitemap(manifest)
  };
  const changed = [];
  for (const [name, xml] of Object.entries(files)) {
    const file = path.join(siteRoot, name);
    const current = await readFile(file, 'utf8').catch((error) => { if (error.code === 'ENOENT') return null; throw error; });
    if (current === xml) continue;
    await writeFile(file, xml);
    changed.push(name);
  }
  return { changed, files };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { changed, files } = await generateMediaSitemaps();
  for (const [name, xml] of Object.entries(files)) {
    console.log(`${name}: ${(xml.match(/<(?:image:loc|video:video)>/g) || []).length}${changed.includes(name) ? ' (updated)' : ''}`);
  }
}
