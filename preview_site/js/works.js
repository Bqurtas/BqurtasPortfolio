/* =========================================================
   Works — one canonical catalogue for every scene (window.__bqWorks).
   SPEC 3.8. Every work a scene shows comes from the gallery
   manifest the page already loads, and every link it makes is
   the URL the server answers with 200:

   - {coll, index} follow functions/_gallery-catalog.js exactly
     (catalogFromManifest): images then films, first path wins,
     an explicit index keeps its number, a missing one is the
     position in its folder. TickerLogo2 is /design/tickerlogo/1.
   - Byte-identical copies (same hash) resolve to one owner in
     CANONICAL_ORDER, so a scene never links a URL that 301s and
     never shows the same artwork twice.
   - Work URLs carry no language prefix (/design/<coll>/<n>);
     discipline URLs do (/<lang>/design/<tab>), like the router.
   - The manifest is shared: recent-work's catalogue promise or
     film's memoised getManifest() first, a request of our own
     only when neither exists, and never a second one while ours
     is in flight.

   Classic strict IIFE, no DOM work until a scene asks for it.
   ========================================================= */
(function worksHelper() {
  'use strict';
  if (window.__bqWorks) return;
  const doc = document;

  /* The eleven Design tabs (index.html data-filter values, minus "all"). */
  const TABS = ['logo', 'official', 'book', 'posters', 'social', 'events', 'stationery', 'image', 'video', 'other', 'certificate'];
  /* folder / English title / tab: identical to COLLECTIONS in functions/_gallery-catalog.js
     ('' = the catch-all Design collection, shown only under "All": tab 'general'). */
  const COLLECTIONS = {
    general:     { folder: 'GeneralDesign', title: 'Design',        tab: '' },
    book:        { folder: 'Book',          title: 'Book Cover',    tab: 'book' },
    official:    { folder: 'Official',      title: 'Official',      tab: 'official' },
    posters:     { folder: 'Poster',        title: 'Poster',        tab: 'posters' },
    social:      { folder: 'SocialMedia',   title: 'Social Media',  tab: 'social' },
    logo:        { folder: 'LogoDesign',    title: 'Logo',          tab: 'logo' },
    tickerlogo:  { folder: 'TickerLogo',    title: 'Ticker Logo',   tab: 'logo' },
    events:      { folder: 'EventandCon',   title: 'Event',         tab: 'events' },
    business:    { folder: 'Businesscard',  title: 'Business Card', tab: 'stationery' },
    invoices:    { folder: 'Invoice',       title: 'Invoice',       tab: 'stationery' },
    image:       { folder: 'Photos',        title: 'Photo',         tab: 'image' },
    other:       { folder: 'Other',         title: 'Other',         tab: 'other' },
    certificate: { folder: 'Certificate',   title: 'Certificate',   tab: 'certificate' },
    flex:        { folder: 'Flex',          title: 'Flex',          tab: 'other' },
    video:       { folder: 'Videos',        title: 'Video',         tab: 'video' }
  };
  /* Which copy of a duplicated image owns the page: every specific collection
     before the catch-all Design (functions/_gallery-catalog.js CANONICAL_ORDER). */
  const CANONICAL_ORDER = ['official', 'book', 'image', 'logo', 'posters', 'social', 'events',
    'business', 'invoices', 'flex', 'video', 'other', 'certificate', 'tickerlogo', 'general'];
  const RANK = new Map(CANONICAL_ORDER.map((coll, i) => [coll, i]));
  const FOLDER_TO_COLL = new Map(Object.keys(COLLECTIONS).map((coll) => [COLLECTIONS[coll].folder, coll]));
  const URL_LANGS = ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  /* The site's own tab names (index.html), used until the dictionary has them. */
  const TAB_WORDS = {
    general: 'General', logo: 'Logo', official: 'Official', book: 'Book', posters: 'Posters', social: 'Social',
    events: 'Events', stationery: 'Stationery', image: 'Image', video: 'Video', other: 'Other', certificate: 'Certificate'
  };
  /* The author's name in alt text, as the gallery writes it (gallery.js galAlt). */
  const AUTHOR = { ku: 'بەرەکات قورتاس', ar: 'بركات قرطاس' };
  const EASTERN = '٠١٢٣٤٥٦٧٨٩';
  /* Gallery thumbnails are 320 px wide; the /media original is the sharper source. */
  const THUMB_W = 320;

  const FILE = /^[^\\/]+\.(webp|png|jpe?g|avif|gif|mp4|webm|mov)$/i;
  const VIDEO = /\.(mp4|webm|mov)$/i;
  const HASH = /^[0-9a-f]{16}$/;
  const DATE = /^\d{4}-\d{2}-\d{2}T[\d:]+(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  const enc = encodeURIComponent;
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ---- language ---------------------------------------------------- */
  /* Words follow the painted language; links follow the language the
     visitor asked for (main.js syncRouteHrefs does the same). */
  const textLang = () => (doc.documentElement && doc.documentElement.dataset.lang) || 'en';
  const urlLang = () => window.__bqDesiredLang || textLang();
  const digits = (text, lang) => (lang === 'ku' || lang === 'ar')
    ? String(text).replace(/[0-9]/g, (d) => EASTERN[d]) : String(text);
  const dict = () => window.BQ_DICT || {};

  /* ---- catalogue --------------------------------------------------- */
  let works = [];            // canonical works, newest first
  const byKey = new Map();   // 'coll/index' -> owner Work (duplicates map to their owner)
  let tally = null;
  let loaded = false;
  let pending = null;

  function titleOf(work) {
    const lang = textLang();
    const local = window.GAL_I18N && window.GAL_I18N[lang] && window.GAL_I18N[lang][work.coll];
    const prefix = (local && local.title) || COLLECTIONS[work.coll].title;
    return prefix + ' ' + digits(pad2(work.index), lang);
  }

  function makeWork(item) {
    const c = COLLECTIONS[item.coll];
    const work = {
      coll: item.coll,
      index: item.index,
      key: item.coll + '/' + item.index,
      tab: c.tab || 'general',
      folder: item.folder,
      file: item.file,
      w: item.w,
      h: item.h,
      type: VIDEO.test(item.file) ? 'video' : 'image',
      en: c.title + ' ' + pad2(item.index)
    };
    /* The title is read in the current language every time. */
    Object.defineProperty(work, 'title', { enumerable: true, get: () => titleOf(work) });
    return Object.freeze(work);
  }

  /* Mirror of catalogFromManifest: same validation, same index rule, same owners. */
  function build(manifest) {
    const byColl = {}, used = {};
    for (const coll of Object.keys(COLLECTIONS)) { byColl[coll] = []; used[coll] = new Set(); }
    const seenPath = new Set();
    for (const record of manifest.images.concat(manifest.videos)) {
      if (!record || typeof record.path !== 'string' || seenPath.has(record.path)
        || !Number.isFinite(record.width) || record.width <= 0
        || !Number.isFinite(record.height) || record.height <= 0) continue;
      const slash = record.path.indexOf('/');
      if (slash < 0 || record.path.indexOf('/', slash + 1) >= 0) continue;
      const folder = record.path.slice(0, slash);
      const file = record.path.slice(slash + 1);
      const coll = FOLDER_TO_COLL.get(folder);
      if (!coll || !FILE.test(file)) continue;
      const list = byColl[coll];
      const index = record.index === undefined ? list.length + 1 : record.index;
      if (!Number.isSafeInteger(index) || index < 1 || used[coll].has(index)) continue;
      used[coll].add(index);
      seenPath.add(record.path);
      list.push({
        coll, index, folder, file, w: record.width, h: record.height,
        hash: typeof record.hash === 'string' && HASH.test(record.hash) ? record.hash : '',
        time: typeof record.date === 'string' && DATE.test(record.date) ? Date.parse(record.date) : NaN,
        owner: null, work: null
      });
    }
    const firstByHash = new Map();
    for (const coll of CANONICAL_ORDER) {
      for (const item of byColl[coll]) {
        if (!item.hash) continue;
        const first = firstByHash.get(item.hash);
        if (first) item.owner = first;
        else firstByHash.set(item.hash, item);
      }
    }
    const owners = [];
    byKey.clear();
    for (const coll of Object.keys(COLLECTIONS)) {
      for (const item of byColl[coll]) {
        if (item.owner) continue;
        item.work = makeWork(item);
        owners.push(item);
        byKey.set(item.work.key, item.work);
      }
    }
    for (const coll of Object.keys(COLLECTIONS)) {
      for (const item of byColl[coll]) {
        if (item.owner) byKey.set(coll + '/' + item.index, item.owner.work);
      }
    }
    /* Newest first. Most of the archive shares one import date, so ties fall
       back to the work's number, then to the canonical collection order: a
       slice of any length mixes the disciplines instead of opening on one. */
    const time = (item) => (Number.isFinite(item.time) ? item.time : -Infinity);
    owners.sort((a, b) => (time(b) - time(a)) || (a.index - b.index) || (RANK.get(a.coll) - RANK.get(b.coll)));
    works = owners.map((item) => item.work);
    tally = { all: 0, general: 0 };
    for (const tab of TABS) tally[tab] = 0;
    for (const work of works) { tally[work.tab] += 1; tally.all += 1; }
    loaded = works.length > 0;
    if (loaded) relabel();
  }

  /* ---- the shared manifest ----------------------------------------- */
  const usable = (manifest) => !!manifest && Array.isArray(manifest.images) && Array.isArray(manifest.videos)
    && manifest.images.length + manifest.videos.length > 0;
  /* Deferred and module scripts have run by DOMContentLoaded, so the shared
     promises below exist by then whenever the page has them. */
  const domReady = () => (doc.readyState === 'loading'
    ? new Promise((resolve) => doc.addEventListener('DOMContentLoaded', resolve, { once: true }))
    : Promise.resolve());
  const manifestURL = () => {
    const chart = doc.getElementById && doc.getElementById('archiveChart');
    return (chart && chart.dataset && chart.dataset.filmManifest) || 'assets/gallery-manifest.json';
  };

  async function acquire() {
    await domReady();
    const shared = window.__bqRecentCatalogue;
    if (shared && typeof shared.then === 'function') {
      try {
        const result = await shared;
        if (usable(result && result.manifest)) return result.manifest;
      } catch (error) { /* fall through to the next source */ }
    }
    const film = window.__bqFilm;
    if (film && typeof film.getManifest === 'function') {
      try {
        const manifest = await film.getManifest();
        if (usable(manifest)) return manifest;
      } catch (error) { /* fall through to our own request */ }
    }
    const response = await fetch(manifestURL(), { credentials: 'same-origin' });
    if (!response.ok) throw new Error('gallery manifest unavailable');
    const manifest = await response.json();
    if (!usable(manifest)) throw new Error('invalid gallery manifest');
    return manifest;
  }

  /* Resolves with the helper once the catalogue is in (empty if every source
     failed, in which case the next call tries again). Never rejects. */
  function ready() {
    if (loaded) return Promise.resolve(api);
    if (!pending) {
      pending = acquire().then(build, () => {}).then(() => {
        if (!loaded) pending = null;
        return api;
      });
    }
    return pending;
  }

  /* ---- lookups ----------------------------------------------------- */
  /* A Work, {coll, index}, 'coll/index' or '/design/coll/index' -> its owner Work. */
  const KEY = /^\/?(?:design\/)?([a-z]+)\/(\d+)\/?$/;
  function resolve(x) {
    if (!x || !byKey.size) return null;
    if (typeof x === 'string') {
      const m = KEY.exec(x.trim());
      return m ? byKey.get(m[1] + '/' + Number(m[2])) || null : null;
    }
    if (typeof x === 'object') return byKey.get(x.coll + '/' + Number(x.index)) || null;
    return null;
  }

  const all = () => works.slice();
  function normTab(tab) {
    let t = String(tab || '').toLowerCase();
    if (!TABS.includes(t) && COLLECTIONS[t]) t = COLLECTIONS[t].tab || 'general';
    return TABS.includes(t) ? t : 'general';
  }
  function byTab(tab) {
    const t = String(tab || '').toLowerCase();
    if (t === 'all') return all();
    const want = normTab(t);
    if (want === 'general' && t !== 'general' && !COLLECTIONS[t]) return [];
    return works.filter((work) => work.tab === want);
  }
  function pick(list) {
    const out = [], seen = new Set();
    for (const x of Array.isArray(list) ? list : []) {
      const work = resolve(x);
      if (work && !seen.has(work)) { seen.add(work); out.push(work); }
    }
    return out;
  }
  function counts() {
    const out = { all: 0, general: 0 };
    for (const tab of TABS) out[tab] = 0;
    return tally ? Object.assign(out, tally) : out;
  }

  /* ---- links and files --------------------------------------------- */
  function link(x) {
    const work = resolve(x);
    if (work) return '/design/' + work.coll + '/' + work.index;
    const n = x && typeof x === 'object' ? Number(x.index) : NaN;
    return x && COLLECTIONS[x.coll] && Number.isSafeInteger(n) && n > 0 ? '/design/' + x.coll + '/' + n : '/design';
  }
  function tabHref(tab) {
    const t = normTab(tab);
    const lang = urlLang();
    return (URL_LANGS.includes(lang) ? '/' + lang : '') + '/design' + (t === 'general' ? '' : '/' + t);
  }
  function thumb(x) {
    const work = resolve(x);
    if (!work) return '';
    return 'assets/thumbs/' + work.folder + '/' + enc(work.type === 'video' ? work.file.replace(VIDEO, '.jpg') : work.file);
  }
  function full(x) {
    const work = resolve(x);
    return work ? '/media/' + work.folder + '/' + enc(work.file) : '';
  }
  function size(x) {
    const work = resolve(x);
    return work ? { w: work.w, h: work.h } : { w: 0, h: 0 };
  }
  function title(x) {
    const work = resolve(x);
    return work ? titleOf(work) : '';
  }
  function alt(x) {
    const work = resolve(x);
    return work ? titleOf(work) + ' — ' + (AUTHOR[textLang()] || 'Barakat Qurtas') : '';
  }
  function label(tab) {
    const t = String(tab || '').toLowerCase() === 'all' ? 'general' : normTab(tab);
    return dict()['tab.' + (t === 'general' ? 'all' : t)] || TAB_WORDS[t];
  }
  const viewLabel = (work) => (dict()['a11y.view'] || 'View') + ' ' + titleOf(work);

  /* ---- elements ---------------------------------------------------- */
  const imageWork = new WeakMap();
  /* A thumbnail that fails falls back once to its original. */
  function onImageError(event) {
    const el = event.currentTarget;
    el.removeEventListener('error', onImageError);
    const work = imageWork.get(el);
    if (!work || work.type !== 'image') return;
    el.removeAttribute('srcset');
    el.removeAttribute('sizes');
    el.src = full(work);
  }
  /* opts { sizes, eager, decorative }. Without sizes the thumbnail stays the
     choice up to 160 css px (where the browser supports sizes="auto" it
     measures the image itself); pass the scene's real sizes to let the
     sharper /media original in. */
  function img(x, opts) {
    const o = opts || {};
    const work = resolve(x);
    const el = doc.createElement('img');
    el.decoding = 'async';
    el.loading = o.eager ? 'eager' : 'lazy';
    if (!work) { el.alt = ''; return el; }
    el.width = work.w;
    el.height = work.h;
    if (o.decorative) {
      el.alt = '';
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.alt = alt(work);
      el.setAttribute('data-work', work.key);
    }
    const small = thumb(work);
    if (work.type === 'image' && work.w > THUMB_W) {
      el.sizes = o.sizes || (o.eager ? '160px' : 'auto, 160px');
      el.srcset = small + ' ' + THUMB_W + 'w, ' + full(work) + ' ' + work.w + 'w';
    }
    imageWork.set(el, work);
    el.addEventListener('error', onImageError);
    el.src = small;
    return el;
  }

  /* A scene's pool as lightbox items ({ full, type, title }). The title is read
     when the lightbox paints, so a language switch reaches an open preview. */
  function lightboxItem(work) {
    const item = { full: full(work), type: work.type };
    Object.defineProperty(item, 'title', { enumerable: true, get: () => titleOf(work) });
    return item;
  }
  function lightboxPool(work, pool, i) {
    const list = Array.isArray(pool) && pool.length ? pool : [work];
    const owners = [];
    let at = -1;
    list.forEach((x, n) => {
      const owner = resolve(x);
      if (!owner) return;
      if (n === i && owner === work) at = owners.length;
      owners.push(owner);
    });
    if (at < 0) at = owners.indexOf(work);
    if (at < 0) { owners.length = 0; owners.push(work); at = 0; }
    return { items: owners.map(lightboxItem), at };
  }

  const anchors = new WeakMap();
  /* A plain primary click opens the work in the site's lightbox; a modified
     click, a middle click, a page without the lightbox or a visit without
     JavaScript follows the real link to the work's own page. */
  function onAnchorClick(event) {
    const data = anchors.get(event.currentTarget);
    if (!data || event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    let open = window.__bqOpenLightboxPool;
    if (typeof open !== 'function' && typeof window.__bqInitLightbox === 'function') {
      try { window.__bqInitLightbox(); } catch (error) { /* the link still works */ }
      open = window.__bqOpenLightboxPool;
    }
    if (typeof open !== 'function') return;
    const { items, at } = lightboxPool(data.work, data.pool, data.i);
    if (!items.length) return;
    event.preventDefault();
    open(items, at);
  }
  function anchor(x, pool, i, child) {
    const work = resolve(x);
    const a = doc.createElement('a');
    a.setAttribute('href', link(work || x));
    const decorative = !!(child && child.getAttribute && child.getAttribute('aria-hidden') === 'true');
    if (decorative) {
      a.setAttribute('aria-hidden', 'true');
      a.setAttribute('tabindex', '-1');
    } else if (work) {
      a.setAttribute('data-work', work.key);
      a.setAttribute('aria-label', viewLabel(work));
    }
    if (child) a.appendChild(child);
    if (work) {
      anchors.set(a, { work, pool, i: Number.isInteger(i) ? i : -1 });
      a.addEventListener('click', onAnchorClick);
    }
    return a;
  }
  /* A discipline link. The router (F1a) opens the Design Room on that filter and
     lands on the gallery card; without it the URL itself opens the same view. */
  function tabLink(tab, child) {
    const t = normTab(tab);
    const a = doc.createElement('a');
    a.setAttribute('href', tabHref(t));
    a.setAttribute('data-route', 'portfolio');
    a.setAttribute('data-route-tab', t === 'general' ? 'all' : t);
    if (child) a.appendChild(child);
    return a;
  }

  /* ---- language switch: alt text, link names and discipline URLs ---- */
  function relabel() {
    if (!doc.querySelectorAll) return;
    if (byKey.size) {
      doc.querySelectorAll('[data-work]').forEach((el) => {
        const work = byKey.get(el.getAttribute('data-work'));
        if (!work) return;
        if (el.tagName === 'IMG') {
          const next = alt(work);
          if (el.alt !== next) el.alt = next;
        } else if (el.tagName === 'A') {
          const next = viewLabel(work);
          if (el.getAttribute('aria-label') !== next) el.setAttribute('aria-label', next);
        }
      });
    }
    doc.querySelectorAll('a[data-route="portfolio"][data-route-tab]').forEach((a) => {
      const next = tabHref(a.getAttribute('data-route-tab'));
      if (a.getAttribute('href') !== next) a.setAttribute('href', next);
    });
  }
  if (doc.addEventListener) doc.addEventListener('bq:language', relabel);

  const api = Object.freeze({
    version: 1,
    ready,
    all,
    byTab,
    pick,
    counts,
    link,
    tabHref,
    thumb,
    full,
    size,
    alt,
    img,
    anchor,
    tabLink,
    /* additions: the owner Work of a reference, its localized title, a tab's name */
    get: resolve,
    title,
    label
  });
  window.__bqWorks = api;
})();
