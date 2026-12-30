/* =========================================================
   Barakat Qurtas — a Design tab's works, as links in the page the server sends

   The gallery draws its cards in the browser, so every tab left the server with an empty grid:
   to a reader without JavaScript (most AI crawlers, a search engine's first pass) /design/logo
   and /design/book were nearly the same page. This list carries the titles the cards carry, in
   the page's language, and leads to each work's own page. The gallery empties the grid before it
   draws its cards (main.js buildColumns), so a visitor never meets the two together.
   ========================================================= */

import { COLLECTIONS, ORDER, loadCatalog, nameIn, pad2, workPath } from './_gallery-catalog.js';
import { LOCALIZED_WORK_TITLES } from './_localized-copy.js';

const MOST = 120;       // works listed for one tab
const FROM_EACH = 10;   // works of each collection on /design, the overview of them all
const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* The card's own title (gallery.js galTitle): the work's name, or the collection's name in the
   page's language and the work's number, in Eastern digits on the Sorani and Arabic pages. */
export function workTitle(item, lang) {
  const own = nameIn(item, lang);
  if (own) return own;
  const name = LOCALIZED_WORK_TITLES[lang]?.[item.coll] || COLLECTIONS[item.coll].title;
  const number = pad2(item.index);
  return name + ' ' + (lang === 'ku' || lang === 'ar' ? number.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : number);
}

export async function tabWorksList(env, origin, tab, lang) {
  const { byColl } = await loadCatalog(env, origin);
  // The tab shows the collections its filter names, and Logo also the one-colour marks of the homepage's ticker.
  const collections = ORDER.filter((coll) => (tab === 'all' ? coll !== 'tickerlogo' : COLLECTIONS[coll].tab === tab));
  // A second copy of a picture has no page of its own: its address leads to the first.
  const works = collections.flatMap((coll) => {
    const own = byColl[coll].filter((item) => !item.canonical);
    return tab === 'all' ? own.slice(0, FROM_EACH) : own;
  }).slice(0, tab === 'all' ? undefined : MOST);
  if (!works.length) return '';
  return '<ul class="tab-works bq-visually-hidden">' + works.map((item) =>
    '<li><a href="' + workPath(item.coll, item.index) + '" tabindex="-1">' + esc(workTitle(item, lang)) + '</a></li>').join('') + '</ul>';
}
