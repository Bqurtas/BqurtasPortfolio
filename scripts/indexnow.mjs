/* Tells the search engines that share IndexNow (Bing, Yandex, Naver, Seznam, Yep) which pages are
   new or changed, so that they need not wait for their next visit. Google does not take part: it
   reads the sitemaps behind the index named in robots.txt.

   Run by hand once a release is live; it reads the live sitemaps, never the local ones:
     node scripts/indexnow.mjs --since 2026-12-28   the pages dated that day or later
     node scripts/indexnow.mjs --all                every page (once, for a site they do not know yet)
     node scripts/indexnow.mjs --all --dry-run      count them and send nothing

   The key is not a secret: it is the name and the content of a file at the root of the site, which
   is how the engines know that the notice comes from its owner. */

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://bqurtas.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const SITEMAPS = ['/sitemap.xml', '/sitemap-gallery.xml', '/sitemap-images.xml', '/sitemap-videos.xml'];
const MOST = 10_000;    // addresses one notice may carry

export async function siteKey(root = projectRoot) {
  const folder = path.join(root, 'preview_site');
  const files = (await readdir(folder)).filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
  if (files.length !== 1) throw new Error(`Expected one IndexNow key file in preview_site, found ${files.length}`);
  const key = path.basename(files[0], '.txt');
  if ((await readFile(path.join(folder, files[0]), 'utf8')).trim() !== key) throw new Error('The IndexNow key file does not contain its own name');
  return key;
}

/* The pages of one sitemap with the day each last changed ('' where the sitemap does not say). */
export const sitemapPages = (xml) => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
  url: entry.match(/<loc>([^<]+)<\/loc>/)[1].trim().replace(/&amp;/g, '&'),
  day: (entry.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] || '').slice(0, 10)
}));

export function changedPages(sitemaps, since = '') {
  const pages = sitemaps.flatMap(sitemapPages).filter(({ url }) => url.startsWith(`${SITE}/`));
  return [...new Set(pages.filter(({ day }) => !since || day >= since).map(({ url }) => url))];
}

export const notice = (key, urlList) => ({
  host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList
});

async function main(args) {
  const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : '';
  if (!args.includes('--all') && !/^\d{4}-\d{2}-\d{2}$/.test(since || '')) throw new Error('Say which pages: --since YYYY-MM-DD, or --all');
  const read = async (file) => {
    const response = await fetch(SITE + file, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`${file} answered ${response.status}: is the release live?`);
    return response.text();
  };
  const key = await siteKey();
  if ((await read(`/${key}.txt`)).trim() !== key) throw new Error('The live key file does not hold the key');
  const urls = changedPages(await Promise.all(SITEMAPS.map(read)), since);
  console.log(`${urls.length} pages${since ? ` changed since ${since}` : ''}`);
  if (!urls.length || args.includes('--dry-run')) return;
  if (urls.length > MOST) throw new Error(`One notice carries ${MOST} addresses at most`);
  const response = await fetch(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(notice(key, urls)), signal: AbortSignal.timeout(30_000)
  });
  // 200: taken. 202: taken, and the key will be checked against the file.
  if (![200, 202].includes(response.status)) throw new Error(`IndexNow answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  console.log(`IndexNow answered ${response.status}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
