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

  /* A work's own name, once its designer has confirmed it: [Sorani, English] in the manifest
     record (functions/_gallery-catalog.js namesOf). */
  const namesOf = (record) => (Array.isArray(record.name) && record.name.length === 2
    && record.name.every((part) => typeof part === 'string' && part.trim()) ? record.name : null);

  function titleOf(work) {
    const lang = textLang();
    if (work.name) return work.name[lang === 'ku' || lang === 'ar' ? 0 : 1];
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
      cover: item.cover,
      name: item.name,
      en: item.name ? item.name[1] : c.title + ' ' + pad2(item.index)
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
        coll, index, folder, file, w: record.width, h: record.height, name: namesOf(record),
        cover: VIDEO.test(file) && record.poster === '/assets/thumbs/' + record.path.replace(VIDEO, '.cover.jpg'),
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
    if (loaded) {
      /* the cards' book covers are dealt before any scene adopts its links */
      try { dealMarkup(); } catch (error) { /* a card not dealt keeps its markup */ }
      relabel();
    }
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
    return 'assets/thumbs/' + work.folder + '/' + enc(work.type === 'video' ? work.file.replace(VIDEO, work.cover ? '.cover.jpg' : '.jpg') : work.file);
  }
  function full(x) {
    const work = resolve(x);
    return work ? '/media/' + work.folder + '/' + enc(work.file) : '';
  }
  function size(x) {
    const work = resolve(x);
    return work ? { w: work.w, h: work.h } : { w: 0, h: 0 };
  }
  /* With the element it is printed in: a work's own name is English everywhere but on the Sorani and
     Arabic pages, and says so there, or Turkish capitals misspell it (TAİRO TRAVEL). */
  function title(x, el) {
    const work = resolve(x);
    if (el) {
      if (work && work.name && !['ku', 'ar'].includes(textLang())) el.setAttribute('lang', 'en');
      else el.removeAttribute('lang');
    }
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
    const item = { full: full(work), type: work.type, named: !!work.name };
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

  /* ---- book covers: a new hand on every visit ------------------------ */
  /* The owner (2026-11-29): different book covers in every card, and a different set on
     every visit, dealt from the whole shelf. One shuffle of BOOK_DECK per page; every card
     marked data-deal="book" draws its own covers from it, the next ones its room does not
     show yet, so no cover stands in two cards of one room (the home, or the Design Room).
     The draw carries on from room to room, so the Design Room opens mostly on covers the
     home did not show. A dealt card's markup turns as the catalogue arrives, before any
     scene adopts its links: each a[data-work^="book/"] in it, and each book of a list
     attribute (BOOK_LISTS), becomes its own cover in place. A scene that keeps its covers
     in a list of its own asks deal(card, list). A card may name the covers it draws from
     (data-deal-from="book/n …", all in the deck; it is dealt first). A card without
     data-deal keeps its covers, and they leave its room's deck (the home's #pages is dealt
     too since 2026-11-30: its spreads are new on every visit). Without JavaScript, or
     without the catalogue, every card keeps its markup.
     BOOK_DECK: every cover on the standard 320 x 500 mock-up (the cover at 9..308 x 7..455,
     the one file every card's crop is cut for: BookCover1/3/5/7 are 320 x 478, 94-99 sit a
     few pixels off), less 8 and 9 (the Barzan region, the Barzanis), 11 (a fighter raising
     a flag), 60 (the hammer and sickle), 27 (the same portrait and title as 83) and 92-93
     (exam guides; 93 prints a phone number). */
  const BOOK_DECK = '2 4 6 10 12-26 28-59 61-91';
  const BOOK_LISTS = ['data-sl-covers'];
  let deck = null;            // this visit's order of the deck
  let cursor = 0;             // where the next draw starts in it, across the rooms
  let marked = false;         // the dealt cards' markup has turned
  const hands = new Map();    // card -> its covers, the same for the whole visit
  const shownIn = new Map();  // room -> every cover its cards show

  const isBook = (work) => !!work && work.coll === 'book';
  const closest = (el, selector) => (el && typeof el.closest === 'function' ? el.closest(selector) : null);
  const words = (value) => String(value || '').trim().split(/\s+/).filter(Boolean);
  const choice = (card) => (card && typeof card.getAttribute === 'function' ? card.getAttribute('data-deal-from') || '' : '');

  /* ---- what this device has already been shown -----------------------
     The owner (2026-11-29): on every visit new works, and none shown again until the
     pool is used up; then a new round. One small record per pool in localStorage (a
     private window or blocked storage simply shows a fresh shuffle every time). */
  const SEEN_STORE = 'bq_seen_v1';
  let seenMemo = null;
  function seenAll() {
    if (seenMemo) return seenMemo;
    seenMemo = {};
    try {
      const value = JSON.parse(window.localStorage.getItem(SEEN_STORE) || '{}');
      if (value && typeof value === 'object') seenMemo = value;
    } catch (error) { /* no storage: every visit is a first visit */ }
    return seenMemo;
  }
  function seenSet(pool) {
    const list = seenAll()[pool];
    return new Set(Array.isArray(list) ? list : []);
  }
  function remember(pool, list, reset) {
    const store = seenAll();
    const prev = !reset && Array.isArray(store[pool]) ? store[pool] : [];
    const next = prev.slice();
    (list || []).forEach((work) => { if (work && work.key && next.indexOf(work.key) < 0) next.push(work.key); });
    store[pool] = next.slice(-800);
    try { window.localStorage.setItem(SEEN_STORE, JSON.stringify(store)); } catch (error) { /* storage full or blocked */ }
  }
  function shuffleList(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }
  /* n works from a pool (refs or Works) for one place on the page: those this device has
     not been shown yet come first; once all are shown a new round begins. The same
     answer for the whole visit. */
  const freshHands = new Map();
  function fresh(pool, list, n) {
    const count = Math.max(0, Number(n) || 0);
    if (freshHands.has(pool)) return freshHands.get(pool).slice(0, count);
    const items = [];
    (Array.isArray(list) ? list : []).forEach((x) => {
      const work = resolve(x);
      if (work && items.indexOf(work) < 0) items.push(work);
    });
    const seen = seenSet(pool);
    let hand = shuffleList(items.filter((work) => !seen.has(work.key))).slice(0, count);
    let reset = false;
    if (hand.length < count) {
      reset = true;
      hand = hand.concat(shuffleList(items.filter((work) => hand.indexOf(work) < 0)).slice(0, count - hand.length));
    }
    remember(pool, hand, reset);
    freshHands.set(pool, hand);
    return hand.slice(0, count);
  }

  /* ---- the works the home may show, discipline by discipline ----------
     Every work of these tabs, looked at one by one on 2026-11-29, less any official or
     political piece: the home never features the Presidency, the government, a party or
     an election (owner, 2026-11-28): no portrait of the President, no Presidency, Region
     or party mark, no flag or martyrs' memorial, no state visit or meeting. Left out:
     posters  5 and 13 (Kurdistan conferences under the flag), 12 and 18 (party
              anniversaries), 16 (the referendum), 17 (a workshop with officials' portraits);
     social   10 (Kurdistan's "golden decade"), 19 (the President's portrait);
     logo     1 (the owner's own signature), 2 (constitutional governance), 4 (the youth
              council in the flag's colours), 28 (the Kurdish question conference), and the
              grey ticker copies (tickerlogo 1-8);
     events   all but 4, 7 and 12: the Munich Security Conference and Presidency banners,
              party emblems, the Barzani and Anfal remembrances, the Peshmerga, the Kurdish
              question conferences (3, 6), a book printed by the President (8) and a party
              office's book talk (14);
     image    the memorial and its flags (8, 11, 19, 22), the President (32), state
              meetings, visits, galas and press (30, 45-54, 58-65, 67-75, 77-93),
              conference portraits (96, 98-102), historical portraits and archives (127, 136,
              137, 143, 144, 146), and two frames that read as black (106, 110);
     video    all but 6, 8, 23 and 30: Presidency and government films, the President (17
              too, seen from behind), flags, election films (7, 14, 27), political books (18,
              20), and an empty frame (12).
     Book covers come from BOOK_DECK (deal). A tab with no list here gives nothing. */
  const SAFE = {
    posters: '1-4 6-11 14',
    social: '1-9 11-18',
    logo: '3 5-27 29',
    events: '4 7 12',
    image: '1-7 9 10 12-18 20 21 23-29 31 33-44 55-57 66 76 94 95 97 103-105 107-109 111-126 128-135 138-142 145 147',
    video: '6 8 23 30'
  };
  /* a discipline's works the home may show, as owner works of that tab, in their order */
  function pool(tab) {
    const t = String(tab || '').toLowerCase();
    const out = [];
    words(SAFE[t]).forEach((part) => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!m) return;
      for (let n = Number(m[1]), last = Number(m[2] || m[1]); n <= last; n += 1) {
        const work = byKey.get(t + '/' + n);
        if (work && work.tab === t && work.w > 0 && work.h > 0 && out.indexOf(work) < 0) out.push(work);
      }
    });
    return out;
  }

  function shuffled() {
    if (deck) return deck;
    deck = [];
    words(BOOK_DECK).forEach((part) => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!m) return;
      for (let n = Number(m[1]), last = Number(m[2] || m[1]); n <= last; n += 1) {
        const work = byKey.get('book/' + n);
        if (isBook(work) && work.type === 'image' && deck.indexOf(work) < 0) deck.push(work);
      }
    });
    /* covers this device has not been shown yet come first; a used-up deck starts again */
    let seen = seenSet('books');
    if (deck.length && deck.every((work) => seen.has(work.key))) {
      seen = new Set();
      remember('books', [], true);
    }
    deck = shuffleList(deck.filter((work) => !seen.has(work.key)))
      .concat(shuffleList(deck.filter((work) => seen.has(work.key))));
    return deck;
  }

  /* every cover a room's cards show; from the start, those its kept cards name */
  function shown(room) {
    let seen = shownIn.get(room);
    if (seen) return seen;
    seen = new Set();
    shownIn.set(room, seen);
    if (room && typeof room.querySelectorAll === 'function') {
      room.querySelectorAll('[data-scene]:not([data-deal]) [data-work^="book/"]').forEach((el) => {
        const work = resolve(el.getAttribute('data-work'));
        if (isBook(work)) seen.add(work);
      });
    }
    return seen;
  }

  /* n covers for a card: those it holds, then the next ones in the deck (of its own choice,
     if it names one) its room does not show yet; only once the room shows them all does a
     cover come round again, and never twice in one card */
  function draw(card, n) {
    let hand = hands.get(card);
    if (!hand) {
      hand = [];
      hands.set(card, hand);
    }
    const order = shuffled();
    if (hand.length >= n || !order.length) return hand.slice(0, n);
    const seen = shown(closest(card, '.room') || card);
    const only = new Set(words(choice(card)).map((ref) => resolve(ref)).filter(isBook));
    const start = cursor;
    for (let pass = 0; pass < 2 && hand.length < n; pass += 1) {
      for (let k = 0; k < order.length && hand.length < n; k += 1) {
        const at = (start + k) % order.length;
        const work = order[at];
        if ((only.size && !only.has(work)) || hand.indexOf(work) >= 0 || (pass === 0 && seen.has(work))) continue;
        hand.push(work);
        seen.add(work);
        cursor = (at + 1) % order.length;
      }
    }
    remember('books', hand);
    return hand.slice(0, n);
  }

  /* a link turned to another cover: its URL, its ref, its picture and the picture's name
     (every cover in the deck is a 617 x 964 file with a 320 x 500 thumbnail: width and
     height stay as written) */
  function turn(a, work) {
    a.setAttribute('href', link(work));
    a.setAttribute('data-work', work.key);
    const img = typeof a.querySelector === 'function' ? a.querySelector('img') : null;
    if (!img) return;
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
    img.setAttribute('src', thumb(work));
    if (img.getAttribute('data-work') !== null) img.setAttribute('data-work', work.key);
    if (img.getAttribute('alt')) img.setAttribute('alt', alt(work));
  }

  /* the dealt cards' markup, once, as the catalogue arrives (in build, before relabel) */
  function dealMarkup() {
    if (marked || typeof doc.querySelectorAll !== 'function') return;
    marked = true;
    const cards = Array.prototype.slice.call(doc.querySelectorAll('[data-scene][data-deal="book"]'));
    cards.sort((a, b) => (choice(b) ? 1 : 0) - (choice(a) ? 1 : 0));
    cards.forEach((card) => {
      if (typeof card.querySelectorAll !== 'function') return;
      const links = Array.prototype.filter.call(card.querySelectorAll('a[data-work^="book/"]'),
        (a) => isBook(resolve(a.getAttribute('data-work'))));
      const lists = [];
      BOOK_LISTS.forEach((name) => {
        card.querySelectorAll('[' + name + ']').forEach((el) => lists.push({ el, name, refs: words(el.getAttribute(name)) }));
      });
      const want = lists.reduce((sum, l) => sum + l.refs.filter((ref) => isBook(resolve(ref))).length, links.length);
      const hand = draw(card, want);
      let k = 0;
      links.forEach((a) => {
        if (hand[k]) turn(a, hand[k]);
        k += 1;
      });
      lists.forEach((l) => {
        l.el.setAttribute(l.name, l.refs.map((ref) => {
          if (!isBook(resolve(ref))) return ref;
          const work = hand[k];
          k += 1;
          return work ? work.key : ref;
        }).join(' '));
      });
    });
  }

  /* A scene's own list (refs or Works): in a dealt card each book becomes the card's next
     cover for this visit; anything else, and the whole list of a card that keeps its
     covers, stays as it is. */
  function deal(el, list) {
    const items = Array.isArray(list) ? list.slice() : [];
    const card = closest(el, '[data-scene]');
    if (!loaded || !card || card.getAttribute('data-deal') !== 'book') return items;
    const at = [];
    items.forEach((x, i) => { if (isBook(resolve(x))) at.push(i); });
    const hand = draw(card, at.length);
    at.forEach((i, k) => { if (hand[k]) items[i] = hand[k]; });
    return items;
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
    label,
    /* a dealt card's own list: its book entries become the card's covers for this visit */
    deal,
    /* n works from a pool, none this device has seen until the pool is used up */
    fresh,
    /* a discipline's works the home may show (no official or political piece) */
    pool
  });
  window.__bqWorks = api;
})();
