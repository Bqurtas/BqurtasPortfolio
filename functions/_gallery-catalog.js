/* =========================================================
   Barakat Qurtas — server-side gallery catalogue
   Shared by the work pages (/design/<coll>/<n>), the same-origin media
   endpoint (/media/<Folder>/<file>) and the build-time image sitemap.

   The collection keys, folders, titles and data-cat values mirror
   COLLECTIONS in preview_site/js/gallery.js. tests/work-pages.test.mjs loads
   gallery.js and fails if the two ever drift, so a work page always carries
   the same name ("Book Cover 07") as the card a visitor clicked.

   The leading underscore keeps this a helper module: it exports no
   onRequest handler, so Pages never routes a URL to it.
   ========================================================= */

export const SITE = 'https://bqurtas.com';
export const PERSON_ID = SITE + '/#person';
export const AUTHOR = 'Barakat Qurtas';
export const PLACE = 'Erbil (Hewlêr), Kurdistan';

/* Real Design tabs (index.html data-filter values, minus "all"). */
export const TABS = ['logo', 'official', 'book', 'posters', 'social', 'events', 'stationery', 'image', 'video', 'other', 'certificate'];
export const TAB_LABEL = {
  logo: 'Logos', official: 'Official', book: 'Book Covers', posters: 'Posters', social: 'Social Media',
  events: 'Events', stationery: 'Stationery', image: 'Photography', video: 'Video', other: 'Other Works',
  certificate: 'Certificates'
};

/* folder / title / cat / tag: identical to gallery.js.
   tab:  the Design tab whose filter shows this collection ('' = only "All").
   noun: what one item is, for alt text and the page sentence.
   rel:  'by' for his own work, 'archive' for credentials he holds.
   ku / ar: the localized card title (window.GAL_I18N in i18n.js). */
export const COLLECTIONS = {
  general:     { folder: 'GeneralDesign', title: 'Design',        cat: 'general',     tag: 'Design',        tab: '',            noun: 'graphic design',             rel: 'by',      ku: 'دیزاین',          ar: 'تصميم' },
  book:        { folder: 'Book',          title: 'Book Cover',    cat: 'book',        tag: 'Book',          tab: 'book',        noun: 'book cover design',          rel: 'by',      ku: 'بەرگی کتێب',      ar: 'غلاف كتاب' },
  official:    { folder: 'Official',      title: 'Official',      cat: 'official',    tag: 'Official',      tab: 'official',    noun: 'official editorial design',  rel: 'by',      ku: 'فەرمی',           ar: 'رسمي' },
  posters:     { folder: 'Poster',        title: 'Poster',        cat: 'posters',     tag: 'Poster',        tab: 'posters',     noun: 'poster design',              rel: 'by',      ku: 'پۆستەر',          ar: 'ملصق' },
  social:      { folder: 'SocialMedia',   title: 'Social Media',  cat: 'social',      tag: 'Social',        tab: 'social',      noun: 'social media design',        rel: 'by',      ku: 'سۆشیال میدیا',    ar: 'وسائل التواصل' },
  logo:        { folder: 'LogoDesign',    title: 'Logo',          cat: 'logo',        tag: 'Logo',          tab: 'logo',        noun: 'logo design',                rel: 'by',      ku: 'لۆگۆ',            ar: 'شعار' },
  tickerlogo:  { folder: 'TickerLogo',    title: 'Ticker Logo',   cat: 'tickerlogo',  tag: 'Logo',          tab: 'logo',        noun: 'single-colour logo',         rel: 'by',      ku: 'لۆگۆی تیکەر',     ar: 'شعار تيكر' },
  events:      { folder: 'EventandCon',   title: 'Event',         cat: 'events',      tag: 'Events',        tab: 'events',      noun: 'event design',               rel: 'by',      ku: 'بۆنە',            ar: 'فعالية' },
  business:    { folder: 'Businesscard',  title: 'Business Card', cat: 'stationery',  tag: 'Business Card', tab: 'stationery',  noun: 'business card design',       rel: 'by',      ku: 'کارتی بازرگانی',  ar: 'بطاقة عمل' },
  invoices:    { folder: 'Invoice',       title: 'Invoice',       cat: 'stationery',  tag: 'Invoice',       tab: 'stationery',  noun: 'invoice and stationery design', rel: 'by',   ku: 'پسووڵە',          ar: 'فاتورة' },
  image:       { folder: 'Photos',        title: 'Photo',         cat: 'image',       tag: 'Photo',         tab: 'image',       noun: 'photography',                rel: 'by',      ku: 'وێنە',            ar: 'صورة' },
  other:       { folder: 'Other',         title: 'Other',         cat: 'other',       tag: 'Other',         tab: 'other',       noun: 'graphic design',             rel: 'by',      ku: 'کاری تر',            ar: 'أخرى' },
  certificate: { folder: 'Certificate',   title: 'Certificate',   cat: 'certificate', tag: 'Certificate',   tab: 'certificate', noun: 'professional certificate',   rel: 'archive', ku: 'بڕوانامە',        ar: 'شهادة' },
  flex:        { folder: 'Flex',          title: 'Flex',          cat: 'other',       tag: 'Other',         tab: 'other',       noun: 'flex banner design',         rel: 'by',      ku: 'فلێکس',           ar: 'فليكس' },
  video:       { folder: 'Videos',        title: 'Video',         cat: 'video',       tag: 'Video',         tab: 'video',       noun: 'motion and video work',      rel: 'by',      ku: 'ڤیدیۆ',           ar: 'فيديو' },
};

/* Sitemap / crawl order: the gallery's own ORDER, then the homepage-only
   ticker logos. */
export const ORDER = ['general', 'official', 'book', 'image', 'logo', 'posters', 'social', 'events',
  'business', 'invoices', 'flex', 'video', 'other', 'certificate', 'tickerlogo'];

/* Which copy of a duplicated image owns the page: every specific collection
   before the catch-all "general". */
export const CANONICAL_ORDER = [...ORDER.filter((key) => key !== 'general'), 'general'];

/* Repository images that are not gallery items but were published in the
   old image sitemap. They are the only non-manifest files /media serves;
   none is listed in the new sitemap, because no page renders them from a
   bqurtas.com URL (the client strip still loads its logos from jsDelivr). */
export const EXTRA_MEDIA = [
  ...Array.from({ length: 16 }, (_, i) => ({ path: `WorkWith/WorkLogo${i + 1}.webp`, page: '/' })),
  ...['AboutCover.webp', 'BlogCover.webp', 'Bqurtas1.webp', 'Bqurtas2.webp', 'ContactCover.webp',
    'CoverWeb.webp', 'NEW.webp', 'WebcoverKU.webp', 'websiteLogo&tab.webp']
    .map((file) => ({ path: `WebsitePortfolio/${file}`, page: '/bio' })),
  { path: 'Blog/blog1.webp', page: '/blog' },
];

export const MEDIA_TYPES = {
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', avif: 'image/avif',
  gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime'
};

const FILE_RE = /^[^\\/]+\.(webp|png|jpe?g|avif|gif|mp4|webm|mov)$/i;
const FOLDER_TO_KEY = Object.fromEntries(Object.entries(COLLECTIONS).map(([key, c]) => [c.folder, key]));

export const pad2 = (n) => String(n).padStart(2, '0');
export const displayTitle = (coll, index) => `${COLLECTIONS[coll].title} ${pad2(index)}`;

/* A work's own name, once its designer has confirmed it: its manifest record carries
   "name": [Sorani, English] and "named", the day it was given. The Sorani and Arabic pages
   read the first, every other page the second. A work without one keeps its collection's
   title and its number, so names can be added a few at a time.
   scripts/set-work-names.mjs writes them; Studio and the build carry them along. */
const NAME_MOST = 160;
export function namesOf(record) {
  const name = record && record.name;
  return Array.isArray(name) && name.length === 2
    && name.every((part) => typeof part === 'string' && part.trim() && part.length <= NAME_MOST) ? name : null;
}
export const nameIn = (item, lang) => (item.names ? item.names[lang === 'ku' || lang === 'ar' ? 0 : 1] : '');
export const titleOf = (item) => nameIn(item, 'en') || displayTitle(item.coll, item.index);
/* The day a visitor last found something new on a work's page: its first day, or its name's. */
export const changedOn = (item) => [item.date.slice(0, 10), item.named, item.covered].sort().pop();
export const extensionOf = (path) => (String(path).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
export const mediaType = (path) => MEDIA_TYPES[extensionOf(path)] || '';
export const isVideoPath = (path) => /^video\//.test(mediaType(path));
export const workPath = (coll, index) => `/design/${coll}/${index}`;
export const workUrl = (coll, index) => SITE + workPath(coll, index);
export const collectionPath = (coll) => (COLLECTIONS[coll].tab ? '/design/' + COLLECTIONS[coll].tab : '/design');
export const collectionLabel = (coll) => (COLLECTIONS[coll].tab ? TAB_LABEL[COLLECTIONS[coll].tab] : 'All Work');

/* /media/<Folder>/<file> — the file name is the only segment that may need
   escaping (websiteLogo&tab.webp). */
export function mediaPath(path) {
  const slash = path.indexOf('/');
  return '/media/' + path.slice(0, slash) + '/' + encodeURIComponent(path.slice(slash + 1));
}
export const mediaUrl = (path) => SITE + mediaPath(path);

/* One picture filed twice in two sizes, seen by eye (the hash below finds only copies that are equal
   byte for byte): the copy, and the better one of the two. Both keep their page, their number and
   their place in every list. The copy's page names the better one to search engines, and the image
   sitemap lists the picture once. A pair ends by itself when one of its pictures is replaced. */
const SAME_PICTURE = new Map([
  ['16a6f568eebad98f', '915c9dea7d51d39d'],   // general/1 → other/38
  ['6d6ac390eaac6476', '08831f42523bf986'],   // general/3 → flex/12
  ['f5e479ce46745c1e', '08831f42523bf986'],   // other/44 → flex/12
  ['1263ca3de3f1a15c', 'fcf619dff4fa3616'],   // general/4 → flex/13
  ['879ce4d643405109', 'fcf619dff4fa3616'],   // other/45 → flex/13
  ['e3293ed49c3736aa', '49d82d9a598fb09c'],   // general/13 → other/3
  ['f3dc243acbee1915', 'cbce24c311964fc4'],   // general/14 → other/9
  ['d140ac48fe328538', '389ccc0df2276e50'],   // general/15 → other/12
  ['e15ce04791441aad', 'cc7be3f65733bd27'],   // general/16 → other/13
  ['2c8fdd8d43e871c3', '285ff8ff60543a5a'],   // general/17 → other/16
  ['c37188ba6d091266', 'ca65ee921ed7196b'],   // general/18 → other/17
  ['3d0abc63ad8b2419', 'b186cc067cfe29a7'],   // general/19 → other/19
  ['ef79b197c751ee5a', 'cd51ac93ce6a1e37'],   // other/24 → general/20
  ['495b487ecb120f17', '5fbebd3ea4c607c6'],   // other/26 → general/21
  ['55c7f8386607b894', '3807a2719d3173a1'],   // other/29 → general/22
  ['91d2da6fed27abb9', '94498d51ada63fb4'],   // general/23 → events/5
  ['e2ab308abc7a405d', '4d4c36dd0412912d'],   // general/25 → events/7
  ['5fc66b682506319d', '9960c450b6e7fb97'],   // general/26 → events/8
  ['8ecac09bc0f5e6dc', '224932788c8ffb29'],   // general/79 → social/10
  ['ac0e2b96d4de6c36', 'ccfd0bb3746204dc'],   // other/39 → flex/7
  ['e6c17fdde22f8663', 'ee50f4f79e793211'],   // other/41 → flex/9
  ['9453d75a52b67e3c', '0b18b7e639237bcc'],   // flex/11 → other/43
  ['3c4712fc14d1fbc0', '868fb26ed4c6b87c'],   // other/34 → flex/1
  ['03954da7b2ee416c', '61fa02593ef1c944'],   // flex/2 → other/35
  ['59a0d311469ee250', '455b817a4dafb300'],   // flex/3 → other/36
  ['848d36a5bdde31e2', '27ba5da8ea58033b'],   // flex/4 → other/37
  ['302279b35b726264', '915c9dea7d51d39d'],   // flex/5 → other/38
  ['893621d3f1a06aa3', '29d2748076ba7c13'],   // other/40 → flex/8
  ['772e1aa970375d24', '1c3c609b789c666e']    // flex/10 → other/42
]);

/* Map manifest records to collections exactly as gallery.js loadManifest()
   does: images then videos, first occurrence wins, invalid geometry, nested
   paths and unknown folders are skipped. Explicit indices preserve URLs when
   a work is removed; older manifests retain their original folder positions. */
export function catalogFromManifest(manifest) {
  if (!manifest || !Array.isArray(manifest.images) || !Array.isArray(manifest.videos)) {
    throw new Error('invalid gallery manifest');
  }
  const byColl = Object.fromEntries(Object.keys(COLLECTIONS).map((key) => [key, []]));
  const indices = Object.fromEntries(Object.keys(COLLECTIONS).map((key) => [key, new Set()]));
  const byPath = new Map();
  for (const record of [...manifest.images, ...manifest.videos]) {
    if (!record || typeof record.path !== 'string' || byPath.has(record.path)
      || !Number.isFinite(record.width) || record.width <= 0
      || !Number.isFinite(record.height) || record.height <= 0) continue;
    const slash = record.path.indexOf('/');
    if (slash < 0 || record.path.indexOf('/', slash + 1) >= 0) continue;
    const folder = record.path.slice(0, slash);
    const file = record.path.slice(slash + 1);
    const coll = FOLDER_TO_KEY[folder];
    if (!coll || !FILE_RE.test(file)) continue;
    const list = byColl[coll];
    const index = record.index === undefined ? list.length + 1 : record.index;
    if (!Number.isSafeInteger(index) || index < 1 || indices[coll].has(index)) continue;
    indices[coll].add(index);
    const names = namesOf(record);
    const item = {
      coll, index, path: record.path, folder, file,
      names, named: names && /^\d{4}-\d{2}-\d{2}$/.test(record.named) ? record.named : '',
      // The day a film got the cover in his brand.
      covered: /^\d{4}-\d{2}-\d{2}$/.test(record.covered) ? record.covered : '',
      width: record.width, height: record.height,
      hash: typeof record.hash === 'string' && /^[0-9a-f]{16}$/.test(record.hash) ? record.hash : '',
      canonical: null, better: null,
      type: isVideoPath(record.path) ? 'video' : 'image',
      date: typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:]+(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(record.date) ? record.date : '',
      duration: Number.isFinite(record.duration) && record.duration > 0 ? record.duration : 0,
      poster: typeof record.poster === 'string' && /^\/assets\/thumbs\/[A-Za-z0-9]+\/[A-Za-z0-9_.-]+\.jpg$/.test(record.poster) ? record.poster : ''
    };
    list.push(item);
    byPath.set(record.path, item);
  }
  /* Byte-identical copies filed under two collections share one canonical
     work: the specific collection wins over the catch-all "Design", and
     within a collection the first copy wins. The other copy's page 301s to
     it and the sitemap lists the image once. */
  const seen = new Map();
  for (const coll of CANONICAL_ORDER) {
    for (const item of byColl[coll]) {
      if (!item.hash) continue;
      const first = seen.get(item.hash);
      // The copy is the same work, so it carries the same name.
      if (first) Object.assign(item, { canonical: first, names: first.names, named: first.named });
      else seen.set(item.hash, item);
    }
  }
  for (const item of byPath.values()) if (!item.canonical) item.better = seen.get(SAME_PICTURE.get(item.hash)) || null;
  const extra = new Map(EXTRA_MEDIA.map((entry) => [entry.path, entry]));
  return { byColl, byPath, extra };
}

/* One manifest read per isolate (per ASSETS binding, so tests can swap it).
   A failed read is not remembered: the next request tries again. */
const memo = new WeakMap();
export function loadCatalog(env, origin) {
  const assets = env && env.ASSETS;
  if (!assets || typeof assets.fetch !== 'function') return Promise.reject(new Error('ASSETS binding missing'));
  if (memo.has(assets)) return memo.get(assets);
  const pending = (async () => {
    const response = await assets.fetch(new URL('/assets/gallery-manifest.json', origin || SITE));
    if (!response || !response.ok) throw new Error('gallery manifest unavailable');
    return catalogFromManifest(await response.json());
  })();
  memo.set(assets, pending);
  pending.catch(() => { if (memo.get(assets) === pending) memo.delete(assets); });
  return pending;
}

/* ISO 8601 duration for schema.org (PT1M5S). */
export function isoDuration(seconds) {
  const total = Math.max(1, Math.round(seconds));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (s || (!h && !m) ? s + 'S' : '');
}

/* What a named work is, beside its name in a tab, a search result or a shared link. */
const KINDS = {
  general: 'Graphic Design', official: 'Official Design', social: 'Social Media Design', tickerlogo: 'Single-Colour Logo',
  events: 'Event Design', invoices: 'Stationery', image: 'Photograph', other: 'Graphic Design', flex: 'Banner'
};

/* Human copy shared by the page, its JSON-LD and the sitemap. */
export function describe(item) {
  const c = COLLECTIONS[item.coll];
  const title = titleOf(item);
  const relation = c.rel === 'archive' ? 'from the archive of' : 'by';
  const article = /^[aeiou]/i.test(c.noun) ? 'an' : 'a';
  const phrase = c.noun === 'photography' ? 'a photograph' : `${article} ${c.noun}`;
  const more = `${c.tab ? `See the full ${collectionLabel(item.coll)} collection` : 'See all of his work'} or start a project.`;
  const alt = `${title} — ${c.noun} ${relation} ${AUTHOR}, Kurdish graphic designer in ${PLACE}`;
  if (item.names) {
    /* The Sorani name goes with the English one: a search in either finds the page. */
    const own = item.names[0] === title ? '' : ` («${item.names[0]}»)`;
    return {
      title, alt,
      // A result shows about seventy characters: a long name keeps its words and gives up the rest.
      pageTitle: [`${title} — ${KINDS[item.coll] || c.title} ${relation} ${AUTHOR}, Erbil`, `${title} — ${AUTHOR}, Erbil`]
        .find((text) => text.length <= 70) || `${title} — ${AUTHOR}`,
      sentence: `“${title}” is ${phrase} ${relation} ${AUTHOR}, a Kurdish graphic designer based in ${PLACE} Region of Iraq.`,
      description: `${title}${own} — ${c.noun} ${relation} ${AUTHOR}, Kurdish graphic designer in ${PLACE}. ${more}`
    };
  }
  return {
    title, alt,
    pageTitle: `${title} — ${AUTHOR}, Graphic Designer in Erbil`,
    sentence: `${title} is ${phrase} ${relation} ${AUTHOR}, a Kurdish graphic designer based in ${PLACE} Region of Iraq.`,
    description: `${title}: ${c.noun} ${relation} ${AUTHOR}, Kurdish graphic designer in ${PLACE}. ${more}`
  };
}
