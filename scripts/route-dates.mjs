/* The day each page's words last changed, for <lastmod> in sitemap.xml.

   The file carried no dates: a fixed one goes stale, the build clock calls every page new at every
   build, and Google stops reading the dates of a sitemap that is caught doing either. So this keeps
   a fingerprint of each page's own words with the day it first appeared (scripts/route-dates.json).
   A rebuild changes nothing. An edit moves the date of the pages it touches, and of no other; the
   build that sees it writes the store, which is committed with the edit.

   Left out on purpose: markup without words, file fingerprints, and what arrives from outside the
   authored copy. Journal posts and Behance projects are dated by the server from their own records
   (functions/[[route]].js). A Design tab also takes the date of its newest work when that is later:
   a work can arrive by a Studio commit, which writes the manifest and not this store. The journal's
   page takes the date of its newest article (content/journal/index.json) in the same way. */

import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLLECTIONS, TABS, catalogFromManifest, changedOn } from '../functions/_gallery-catalog.js';
import { SEARCH_COPY } from '../functions/_search-copy.js';
import { UPDATED as ANSWERS_UPDATED } from './answers-copy.mjs';
import { WEBSITES_UPDATED } from '../functions/_website-copy.js';
import { LINKS_UPDATED } from '../functions/_links-copy.js';
import { LANGUAGES, loadDictionaries } from './generate-localized-copy.mjs';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://bqurtas.com';
const ROOMS = ['blog', 'bio', 'contact', 'behance'];
/* Pages with a date written beside their own words. */
const AUTHORED = { answers: ANSWERS_UPDATED, 'website-design': WEBSITES_UPDATED, links: LINKS_UPDATED };

/* The owner's day, not the server's: a build in Erbil at one in the morning is still yesterday in UTC. */
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(now);

export function parseRoute(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  const lang = LANGUAGES.includes(segments[0]) ? segments.shift() : 'en';
  const [first, second] = segments;
  if (!first) return { lang, room: 'design', key: 'home' };
  if (segments.length === 1 && Object.hasOwn(AUTHORED, first)) return { lang, authored: AUTHORED[first] };
  if (segments.length === 1 && ROOMS.includes(first)) return { lang, room: first, key: first };
  if (first === 'design' && segments.length === 1) return { lang, room: 'portfolio', key: 'design', tab: 'all' };
  if (first === 'design' && segments.length === 2 && TABS.includes(second)) return { lang, room: 'portfolio', key: second, tab: second };
  return null;
}

/* A room's own markup: from its opening <section> to the </section> that closes it. */
export function roomMarkup(html, id) {
  const open = new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!open) throw new Error(`Room not found in index.html: ${id}`);
  const tags = /<(\/?)section\b[^>]*>/g;
  tags.lastIndex = open.index;
  for (let depth = 0, tag; (tag = tags.exec(html));) {
    depth += tag[1] ? -1 : 1;
    if (!depth) return html.slice(open.index, tag.index);
  }
  throw new Error(`Room is never closed in index.html: ${id}`);
}

const words = (markup) => markup
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ').trim();

export async function routeFingerprints(paths, root = projectRoot) {
  const [html, router, { dictionaries, tabTables }] = await Promise.all([
    readFile(path.join(root, 'preview_site/index.html'), 'utf8'),
    readFile(path.join(root, 'functions/[[route]].js'), 'utf8'),
    loadDictionaries(root)
  ]);
  const homeSearch = router.match(/const HOME_SEO = \{[\s\S]*?\n\};/);
  if (!homeSearch) throw new Error('HOME_SEO not found in the router');
  const rooms = Object.fromEntries(['design', 'portfolio', ...ROOMS].map((id) => {
    const markup = roomMarkup(html, id);
    return [id, { text: words(markup), keys: [...new Set([...markup.matchAll(/\bdata-i18n(?:-ph|-aria|-opt)?="([^"]+)"/g)].map((match) => match[1]))] }];
  }));
  return Object.fromEntries(paths.map((pathname) => {
    const route = parseRoute(pathname);
    if (!route) throw new Error(`sitemap.xml lists a page this build does not know: ${pathname}`);
    if (route.authored) return [pathname, null];
    const { text, keys } = rooms[route.room];
    const dictionary = dictionaries[route.lang];
    const own = [
      text,
      ...(route.lang === 'en' ? [] : keys.map((key) => dictionary[key] || '')),
      route.key === 'home' ? homeSearch[0] : JSON.stringify(SEARCH_COPY[route.lang]?.[route.key] || ''),
      route.tab ? JSON.stringify((tabTables[route.lang] || tabTables.en)[route.tab] || tabTables.en[route.tab]) : ''
    ];
    /* The fixed space before a lone Sorani "و" (js/i18n.js) sets a line, it says nothing new. */
    return [pathname, createHash('sha256').update(own.join('\n').replaceAll('\u00a0و ', ' و ')).digest('hex').slice(0, 16)];
  }));
}

/* The newest work of each tab, or the newest name given to one. */
export function newestWorks(manifest) {
  const { byColl } = catalogFromManifest(manifest);
  const newest = {};
  for (const [coll, items] of Object.entries(byColl)) for (const item of items) {
    const day = changedOn(item);
    for (const tab of ['all', COLLECTIONS[coll].cat]) if (day && day > (newest[tab] || '')) newest[tab] = day;
  }
  return newest;
}

/* What the store becomes: a page whose words did not change keeps its day. */
export function datedRoutes(fingerprints, stored, day) {
  return Object.fromEntries(Object.entries(fingerprints).filter(([, hash]) => hash).map(([pathname, hash]) =>
    [pathname, stored[pathname]?.hash === hash ? stored[pathname] : { hash, date: day }]));
}

export function addRouteDates(sitemap, dateOf) {
  return sitemap.replace(/^([ \t]*)<loc>([^<]+)<\/loc>[ \t]*$/gm, (line, indent, url) => {
    const date = dateOf(new URL(url).pathname);
    return date ? `${line}\n${indent}<lastmod>${date}</lastmod>` : line;
  });
}

export async function dateSitemap(sitemap, { root = projectRoot, day = today() } = {}) {
  const store = path.join(root, 'scripts/route-dates.json');
  const [stored, manifest, articles] = await Promise.all([
    readFile(store, 'utf8').then(JSON.parse, (error) => { if (error.code === 'ENOENT') return {}; throw error; }),
    readFile(path.join(root, 'preview_site/assets/gallery-manifest.json'), 'utf8').then(JSON.parse),
    readFile(path.join(root, 'content/journal/index.json'), 'utf8').then(JSON.parse)
  ]);
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
    if (!url.startsWith(`${SITE}/`)) throw new Error(`sitemap.xml lists a page of another site: ${url}`);
    return new URL(url).pathname;
  });
  const dates = datedRoutes(await routeFingerprints(paths, root), stored, day);
  const source = `${JSON.stringify(dates, null, 2)}\n`;
  const changed = source !== `${JSON.stringify(stored, null, 2)}\n`;
  if (changed) await writeFile(store, source);
  const newest = newestWorks(manifest);
  const written = articles.map((article) => article.updated || article.date).sort().at(-1) || '';
  return {
    changed,
    xml: addRouteDates(sitemap, (pathname) => {
      const route = parseRoute(pathname);
      if (route.authored) return route.authored;
      const own = (route.tab && newest[route.tab]) || (route.key === 'blog' && written) || '';
      return own > dates[pathname].date ? own : dates[pathname].date;
    })
  };
}
