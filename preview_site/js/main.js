/* =========================================================
   Barakat Qurtas — main.js (v3)
   ========================================================= */

/* Page guard — right-click, dragging artwork out, and the DevTools /
   view-source / save-page shortcuts stay closed on the site. Source and
   rationale: functions/_page-guard.js (keep this copy verbatim). */
(() => {
  if (window.__bqPageGuard) return;
  window.__bqPageGuard = true;
  const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
  const MEDIA = 'img, video, picture';
  const DEVTOOLS = ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyE'];
  const nav = window.navigator || {};
  const mac = /Mac|iPhone|iPad|iPod/.test(nav.platform || nav.userAgent || '');
  const touch = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
  const within = (event, selector) => event.target && event.target.closest ? event.target.closest(selector) : null;
  document.addEventListener('contextmenu', (event) => {
    const field = within(event, FIELD);
    if (field && (event.pointerType === 'touch' || touch.matches || field.closest('#dash'))) return;
    event.preventDefault();
  }, true);
  // A card drags as its link, and that drag carries the image inside it.
  document.addEventListener('dragstart', (event) => {
    const target = event.target;
    if (within(event, MEDIA) || (target && target.querySelector && target.querySelector(MEDIA))) event.preventDefault();
  }, true);
  window.addEventListener('keydown', (event) => {
    const code = event.code || '';
    // Cmd on a Mac, Ctrl elsewhere. Alt stays out of the Ctrl rules: AltGr
    // arrives as Ctrl+Alt and types letters on many layouts.
    const command = mac ? event.metaKey : event.ctrlKey;
    if (code === 'F12' || event.key === 'F12'
      || (command && event.shiftKey && !event.altKey && DEVTOOLS.includes(code))
      || (mac && event.metaKey && event.altKey && (DEVTOOLS.includes(code) || code === 'KeyU'))
      || (command && !event.shiftKey && !event.altKey && (code === 'KeyU' || code === 'KeyS'))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
})();

/* ---------- CSP-safe inline styling ----------
   The CSP has no 'unsafe-inline' in style-src, so HTML `style="…"` attributes
   are not used anywhere. Elements that need per-element styling carry a
   `data-css="prop:val;prop2:val2"` attribute instead, applied here via the
   CSSOM (element.style.setProperty) — which CSP does NOT gate. Runs once for the
   parsed DOM and watches for dynamically-rendered nodes (dashboard charts, work
   cards, brand board, blog reader). */
(function () {
  const applyCss = (el) => {
    const spec = el.getAttribute('data-css');
    if (!spec) return;
    spec.split(';').forEach((decl) => {
      const i = decl.indexOf(':');
      if (i < 0) return;
      const prop = decl.slice(0, i).trim();
      const val = decl.slice(i + 1).trim();
      if (prop) { try { el.style.setProperty(prop, val); } catch (e) {} }
    });
  };
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node.hasAttribute('data-css')) applyCss(node);
    if (node.querySelectorAll) node.querySelectorAll('[data-css]').forEach(applyCss);
  };
  scan(document.documentElement);
  try {
    new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach(scan));
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();

/* Safari counts a card's zoom twice in container units; the stylesheets correct every one of
   them while <html> says so (scripts/css-container-units.mjs). Measured, not guessed from the
   browser's name, so a Safari that has learned better is left alone; Chromium (the only engine
   with userAgentData: Chrome on an iPhone is Safari underneath) counts the zoom once and is
   spared the reading. Read once this file has set the page up, before any paper is fitted,
   like the window's own size below. */
(function containerUnitsUnderZoom() {
  if (navigator.userAgentData) return;
  queueMicrotask(() => {
    const box = document.createElement('span'), inner = document.createElement('i');
    box.className = 'bq-viewport-measure';   // the opening hides everything else in the body
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;inset:0 auto auto 0;width:10px;height:1px;visibility:hidden;pointer-events:none;zoom:2;container-type:inline-size;';
    inner.style.cssText = 'display:block;width:100cqw;';
    box.appendChild(inner);
    (document.body || document.documentElement).appendChild(box);
    const twice = inner.getBoundingClientRect().width > box.getBoundingClientRect().width * 1.5;
    box.remove();
    document.documentElement.toggleAttribute('data-cq-twice', twice);
  });
})();

/* Width and height are independent: a wide, shallow window needs the same
   proportional reduction as a narrow one. Keep the value numeric for CSS and
   the gallery's physical-pixel scroll mapper. No work runs on scroll. */
/* While two fingers zoom the page in, Safari's innerWidth shrinks with them; the window itself
   has not changed. Chrome's stays as it is. */
window.__bqPageWidth = () => ((window.visualViewport?.scale || 1) > 1.001
  ? Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  : window.innerWidth || 0);

(function viewportContentScale() {
  /* svh follows window resizing and orientation, while staying fixed as a
     phone's address bar opens/closes. Using innerHeight alone would resize
     the entire reel in the middle of a native swipe. The hidden probe lives
     outside the transformed page stage and never participates in flow. */
  const probe = document.createElement('span');
  probe.className = 'bq-viewport-measure';
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;inset:0 auto auto 0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none;contain:strict;';
  (document.body || document.documentElement).appendChild(probe);
  let writtenScale = 1, writtenFloat = 1;
  const hundredths = value => Math.round(value * 100) / 100;
  const update = () => {
    const probed = probe.getBoundingClientRect().height || window.innerHeight || 720;
    const height = window.__bqScreenHeight?.(probed) ?? probed;
    /* Short windows (a phone on its side, a laptop with a small browser) draw
       the menu bar and the gallery smaller, but never under the rooms' reading
       floor (.82): below it their labels fell to 5-7 px. */
    const scale = Math.min(1, Math.max(.82, height / 720));
    /* Above a 1440x900 window the sheets' content grows with it instead of
       sitting small in a large card. The smaller side decides, so a very wide
       or very tall window keeps the composition's proportions. Sizes are read
       before browser zoom, or growth would cancel a visitor's Cmd/Ctrl +.
       Browser zoom shows as outer/inner width; a side panel, vertical tabs or
       a device preview widen that ratio too, but then the outer height no
       longer matches the zoomed inner height plus a toolbar, so it is not
       taken for zoom. */
    const inner = window.__bqPageWidth?.() ?? window.innerWidth;
    const zoomRatio = inner > 0 && window.outerWidth > 0 ? window.outerWidth / inner : 1;
    const toolbar = (window.outerHeight || 0) - height * zoomRatio;
    const browserZoom = window.outerHeight > 0 && toolbar >= -2 && toolbar <= 220 ? zoomRatio : 1;
    const wide = (inner || 1440) * browserZoom, tall = height * browserZoom;
    /* An upright tablet uses the phone composition (up to 820px wide) on a
       sheet far taller and wider than a phone's. Left at phone size, every
       sheet was a small block lost in an empty page. There the content grows
       toward the sheet the same way, measured against the phone window the
       composition was drawn for, and never past what both sides allow. */
    /* A wider upright window (iPad Pro, a monitor turned on its side) keeps the
       desktop composition, which is drawn for a window wider than it is tall, so
       the same emptiness opened below it. Its ceiling rises with the spare
       height, and past the size of a full upright screen (1080x1620) with the
       window itself; the fitter still stops at whatever really fits, in both
       directions. From a square window on it starts at 1, so nothing jumps while
       a window is being resized. */
    const upright = (inner || 1440) <= 820
      ? Math.min(1.6, wide / 430, tall / 780)
      : Math.min(1.5, tall / (wide * .9)) * Math.max(1, Math.min(wide / 1080, tall / 1620));
    const grow = hundredths(Math.min(5, Math.max(1, upright, Math.min(wide / 1440, tall / 900))));
    /* The menu bar grows with the cards, a little less than they do, so it stays
       a bar and never a banner: step for step up to 1.3, then four fifths of the
       way (a 4K screen), and a touch on an upright tablet, whose cards grow too. */
    const barGrow = (inner || 0) >= 1025
      ? (grow <= 1.3 ? grow : Math.max(1.3, 1 + (grow - 1) * .8))
      : 1 + Math.min(.25, (grow - 1) * .4);
    const dockGrow = hundredths(Math.max(1, Math.min(barGrow, (inner || 1440) / 620, height / 480)));
    /* What floats over the papers (the menu's list, the article reader, the
       picture viewer, the notices) has no fitter of its own, so its growth also
       stops at what the window can hold: a visitor's Cmd/Ctrl + never pushes it
       past the screen. */
    const floatGrow = hundredths(Math.max(1, Math.min(grow, (inner || 1440) / 1250, height / 620)));
    if (window.__bqViewportScale === scale && (window.__bqViewportGrow || 1) === grow
      && (window.__bqDockGrow || 1) === dockGrow && writtenFloat === floatGrow) return;
    window.__bqViewportGrow = grow;
    window.__bqViewportScale = scale;
    if ((window.__bqDockGrow || 1) !== dockGrow) {
      window.__bqDockGrow = dockGrow;
      document.documentElement.style.setProperty('--bq-dock-grow', String(dockGrow));
    }
    if (writtenFloat !== floatGrow) {
      writtenFloat = floatGrow;
      document.documentElement.style.setProperty('--bq-grow', String(floatGrow));
    }
    /* Like the dock's growth, the scale goes on <html> only when it differs
       from what the page already holds: the stylesheets read it as
       var(--bq-viewport-scale, 1), and an inherited value written on <html>
       restyles every element. On a window 720px tall or more it stays 1. */
    if (writtenScale !== scale) {
      writtenScale = scale;
      document.documentElement.style.setProperty('--bq-viewport-scale', String(scale));
    }
    if (measured) window.__bqViewportLayout?.refresh();
  };
  /* First read once this file has set the page up (the home deck wraps its
     papers further down): read here, the probe laid the whole page out before
     that wrapping, and the wrapping made the browser lay every paper out a
     second time. Nothing reads these values before the file has run. */
  let measured = false;
  queueMicrotask(() => {
    try { update(); } finally { measured = true; }
  });
  window.addEventListener('resize', update, { passive: true });
  // Some browsers dispatch resize before recalculating svh. Observe the
  // probe's settled size too, otherwise every paper keeps the previous size
  // until the next resize. Browser-toolbar movement leaves this probe alone.
  if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(probe);
})();

/* Mobile browser bars emit viewport resize events throughout a swipe. Refit
   the paper deck once the height settles, rather than running every chapter's
   synchronous fitting search between touch frames. Width/orientation changes
   still reflow immediately, and content observers share the same short gate. */
(function viewportLayoutScheduler() {
  const callbacks = new Set();
  const pending = new Set();
  const touch = window.matchMedia('(hover: none), (pointer: coarse)');
  let width = 0, height = 0;
  /* A turned phone: the browser moves the page on its own before anything is measured again
     (Chrome keeps an anchor of its own, a shorter document cuts the position off). Until the
     deck has measured the new window, the reader's place is the last one of the old window. */
  let steadyY = 0, turned = false, calm = 0;
  const turn = () => { turned = true; clearTimeout(calm); calm = 0; };
  window.addEventListener('scroll', () => { if (!turned) steadyY = window.scrollY; }, { passive: true });
  /* On a phone innerWidth lays the page out; read here, it did so before the
     home deck was wrapped. Read once the file has run, like the scale above. */
  const pageWidth = () => window.__bqPageWidth?.() ?? window.innerWidth;
  queueMicrotask(() => {
    width = pageWidth();
    height = window.__bqPaperViewport?.height || window.innerHeight;
  });
  let settling = false, timer = 0;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    settling = false;
    const work = new Set([...callbacks, ...pending]);
    pending.clear();
    work.forEach(callback => callback());
  };
  const resize = () => {
    const nextWidth = pageWidth();
    const nextHeight = window.__bqPaperViewport?.height || window.innerHeight;
    // The early frame bridge ignores pinch/keyboard changes but also reports
    // toolbar frames where Safari has not updated innerHeight yet.
    if (nextWidth === width && nextHeight === height) return;
    const widthChanged = nextWidth !== width;
    if (widthChanged) turn();
    width = nextWidth;
    height = nextHeight;
    if (touch.matches && !widthChanged) {
      settling = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 120);
    } else flush();
  };
  window.__bqViewportLayout = {
    refresh: flush,
    turned: () => turned,
    place: () => (turned ? steadyY : window.scrollY),
    /* iOS moves the page once more with its orientationchange, after the deck's first pass: the
       place holds a moment longer. Later passes do not prolong it, or a reader who scrolls on
       right after turning a slow phone would be pulled back. */
    settled() {
      steadyY = window.scrollY;
      if (turned && !calm) calm = setTimeout(() => { calm = 0; turned = false; steadyY = window.scrollY; }, 400);
    },
    subscribe(callback) { callbacks.add(callback); },
    defer(callback) {
      if (!settling) return false;
      pending.add(callback);
      return true;
    },
  };
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('bq:frame-resize', resize, { passive: true });
  /* Two fingers zooming the page are not another window, though Safari's innerWidth shrinks
     with them. */
  window.visualViewport?.addEventListener('resize', () => {
    if (Math.abs((window.visualViewport.scale || 1) - 1) < .001) resize();
  }, { passive: true });
  window.addEventListener('orientationchange', () => { turn(); flush(); }, { passive: true });
})();

/* The focus a script moves shows its ring only where the visitor's own focus had one: a click or a
   tap leaves none, but Safari draws it for every focus a script gives, and Chrome after any key. */
window.__bqRing = (el) => { try { return Boolean(el?.matches?.(':focus-visible')); } catch (e) { return false; } };
window.__bqFocus = (el, ring, frames = 10) => {
  el.focus({ preventScroll: true, focusVisible: ring });
  const on = document.activeElement;
  if (on === el) { if (!ring && window.__bqRing(el)) el.blur(); return; }   // an engine that does not know focusVisible
  // What is just opening is hidden for a frame or two and takes no focus yet.
  if (frames && (!on || on === document.body || on.closest?.('[inert]'))) requestAnimationFrame(() => window.__bqFocus(el, ring, frames - 1));
};

document.addEventListener('DOMContentLoaded', () => {

  /* ---------- THEME (dark / light) — toggle switch ---------- */
  const themeBtns = [document.getElementById('themeToggle'), document.getElementById('themeToggleM')].filter(Boolean);
  const applyTheme = (t) => {
    const root = document.documentElement;
    root.dataset.theme = t;
    root.style.colorScheme = t;
    try { sessionStorage.setItem('bq_theme3', t); } catch(e){}   // dark lasts for this visit only
    themeBtns.forEach(b => b.setAttribute('aria-checked', t === 'dark' ? 'true' : 'false'));
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#141414' : '#F4F3EF');
    const apple = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (apple) apple.setAttribute('content', t === 'dark' ? 'black-translucent' : 'default');
  };
  window.__bqApplyTheme = applyTheme;
  const isCompact = () => window.matchMedia('(max-width: 1024px)').matches;
  window.__bqIsCompact = isCompact;
  // Light with every visit (the head script decides before first paint); a dark
  // choice made during this visit is kept in sessionStorage.
  let savedTheme = null;
  try { savedTheme = sessionStorage.getItem('bq_theme3'); } catch(e){}
  applyTheme(savedTheme === 'dark' ? 'dark' : 'light');
  themeBtns.forEach(btn => btn.addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme;
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }));

  /* The size a visitor chose for the articles' words (A− and A+ in enhance.js), before one is seen. */
  try {
    const size = Number(localStorage.getItem('bq_reader_size'));
    if (size > 0) document.getElementById('reader')?.style.setProperty('--rd-scale', size);
  } catch (e) { /* the usual size */ }

  /* ---------- LANGUAGE — hover menu in rail + click on mobile ---------- */
  const langCodeMap = { en: 'EN', ku: 'کو', kmr: 'Ku', ar: 'ع', fr: 'FR', tr: 'TR', sv: 'SV' };
  const langLabelMap = { en: 'English', ku: 'کوردیی سۆرانی', kmr: 'Kurmancî', ar: 'العربية', fr: 'Français', tr: 'Türkçe', sv: 'Svenska' };

  const setLangBadge = (lang) => {
    const codeEl = document.getElementById('langCurrentCode');
    const codeMEl = document.getElementById('langCurrentCodeM');
    if (codeEl) codeEl.textContent = langCodeMap[lang] || 'EN';
    if (codeMEl) codeMEl.textContent = langCodeMap[lang] || 'EN';
    const langLabel = (langCodeMap[lang] || 'EN') + ' — ' + (langLabelMap[lang] || 'Language');
    const langPopBtn = document.getElementById('langPopBtn');
    if (langPopBtn) langPopBtn.setAttribute('aria-label', langLabel);
    const langCurrentBtn = document.getElementById('langCurrentBtn');
    if (langCurrentBtn) langCurrentBtn.setAttribute('aria-label', langLabel);
    // mark active state in flyout
    document.querySelectorAll('.lang-opt').forEach(o => {
      o.classList.toggle('is-active', o.dataset.lang === lang);
    });
    document.querySelectorAll('.mobile-lang, .footer-lang').forEach(o => {
      o.classList.toggle('is-active', o.dataset.lang === lang);
    });
  };

  // Pick up the wrapped applyLang and extend it
  let currentLang = 'en';
  let routerReady = false;                       // URL syncing only once the router is live
  const URL_LANGS = ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];   // en has no prefix
  const setDocTitle = () => {
    const d = window.BQ_DICT || {};
    /* The language is set before the router has opened a room: the server's own word stands until then. */
    const room = document.body.dataset.room || document.documentElement.dataset.room || 'design';
    /* An open article names the page (writeReader, enhance.js). Its list may come late or not at all. */
    if (room === 'blog' && document.getElementById('reader')?.classList.contains('is-open')) return;
    /* So does an open Behance project (open, behance.js), and on a project's own address the server has. */
    if (room === 'behance' && (document.documentElement.classList.contains('bh-viewer-open')
      || /\/behance\/\d/.test(location.pathname))) return;
    /* An open Design Room tab keeps the title the server sent for
       /design/<tab>; the room's own title belongs to All Work. */
    const tab = room === 'portfolio' ? document.querySelector('#portfolio .tab.is-active[data-filter]') : null;
    const t = (tab && d['meta.title.tab.' + tab.dataset.filter]) || d['meta.title.' + room];
    if (t) document.title = t;
  };
  window.__bqRoomTitle = setDocTitle;
  /* Home (#design, '/') is the front door, named Home under the rail mark; the
     rail's 01 is the Design Room (#portfolio, '/design'). */
  const roomLabelKeys = {
    design: 'a11y.home',
    portfolio: 'nav.design',
    panjamor: 'nav.panjamor',
    blog: 'nav.blog',
    work: 'nav.work',
    brandboard: 'nav.brandboard',
    bio: 'nav.bio',
    contact: 'nav.contact',
    behance: 'nav.behance'
  };
  const roomLabelFallbacks = {
    design: 'Home',
    portfolio: 'Design',
    panjamor: 'Panjamor',
    blog: 'The Journal',
    work: 'Selected Work',
    brandboard: 'The Brand Board',
    bio: 'The Designer',
    contact: "Let's talk.",
    behance: 'Behance'
  };
  const setRoomChrome = (room) => {
    const key = roomLabelKeys[room] || roomLabelKeys.design;
    const label = (window.BQ_DICT && window.BQ_DICT[key]) || roomLabelFallbacks[room] || roomLabelFallbacks.design;
    const roomName = document.getElementById('railRoomName');
    if (roomName) {
      roomName.dataset.i18n = key;
      roomName.textContent = label;
    }
  };
  const originalApplyLang = window.applyLang;
  window.applyLang = function(lang) {
    const appliedLang = originalApplyLang(lang);
    /* Keep URL, badge and announcements aligned with the language that is
       actually on screen. A requested dictionary can still be loading. */
    const resolvedLang = appliedLang || document.documentElement.dataset.lang || 'en';
    currentLang = resolvedLang;
    setLangBadge(resolvedLang);
    setDocTitle();
    setRoomChrome(document.body.dataset.room || 'design');
    document.dispatchEvent(new CustomEvent('bq:language', { detail: { lang: resolvedLang } }));
    if (window.__bqRelocalizeGallery) window.__bqRelocalizeGallery();
    if (routerReady) syncURL(false);
    if (window.__bqRerenderChrome) window.__bqRerenderChrome();
    if (window.__bqRenderActiveHonor) window.__bqRenderActiveHonor();
    return resolvedLang;
  };

  /* Bind the language buttons — and ONLY those.
     '[data-lang]' also matched <html>, because the boot script writes
     root.dataset.lang there. Clicks bubble to <html>, so this handler ran on
     every click anywhere on the site and called preventDefault() on all of
     them: links did not open, the NDA checkbox could not be ticked, the pitch
     form could not submit, and choosing Kurdish snapped straight back to
     English because the handler re-applied whatever <html> already said.
     The two real controls are .lang-opt in the desktop flyout and
     .mobile-lang in the dock, seven of each. */
  /* Delegated, so it survives the flyout being re-rendered. Binding each
     button once at start-up did not: applyLang('ku') called by hand switches
     the site correctly, but clicking the same button did nothing, because the
     element carrying the listener had been replaced by then. The old
     '[data-lang]' selector hid this — it also matched <html>, which is never
     replaced, so the accidental catch-all was the only binding still firing. */
  document.addEventListener('click', (e) => {
    const opt = e.target.closest && e.target.closest('.lang-opt[data-lang], .mobile-lang[data-lang]');
    if (!opt) return;
    e.preventDefault();
    window.applyLang(opt.dataset.lang);
  });

  // Initial language: ALWAYS English by default — only a /lang prefix in the
  // URL (a shared localized link) switches it. Switching in-session updates
  // the URL, so a reload keeps the chosen language without defaulting to it.
  const urlLang0 = location.pathname.replace(/^\/+/, '').split('/')[0];
  window.applyLang(URL_LANGS.includes(urlLang0) ? urlLang0 : 'en');

  /* Keep legacy lightbox tiles reachable without a mouse. New gallery builds
     use native buttons; this fallback covers a stale cached gallery bundle
     without turning the informative client logos into fake controls. */
  const makeTilesReachable = () => {
    document.querySelectorAll('#certGrid .cert-item, .logos-grid .logo-mark--img:not(.logo-mark--client)').forEach((tile) => {
      if (tile.dataset.bqKeyed === '1' || tile.tagName === 'BUTTON' || tile.tagName === 'A') return;
      tile.dataset.bqKeyed = '1';
      tile.setAttribute('role', 'button');
      tile.setAttribute('tabindex', '0');
      const label = (tile.querySelector('img')?.getAttribute('alt')
        || tile.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      if (label && !tile.getAttribute('aria-label')) tile.setAttribute('aria-label', label);
      tile.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
        event.preventDefault();
        tile.click();
      });
    });
  };
  makeTilesReachable();
  window.__bqMakeTilesReachable = makeTilesReachable;
  ['bq:gallery-built', 'bq:certs-built', 'bq:logos-built'].forEach((name) => {
    window.addEventListener(name, makeTilesReachable);
  });
  /* Watch only the two interactive grids. Observing the whole document made
     unrelated dashboard and journal updates trigger redundant accessibility
     sweeps. */
  let tileSweep = 0;
  const tileObserver = new MutationObserver(() => {
    if (tileSweep) return;
    tileSweep = requestAnimationFrame(() => { tileSweep = 0; makeTilesReachable(); });
  });
  [document.getElementById('certGrid'), document.querySelector('.logos-grid')]
    .filter(Boolean)
    .forEach((root) => tileObserver.observe(root, { childList: true, subtree: true }));

  /* ---------- ROUTER (room switcher + deep-links) ---------- */
  const rooms = document.querySelectorAll('.room');
  const routeLinks = document.querySelectorAll('[data-route]');
  const validRooms = ['design','portfolio','blog','bio','contact','behance'];
  let restoringHistory = false;

  // Real anchors keep their authored destination (home versus /design) while
  // sharing the router's language prefix for copied links and new tabs.
  const routeHrefPaths = new Map();
  const languagePrefix = new RegExp('^/(?:' + URL_LANGS.join('|') + ')(?=/|$)');
  routeLinks.forEach(link => {
    if (link.tagName !== 'A' || !validRooms.includes(link.dataset.route)) return;
    const href = link.getAttribute('href') || '';
    if (href === '#') routeHrefPaths.set(link, '/');
    else if (/^\/(?!\/)/.test(href)) routeHrefPaths.set(link, href.replace(languagePrefix, '') || '/');
  });
  const syncRouteHrefs = () => {
    const language = window.__bqDesiredLang || currentLang;
    const prefix = URL_LANGS.includes(language) ? '/' + language : '';
    routeHrefPaths.forEach((path, link) => {
      link.setAttribute('href', path === '/' ? (prefix || '/') : prefix + path);
    });
    // Standalone pages that exist in every language (the Answers page).
    document.querySelectorAll('a[data-lang-href]').forEach(link => {
      link.setAttribute('href', prefix + link.dataset.langHref);
    });
  };
  document.addEventListener('bq:language', syncRouteHrefs);
  syncRouteHrefs();
  // The edge writes the year too; this keeps a cached or offline copy current. It is the year in
  // Hewlêr (UTC+3), or the visitor's own once their clock is ahead; in the days around the New Year
  // the edge adds the script that turns it at the second of midnight (functions/_new-year.js).
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = String(Math.max(new Date().getFullYear(), new Date(Date.now() + 108e5).getUTCFullYear())); });

  let triggerReveals = () => {};
  let moveUnderline  = () => {};

  // Each room — and each Design Room tab — is its own shareable URL (real path),
  // optionally language-prefixed so a shared link carries its own cover:
  //   / (home) · /design (the Design Room) · /design/logo · /blog · /ku/blog · /ar/design/logo
  // The Design Room is the room 'portfolio' (#portfolio); its address stays /design.
  // Legacy hash links (#blog) are still understood on first load.
  const parseRoute = () => {
    let raw = location.pathname.replace(/^\/+|\/+$/g, '');
    if (!raw && location.hash) raw = location.hash.replace(/^#/, '');
    let seg = raw.split('/');
    const lang = URL_LANGS.includes(seg[0]) ? seg.shift() : 'en';
    return { lang, room: seg[0] === 'design' ? 'portfolio' : seg[0], tab: seg[1] };
  };
  const syncURL = (push, leavingY) => {
    /* Initial localized hydration may briefly paint the English fallback while
       its dictionary downloads. Preserve the requested /lang route until the
       router and the requested dictionary are both ready. */
    if (restoringHistory || !routerReady) return;
    const room = document.body.dataset.room || 'design';
    const prefix = (currentLang && currentLang !== 'en') ? '/' + currentLang : '';
    let path;
    if (room === 'portfolio') {
      path = prefix + '/design' + ((currentFilter && currentFilter !== 'all') ? '/' + currentFilter : '');
    } else if (room === 'design') {
      path = prefix || '/';
    } else {
      path = prefix + '/' + room;
    }
    // deep post/case URLs are owned by their readers — leave them intact on passive syncs
    if (!push && ((room === 'blog' && /\/blog\/[^/]+/.test(location.pathname)) || (room === 'work' && /\/work\/[^/]+/.test(location.pathname))
      || (room === 'behance' && /\/behance\/[^/]+/.test(location.pathname)))) return;
    if ((location.pathname.replace(/\/+$/, '') || '/') === path) return;
    try {
      if (push) {
        /* The entry being left keeps the place its reader had reached (showRoom
           has already started the new room at its hero), so Back returns there. */
        const state = history.state && typeof history.state === 'object' ? history.state : {};
        const y = Number.isFinite(leavingY) ? leavingY : (window.scrollY || 0);
        history.replaceState(Object.assign({}, state, { bqY: Math.round(y) }), '', location.href);
        history.pushState(null, '', path);
      } else {
        history.replaceState(history.state, '', path);
      }
    } catch(e){}
  };

  const showRoom = (id, push) => {
    const menuWasOpen = Boolean(
      document.getElementById('mobileMenu')?.classList.contains('is-open')
      || document.getElementById('mobileMenu')?.classList.contains('is-ready')
      || document.getElementById('mobileMenu')?.classList.contains('is-closing')
    );
    rooms.forEach(r => r.classList.toggle('is-hidden', r.id !== id));
    rooms.forEach(r => {
      const title = r.querySelector('.room-hero-title');
      if (!title) return;
      if (r.id === id) {
        title.setAttribute('role', 'heading');
        title.setAttribute('aria-level', '1');
      } else {
        title.removeAttribute('role');
        title.removeAttribute('aria-level');
      }
    });
    document.querySelectorAll('.rail-link, .mobile-link, .mm-link').forEach(l => {
      l.classList.toggle('is-active', l.dataset.route === id);
    });
    const leavingY = window.scrollY || 0;
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.getElementById(id)?.querySelectorAll('.paper-scroll').forEach((scroller) => {
      scroller.scrollTop = 0;
    });
    const footerScroller = document.querySelector('.footer.footer-v249.paper-sheet > .paper-scroll');
    if (footerScroller) footerScroller.scrollTop = 0;
    document.body.dataset.room = id;
    document.documentElement.dataset.room = id;
    document.dispatchEvent(new CustomEvent('bq:route', { detail: { room: id } }));
    setRoomChrome(id);
    document.querySelectorAll('.reveal').forEach(el => el.classList.remove('is-in'));
    requestAnimationFrame(() => triggerReveals());
    syncURL(push, leavingY);
    setDocTitle();
    if (window.__bqPanels && window.__bqPanels.menu) window.__bqPanels.menu({ restoreScroll: false });
    else {
      document.getElementById('mobileMenu')?.classList.remove('is-open', 'is-ready', 'is-closing');
      document.body.classList.remove('menu-open');
      document.body.style.overflow = '';
    }
    if (window.__bqToggleCta) window.__bqToggleCta();
    requestAnimationFrame(() => { if (window.__bqOnScroll) window.__bqOnScroll(); });   // refresh the back-to-top button on every room change

    /* A route selected from the curtain should land the keyboard and screen
       reader in the new room, not back on the now-hidden menu trigger. */
    if (push) {
      const destination = document.getElementById(id)?.querySelector('.room-hero-title, h1, h2');
      if (destination) {
        const focusDestination = () => {
          destination.setAttribute('tabindex', '-1');
          try { destination.focus({ preventScroll: true }); } catch (e) { destination.focus(); }
          destination.addEventListener('blur', () => destination.removeAttribute('tabindex'), { once: true });
        };
        // The page stays inert until the real return transition finishes.
        // A fixed delay can target its heading while the curtain still moves.
        if (menuWasOpen) document.addEventListener('bq:menu-closed', focusDestination, { once: true });
        else window.setTimeout(focusDestination, 0);
      }
    }
  };
  window.__bqShowRoom = showRoom;

  /* The skip link follows the active SPA room. A static #design target sends
     keyboard users into a hidden section after navigating to Blog/Bio/Contact. */
  document.querySelector('[data-skip-link]')?.addEventListener('click', (event) => {
    event.preventDefault();
    const room = document.getElementById(document.body.dataset.room || 'design');
    const destination = room?.querySelector('.room-hero-title, h1, h2') || room || document.getElementById('top');
    if (!destination) return;
    if (typeof window.__bqGoDocumentTop === 'function') window.__bqGoDocumentTop('auto');
    else window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    destination.setAttribute('tabindex', '-1');
    try { destination.focus({ preventScroll: true }); } catch (e) { destination.focus(); }
    destination.addEventListener('blur', () => destination.removeAttribute('tabindex'), { once: true });
  });

  let roomTransitionTimer = null;
  const shouldDelayRoomSwapForCurtain = (id) => {
    if (!routerReady || !id || id === document.body.dataset.room) return false;
    if (!document.querySelector('.lux-transition')) return false;
    try {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return true;
    }
  };
  const showRoomAfterTransitionCurtain = (id, push) => {
    if (roomTransitionTimer) return;
    if (!shouldDelayRoomSwapForCurtain(id)) {
      showRoom(id, push);
      return;
    }
    const curtainStarted = (typeof window.__bqPlayRoomCurtain === 'function') ? window.__bqPlayRoomCurtain(id) : true;
    if (!curtainStarted) {
      showRoom(id, push);
      return;
    }
    clearTimeout(roomTransitionTimer);
    document.body.classList.add('room-transition-pending');
    const coverMs = Number(window.__bqRouteCurtainCoverMs) || 680;
    roomTransitionTimer = setTimeout(() => {
      document.body.classList.remove('room-transition-pending');
      showRoom(id, push);
      roomTransitionTimer = null;
    }, coverMs);
  };
  window.__bqGoRoom = showRoomAfterTransitionCurtain;
  window.__bqShowRoomWithCurtain = showRoomAfterTransitionCurtain;

  /* Layers that belong to the room being left: an open post, case study or Behance project. */
  const closeRoomLayers = () => {
    if (window.__bqCloseReader) window.__bqCloseReader();       // leaving via the rail closes an open post
    if (window.__bqCloseWorkCase) window.__bqCloseWorkCase();   // leaving via the rail closes an open case study
    if (window.__bqCloseBehance) window.__bqCloseBehance();     // and an open Behance project
  };

  /* The Design Room from anywhere — the rail and menu 01, the hero's "View the work",
     a scene's discipline link, an archive row, an evidence figure, Latest:
       no tab          → the room at its hero, unfiltered (/design);
       'all' or a tab  → the gallery card with that filter (/design, /design/<tab>).
     The room swaps first. The gallery is reached two frames after the room's
     bq:route, once its deck has measured: a hidden room's paper offsets are stale. */
  let galleryLandFrame = 0;
  const landOnGallery = () => {
    cancelAnimationFrame(galleryLandFrame);
    galleryLandFrame = 0;
    const land = () => {
      galleryLandFrame = requestAnimationFrame(() => {
        galleryLandFrame = requestAnimationFrame(() => {
          galleryLandFrame = 0;
          if (document.body.dataset.room !== 'portfolio') return;
          if (window.__bqResetWorkReel) window.__bqResetWorkReel();
          else scrollToGridTop('auto');
        });
      });
    };
    if (document.body.dataset.room === 'portfolio') land();
    else document.addEventListener('bq:route', (event) => {
      if (event.detail && event.detail.room === 'portfolio') land();
    }, { once: true });
  };
  const openPortfolio = (tab, { push = true } = {}) => {
    const buttons = Array.from(document.querySelectorAll('.tab[data-filter]'));
    const want = tab && tab !== 'all' && buttons.some((button) => button.dataset.filter === tab) ? tab : 'all';
    const button = buttons.find((item) => item.dataset.filter === want);
    if (button && (currentFilter !== want || !button.classList.contains('is-active'))) setActiveTab(button);
    if (tab) landOnGallery();
    if (document.body.dataset.room !== 'portfolio' || !tab) {
      closeRoomLayers();
      showRoomAfterTransitionCurtain('portfolio', push);
    } else {
      syncURL(push);
    }
  };
  window.__bqOpenPortfolio = openPortfolio;

  /* Each history entry remembers how far down its room the reader had come, so Back
     and Forward return there (showRoom starts every room at its hero). One quiet
     write after the scroll settles, never while the menu holds the page. The
     address itself is never rewritten while a room is read: '/' stays home and
     '/design' stays the Design Room. */
  let rememberTimer = 0;
  const rememberScroll = () => {
    rememberTimer = 0;
    if (!routerReady || restoringHistory) return;
    if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) return;
    const state = history.state && typeof history.state === 'object' ? history.state : {};
    const y = Math.round(window.scrollY || 0);
    if (state.bqY === y) return;
    try { history.replaceState(Object.assign({}, state, { bqY: y }), '', location.href); } catch (e) {}
  };
  let historyScrollFrame = 0;
  const restoreHistoryScroll = (y) => {
    cancelAnimationFrame(historyScrollFrame);
    let tries = 0;
    const apply = () => {
      historyScrollFrame = 0;
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const top = Math.min(y, max);
      if (Math.abs(window.scrollY - top) > 0.75) window.scrollTo({ top, left: 0, behavior: 'auto' });
      // A deck still measuring (the viewport scheduler can defer it) may grow the room.
      if (++tries < 3 && max < y) historyScrollFrame = requestAnimationFrame(apply);
    };
    // After bq:route the room's decks measure on the next frame; settle after them.
    historyScrollFrame = requestAnimationFrame(() => { historyScrollFrame = requestAnimationFrame(apply); });
  };

  /* floating "let's work together" CTA — shown while the Design Room's cards are
     read (once its second card rises), hidden on the room's hero and once the
     footer, which carries its own invitation, comes up. Cached paper offsets and
     an observer only: no layout read per scroll frame. */
  const designCta = document.getElementById('designCta');
  let ctaFooterNear = false;
  const toggleCta = () => {
    if (!designCta) return;
    let show = false;
    if (!isCompact() && document.body.dataset.room === 'portfolio' && !ctaFooterNear) {
      const second = document.querySelector('#portfolio > .paper-sheet ~ .paper-sheet > .paper-scroll');
      const start = Number(second && second.dataset.paperStart);
      show = Number.isFinite(start) && (window.scrollY + window.innerHeight * 0.5) >= start;
    }
    designCta.classList.toggle('is-shown', show);
  };
  window.__bqToggleCta = toggleCta;
  let ctaFrame = 0;
  const queueCta = () => {
    if (ctaFrame) return;
    ctaFrame = requestAnimationFrame(() => {
      ctaFrame = 0;
      toggleCta();
    });
  };
  const ctaFooter = document.querySelector('.footer.footer-v249');
  if (designCta && ctaFooter && typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries) => {
      ctaFooterNear = entries.some((entry) => entry.isIntersecting);
      queueCta();
    }, { rootMargin: '0px 0px -35% 0px' }).observe(ctaFooter);
  }
  window.addEventListener('scroll', () => {
    queueCta();
    clearTimeout(rememberTimer);
    rememberTimer = setTimeout(rememberScroll, 220);
  }, { passive: true });
  window.addEventListener('resize', queueCta, { passive: true });

  /* Links a scene builds later (a discipline, an archive row …) are routed alike:
     [data-route="portfolio"][data-route-tab] opens the Design Room on that filter. */
  const boundRouteLinks = new WeakSet(Array.from(routeLinks));
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest ? e.target.closest('a[data-route]') : null;
    if (!a || boundRouteLinks.has(a) || !validRooms.includes(a.dataset.route)) return;
    e.preventDefault();
    if (a.dataset.route === 'portfolio') {
      openPortfolio(a.dataset.routeTab, { push: true });
      return;
    }
    closeRoomLayers();
    showRoomAfterTransitionCurtain(a.dataset.route, true);
  });
  routeLinks.forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const route = a.dataset.route;
      if (!route) return;
      // allow language buttons to keep their own behavior — they don't have data-route
      e.preventDefault();
      if (route === 'portfolio') {
        openPortfolio(a.dataset.routeTab, { push: true });
        return;
      }
      if (window.__bqCloseReader) window.__bqCloseReader();   // leaving via the rail closes an open post
      if (window.__bqCloseWorkCase) window.__bqCloseWorkCase();   // leaving via the rail closes an open case study
      if (window.__bqCloseBehance) window.__bqCloseBehance();   // and an open Behance project
      showRoomAfterTransitionCurtain(route, true);
    });
  });

  // Browser back/forward + pasted deep-links
  window.addEventListener('popstate', () => {
    const { lang, room, tab } = parseRoute();
    restoringHistory = true;
    clearTimeout(rememberTimer);
    /* A pending non-English dictionary paints English temporarily. History
       restoring English must still invalidate that outstanding request even
       when currentLang already reflects the English fallback. */
    if (currentLang !== lang || window.__bqDesiredLang !== lang) window.applyLang(lang);
    const r = validRooms.includes(room) ? room : 'design';
    const roomChanged = document.body.dataset.room !== r;
    if (roomChanged) showRoom(r, false);
    if (r === 'portfolio') {
      const want = tab || 'all';
      if (currentFilter !== want) {
        const t = Array.from(document.querySelectorAll('.tab[data-filter]')).find((button) => button.dataset.filter === want);
        if (t) activateTab(t, false);
      }
    }
    /* Back and Forward return to the place this entry's reader had reached. */
    const y = Number(history.state && history.state.bqY);
    if (roomChanged && Number.isFinite(y) && y > 0) restoreHistoryScroll(y);
    /* applyLang/showRoom both normally synchronize history; release the guard
       only after every synchronous route callback has completed. */
    queueMicrotask(() => { restoringHistory = false; });
  });

  /* ---------- MOBILE MENU (full-screen overlay) ---------- */
  const menuBtn = document.getElementById('menuToggle');
  const railMenuBtn = document.getElementById('railMenu');
  const mobileMenu = document.getElementById('mobileMenu');
  const menuCloseBtn = document.getElementById('mobileMenuClose');
  const menuTriggers = [menuBtn, railMenuBtn].filter(Boolean);
  const menuShapeQuery = window.matchMedia('(max-width: 820px)');
  let menuViewportBound = false;
  const menuShapeNames = ['--bq-menu-shape-top', '--bq-menu-shape-left', '--bq-menu-shape-width', '--bq-menu-shape-height', '--bq-menu-shape-radius'];
  const clearMenuShape = () => {
    menuShapeNames.forEach((name) => document.documentElement.style.removeProperty(name));
  };
  /* Use the deck's frame, not the bounds of whichever content happens to be
     under the button. A footer or an entering paper can occupy only the lower
     half of the screen; copying that rectangle pushed the menu off-screen
     and lost its bottom corners. The visible viewport plus the shared deck
     gutter gives every opening the same complete, rounded paper. */
  const fitMenuViewport = () => {
    if (!menuShapeQuery.matches || !mobileMenu) {
      clearMenuShape();
      return;
    }
    const view = window.visualViewport;
    const viewWidth = view && view.width ? view.width : window.innerWidth;
    const viewHeight = view && view.height ? view.height : window.innerHeight;
    const viewTop = view && view.offsetTop ? view.offsetTop : 0;
    const viewLeft = view && view.offsetLeft ? view.offsetLeft : 0;
    const root = document.documentElement;
    const style = getComputedStyle(root);
    const authoredGutter = parseFloat(style.getPropertyValue('--bq-deck-gutter'));
    const gutter = Math.min(viewWidth / 4, viewHeight / 4,
      Number.isFinite(authoredGutter) ? Math.max(0, authoredGutter) : 10);
    root.style.setProperty('--bq-menu-shape-top', Math.round(viewTop + gutter) + 'px');
    root.style.setProperty('--bq-menu-shape-left', Math.round(viewLeft + gutter) + 'px');
    root.style.setProperty('--bq-menu-shape-width', Math.round(viewWidth - gutter * 2) + 'px');
    root.style.setProperty('--bq-menu-shape-height', Math.round(viewHeight - gutter * 2) + 'px');
    root.style.setProperty('--bq-menu-shape-radius', style.getPropertyValue('--bq-deck-radius').trim() || '22px');
  };
  const bindMenuViewport = (on) => {
    const view = window.visualViewport;
    if (on && !menuViewportBound) {
      menuViewportBound = true;
      view?.addEventListener('resize', fitMenuViewport);
      view?.addEventListener('scroll', fitMenuViewport);
      window.addEventListener('resize', fitMenuViewport);
    } else if (!on && menuViewportBound) {
      menuViewportBound = false;
      view?.removeEventListener('resize', fitMenuViewport);
      view?.removeEventListener('scroll', fitMenuViewport);
      window.removeEventListener('resize', fitMenuViewport);
      clearMenuShape();
    }
  };
  const menuDocks = Array.from(document.querySelectorAll('.rail'));
  const menuHasDock = () => window.innerWidth >= 1025;
  const menuStage = document.getElementById('bqPageStage');
  const menuPageState = new Map();
  let menuStageHidden = null;
  let lastMenuTrigger = null;
  let lastMenuRing = false;
  let menuFrame = 0;

  const setMenuPageUnavailable = (unavailable) => {
    if (!menuStage) return;
    if (unavailable) {
      if (menuStageHidden !== null) return;
      menuStageHidden = { value:menuStage.getAttribute('aria-hidden') };
      menuStage.setAttribute('aria-hidden', 'true');
      // Leave the preview surface interactive so clicking it still dismisses
      // the curtain. Only its actual page content becomes unavailable.
      Array.from(menuStage.children).forEach((element) => {
        menuPageState.set(element, element.inert);
        element.inert = true;
      });
    } else if (menuStageHidden !== null) {
      menuPageState.forEach((inert, element) => { element.inert = inert; });
      menuPageState.clear();
      /* The article that had closed the page may have been left through the menu (siteBehind, enhance.js). */
      const articleLeft = menuStageHidden.value === 'true' && !document.getElementById('reader')?.classList.contains('is-open');
      if (menuStageHidden.value === null || articleLeft) menuStage.removeAttribute('aria-hidden');
      else menuStage.setAttribute('aria-hidden', menuStageHidden.value);
      menuStageHidden = null;
    }
  };
  function syncMenuA11y(open) {
    mobileMenu?.setAttribute('aria-hidden', String(!open));
    if (mobileMenu) {
      mobileMenu.inert = !open;
      // Only the desktop rail stays above the curtain. Its sibling controls
      // remain accessible there; phones/tablets keep a modal, menu-only sheet.
      mobileMenu.setAttribute('aria-modal', String(!menuHasDock()));
    }
    const key = open ? 'a11y.menuClose' : 'a11y.menuOpen';
    const fallback = open ? 'Close menu' : 'Open menu';
    const label = (window.BQ_DICT && window.BQ_DICT[key]) || fallback;
    menuTriggers.forEach((trigger) => {
      trigger.setAttribute('aria-expanded', String(open));
      trigger.setAttribute('aria-label', label);
    });
  }

  let menuScrollY = 0;
  let menuCloseTimer = 0;
  let menuCloseCleanup = null;
  let menuCloseCycle = 0;
  let menuRestoreScroll = true;
  const clearMenuCloseWait = () => {
    window.clearTimeout(menuCloseTimer);
    menuCloseTimer = 0;
    menuCloseCleanup?.();
    menuCloseCleanup = null;
    menuCloseCycle += 1;
  };
  const menuCloseTransition = () => {
    let longest = { element: null, property: '', milliseconds: 0 };
    [mobileMenu, mobileMenu?.querySelector('.mobile-sheet'), document.getElementById('bqPageStage')].filter(Boolean).forEach((element) => {
      const style = getComputedStyle(element);
      const properties = style.transitionProperty.split(',').map((value) => value.trim());
      const time = (value) => (parseFloat(value) || 0) * (value.trim().endsWith('ms') ? 1 : 1000);
      const durations = style.transitionDuration.split(',').map(time);
      const delays = style.transitionDelay.split(',').map(time);
      properties.forEach((property, index) => {
        if (!['transform', 'clip-path', '-webkit-clip-path', 'opacity', 'all'].includes(property)) return;
        const duration = durations[index % durations.length];
        if (duration <= 0) return;
        const milliseconds = Math.max(0, duration + delays[index % delays.length]);
        if (milliseconds > longest.milliseconds) longest = { element, property, milliseconds };
      });
    });
    return longest;
  };
  /* Fifteen quiet seconds without choosing a room → the curtain closes. */
  let menuIdleTimer = 0;
  const clearMenuIdle = () => {
    window.clearTimeout(menuIdleTimer);
    menuIdleTimer = 0;
  };
  const armMenuIdle = () => {
    clearMenuIdle();
    menuIdleTimer = window.setTimeout(() => {
      menuIdleTimer = 0;
      if (!mobileMenu?.classList.contains('is-open') && !mobileMenu?.classList.contains('is-ready')) return;
      setMenu(false);
    }, 15000);
  };
  const setMenu = (open, trigger, { restoreScroll = true } = {}) => {
    if (!mobileMenu) return;
    if (open && window.__bqExclusive) window.__bqExclusive('menu');   // opening the menu closes chat/Latest/popovers
    cancelAnimationFrame(menuFrame);
    const wasOpen = mobileMenu.classList.contains('is-open') || mobileMenu.classList.contains('is-ready');
    const wasClosing = mobileMenu.classList.contains('is-closing');
    if (!open && !restoreScroll) {
      menuRestoreScroll = false;
      // A newly selected room starts at its hero beneath the route curtain.
      // Unset already means 0px (its one reader falls back to it); written
      // anyway at startup, it restyled every element of the page.
      if (document.body.style.getPropertyValue('--bq-menu-scroll-y')) {
        document.body.style.setProperty('--bq-menu-scroll-y', '0px');
      }
    }
    // A route can change beneath the curtain before the menu's close finishes.
    // Cancel its old scroll destination without removing the transition guards.
    if (!open && wasClosing) return;
    if (!open && !wasOpen) {
      clearMenuIdle();
      mobileMenu.classList.remove('is-open', 'is-ready', 'is-closing');
      document.body.classList.remove('menu-open', 'menu-revealed', 'menu-closing');
      document.body.style.overflow = '';
      document.body.style.removeProperty('--bq-menu-scroll-shift');
      bindMenuViewport(false);
      setMenuPageUnavailable(false);
      syncMenuA11y(false);
      return;
    }
    if (open) {
      clearMenuCloseWait();
      lastMenuTrigger = trigger || document.activeElement;
      lastMenuRing = window.__bqRing(lastMenuTrigger);
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      /* Keep the native document position and scale its visible slice. The
         origin offset survives closing so returning from scale(.8) to 1 does
         not suddenly pivot around the top of a long document. */
      if ((!wasOpen && !wasClosing) || !menuRestoreScroll) menuScrollY = scrollY;
      menuRestoreScroll = true;
      document.body.style.setProperty('--bq-menu-scroll-shift', (-menuScrollY) + 'px');
      document.body.style.setProperty('--bq-menu-scroll-y', menuScrollY + 'px');
      fitMenuViewport();
      bindMenuViewport(true);
      mobileMenu.classList.remove('is-closing');
      document.body.classList.remove('menu-closing');
      mobileMenu.classList.add('is-open');
      document.body.classList.add('menu-open');
      setMenuPageUnavailable(true);
      menuFrame = requestAnimationFrame(() => {
        mobileMenu.classList.add('is-ready');
        document.body.classList.add('menu-revealed');
        try { menuCloseBtn?.focus({ preventScroll: true }); } catch (e) { menuCloseBtn?.focus(); }
        // A room's name wider than the curtain's column gets smaller; it never breaks.
        window.__bqKeepWordsWhole?.(mobileMenu);
      });
      armMenuIdle();
    } else {
      clearMenuIdle();
      document.body.classList.remove('menu-revealed');
      document.body.classList.add('menu-closing');
      mobileMenu.classList.remove('is-ready', 'is-open');
      mobileMenu.classList.add('is-closing');
      // Read the destination at completion: a route selected while this menu
      // is closing must replace the old page's saved reading position.
      const closeCycle = ++menuCloseCycle;
      let returnTo = null;
      const finishClose = () => {
        if (closeCycle !== menuCloseCycle || !mobileMenu.classList.contains('is-closing')) return;
        clearMenuCloseWait();
        const restore = menuRestoreScroll ? menuScrollY : 0;
        mobileMenu.classList.remove('is-closing');
        document.body.classList.remove('menu-open', 'menu-closing');
        // Unlock only after the sheet has left its frame. Unlocking at the
        // start lets Safari resize its toolbar/viewport beneath the slide.
        document.body.style.overflow = '';
        document.body.style.removeProperty('--bq-menu-scroll-shift');
        bindMenuViewport(false);
        setMenuPageUnavailable(false);
        if (Math.abs(window.scrollY - restore) > 2) {
          window.scrollTo({ top: restore, left: 0, behavior: 'auto' });
        }
        menuScrollY = 0;
        document.dispatchEvent(new CustomEvent('bq:menu-closed'));
        /* The bar of a phone or a tablet was hidden until here and its button took no focus above. */
        const on = document.activeElement;
        if (returnTo && (!on || on === document.body || mobileMenu.contains(on))) window.__bqFocus(returnTo, lastMenuRing);
      };
      /* The phone slide and desktop wipe have different durations. Clearing
         their guards at a fixed 840ms measured the desktop page mid-transition
         and left the phone waiting after its curtain was already gone. */
      const transition = menuCloseTransition();
      if (transition.element && transition.property !== 'all') {
        const ended = (event) => {
          if (event.target === transition.element && event.propertyName === transition.property) finishClose();
        };
        transition.element.addEventListener('transitionend', ended);
        menuCloseCleanup = () => transition.element.removeEventListener('transitionend', ended);
      }
      // Interrupted/no-op transitions and suspended tabs may omit transitionend.
      menuCloseTimer = window.setTimeout(finishClose, transition.milliseconds + 80);
      const focused = document.activeElement;
      const focusIsInMenu = mobileMenu.contains(focused) || focused === document.body;
      // Opening another dock panel owns its own focus. Do not drag keyboard
      // users from a language/chat button back to the menu button as it closes.
      if (focusIsInMenu && lastMenuTrigger && document.contains(lastMenuTrigger)) {
        try { lastMenuTrigger.focus({ preventScroll: true }); } catch (e) { lastMenuTrigger.focus(); }
        returnTo = lastMenuTrigger;
      }
      lastMenuTrigger = null;
    }
    document.body.style.overflow = 'hidden';
    syncMenuA11y(open);
  };
  window.__bqPanels = window.__bqPanels || {};
  window.__bqPanels.menu = (options) => setMenu(false, null, options);
  menuBtn?.addEventListener('click', (event) => setMenu(!mobileMenu?.classList.contains('is-open'), event.currentTarget));
  railMenuBtn?.addEventListener('click', (event) => setMenu(!mobileMenu?.classList.contains('is-open'), event.currentTarget));
  menuCloseBtn?.addEventListener('click', () => setMenu(false));
  mobileMenu?.addEventListener('click', (e) => { if (e.target === mobileMenu) setMenu(false); });
  /* "Quiet" means unused: someone tabbing through the rooms, scrolling the
     list or reading it with a screen reader is using the curtain, and it must
     not close under them and throw their focus back to the bar. */
  ['focusin', 'wheel', 'touchmove'].forEach((type) => mobileMenu?.addEventListener(type, () => {
    if (mobileMenu.classList.contains('is-open')) armMenuIdle();
  }, { passive: true }));
  document.addEventListener('keydown', (e) => {
    if (!mobileMenu?.classList.contains('is-open')) return;
    armMenuIdle();
    if (e.key === 'Escape') {
      e.preventDefault();
      setMenu(false);
      return;
    }
    if (e.key !== 'Tab') return;
    const scopes = menuHasDock() ? [mobileMenu, ...menuDocks] : [mobileMenu];
    const focusable = scopes.flatMap((scope) => Array.from(scope.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')))
      .filter((el) => !el.hidden && !el.inert && !el.closest('[inert]') && el.getClientRects().length);
    if (!focusable.length) return;
    // These two surfaces are siblings in the DOM. Own the full cycle rather
    // than just its ends, or native traversal can enter an unrelated cookie
    // or utility control between the menu and the toolbar.
    const current = focusable.indexOf(document.activeElement);
    const next = current < 0 ? (e.shiftKey ? focusable.length - 1 : 0)
      : (current + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
    e.preventDefault();
    try { focusable[next].focus({ preventScroll:true }); } catch (error) { focusable[next].focus(); }
  });
  mobileMenu?.querySelectorAll('.mm-link, .mm-touch, .mm-logo').forEach((a) => a.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMenu(false, null, { restoreScroll: !a.dataset.route });
  }));

  /* Voxo behaviour: while the menu is open the receded page sheet is itself a
     close target — one click anywhere on it slides everything home. */
  document.getElementById('bqPageStage')?.addEventListener('click', (e) => {
    if (!document.body.classList.contains('menu-revealed')) return;
    e.preventDefault();
    e.stopPropagation();
    setMenu(false);
  }, true);
  syncMenuA11y(false);
  window.addEventListener('resize', () => {
    if (!mobileMenu?.classList.contains('is-open')) return;
    syncMenuA11y(true);
    if (!menuHasDock() && menuDocks.some(dock => dock.contains(document.activeElement))) {
      try { menuCloseBtn?.focus({ preventScroll:true }); } catch (error) { menuCloseBtn?.focus(); }
    }
  }, { passive:true });

  window.__bqGoDocumentTop = (behavior = 'smooth') => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'auto';
    window.__bqPaperBypassUntil = performance.now() + (behavior === 'smooth' ? 1200 : 180);
    document.querySelectorAll('.room:not(.is-hidden) .paper-scroll, .footer.footer-v249.paper-sheet > .paper-scroll')
      .forEach((scroller) => { scroller.scrollTop = 0; });
    window.scrollTo({ top: 0, behavior });
  };

  document.querySelector('[data-footer-top]')?.addEventListener('click', () => {
    window.__bqGoDocumentTop('smooth');
  });

  /* Compaction changes only the dock's painted scale; CSS reserves its full
     footprint so fitted paper cannot feed scroll corrections back into this
     state. Accumulated intent and clamped bounds ignore small reversals and
     the browser's rubber-band bounce at either end of a swipe. */
  (function dockScrollState() {
    let lastY = 0, travel = 0, frame = 0, maxY = 0;
    /* The document's end and the scroll position are read in a frame, or in the observer
       below after the browser's own layout. They are never read while the page starts or
       in the middle of a room change: read there, between the start-up scripts and the
       router's writes, they laid the whole hidden page out on the spot, again each time.
       `bounded` stays false until the end has been read. `fresh` asks the next frame for a
       refresh (a room, the menu, a page shown again), which still starts a fresh direction
       measurement. */
    let bounded = false, fresh = false;
    /* the scroll event's own position: read in the frame callback instead, after a card's
       scene had written (the figures' drums, the sign-off's year), it laid the page out again
       in every frame of that card */
    let eventY = null;
    const position = () => Math.min(maxY, Math.max(0, window.scrollY || 0));
    const refreshBounds = () => {
      bounded = true;
      maxY = Math.max(0, document.documentElement.scrollHeight - document.documentElement.clientHeight);
      lastY = Math.min(maxY, Math.max(0, lastY));
    };
    const update = () => {
      frame = 0;
      if (fresh) {
        fresh = false;
        refreshBounds();
        lastY = position();
        travel = 0;
      } else if (!bounded) refreshBounds();
      const read = eventY;
      eventY = null;
      const y = read !== null ? Math.min(maxY, Math.max(0, read)) : position(), delta = y - lastY;
      lastY = y;
      if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) { travel = 0; return; }
      if (y < 28) {
        document.body.classList.remove('nav-compact');
        travel = 0;
        return;
      }
      if (Math.abs(delta) < 1) return;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (Math.abs(travel) >= 24) {
        document.body.classList.toggle('nav-compact', travel > 0 && y > 56);
        travel = 0;
      }
    };
    const refresh = () => {
      fresh = true;
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', () => {
      eventY = window.scrollY || 0;
      if (frame) return;
      frame = requestAnimationFrame(update);
    }, { passive: true });
    // Browser-toolbar resize events interleave with each scroll sample.
    // Refresh geometry without erasing the accumulated upward/downward intent.
    window.addEventListener('resize', refreshBounds, { passive: true });
    window.addEventListener('pageshow', refresh);
    window.addEventListener('bq:gallery-built', refreshBounds);
    document.addEventListener('bq:route', refresh);
    document.addEventListener('bq:menu-closed', refresh);
    // Image/font-driven paper measurements can extend the document after the
    // initial layout. Cache that new end outside the scroll handler.
    if (typeof ResizeObserver === 'function') new ResizeObserver(refreshBounds).observe(document.body);
  })();

  /* ---------- MOBILE BOTTOM-BAR POPUPS (language · socials) ----------
     Every floating panel (chat · Latest · menu · these popovers) is EXCLUSIVE:
     opening one closes all the others, through a tiny shared registry. */
  window.__bqPanels = window.__bqPanels || {};
  window.__bqExclusive = window.__bqExclusive || ((except) => {
    Object.keys(window.__bqPanels).forEach((k) => { if (k !== except) { try { window.__bqPanels[k](); } catch (e) {} } });
  });
  const langPop = document.getElementById('langPop');
  const socialPop = document.getElementById('socialPop');
  const langPopBtn = document.getElementById('langPopBtn');
  const socialPopBtn = document.getElementById('socialPopBtn');
  let popIdle = null;
  const setPopState = (name, open) => {
    const button = name === 'lang' ? langPopBtn : socialPopBtn;
    const panel = name === 'lang' ? langPop : socialPop;
    button?.setAttribute('aria-expanded', String(open));
    if (!open) clearTimeout(popIdle);
    if (!panel) return;
    panel.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    panel.toggleAttribute('inert', !open);
  };
  const armPopIdle = (name) => {
    clearTimeout(popIdle);
    popIdle = setTimeout(() => setPopState(name, false), 5000);
  };
  const closePops = (except) => {
    if (except !== 'lang') setPopState('lang', false);
    if (except !== 'social') setPopState('social', false);
  };
  window.__bqPanels.lang = () => closePops('social');
  window.__bqPanels.social = () => closePops('lang');
  langPopBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.__bqExclusive('lang');
    const open = !langPop?.classList.contains('is-open');
    setPopState('lang', open);
    if (open) armPopIdle('lang');
  });
  socialPopBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.__bqExclusive('social');
    const open = !socialPop?.classList.contains('is-open');
    setPopState('social', open);
    if (open) armPopIdle('social');
  });
  langPop?.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    setPopState('lang', false);
  }));
  socialPop?.querySelectorAll('a, button').forEach((item) => item.addEventListener('click', () => setPopState('social', false)));
  const bindPopoverKeys = (panel) => panel?.addEventListener('keydown', (e) => {
    const items = [...panel.querySelectorAll('[role="menuitem"]')].filter((item) => !item.hidden);
    if (!items.length) return;
    const current = Math.max(0, items.indexOf(document.activeElement));
    let next = current;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (current + 1) % items.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (current - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else return;
    e.preventDefault();
    items[next].focus();
  });
  bindPopoverKeys(langPop);
  bindPopoverKeys(socialPop);
  closePops();
  document.addEventListener('click', (e) => { if (!e.target.closest('.mobilebar-pop-wrap')) closePops(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const returnButton = langPop?.classList.contains('is-open') ? langPopBtn
      : (socialPop?.classList.contains('is-open') ? socialPopBtn : null);
    closePops();
    returnButton?.focus();
  });

  /* Desktop hover/focus flyouts live in the always-loaded shell so their
     exposed state never depends on the optional enhancement bundle. */
  (function bindDesktopFlyouts() {
    if (window.__bqDesktopFlyoutsBound) return;
    window.__bqDesktopFlyoutsBound = true;
    const GRACE = 420;
    const CLICK_IDLE = 5000;
    document.querySelectorAll('.lang-hover, .social-hover').forEach((wrap) => {
      let leaveTimer;
      let clickTimer;
      let pinned = false;
      let clickExpired = false;
      const trigger = wrap.querySelector(':scope > button[aria-haspopup]');
      const menu = wrap.querySelector(':scope > [role="menu"]');
      const setOpen = (open) => {
        wrap.classList.toggle('is-hovering', open);
        trigger?.setAttribute('aria-expanded', String(open));
        menu?.setAttribute('aria-hidden', String(!open));
        menu?.toggleAttribute('inert', !open);
      };
      const openIt = () => {
        clearTimeout(leaveTimer);
        wrap.classList.remove('is-flyout-dismissed');
        setOpen(true);
      };
      const closeNow = () => {
        clearTimeout(leaveTimer);
        clearTimeout(clickTimer);
        pinned = false;
        clickExpired = false;
        wrap.classList.add('is-flyout-dismissed');
        setOpen(false);
      };
      const closeIt = () => {
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(() => {
          if (wrap.matches(':hover')) return;
          if (pinned && !clickExpired) return;
          closeNow();
        }, GRACE);
      };
      const armClickClose = () => {
        pinned = true;
        clickExpired = false;
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => {
          clickExpired = true;
          if (wrap.matches(':hover')) return;
          closeNow();
        }, CLICK_IDLE);
      };
      wrap.addEventListener('mouseenter', openIt);
      wrap.addEventListener('mouseleave', closeIt);
      wrap.addEventListener('focusin', openIt);
      wrap.addEventListener('focusout', (e) => {
        if (e.relatedTarget && wrap.contains(e.relatedTarget)) return;
        closeIt();
      });
      setOpen(false);
      trigger?.addEventListener('click', () => {
        openIt();
        armClickClose();
      });
      menu?.addEventListener('click', (e) => {
        if (!pinned || !e.target.closest('a, button, .lang-opt')) return;
        armClickClose();
      });
      wrap.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        try { trigger?.focus({ preventScroll: true }); } catch (err) { trigger?.focus(); }
        /* focus() synchronously fires focusin/openIt. Mark dismissal after that
           event so Escape from a menu item cannot immediately reopen itself. */
        wrap.classList.add('is-flyout-dismissed');
        closeNow();
      });
    });
  })();

  /* share THIS page (current room/tab link) — native sheet on mobile, copy on desktop */
  document.querySelectorAll('.share-page-btn').forEach((b) => b.addEventListener('click', async (e) => {
    e.preventDefault(); e.stopPropagation();
    const url = location.origin + location.pathname;
    const title = document.title;
    if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (err) { if (err && err.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); b.classList.add('is-copied'); setTimeout(() => b.classList.remove('is-copied'), 1500); } catch (err) {}
  }));

  /* ---------- TABS + PAGINATION + SECTION HEADER ---------- */
  const tabs = document.querySelectorAll('.tab');
  /* 40, not 80. A batch is one transformed reel: at 80 it stood ~15,000px tall
     with 80 images and 80 shadows, and the whole layer moves every frame, which
     is what made the portfolio heavy on a phone. Halving the batch halves that
     layer. "Load more" still reaches every work. */
  const PAGE_SIZE = 40;
  let currentFilter = 'all';
  let currentShown  = 0;
  let correctScrollAfterGallery = false;

  const TAB_META = {
    all:      { title: 'All Work',        desc: 'The full catalogue — every discipline, one practice.',                  note: 'By Barakat Qurtas · Hewlêr, Kurdistan' },
    official: { title: 'Official',        desc: 'Editorial design for the Presidency of the Kurdistan Region.',          note: 'Kurdistan Region Presidency · 2021—Present' },
    book:     { title: 'Book Covers',     desc: 'Typography, illustration, and print composition.',                       note: 'Nawroz Press & independent publishers · 2014—Now' },
    image:    { title: 'Photography',     desc: 'Lightroom editing, composites, and editorial retouching.',               note: 'Erbil & Kurdistan Region · 2018—Now' },
    logo:     { title: 'Logos',           desc: 'Marks, wordmarks, and visual identities — a decade of drawn signs.',    note: '2014—2025 · Various clients' },
    posters:  { title: 'Posters',         desc: 'Cultural, political, and typographic poster series.',                   note: 'Series · Erbil & Kurdistan Region' },
    social:   { title: 'Social',          desc: 'Instagram grids, campaigns, and digital storytelling.',                 note: '2023—Now · Various brands' },
    events:   { title: 'Events',          desc: 'Ceremony materials, banners, and event identity design.',                note: 'Conferences & cultural events · KRG' },
    stationery: { title: 'Stationery',    desc: 'Business cards, letterheads, invoices, and receipts.',                  note: '' },
    video:    { title: 'Video',           desc: 'Documentary edits, motion reels, and protocol media coverage.',         note: '2019—Now · KRG official media' },
    other:    { title: 'Other Works',     desc: 'Miscellaneous — flex banners, type experiments, and notes.',            note: 'Always ongoing' },
    certificate: { title: 'Certificates', desc: 'Recognition, awards, and studio credentials.',                           note: 'Selected · Studio archive' },
  };

  /* Rich portfolio-tab preview lives in the critical bundle so the very
     first hover works on a fresh Home / Design visit. Keep it under body: a
     fixed card must never be clipped by the rounded work scroller. */
  (function initTabHoverCards() {
    if (window.__bqTabCardsBound || !tabs.length) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    window.__bqTabCardsBound = true;

    const INFO = {
      all:        { tag: 'Full catalogue',        desc: 'Every discipline gathered in one place — the complete body of work.' },
      official:   { tag: 'Official · Editorial', desc: 'Editorial design — books, layouts, and official publications.' },
      book:       { tag: 'Print · Covers',        desc: 'Book covers — typography, illustration, and print composition.' },
      image:      { tag: 'Photography',            desc: 'Photo editing, composites, and editorial retouching.' },
      logo:       { tag: 'Brand identity',         desc: 'Logos, wordmarks, and visual identities drawn by hand.' },
      posters:    { tag: 'Print',                  desc: 'Cultural, political, and typographic poster series.' },
      social:     { tag: 'Digital',                desc: 'Social campaigns, grids, and digital storytelling.' },
      events:     { tag: 'Identity',               desc: 'Ceremony materials, banners, and event identity design.' },
      stationery: { tag: 'Stationery',             desc: 'Business cards, letterheads, invoices and receipts — the quiet system behind a brand.' },
      video:      { tag: 'Motion',                 desc: 'Documentary edits, motion reels, and media coverage.' },
      other:      { tag: 'Miscellany',             desc: 'Flex banners, type experiments, and the small things.' },
      certificate: { tag: 'Credentials',           desc: 'Recognition, awards, and studio credentials on paper.' },
    };

    const card = document.createElement('div');
    card.className = 'tab-card';
    card.setAttribute('role', 'tooltip');
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = `
      <span class="mono tab-card-tag"></span>
      <h4 class="tab-card-title"></h4>
      <p class="tab-card-desc"></p>`;
    document.body.appendChild(card);

    const tag = card.querySelector('.tab-card-tag');
    const title = card.querySelector('.tab-card-title');
    const desc = card.querySelector('.tab-card-desc');
    let activeTab = null;
    let hideTimer = 0;

    const translatedInfo = (filter) => {
      const lang = document.documentElement.dataset.lang || 'en';
      return window.TABCARD_I18N?.[lang]?.[filter] || INFO[filter];
    };
    const hide = (immediate = false) => {
      clearTimeout(hideTimer);
      const close = () => {
        card.classList.remove('is-shown');
        card.setAttribute('aria-hidden', 'true');
        activeTab?.removeAttribute('aria-describedby');
        activeTab = null;
      };
      if (immediate) close();
      else hideTimer = window.setTimeout(close, 120);
    };
    const show = (tab) => {
      const filter = tab.dataset.filter;
      const info = translatedInfo(filter);
      if (!info) return;
      clearTimeout(hideTimer);
      activeTab?.removeAttribute('aria-describedby');
      activeTab = tab;
      tag.textContent = info.tag;
      title.textContent = (tab.querySelector('.tab-label')?.textContent || filter).trim();
      desc.textContent = info.desc;
      card.id = 'portfolioTabPreview';
      tab.setAttribute('aria-describedby', card.id);
      card.style.visibility = 'hidden';
      card.classList.add('is-shown');
      card.setAttribute('aria-hidden', 'false');

      const tabRect = tab.getBoundingClientRect();
      const cardWidth = card.offsetWidth;
      const cardHeight = card.offsetHeight;
      let left = tabRect.right + 14;
      if (left + cardWidth > window.innerWidth - 12) left = tabRect.left - cardWidth - 14;
      const top = Math.max(12, Math.min(
        tabRect.top + (tabRect.height - cardHeight) / 2,
        window.innerHeight - cardHeight - 12,
      ));
      card.style.left = `${left}px`;
      card.style.top = `${top}px`;
      card.style.visibility = '';
    };

    tabs.forEach((tab) => {
      tab.addEventListener('mouseenter', () => show(tab));
      tab.addEventListener('mouseleave', () => hide());
      tab.addEventListener('focus', () => show(tab));
      tab.addEventListener('blur', () => hide());
      tab.addEventListener('click', () => hide(true));
    });
    card.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    card.addEventListener('mouseleave', () => hide());
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hide(true);
    });
  }());

  const getTabMeta = () =>
    (window.TAB_META_I18N && window.TAB_META_I18N[currentLang]) ||
    (window.TAB_META_I18N && window.TAB_META_I18N.en) || TAB_META;

  const updateTabHeader = (filter, total) => {
    const tm    = getTabMeta();
    const meta  = tm[filter] || TAB_META[filter] || tm.all;   // ai/stationery may only exist in the base TAB_META
    const title = document.getElementById('tabHeaderTitle');
    const desc  = document.getElementById('tabHeaderDesc');
    const note  = document.getElementById('tabHeaderNote');
    const ghost = document.getElementById('tabHeaderGhost');
    if (!title) return;
    title.textContent = meta.title;
    if (desc)  desc.textContent  = meta.desc || '';
    if (note)  note.textContent  = meta.note || '';
    if (ghost) ghost.dataset.ghost = '';
    title.classList.remove('anim-out');
    title.classList.add('anim-in');
    clearTimeout(updateTabHeader._t);
    updateTabHeader._t = setTimeout(() => {
      title.classList.remove('anim-in');
    }, 420);
  };
  const animateTabHeader = () => {
    const title = document.getElementById('tabHeaderTitle');
    if (!title) return;
    title.classList.remove('anim-in', 'anim-out');
    void title.offsetWidth;
    setTimeout(() => {
      title.classList.add('anim-in');
    }, 20);
  };

  const updateLoadMore = (total) => {
    const wrap = document.getElementById('loadMoreWrap');
    const info = document.getElementById('loadMoreInfo');
    const fill = document.getElementById('loadMoreFill');
    const btn  = document.getElementById('loadMoreBtn');
    const btnT = document.getElementById('loadMoreBtnText');
    if (!wrap) return;
    const remaining = total - currentShown;
    const pct = total > 0 ? Math.round(currentShown / total * 100) : 100;
    wrap.style.display = total > 0 ? 'flex' : 'none';
    wrap.classList.toggle('is-pending', total <= 0);
    wrap.setAttribute('aria-hidden', total > 0 ? 'false' : 'true');
    if (fill) fill.style.width = pct + '%';
    const d = window.BQ_DICT || {};
    const infoT = d['lm.info'] || '{shown} / {total} — {rem} remaining';
    const loadT = d['lm.load'] || 'Load {n} more';
    /* Sorani and Arabic count in their own digits, like the cards above the counter. */
    const own = (text) => (/^(ku|ar)$/.test(document.documentElement.dataset.lang || '') ? text.replace(/[0-9]/g, (n) => '٠١٢٣٤٥٦٧٨٩'[n]) : text);
    if (info) info.textContent = own(infoT.replace('{shown}', currentShown).replace('{total}', total).replace('{rem}', remaining));
    if (btn)  btn.style.display = remaining > 0 ? 'inline-flex' : 'none';
    if (btnT) btnT.textContent  = own(loadT.replace('{n}', Math.min(remaining, PAGE_SIZE)));
    // Show-less / collapse appear once the viewer has loaded past the first batch
    const less = document.getElementById('loadLessBtn');
    const coll = document.getElementById('loadCollapseBtn');
    const canCollapse = currentShown > PAGE_SIZE;
    if (less) less.style.display = canCollapse ? 'inline-flex' : 'none';
    if (coll) coll.style.display = canCollapse ? 'inline-flex' : 'none';
  };

  /* Re-render the grid showing exactly `n` cards (used by show-less/collapse). */
  const renderUpTo = (n) => {
    if (!gridEl) return;
    const workTrack = document.querySelector('#portfolio.paper-stack > .section.work.paper-sheet');
    if (workTrack) delete workTrack.dataset.overflowFloor;
    buildColumns(colCountForWidth());
    const matching = matchingCards();
    const target = Math.max(0, Math.min(n, matching.length));
    placeCards(matching.slice(0, target));
    currentShown = target;
    updateTabHeader(currentFilter, matching.length);
    updateLoadMore(matching.length);
  };
  const scrollToGridTop = (behavior = 'smooth') => {
    const workScroller = document.querySelector('.section.work > .paper-scroll');
    const head = workScroller?.querySelector(':scope > .section-head') || document.querySelector('.section.work > .section-head') || document.getElementById('tabHeader') || gridEl;
    if (!head) return;
    if (workScroller?.contains(head)) {
      const targetTop = head.classList?.contains('section-head') ? 0 : head.offsetTop;
      const paperTarget = head.classList?.contains('section-head') ? workScroller : head;
      /* Portfolio owns its tall reel. Ask its page-track mapper before the
         generic paper helper, which intentionally treats .work as non-inner. */
      if (window.__bqScrollWorkTarget?.(head, { behavior, block: 'start' })) return;
      if (window.__bqScrollPaperTarget?.(paperTarget, { behavior, block: 'start' })) return;
      workScroller.scrollTo({ top: Math.max(0, targetTop), behavior });
      return;
    }
    const topbar = document.querySelector('.rail');
    const topbarH = topbar && getComputedStyle(topbar).position === 'fixed'
      ? topbar.getBoundingClientRect().height
      : 0;
    /* the sticky tab circles sit BELOW the intro in the document — the offset
       is only needed when falling back to the tab header (they'd cover it) */
    const targetIsIntro = head.classList && head.classList.contains('section-head');
    const stickyTabs = (!targetIsIntro && isCompact()) ? document.querySelector('.section.work > .tabs-wrap') : null;
    const stickyTabsH = stickyTabs && getComputedStyle(stickyTabs).position === 'sticky'
      ? stickyTabs.getBoundingClientRect().height
      : 0;
    const gap = isCompact() ? 24 : 18;
    const y = head.getBoundingClientRect().top + window.scrollY - topbarH - stickyTabsH - gap;
    window.scrollTo({ top: Math.max(0, y), behavior });
  };
  window.__bqShowFewer  = () => { renderUpTo(Math.max(PAGE_SIZE, currentShown - PAGE_SIZE)); scrollToGridTop(); };
  window.__bqCollapseAll = () => { renderUpTo(PAGE_SIZE); scrollToGridTop(); };

  /* ===== JS MASONRY =====
     Cards are placed into column containers; each new card goes to the
     currently shortest column. Existing cards never move, so "Load more"
     always appends BELOW — the viewer scrolls down, never back up. */
  const gridEl = document.getElementById('grid');
  let mCols = [];      // column DOM elements
  let mHeights = [];   // tracked heights from exact manifest aspect ratios
  const CARD_GAP = 16;
  const CAPTION_EST = 48;
  /* A work's own name may take several lines, with its category under them. An estimate is
     enough here: it only keeps the columns level (13 px letters are about 6.6 px wide). */
  const captionHeight = (item, colWidth) => {
    const name = window.BQ_GALLERY?.nameIn?.(item.name, document.documentElement.dataset.lang);
    if (!name) return CAPTION_EST;
    const width = name.length * 6.6;
    return width + 60 < colWidth ? CAPTION_EST : CAPTION_EST + 14 + (Math.ceil(width / colWidth) - 1) * 17;
  };

  /* The gallery's own share of the growth every other card has (viewportContentScale): only
     beside the rail, and never more than the width carries on a monitor turned on its side. */
  const galleryGrow = () => {
    const w = window.__bqPageWidth?.() ?? window.innerWidth;
    return w >= 1025 ? Math.max(1, Math.round(Math.min(Number(window.__bqViewportGrow) || 1, w / 1200) * 100) / 100) : 1;
  };
  window.__bqGalleryGrow = galleryGrow;
  /* Columns follow the window's width, and its shape: a low window (a phone on its side, a
     shallow browser) takes one more, so a picture is not taller than what can be seen; a very
     wide one takes as many as its height calls for, instead of six enormous ones. */
  const colCountForWidth = () => {
    const w = window.__bqPageWidth?.() ?? window.innerWidth;
    const low = w > window.innerHeight * 1.6 && (Number(window.__bqViewportScale) || 1) <= .82 ? 1 : 0;
    if (w <= 560)  return 2;
    if (w <= 1024) return 3 + (w > 640 ? low : 0);
    if (w <= 1280) return 4 + low;
    if (w <= 1450) return 5 + low;
    return Math.max(6 + low, Math.min(14, Math.round(w / (320 * (window.__bqGalleryGrow?.() || 1)))));
  };

  let portfolioRevealObserver = null;
  let portfolioRevealFrame = 0;
  const pendingPortfolioReveals = new Map();
  const prepPortfolioReveal = (card, colIndex, media, rank) => {
    if (!card) return;
    card.classList.remove('portfolio-in');
    card.classList.add('portfolio-scroll-card');
    card.style.setProperty('--portfolio-delay', '0ms');

    pendingPortfolioReveals.set(card, matchMedia('(prefers-reduced-motion: reduce)').matches
      || !('IntersectionObserver' in window));
    if (portfolioRevealFrame) return;
    // All cards placed in this turn share one frame; registration still waits
    // until masonry has connected them and preserves the existing reveal mode.
    portfolioRevealFrame = requestAnimationFrame(() => {
      portfolioRevealFrame = 0;
      pendingPortfolioReveals.forEach((immediate, pendingCard) => {
        if (immediate) { pendingCard.classList.add('portfolio-in'); return; }
        if (!pendingCard.isConnected) return;
        if (!portfolioRevealObserver) {
          portfolioRevealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              entry.target.classList.add('portfolio-in');
              portfolioRevealObserver.unobserve(entry.target);
            });
          }, { threshold: 0.01, rootMargin: '0px 0px 18% 0px' });
        }
        portfolioRevealObserver.observe(pendingCard);
      });
      pendingPortfolioReveals.clear();
    });
  };

  const buildColumns = (n) => {
    if (!gridEl) return;
    gridEl.innerHTML = '';
    mCols = []; mHeights = [];
    for (let i = 0; i < n; i++) {
      const col = document.createElement('div');
      col.className = 'grid-col';
      gridEl.appendChild(col);
      mCols.push(col);
      mHeights.push(0);
    }
  };

  const placeCard = (entry, rank, colWidth, grow) => {
    let card = entry && entry.el;
    if (!card && entry && entry.item && window.__bqBuildGalleryCard) {
      card = window.__bqBuildGalleryCard(entry.item);
      entry.el = card;
    }
    if (!card) return;
    const heights = mHeights, cols = mCols;       // capture current layout refs
    let i = 0;
    for (let k = 1; k < heights.length; k++) if (heights[k] < heights[i]) i = k;
    const media = card.querySelector('img, video');
    if (media && media.tagName === 'IMG') {
      media.loading = 'lazy';
      media.fetchPriority = 'low';
    }
    cols[i].appendChild(card);
    const source = entry.item || {};
    const mediaWidth = Number(source.width) || Number(media && media.getAttribute('width')) || 4;
    const mediaHeight = Number(source.height) || Number(media && media.getAttribute('height')) || 5;
    heights[i] += Math.round(colWidth * mediaHeight / mediaWidth) + (captionHeight(source, colWidth / grow) + CARD_GAP) * grow;
    /* The small picture is 320 px wide. On a very large screen a column is wider than that, and
       there the card takes its original, which still loads only when it comes near. */
    if (media && media.tagName === 'IMG' && source.url && colWidth > 340 && !media.dataset.original) {
      media.dataset.original = 'true';
      media.src = source.url;
    }

    prepPortfolioReveal(card, i, media, rank);
  };

  // The column width is identical throughout a batch. Reading it after every
  // append forces layout once per card, which stalls a phone on "Load more".
  const placeCards = (entries, startRank = 0) => {
    if (!entries.length || !mCols.length) return;
    const gridWidth = gridEl.clientWidth || window.innerWidth;
    const colWidth = Math.max(1, (gridWidth - CARD_GAP * Math.max(0, mCols.length - 1)) / mCols.length);
    const grow = galleryGrow();   // read once: on a phone innerWidth lays the page out
    entries.forEach((entry, index) => placeCard(entry, startRank + index, colWidth, grow));
  };

  let categoryOrderSource = null, categoryOrderFilter = null, categoryOrder = [];
  const categoryFirst = new Map();
  const matchingCards = () => {
    const source = window.BQ_ALL_CARDS || [];
    if (source !== categoryOrderSource) {
      categoryOrderSource = source;
      categoryOrderFilter = null;
      categoryFirst.clear();
    }
    // A visit owns one order. Load-more, resizing and translated labels keep
    // that exact sequence; only entering a different tab creates a new one.
    if (categoryOrderFilter === currentFilter) return categoryOrder;
    let list = source.filter(e => currentFilter === 'all' || e.cat === currentFilter);
    const previousFirst = categoryFirst.get(currentFilter);
    if (categoryFirst.has(currentFilter)) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    if (currentFilter === 'all') {
      const stills = [], videos = [];
      list.forEach(e => (e.type === 'video' ? videos : stills).push(e));
      list = stills.concat(videos);
    }
    // Chance must not make a return look unchanged. Prefer another still in
    // All Work so its opening batch stays light; a tiny mixed set still varies.
    if (list.length > 1 && list[0] === previousFirst) {
      let swap = list.findIndex((entry, i) => i > 0 && entry.type === list[0].type);
      if (swap < 1) swap = 1;
      [list[0], list[swap]] = [list[swap], list[0]];
    }
    categoryOrder = list;
    categoryOrderFilter = currentFilter;
    categoryFirst.set(currentFilter, list[0]);
    return categoryOrder;
  };

  /* Keep the first visit reproducible and varied. Re-entered tabs shuffle
     their own lightweight record list without changing this source catalogue. */
  const shuffleAllCards = () => {
    const a = window.BQ_ALL_CARDS;
    if (!Array.isArray(a) || a.__bqShuffled) return;
    let seed = 0x0b047a5;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    Object.defineProperty(a, '__bqShuffled', { value: true });
    categoryOrderSource = null;
  };
  /* render the gallery. reset=true rebuilds columns (tab switch / resize). */
  window.__bqRenderGallery = (reset) => {
    if (!gridEl) return;
    if (reset) {
      shuffleAllCards();
      buildColumns(colCountForWidth());
      currentShown = 0;
    }
    const matching = matchingCards();
    /* A second batch continues the masonry: each card goes straight under the
       last card of the shortest column, so no column is left with a hole above
       the new work. Loaded fallback media can correct a card's ratio after
       placement, so start from the rendered heights — read every column once,
       before any append, rather than forcing layout between cards. */
    if (!reset && currentShown > 0 && mCols.length) {
      mHeights = mCols.map(col => col.offsetHeight);
    }
    const batch = matching.slice(currentShown, currentShown + PAGE_SIZE);
    placeCards(batch, currentShown);
    currentShown += batch.length;
    updateTabHeader(currentFilter, matching.length);
    updateLoadMore(matching.length);
  };

  const freezeWorkTrack = () => 0;
  const thawWorkTrack = (_track, after) => { after?.(); };

  // Re-translate the tab header + load-more in place when the language flips
  window.__bqRerenderChrome = () => {
    if (!gridEl) return;
    const total = matchingCards().length;
    updateTabHeader(currentFilter, total);
    updateLoadMore(total);
  };

  const setActiveTab = (tab) => {
    if (!tab) return;
    tabs.forEach(t => {
      t.classList.remove('is-active');
      t.setAttribute('aria-selected', 'false');
      t.setAttribute('tabindex', '-1');
    });
    tab.classList.add('is-active');
    tab.setAttribute('aria-selected', 'true');
    tab.setAttribute('tabindex', '0');
    if (gridEl) gridEl.setAttribute('aria-labelledby', tab.id);
    currentFilter = tab.dataset.filter;
    setDocTitle();
    window.__bqRenderGallery(true);
  };

  const activateTab = (tab, push) => {
    if (!tab) return;
    if (tab.classList.contains('is-active') && currentFilter === tab.dataset.filter) {
      if (push !== false) syncURL(!!push);
      return;
    }

    const currentScrollY = window.scrollY;

    // Lock grid height before clearing so document never collapses and scroll never clamps
    if (gridEl) {
      const curH = gridEl.offsetHeight;
      if (curH > 200) {
        gridEl.style.minHeight = curH + 'px';
      }
    }

    setActiveTab(tab);
    if (push !== false) {
      syncURL(!!push);
      window.__bqSound?.tab(tab.dataset.filter);
    }

    const lockScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const targetScroll = Math.min(currentScrollY, Math.max(0, maxScroll));
      if (Math.abs(window.scrollY - targetScroll) > 0.5) {
        window.scrollTo({ top: targetScroll, behavior: 'instant' });
      }
    };

    /* Choosing a category is asking to see that category — from its first
       piece. Holding the reader's old offset dropped them into the middle of
       the new set, past work they had never seen. The height lock still runs
       so the document cannot collapse mid-swap; only the destination changed.
       A restore from the URL keeps its position, since that IS the position
       being restored. */
    if (push === false) {
      lockScroll();
      requestAnimationFrame(() => {
        lockScroll();
        requestAnimationFrame(() => {
          if (gridEl) gridEl.style.minHeight = '';
          lockScroll();
        });
      });
      return;
    }

    lockScroll();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (gridEl) gridEl.style.minHeight = '';
        /* Computed rather than looked up. scrollToGridTop() finds the intro by
           querying the card's direct children, but the intro now lives inside
           the reel on desktop, so it fell through to a fallback that left the
           reader mid-set. The reel sits at its start when the page is scrolled
           to the track's own top, which is arithmetic the layout cannot
           mislead. */
        if (window.__bqResetWorkReel) window.__bqResetWorkReel();
        else scrollToGridTop('auto');
      });
    });
  };

  /* Rebuild only at a column breakpoint, before the deck's queued frame
     measures its track. Delaying this left phone columns at desktop width
     for one measurement and could move the reader into a later paper. The
     window's settled height can arrive after its resize event, so the layout
     scheduler asks once more. */
  const refitColumns = () => {
    if (!gridEl || !mCols.length) return;
    if (colCountForWidth() === mCols.length) return;
    const shown = currentShown;
    buildColumns(colCountForWidth());
    currentShown = 0;
    const entries = matchingCards().slice(0, shown);
    placeCards(entries);
    currentShown = entries.length;
    window.__bqRecutWorkReel?.();
    updateLoadMore(matchingCards().length);
  };
  window.addEventListener('resize', refitColumns, { passive: true });
  window.__bqViewportLayout?.subscribe(refitColumns);

  const clearWorkOverflowFloor = () => {
    const workTrack = document.querySelector('#portfolio.paper-stack > .section.work.paper-sheet');
    if (workTrack) delete workTrack.dataset.overflowFloor;
  };

  /* Load more — appends to the bottom of the shortest columns */
  /* Services follow the native paper track below. Click and keyboard
     controls can also select a chapter; hover never changes it. */

  document.getElementById('loadMoreBtn')?.addEventListener('click', () => {
    window.__bqPrepareWorkAppend?.();
    clearWorkOverflowFloor();
    window.__bqRenderGallery(false);
  });
  /* Show fewer (one batch) / collapse all the way back to the first batch */
  document.getElementById('loadLessBtn')?.addEventListener('click', () => window.__bqShowFewer());
  document.getElementById('loadCollapseBtn')?.addEventListener('click', () => window.__bqCollapseAll());

  tabs.forEach((tab, index) => {
    tab.id = tab.id || `portfolio-tab-${tab.dataset.filter || index}`;
    tab.setAttribute('aria-controls', 'grid');
    tab.setAttribute('tabindex', tab.classList.contains('is-active') ? '0' : '-1');
    tab.addEventListener('click', () => activateTab(tab, true));
    tab.addEventListener('keydown', (event) => {
      let next = index;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      tabs[next].focus();
      activateTab(tabs[next], true);
    });
  });

  /* Returning to a tab gives its works a fresh order, stable for that visit.
     The gallery shows one batch (PAGE_SIZE = 40) at a time; the reader
     taps "Load more" to reveal the next batch. No auto-infinite-scroll — the works
     never all load at once, and nothing swaps under the reader as they scroll. */

  /* Home top: the home room at scrollY 0, its first card at rest (the home has
     no hero any more). */
  window.__bqResetToHomeTop = () => {
    try { window.__bqCloseReader && window.__bqCloseReader(); } catch (e) {}
    try { window.__bqCloseWorkCase && window.__bqCloseWorkCase(); } catch (e) {}
    try { window.__bqCloseBehance && window.__bqCloseBehance(); } catch (e) {}
    const all = document.querySelector('.tab[data-filter="all"]');
    if (all && currentFilter !== 'all') setActiveTab(all);
    showRoom('design', false);
    const prefix = (currentLang && currentLang !== 'en') ? '/' + currentLang : '';
    try { history.replaceState(null, '', prefix || '/'); } catch (e) {}
    // The shared top action owns this reset too. Delayed retries would rewind
    // a new swipe immediately after returning to the foreground.
    window.__bqGoDocumentTop('auto');
    if (window.__bqOnScroll) window.__bqOnScroll();
  };
  /* The former name, for an enhancement bundle a browser may still hold. */
  window.__bqResetToHomeHero = window.__bqResetToHomeTop;

  /* An hour with no movement, in any room or layer, returns to the top of the
     home page (owner, 2026-11-23: thirty seconds cut visitors off mid-look). */
  (function homeTopIdle() {
    const IDLE_MS = 60 * 60 * 1000;
    let idleTimer = 0;
    let lastArm = 0;
    const homePath = () => ((currentLang && currentLang !== 'en') ? '/' + currentLang : '/');
    const atHomeTop = () => {
      if ((document.body.dataset.room || 'design') !== 'design') return false;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 4) return false;
      const path = (location.pathname.replace(/\/+$/, '') || '/');
      if (path !== (homePath().replace(/\/+$/, '') || '/')) return false;
      const sheetScrolled = Array.from(document.querySelectorAll(
        '.room:not(.is-hidden) .paper-scroll, .footer.footer-v249.paper-sheet > .paper-scroll'
      )).some((el) => el.scrollTop > 4);
      if (sheetScrolled) return false;
      if (document.getElementById('lbOverlay')?.classList.contains('is-open')) return false;
      if (document.getElementById('dash')?.classList.contains('is-open')) return false;
      if (document.body.classList.contains('menu-open')
        || document.body.classList.contains('menu-revealed')
        || document.body.classList.contains('menu-closing')) return false;
      if (document.getElementById('chat')?.classList.contains('is-open')) return false;
      if (document.getElementById('latestPanel')?.classList.contains('is-open')) return false;
      return true;
    };
    const armIdle = () => {
      const now = performance.now();
      if (idleTimer && now - lastArm < 400) return;
      lastArm = now;
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(returnHome, IDLE_MS);
    };
    const returnHome = () => {
      idleTimer = 0;
      if (atHomeTop()) { armIdle(); return; }
      try { document.getElementById('dashClose')?.click(); } catch (e) {}
      ['chat', 'latest', 'lang', 'social'].forEach((key) => {
        try { window.__bqPanels?.[key]?.(); } catch (e) {}
      });
      window.__bqResetToHomeTop();
      armIdle();
    };
    const onPointerMove = (event) => {
      if (event.movementX === 0 && event.movementY === 0) return;
      armIdle();
    };
    window.addEventListener('pointerdown', armIdle, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', armIdle, { passive: true });
    window.addEventListener('keydown', armIdle, { passive: true });
    window.addEventListener('touchmove', armIdle, { passive: true });
    window.addEventListener('scroll', armIdle, { passive: true });
    armIdle();
  })();

  /* ---------- COUNT UP (statistics) ---------- */
  /* Digits only. The "+" lives in its own span so it cannot shift as the
     figure climbs, and the hidden sizer keeps the column as wide as the
     final value (1,000) from the first frame. */
  const statDigits = (value) => (value >= 1000 ? value.toLocaleString('en-US') : String(value));
  const statMotionReduced = () => typeof matchMedia === 'function'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prepareStat = (el) => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const suffix = el.dataset.suffix || '';
    let live = el.querySelector('.stat-live');
    if (!live) {
      const digits = document.createElement('span');
      digits.className = 'stat-digits';
      const sizer = document.createElement('span');
      sizer.className = 'stat-sizer';
      sizer.setAttribute('aria-hidden', 'true');
      sizer.textContent = statDigits(target);
      live = document.createElement('span');
      live.className = 'stat-live';
      live.appendChild(document.createTextNode('0'));
      digits.setAttribute('aria-hidden', 'true');
      digits.append(sizer, live);
      const plus = document.createElement('span');
      plus.className = 'stat-plus';
      plus.setAttribute('aria-hidden', 'true');
      plus.textContent = suffix;
      const full = document.createElement('span');
      full.className = 'stat-final';
      full.textContent = statDigits(target) + suffix;
      /* Once, before the paper observer exists. Per-frame child replacement
         would refit the whole deck. The spoken name stays the final figure
         while the visible digits climb. */
      el.replaceChildren(digits, plus, full);
    }
    const text = live.firstChild;
    if (statMotionReduced()) {
      if (text.data !== statDigits(target)) text.data = statDigits(target);
      el.dataset.counted = '1';
    } else if (!el.dataset.counted && text.data !== '0') {
      text.data = '0';
    }
    return text;
  };
  const animateCount = (el) => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const text = prepareStat(el);
    if (statMotionReduced()) {
      if (text.data !== statDigits(target)) text.data = statDigits(target);
      el.dataset.counted = '1';
      return;
    }
    /* Writes the text node only. No layout or style reads in the frame, so
       the climb cannot fight the sheet's transform. */
    const duration = 780;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 1.55);
      const v = t >= 1 ? target : Math.round(eased * target);
      const value = statDigits(v);
      if (text.data !== value) text.data = value;
      if (t < 1) requestAnimationFrame(step);
    };
    if (text.data !== '0') text.data = '0';
    requestAnimationFrame(step);
  };

  /* ---------- REVEAL on scroll ---------- */
  const markReveal = () => {
    /* .card visibility is handled entirely by activateTab pagination — excluded here */
    document.querySelectorAll('.blog-card, .tl-item, .bio-card, .honor, .lang-item, .orgs li, .service, .qc-card, .stat, .studio-card, .studio-step, .studio-proof-item, .pj-cta-section')
      /* a deck card is drawn by the scroll: no timed fade inside one */
      .forEach(el => { if (!el.closest('.room > .section')) el.classList.add('reveal'); });
  };
  markReveal();

  let io;
  triggerReveals = () => {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          if (e.target.classList.contains('stat')) requestStatCount();
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal:not(.is-in)').forEach(el => io.observe(el));
  };

  // initial route — restore the room AND, in the Design Room, its tab from the URL path/hash
  const { room: startRoomRaw, tab: startTab } = parseRoute();
  const normalizedStartRoom = startRoomRaw;
  const startRoom = validRooms.includes(normalizedStartRoom) ? normalizedStartRoom : 'design';
  showRoom(startRoom);
  if (startRoom === 'portfolio' && startTab) {
    const t0 = Array.from(tabs).find((button) => button.dataset.filter === startTab);
    if (t0) activateTab(t0);
  }
  /* /design opens the Design Room at its hero; /design/<tab> lands on the gallery card. */
  if (normalizedStartRoom === 'portfolio' && startTab) {
    // Wait for the full sheet before resolving a deep link. A fixed 80 ms
    // timer can run while the critical-CSS gate still hides the gallery.
    // The room's deck measures its papers (and the scene cards above the
    // gallery their reading distance) in the frame after this event: land after.
    let restored = false;
    const restorePortfolio = () => {
      if (restored || document.documentElement.classList.contains('bq-css-pending')) return;
      restored = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (document.body.dataset.room !== 'portfolio') return;
        if (window.__bqResetWorkReel) window.__bqResetWorkReel();
        else scrollToGridTop('auto');
      }));
    };
    window.addEventListener('bq:css-ready', restorePortfolio, { once: true });
    window.addEventListener('load', restorePortfolio, { once: true });
    setTimeout(restorePortfolio, 80);
  }
  routerReady = true;   // from here on, language switches update the URL prefix

  /* The figures rise on their own (clip, transform, blur) for most of a
     second. Polling getComputedStyle / getBoundingClientRect every frame, and
     rewriting the digits while that entrance was still running, forced layout
     in the same frames the sheet was moving — the hitch at first appearance.
     The hidden sizer already holds the final width. Climb only after the
     entrance transitions have finished, and only write text from then on. */
  document.querySelectorAll('.practice-note .stat-num').forEach((numEl) => prepareStat(numEl));
  if (document.fonts && document.fonts.load) document.fonts.load('700 40px "Noto Kufi Arabic"').catch(() => {});
  const statFontReady = () => {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([
      document.fonts.load('700 40px "Noto Kufi Arabic"').catch(() => {}),
      new Promise((resolve) => { setTimeout(resolve, 600); }),
    ]);
  };
  const entranceSettled = (stat) => new Promise((resolve) => {
    if (statMotionReduced()) { resolve(); return; }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const watch = (retried) => {
      if (settled) return;
      const anims = typeof stat.getAnimations === 'function' ? stat.getAnimations() : [];
      const live = anims.filter((anim) => anim.playState === 'running' || anim.playState === 'pending');
      if (!live.length) {
        /* A delayed rise is not always listed until the delay ends. One
           recheck covers that; a second empty read means the entrance is over. */
        if (!retried) {
          const delay = parseFloat(stat.style.getPropertyValue('--bq-rise-delay')) || 0;
          setTimeout(() => watch(true), Math.min(720, delay + 48));
          return;
        }
        finish();
        return;
      }
      const cap = setTimeout(finish, 1600);
      Promise.all(live.map((anim) => anim.finished.catch(() => {}))).then(() => {
        clearTimeout(cap);
        finish();
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(() => watch(false)));
    setTimeout(finish, 1800);
  });
  const practiceStats = () => Array.from(document.querySelectorAll('#design.room:not(.is-hidden) > .practice-note .stat'));
  /* Phone paper is transformed and stacked, so IntersectionObserver can report
     the note while it is still off-screen or already finished. The live sheet's
     own box is the check: covered, hidden and measuring copies do not count. */
  const statPhone = () => typeof matchMedia === 'function'
    && matchMedia('(max-width: 820px), (hover: none), (pointer: coarse)').matches;
  const statsAreVisible = (sheet, stats) => {
    if (!sheet || sheet.classList.contains('is-paper-gone') || sheet.classList.contains('is-paper-measuring')) return false;
    const room = sheet.closest('.room');
    if (!room || room.classList.contains('is-hidden')) return false;
    const fade = parseFloat(sheet.style.getPropertyValue('--bq-fade')) || 0;
    if (fade > 0.12) return false;
    const vh = window.innerHeight || 1;
    const vw = window.innerWidth || 1;
    const sheetRect = sheet.getBoundingClientRect();
    if (sheetRect.height < 40 || sheetRect.top > vh * 0.45 || sheetRect.bottom < vh * 0.5) return false;
    const list = sheet.querySelector('.stats');
    const rect = (list || stats[0]).getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return false;
    const visH = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
    const visW = Math.min(rect.right, vw) - Math.max(rect.left, 0);
    if (visH < rect.height * 0.55 || visW < rect.width * 0.45) return false;
    const probe = stats[0].querySelector('.stat-num') || stats[0];
    const probeRect = probe.getBoundingClientRect();
    const hit = document.elementFromPoint(
      Math.min(vw - 2, Math.max(1, probeRect.left + probeRect.width / 2)),
      Math.min(vh - 2, Math.max(1, probeRect.top + probeRect.height / 2))
    );
    return Boolean(hit && sheet.contains(hit));
  };
  const releaseStatWatch = () => {
    const stats = practiceStats();
    if (!stats.length || !stats.every((stat) => stat.querySelector('.stat-num')?.dataset.counted)) return;
    window.removeEventListener('scroll', requestStatCount);
    window.removeEventListener('resize', requestStatCount);
    clearTimeout(statSettleTimer);
  };
  const queueStatCount = () => {
    const stats = practiceStats();
    if (!stats.length) { releaseStatWatch(); return; }
    const nums = stats.map((stat) => stat.querySelector('.stat-num')).filter(Boolean);
    if (!nums.length || nums.every((numEl) => numEl.dataset.counted)) { releaseStatWatch(); return; }
    if (nums.some((numEl) => numEl.dataset.armed)) return;
    const sheet = stats[0].closest('.section.practice-note');
    if (!statsAreVisible(sheet, stats)) {
      const top = sheet ? sheet.getBoundingClientRect().top : 9999;
      const vh = window.innerHeight || 1;
      /* The stack can still be settling on the frame the scroll stops. Keep
         looking while the note is actually on the phone, then give up until
         the next scroll so an off-screen sheet never counts. */
      if (top < vh * 0.85 && top > -40 && statTries < 8) {
        statTries += 1;
        clearTimeout(statRetry);
        statRetry = setTimeout(queueStatCount, 50);
      }
      return;
    }
    statTries = 0;
    /* Desktop still waits for the rise so the count does not run under the
       entrance. Phones paint the figures immediately, so visibility is enough. */
    if (!statPhone() && stats.some((stat) => !stat.classList.contains('is-risen'))) return;
    const begin = () => {
      if (!statsAreVisible(sheet, stats)) {
        nums.forEach((numEl) => { delete numEl.dataset.armed; });
        return;
      }
      nums.forEach((numEl) => {
        if (numEl.dataset.counted) return;
        numEl.dataset.counted = '1';
        animateCount(numEl);
      });
      releaseStatWatch();
    };
    if (statPhone() || statMotionReduced()) {
      begin();
      return;
    }
    if (nums.some((numEl) => numEl.dataset.armed)) return;
    nums.forEach((numEl) => { numEl.dataset.armed = '1'; });
    Promise.all([statFontReady(), ...stats.map((stat) => entranceSettled(stat))]).then(begin);
  };
  let statSettleTimer = 0;
  let statRetry = 0;
  let statTries = 0;
  const requestStatCount = () => {
    /* Phones keep emitting resize while the dock follows the browser bar.
       Resetting the wait on every one of those events postponed the count
       until the bar went still. One short wait is enough; desktop still
       waits for the scroll to pause so the entrance is not measured mid-move. */
    if (statPhone()) {
      if (statSettleTimer) return;
      statTries = 0;
      statSettleTimer = setTimeout(() => {
        statSettleTimer = 0;
        queueStatCount();
      }, 40);
      return;
    }
    clearTimeout(statSettleTimer);
    statTries = 0;
    statSettleTimer = setTimeout(queueStatCount, 180);
  };
  window.addEventListener('scroll', requestStatCount, { passive: true });
  window.addEventListener('resize', requestStatCount, { passive: true });
  triggerReveals();
  requestStatCount();

  /* ---------- Expose helpers for gallery.js ---------- */
  window.__bqRefreshReveal = () => { triggerReveals(); };

  window.__bqInitLightbox = () => {
    if (document.getElementById('lbOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'lbOverlay';
    overlay.className = 'lb-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('aria-describedby', 'lbCaption');
    overlay.inert = true;
    overlay.innerHTML = `
      <div class="lb-img-wrap" id="lbWrap">
        <button type="button" class="lb-close" id="lbClose" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        <span class="lb-status" id="lbStatus" role="status" aria-live="polite"></span>
        <button type="button" class="lb-retry" id="lbRetry" hidden>Try again</button>
        <span class="lb-caption" id="lbCaption" aria-live="polite"></span>
        <span class="lb-counter" id="lbCounter" aria-hidden="true"></span>
      </div>
      <button type="button" class="lb-prev" id="lbPrev" aria-label="Previous"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <button type="button" class="lb-next" id="lbNext" aria-label="Next"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    `;
    document.body.appendChild(overlay);

    const wrap = document.getElementById('lbWrap');
    const caption = document.getElementById('lbCaption');
    const counter = document.getElementById('lbCounter');
    const status = document.getElementById('lbStatus');
    const closeBtn = document.getElementById('lbClose');
    const prevBtn = document.getElementById('lbPrev');
    const nextBtn = document.getElementById('lbNext');
    const retryBtn = document.getElementById('lbRetry');
    let pool = [], cur = 0, lbMedia = null, lastFocus = null, lastRing = false;
    let releaseFallback = null, savedOverflow = '', loadTimer = null;
    const backgroundState = new Map();
    const isOpen = () => overlay.classList.contains('is-open');
    const locale = () => document.documentElement.dataset.lang || 'en';
    const message = (key) => {
      const messages = {
        en: ['Preview unavailable. Please try again.', 'Try again'],
        ku: ['پێشبینین بەردەست نییە. تکایە دووبارە هەوڵ بدەرەوە.', 'دووبارە هەوڵ بدەرەوە'],
        ar: ['المعاينة غير متاحة. يرجى المحاولة مرة أخرى.', 'حاول مرة أخرى'],
        kmr: ['Pêşdîtin ne berdest e. Dîsa biceribîne.', 'Dîsa biceribîne'],
        fr: ['Aperçu indisponible. Veuillez réessayer.', 'Réessayer'],
        tr: ['Önizleme kullanılamıyor. Lütfen tekrar deneyin.', 'Tekrar dene'],
        sv: ['Förhandsvisningen är inte tillgänglig. Försök igen.', 'Försök igen'],
      };
      return (messages[locale()] || messages.en)[key === 'retry' ? 1 : 0];
    };
    const syncLightboxA11y = () => {
      const dict = window.BQ_DICT || {};
      overlay.setAttribute('aria-label', dict['a11y.preview'] || 'Portfolio preview');
      closeBtn.setAttribute('aria-label', dict['a11y.close'] || 'Close');
      prevBtn.setAttribute('aria-label', dict['a11y.previous'] || 'Previous');
      nextBtn.setAttribute('aria-label', dict['a11y.next'] || 'Next');
      retryBtn.textContent = message('retry');
      if (isOpen()) {
        const item = pool[cur];
        const title = item.sourceEl?.dataset.title || item.title || '';
        caption.textContent = title;
        // A work's own name is read as it is written; a numbered title keeps the label's capitals.
        if (item.sourceEl ? 'named' in item.sourceEl.dataset : item.named) caption.dataset.named = '';
        else delete caption.dataset.named;
        if (lbMedia?.tagName === 'IMG') lbMedia.alt = title;
        const position = `${cur + 1} / ${pool.length}`;
        counter.textContent = /^(ku|ar)$/.test(locale())
          ? position.replace(/[0-9]/g, digit => '٠١٢٣٤٥٦٧٨٩'[digit]) : position;
        if (!retryBtn.hidden) status.textContent = message('error');
      }
    };
    syncLightboxA11y();
    window.__bqLangCb = window.__bqLangCb || [];
    window.__bqLangCb.push(syncLightboxA11y);

    const clearMedia = () => {
      clearTimeout(loadTimer);
      releaseFallback?.();
      releaseFallback = null;
      if (!lbMedia) return;
      const previous = lbMedia;
      lbMedia = null;
      previous.onload = previous.onloadeddata = previous.onloadedmetadata = previous.onerror = null;
      if (previous.tagName === 'VIDEO') {
        previous.pause();
        previous.removeAttribute('src');
        previous.load();
      }
      previous.remove();
    };
    const restoreBackground = () => {
      backgroundState.forEach((wasInert, element) => { element.inert = wasInert; });
      backgroundState.clear();
    };
    const close = () => {
      if (!isOpen()) return;
      window.__bqSound?.cue('sleeve', { rate: .84, gain: .8 });
      overlay.classList.remove('is-open');
      clearMedia();
      document.body.style.overflow = savedOverflow;
      restoreBackground();
      if (lastFocus?.isConnected && typeof lastFocus.focus === 'function') {
        /* With the ring it had. Escape after a click made the work a keyboard's stop, and the
           scene it stands in ran to the work's own point: the page jumped under the visitor. */
        window.__bqFocus(lastFocus, lastRing);
      } else if (overlay.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      overlay.setAttribute('aria-hidden', 'true');
      overlay.inert = true;
      lastFocus = null;
    };
    const show = (index, focus = false) => {
      if (!pool.length) return;
      const opening = !isOpen();
      window.__bqSound?.cue(opening ? 'sleeve' : 'photo', { late: 900 });
      const ring = window.__bqRing(document.activeElement);
      if (opening) {
        lastFocus = document.activeElement;
        lastRing = ring;
        savedOverflow = document.body.style.overflow;
        Array.from(document.body.children).forEach(element => {
          if (element === overlay || /^(SCRIPT|STYLE|LINK)$/.test(element.tagName)) return;
          backgroundState.set(element, element.inert);
          element.inert = true;
        });
        document.dispatchEvent(new CustomEvent('bq:lightbox-open'));
      }
      cur = ((index % pool.length) + pool.length) % pool.length;
      clearMedia();
      overlay.inert = false;
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      prevBtn.hidden = nextBtn.hidden = pool.length < 2;
      retryBtn.hidden = true;
      wrap.setAttribute('aria-busy', 'true');
      status.textContent = (window.BQ_DICT || {})['cert.loading'] || 'Loading…';
      status.hidden = false;
      syncLightboxA11y();

      const item = pool[cur];
      const media = document.createElement(item.type === 'video' ? 'video' : 'img');
      lbMedia = media;
      media.style.opacity = '0';
      const ready = () => {
        // A slow response from an earlier slide must never mutate the new one.
        if (lbMedia !== media || !isOpen()) return;
        clearTimeout(loadTimer);
        media.style.opacity = '1';
        status.hidden = true;
        retryBtn.hidden = true;
        wrap.setAttribute('aria-busy', 'false');
      };
      const failed = () => {
        if (lbMedia !== media || !isOpen()) return;
        clearTimeout(loadTimer);
        wrap.setAttribute('aria-busy', 'false');
        media.style.opacity = '0';
        status.textContent = message('error');
        status.hidden = false;
        retryBtn.hidden = false;
      };
      if (item.type === 'video') {
        media.controls = true;
        media.setAttribute('controlslist', 'nodownload');
        media.autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
        media.playsInline = true;
        media.preload = 'metadata';
        media.title = item.title || '';
        media.onloadedmetadata = ready;
        media.onloadeddata = ready;
        // The film's cover stands in its place, at the film's own size, until the film is there.
        const film = window.BQ_GALLERY?.COLLECTIONS?.video?.dimensions?.[item.full.split('/').pop()];
        if (film?.poster) {
          media.poster = film.poster;
          media.style.setProperty('--film-h', film.height + 'px');
          media.style.opacity = '1';
          status.hidden = true;
        }
      } else {
        media.alt = item.sourceEl?.dataset.title || item.title || '';
        media.decoding = 'async';
        media.onload = ready;
      }
      const gallery = window.BQ_GALLERY;
      const raw = item.raw || (gallery && item.full.startsWith(gallery.MEDIA_BASE + '/')
        ? gallery.RAW_BASE + item.full.slice(gallery.MEDIA_BASE.length) : '');
      if (gallery?.bindMediaFallback) {
        releaseFallback = gallery.bindMediaFallback(media, [raw], failed);
      } else media.onerror = failed;
      wrap.insertBefore(media, status);
      media.src = item.full;
      // A stalled connection leaves a usable retry control instead of an
      // indefinite blank modal. A later successful load still clears it.
      loadTimer = setTimeout(failed, 20000);
      if (opening || focus) requestAnimationFrame(() => { if (isOpen()) window.__bqFocus(closeBtn, ring); });
    };
    const openPool = (items, index = 0) => {
      if (!Array.isArray(items) || !items.length) return;
      const nextPool = items.filter(item => item && typeof item.full === 'string' && item.full);
      if (!nextPool.length) return;
      pool = nextPool;
      show(Number.isFinite(Number(index)) ? Math.trunc(Number(index)) : 0, true);
    };
    window.__bqOpenLightboxPool = openPool;
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    prevBtn.addEventListener('click', () => show(cur - 1));
    nextBtn.addEventListener('click', () => show(cur + 1));
    retryBtn.addEventListener('click', () => show(cur, true));
    document.addEventListener('bq:route', close);
    document.addEventListener('keydown', event => {
      if (!isOpen()) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      const isRTL = document.documentElement.dir === 'rtl';
      // The arrow keys retain their native seeking behavior on video controls.
      if (!event.target.closest('video') && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        show(cur + (isRTL ? -direction : direction));
      }
      if (event.key === 'Tab') {
        const focusable = Array.from(overlay.querySelectorAll('button:not([disabled]), video[controls]'))
          .filter(element => !element.hidden && element.getClientRects().length);
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (!first) return;
        if (event.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
          event.preventDefault(); first.focus();
        }
      }
    });

    let touchStart = null;
    wrap.addEventListener('touchstart', event => {
      touchStart = event.touches.length === 1 && !event.target.closest('video, button')
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
    }, { passive: true });
    wrap.addEventListener('touchend', event => {
      if (!touchStart || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX - touchStart.x;
      const dy = event.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        const next = dx < 0 ? 1 : -1;
        show(cur + (document.documentElement.dir === 'rtl' ? -next : next));
      }
    }, { passive: true });
    wrap.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });

    document.addEventListener('click', event => {
      const card = event.target.closest('#grid .card--photo');
      if (!card) return;
      /* .card-open is a link to the work's own page. A plain click stays in
         the lightbox; a new-tab / new-window click is left to the browser. */
      if (event.target.closest('a.card-open')) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
      }
      // Masonry columns rearrange the DOM. Follow catalogue order so previous
      // and next remain predictable after filtering or changing screen width.
      // Works whose cards are not loaded yet count too: the number here is the number of the tab.
      const entries = matchingCards();
      const items = entries.map(entry => (entry.el ? {
        full: entry.el.dataset.full, title: entry.el.dataset.title,
        raw: entry.el.dataset.raw,
        type: entry.el.dataset.type || 'image', sourceEl: entry.el,
      } : {
        full: entry.item.url, raw: entry.item.rawUrl, type: entry.item.type,
        named: !!entry.item.name, get title() { return entry.title; },
      }));
      openPool(items, Math.max(0, entries.findIndex(entry => entry.el === card)));
    });
  };

  /* ---------- INDEX LAYOUT (interactive hover preview) ---------- */
  /* highlight one word in the title with gold italic */
  const highlightTitle = (title) => {
    /* Titles can come from the CMS. Escape every word before adding the one
       presentation-only span so highlighting can never turn authored text
       into executable markup. */
    const escapeTitle = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
    const words = String(title ?? '').split(' ');
    if (words.length < 2) return escapeTitle(words[0] || '');
    const i = Math.floor(words.length / 2);
    return words.map((word, index) => index === i
      ? `<span class="hl">${escapeTitle(word)}</span>`
      : escapeTitle(word)).join(' ');
  };

  const initIndex = (rootId, ghostId, render) => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const rows  = root.querySelectorAll('.index-row');
    const card  = root.querySelector('.index-card');
    const ghost = document.getElementById(ghostId);
    let swapTimer;

    const setPreview = (row) => {
      const d = row.dataset;
      card.classList.add('swapping');
      if (ghost) ghost.textContent = d.num;
      if (d.accent) card.style.background = d.accent;
      clearTimeout(swapTimer);
      swapTimer = setTimeout(() => {
        render(d);
        card.classList.remove('swapping');
      }, 180);
    };
    /* The preview is a live region for the entry a reader chooses. The walk
       below changes it on its own, which must not be read out every few
       seconds, so only a chosen entry is announced. */
    const live = card.closest('[aria-live]');
    const activate = (row, announce = true) => {
      if (live) live.setAttribute('aria-live', announce ? 'polite' : 'off');
      rows.forEach(r => r.classList.remove('is-active'));
      row.classList.add('is-active');
      setPreview(row);
    };
    const list = Array.from(rows);
    list.forEach((row) => {
      const mark = document.createElement('i');
      mark.className = 'index-row-line';
      mark.setAttribute('aria-hidden', 'true');
      row.appendChild(mark);
    });
    const walk = window.__bqStageWalk?.({
      stage: root,
      count: () => list.length,
      current: () => Math.max(0, list.findIndex(r => r.classList.contains('is-active'))),
      select: (index) => activate(list[index], false),
      line: (index) => list[index].querySelector('.index-row-line'),
    });
    rows.forEach(row => {
      row.addEventListener('mouseenter', () => activate(row));
      row.addEventListener('focus', () => activate(row));
      row.addEventListener('click', (e) => { e.preventDefault(); activate(row); walk?.holdFor(12000); });
    });
  };

  /* Blog index is rendered & paginated by enhance.js (window.__bqHighlightTitle reused there) */
  window.__bqHighlightTitle = highlightTitle;

  /* Honors index — language-aware preview card */
  const honorRender = (d) => {
    const dict = window.BQ_DICT || {};
    const tr = (window.HONORS_I18N && window.HONORS_I18N[currentLang] && window.HONORS_I18N[currentLang][d.num]) || null;
    const title = (tr && tr.title) || d.title;
    const sub   = (tr && tr.sub)   || d.sub;
    const tag   = (tr && tr.tag)   || d.tag;
    const loc   = (s) => (currentLang === 'ku' || currentLang === 'ar') ? String(s).replace(/[0-9]/g, x => '٠١٢٣٤٥٦٧٨٩'[x]) : String(s);
    /* "Jan 2026": the month from the journal's own twelve, in the page's language */
    const [, month, year] = /^(?:([A-Z][a-z]{2}) )?(\d{4})$/.exec(d.date || '') || [];
    const at    = month ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(month) / 3 : -1;
    const when  = [(dict['blog.months'] || '').split('|')[at], year].filter(Boolean).join(' ').toLocaleUpperCase(currentLang === 'tr' ? 'tr' : 'en');
    const set = (id, v, html) => { const el = document.getElementById(id); if (el) { if (html) el.innerHTML = v; else el.textContent = v; } };
    /* An honour whose date is not recorded keeps its number and drops the year. */
    const vol = dict['hon.vol'] || 'AWARD №{num} · {year}';
    set('hcVol',  (year ? vol : vol.replace(/\s*·\s*\{year\}/, '')).replace('{num}', loc(d.num)).replace('{year}', loc(when)));
    set('hcTitle', highlightTitle(title), true);
    set('hcSub',  sub);
    set('hcMeta', (dict['hon.issued'] || 'ISSUED BY {tag}').replace('{tag}', tag.toLocaleUpperCase(currentLang === 'tr' ? 'tr' : 'en')));
    set('hcBig',  `№ ${loc(d.num)}`);
    const ic = document.getElementById('hcIcon');
    if (ic && d.icon) ic.className = `fa-solid ${d.icon} index-card-icon`;
  };
  initIndex('honorsIndex', 'honorGhost', honorRender);
  const honorsRoot = document.getElementById('honorsIndex');
  window.__bqRenderActiveHonor = () => {
    if (!honorsRoot) return;
    const act = honorsRoot.querySelector('.index-row.is-active') || honorsRoot.querySelector('.index-row');
    if (act) honorRender(act.dataset);
  };
  window.__bqRenderActiveHonor();

  /* ---------- Pitch form ---------- */
  const form = document.getElementById('pitchForm');
  const status = document.getElementById('pitchStatus');
  if (form) {
    const pitchCopy = {
      en: { missing: 'Please add your name, email and a short message.', email: 'Please enter a valid email address.', sending: 'Sending your pitch…', success: 'Thank you — your pitch is saved in my studio inbox. I aim to reply within 48 hours.', failure: 'Your pitch could not be sent. Your text is saved here; please try again or email hello@bqurtas.com.', timeout: 'Sending took too long to confirm. Your text is saved here; contact hello@bqurtas.com if you need help.' },
      ku: { missing: 'تکایە ناو، ئیمەیڵ\u00a0و پەیامێکی کورت بنووسە.', email: 'تکایە ناونیشانێکی دروستی ئیمەیڵ بنووسە.', sending: 'پەیامەکەت دەنێردرێت…', success: 'سوپاس — پەیامەکەت لە سندووقی ستۆدیۆکەم پاشەکەوت کرا. هەوڵ دەدەم لە ٤٨ کاتژمێردا وەڵام بدەمەوە.', failure: 'پەیامەکەت نەنێردرا. دەقەکەت لێرە ماوەتەوە؛ تکایە دووبارە هەوڵ بدەوە یان ئیمەیڵ بنێرە بۆ hello@bqurtas.com.', timeout: 'پشتڕاستکردنەوەی ناردن زۆری خایاند. دەقەکەت لێرە ماوەتەوە؛ بۆ یارمەتی ئیمەیڵ بنێرە بۆ hello@bqurtas.com.' },
      kmr: { missing: 'Ji kerema xwe nav, e-name û peyameke kurt binivîse.', email: 'Ji kerema xwe navnîşaneke e-nameyê ya derbasdar binivîse.', sending: 'Peyama te tê şandin…', success: 'Spas — peyama te di qutiya stûdyoya min de hat tomarkirin. Ez hewl didim di nav 48 saetan de bersiv bidim.', failure: 'Peyama te nehat şandin. Nivîsa te li vir maye; dîsa biceribîne an e-nameyê bişîne hello@bqurtas.com.', timeout: 'Piştrastkirina şandinê pir dirêj kir. Nivîsa te li vir maye; ji bo alîkariyê binivîse hello@bqurtas.com.' },
      ar: { missing: 'يرجى إدخال اسمك وبريدك الإلكتروني ورسالة قصيرة.', email: 'يرجى إدخال عنوان بريد إلكتروني صالح.', sending: 'جارٍ إرسال رسالتك…', success: 'شكراً — حُفظت رسالتك في صندوق الاستوديو. أسعى للرد خلال ٤٨ ساعة.', failure: 'تعذر إرسال رسالتك. ما زال نصك هنا؛ حاول مجدداً أو راسل hello@bqurtas.com.', timeout: 'استغرق تأكيد الإرسال وقتاً طويلاً. ما زال نصك هنا؛ للمساعدة راسل hello@bqurtas.com.' },
      fr: { missing: 'Indiquez votre nom, votre adresse e-mail et un court message.', email: 'Indiquez une adresse e-mail valide.', sending: 'Envoi de votre message…', success: 'Merci — votre message est enregistré dans la boîte du studio. Je vise une réponse sous 48 heures.', failure: 'Votre message n’a pas pu être envoyé. Votre texte est conservé ici ; réessayez ou écrivez à hello@bqurtas.com.', timeout: 'L’envoi n’a pas pu être confirmé à temps. Votre texte est conservé ici ; contactez hello@bqurtas.com si besoin.' },
      tr: { missing: 'Lütfen adınızı, e-posta adresinizi ve kısa bir mesaj yazın.', email: 'Lütfen geçerli bir e-posta adresi girin.', sending: 'Mesajınız gönderiliyor…', success: 'Teşekkürler — mesajınız stüdyo gelen kutuma kaydedildi. 48 saat içinde yanıt vermeyi hedefliyorum.', failure: 'Mesajınız gönderilemedi. Metniniz burada duruyor; tekrar deneyin veya hello@bqurtas.com adresine yazın.', timeout: 'Gönderimin onaylanması çok uzun sürdü. Metniniz burada duruyor; yardım için hello@bqurtas.com adresine yazın.' },
      sv: { missing: 'Ange ditt namn, din e-postadress och ett kort meddelande.', email: 'Ange en giltig e-postadress.', sending: 'Skickar ditt meddelande…', success: 'Tack — ditt meddelande har sparats i studions inkorg. Jag siktar på att svara inom 48 timmar.', failure: 'Ditt meddelande kunde inte skickas. Din text finns kvar här; försök igen eller skriv till hello@bqurtas.com.', timeout: 'Det tog för lång tid att bekräfta sändningen. Din text finns kvar här; kontakta hello@bqurtas.com om du behöver hjälp.' }
    };
    const showPitchStatus = (kind) => {
      if (!status) return;
      const copy = pitchCopy[currentLang] || pitchCopy.en;
      status.style.color = ['sending', 'success'].includes(kind) ? 'var(--gold)' : 'var(--ember)';
      const icon = document.createElement('i');
      icon.className = `fa-solid ${kind === 'sending' ? 'fa-spinner fa-spin' : kind === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}`;
      icon.setAttribute('aria-hidden', 'true');
      status.replaceChildren(icon, document.createTextNode(` ${copy[kind]}`));
    };
    let pitchSending = false;
    let pitchRequest = null;
    form.addEventListener('input', (event) => {
      if (event.target && event.target.removeAttribute) event.target.removeAttribute('aria-invalid');
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (pitchSending) return;
      // Safe readers: optional brief fields may be hidden or absent in older cached markup.
      const val = (sel) => { const el = form.querySelector(sel); return el ? el.value.trim() : ''; };
      const chk = (sel) => { const el = form.querySelector(sel); return !!(el && el.checked); };
      const name = val('#pName');
      const email = val('#pEmail');
      const message = val('#pMessage');
      const type = val('#pType') || 'Project enquiry';   // optional now
      const required = [['#pName', name], ['#pEmail', email], ['#pMessage', message]];
      const invalidEmail = !!email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const invalid = required.filter(([selector, value]) => !value || (selector === '#pEmail' && invalidEmail));
      required.forEach(([selector]) => {
        const field = form.querySelector(selector);
        if (field) field.setAttribute('aria-invalid', invalid.some(([id]) => id === selector) ? 'true' : 'false');
      });
      if (invalid.length) {
        showPitchStatus(!name || !email || !message ? 'missing' : 'email');
        const first = form.querySelector(invalid[0][0]);
        if (first) first.focus();
        return;
      }
      const fields = {
        company:      val('#pCompany'),
        phone:        val('#pPhone'),
        project_type: type,
        budget:       val('#pBudget'),
        timeline:     val('#pTimeline'),
        heard_about:  val('#pHear'),
        references:   val('#pRefs'),
        nda:          chk('#pNDA'),
        website:      val('#pWebsite'),
        lang:         currentLang
      };
      const payload = JSON.stringify({ name, email, message, ...fields });
      // Reuse an opaque ID only for the identical draft after an uncertain
      // network response; the server makes these retries idempotent.
      if (!pitchRequest || pitchRequest.payload !== payload) pitchRequest = { payload, id: crypto.randomUUID() };
      const requestId = pitchRequest.id;
      const submit = form.querySelector('[type="submit"]');
      const wasDisabled = !!(submit && submit.disabled);
      // Keep every draft field if the visitor edits anything while delivery is pending.
      const snapshot = Array.from(form.elements).filter(el => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))
        .map(el => ({ el, value: el.value, checked: el.checked }));
      const controller = new AbortController();
      let timedOut = false;
      let timeout;
      pitchSending = true;
      form.setAttribute('aria-busy', 'true');
      if (submit) submit.disabled = true;
      showPitchStatus('sending');
      try {
        const deadline = new Promise((resolve, reject) => {
          timeout = setTimeout(() => {
            timedOut = true;
            controller.abort();
            reject(new Error('pitch-timeout'));
          }, 15_000);
        });
        const delivery = fetch('/api/contact', {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ request_id: requestId, name, email, message, ...fields }),
          signal: controller.signal
        }).then(async response => {
          if (!response.ok) throw new Error('pitch-http-error');
          const result = await response.json();
          if (!result || result.ok !== true || result.status !== 'stored') throw new Error('pitch-rejected');
        });
        await Promise.race([delivery, deadline]);
        if (pitchRequest && pitchRequest.id === requestId) pitchRequest = null;
        showPitchStatus('success');
        window.__bqSound?.cue('sent');
        if (snapshot.every(({ el, value, checked }) => el.value === value && el.checked === checked)) form.reset();
      } catch (error) {
        showPitchStatus(timedOut ? 'timeout' : 'failure');
      } finally {
        clearTimeout(timeout);
        pitchSending = false;
        form.removeAttribute('aria-busy');
        if (submit) submit.disabled = wasDisabled;
      }
    });
  }

  /* Keep the original name-card hover reliable without changing its design. */
  const railLogoProfile = document.getElementById('railLogo');
  const hoverProfileCard = document.getElementById('profileCard');
  if (railLogoProfile && hoverProfileCard) {
    let profileHoverTimer = null;
    const showProfileCard = () => {
      clearTimeout(profileHoverTimer);
      hoverProfileCard.classList.add('is-shown');
      hoverProfileCard.setAttribute('aria-hidden', 'false');
    };
    const hideProfileCard = () => {
      clearTimeout(profileHoverTimer);
      profileHoverTimer = setTimeout(() => {
        hoverProfileCard.classList.remove('is-shown');
        hoverProfileCard.setAttribute('aria-hidden', 'true');
      }, 260);
    };
    railLogoProfile.addEventListener('mouseenter', showProfileCard);
    railLogoProfile.addEventListener('mouseover', showProfileCard);
    railLogoProfile.addEventListener('focusin', showProfileCard);
    railLogoProfile.addEventListener('mouseleave', hideProfileCard);
    railLogoProfile.addEventListener('focusout', hideProfileCard);
    hoverProfileCard.addEventListener('mouseenter', showProfileCard);
    hoverProfileCard.addEventListener('mouseleave', hideProfileCard);
  }

});

/* =========================================================
   AI pill — tap to reveal "Shaping the future" (reliable on
   touch, where :focus on a <span> is flaky on iOS)
   ========================================================= */
(function aiPill() {
  var pill = document.querySelector('.hero-services-ai');
  if (!pill) return;
  // TAP / CLICK toggles on EVERY device — the reliable primary path (works on a
  // phone tap whether or not the browser falsely reports hover capability).
  var setOpen = function (open) {
    pill.classList.toggle('is-open', open);
    pill.setAttribute('aria-expanded', String(open));
  };
  pill.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!pill.classList.contains('is-open')); });
  document.addEventListener('click', function (e) { if (!pill.contains(e.target)) setOpen(false); });
  // Desktop bonus: also reveal while the real mouse hovers.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    pill.addEventListener('mouseenter', function () { setOpen(true); });
    pill.addEventListener('mouseleave', function () { setOpen(false); });
  }
})();

/* =========================================================
   Scroll cues — tap "SCROLL" (hero) or the room-hero cue to
   glide down past the hero to the content below it
   ========================================================= */
(function scrollCues() {
  const glide = (cue) => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const hero = cue.closest('.hero, .room-hero, .pencemor-hero');
    const nextPaper = hero?.nextElementSibling;
    if (nextPaper && window.__bqScrollPaperTarget?.(nextPaper, { behavior, block: 'start' })) {
      window.__bqNoSnap = true;
      setTimeout(() => { window.__bqNoSnap = false; }, 1100);
      return;
    }
    const top = hero ? Math.max(0, hero.getBoundingClientRect().bottom + window.scrollY - 2)
                     : window.scrollY + window.innerHeight * 0.9;
    window.__bqNoSnap = true;                       // don't let the hero-snap fight this deliberate scroll-down
    window.scrollTo({ top, behavior });
    setTimeout(() => { window.__bqNoSnap = false; }, 900);
  };
  document.querySelectorAll('.hero-meta--br, .hero-scrolldown, .room-hero-scroll').forEach((cue) => {
    cue.style.cursor = 'pointer';
    cue.setAttribute('role', 'button');
    cue.setAttribute('tabindex', '0');
    cue.removeAttribute('aria-hidden');
    cue.setAttribute('data-i18n-aria', 'hero.scroll');
    cue.setAttribute('aria-label', (window.BQ_DICT && window.BQ_DICT['hero.scroll']) || 'Scroll down');
    cue.addEventListener('click', () => glide(cue));
    cue.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); glide(cue); } });
  });
})();

/* ---- Hero — reliable static portrait, with no scroll-linked style work ---- */
document.getElementById('heroPortrait')?.classList.add('is-in');

/* =========================================================
   SCENES — time inside a pinned card.
   window.__bqScenes is the registry the scene chunks call and
   the loader that brings them in, one chunk per room. The
   paper deck below (createScene, bindStack) owns the scene
   distance, its progress and every render: no scroll listener
   of its own, no frame loop, no layout read while scrolling.
   ========================================================= */
(function sceneEngine() {
  if (window.__bqScenes) return;
  const html = document.documentElement;
  const factories = new Map();
  const scripts = new Map();
  /* Chunks are classic scripts appended in order. They carry the page's
     nonce (strict-dynamic admits them anyway). */
  const nonce = document.currentScript?.nonce
    || document.querySelector('script[nonce]')?.nonce || '';
  const roomCards = (roomId) => {
    const room = roomId ? document.getElementById(roomId) : null;
    return room ? [...room.querySelectorAll(':scope > .paper-sheet[data-scene]')] : [];
  };
  /* Each URL once, exactly as written in index.html (the build adds ?v=). */
  const attach = (src) => {
    if (!src) return Promise.resolve(true);
    if (!scripts.has(src)) {
      scripts.set(src, new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = false;
        if (nonce) script.nonce = nonce;
        script.addEventListener('load', () => resolve(true), { once: true });
        script.addEventListener('error', () => resolve(false), { once: true });
        (document.head || document.body).appendChild(script);
      }));
    }
    return scripts.get(src);
  };
  const api = {
    version: 1,
    define(name, factory) {
      if (typeof name !== 'string' || !name || typeof factory !== 'function' || factories.has(name)) return;
      factories.set(name, factory);
      document.querySelectorAll('[data-scene]').forEach((sheet) => {
        if (sheet.dataset.scene === name) sheet.__bqSceneCard?.adopt(factory);
      });
    },
    get: (name) => factories.get(name),
    info(sheet) {
      const state = sheet?.__bqScene;
      return state
        ? { name: state.name, start: state.start, length: state.length, hold: state.hold, p: state.p }
        : null;
    },
    cards: roomCards,
    load(roomId) {
      const common = document.querySelector('main[data-scene-common]')?.getAttribute('data-scene-common') || '';
      const room = roomId ? document.getElementById(roomId) : null;
      const host = room?.hasAttribute('data-scene-src') ? room : room?.querySelector('[data-scene-src]');
      const own = host?.getAttribute('data-scene-src') || '';
      return Promise.all([attach(common), attach(own === common ? '' : own)])
        .then((loaded) => loaded.every(Boolean));
    },
    wake(sheet) {
      sheet?.__bqSceneCard?.wake();
    },
  };
  window.__bqScenes = api;

  /* The first room loads once the stylesheet gate has opened and the opening
     has lifted (the deck renders no scene while html.film-splashing). After
     that, every room the router opens loads its own chunk. */
  let open = false;
  const activeRoom = () => document.querySelector('.room:not(.is-hidden)')?.id || html.dataset.room || 'design';
  const begin = () => {
    if (open) return;
    open = true;
    const room = activeRoom();
    api.load(room);
    /* The full first render waited for the opening; ask for it now. */
    roomCards(room).forEach((sheet) => api.wake(sheet));
  };
  const afterOpening = () => {
    if (!html.classList.contains('film-splashing') || typeof MutationObserver !== 'function') {
      begin();
      return;
    }
    const watch = new MutationObserver(() => {
      if (html.classList.contains('film-splashing')) return;
      watch.disconnect();
      begin();
    });
    watch.observe(html, { attributes: true, attributeFilter: ['class'] });
  };
  /* The opening is film.js's; it claims it (window.__bqFilmSplash) or lifts it at once.
     Every deferred script has run, or failed to load or parse, by DOMContentLoaded, so an
     opening nobody claimed is lifted here; and one whose own failsafe has run out (it was
     seen, then stalled) is lifted too. Either way the page and its scenes are never held. */
  const liftOpening = () => {
    if (!html.classList.contains('film-splashing')) return;
    html.classList.remove('film-splashing');
    document.getElementById('filmSplash')?.remove();
  };
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.__bqFilmSplash) liftOpening();
  }, { once: true });
  document.getElementById('filmSplash')?.addEventListener('animationend', (event) => {
    if (event.animationName === 'film-splash-failsafe-seen' || !window.__bqFilmSplash) liftOpening();
  });
  if (html.classList.contains('bq-css-ready')) afterOpening();
  else window.addEventListener('bq:css-ready', afterOpening, { once: true });
  document.addEventListener('bq:route', (event) => {
    if (open) api.load(event?.detail?.room || activeRoom());
  });
  /* Dark mode turns the frame over through tokens, with no event of its own.
     Renderers read their colours in measure(), so a theme change measures
     every bound scene again, once, for the whole page. */
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => {
      document.querySelectorAll('[data-scene]').forEach((sheet) => sheet.__bqSceneCard?.restyle());
    }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  }
})();

/* =========================================================
   FEATURED PAPER STACK — fixed rounded frames; content scrolls
   inside .paper-scroll. Same system on home + other rooms.
   ========================================================= */
(function featuredPaperStack() {
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  const ease = (t) => t * t * (3 - 2 * t);
  const paperStacks = [];
  let shellDomReady = document.readyState === 'complete';
  let shellFontsReady = !document.fonts?.load;
  let shellFontsStarted = false;
  let shellRevision = 0;
  /* The visible room's first paper: a room's hero, or the home's first card
     (it has no hero), whose frame is in the markup either way. */
  const initialHeroFontLoads = () => {
    const hero = document.querySelector('.room:not(.is-hidden) > .paper-sheet:first-child');
    if (!hero) return [];
    const fonts = new Map();
    const walker = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent.trim();
      const element = node.parentElement;
      // The startup gate hides visibility, but preserves layout. Rects omit
      // genuinely absent text without excluding the gated, readable hero.
      if (!text || !element?.getClientRects().length) continue;
      const style = getComputedStyle(element);
      const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      fonts.set(font, `${fonts.get(font) || ''} ${text}`.trim());
    }
    return [...fonts].map(([font, text]) => {
      try { return document.fonts.load(font, text); }
      catch (_) { return Promise.resolve(); }
    });
  };
  const prepareShellFonts = () => {
    if (shellFontsStarted || shellFontsReady) return;
    shellFontsStarted = true;
    let settled = false;
    let timer;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      shellFontsReady = true;
      // An old queued render must not reveal the fit measured with fallback
      // type. The active deck gets one final fit with its actual hero fonts.
      shellRevision += 1;
      window.dispatchEvent(new CustomEvent('bq:shell-fonts-ready'));
    };
    // Stay inside the existing missing-core recovery limits. Failed fonts
    // retain a usable fallback; healthy cached fonts add no fixed delay.
    timer = setTimeout(finish, document.documentElement.dataset.initialRoute === 'home' ? 1200 : 500);
    Promise.allSettled(initialHeroFontLoads()).then(finish);
  };
  document.addEventListener('DOMContentLoaded', () => {
    shellDomReady = true;
    prepareShellFonts();
  }, { once: true });
  if (shellDomReady) prepareShellFonts();
  window.addEventListener('bq:frame-resize', () => {
    if (!window.__bqShellReady) shellRevision += 1;
  });
  /* Before DOMContentLoaded and still behind the stylesheet gate: nothing of
     the page is drawn yet. A core bundle that runs after DOMContentLoaded (its
     listener never fires) is not held: the navigation entry says it is past. */
  const documentStillParsing = () => {
    if (shellDomReady || !document.documentElement.classList.contains('bq-css-pending')) return false;
    try {
      const navigation = performance.getEntriesByType?.('navigation')?.[0];
      if (navigation) return !(navigation.domContentLoadedEventStart > 0);
    } catch (_) { /* no navigation timing: measure as before */ }
    return false;
  };
  /* document.fonts.ready, asked for only while it is pending. Once every font has loaded,
     asking for the promise makes Chromium restyle and lay out the whole page on the spot
     (motion.js has the same note). Every deck asked for it while the core bundle ran,
     before DOMContentLoaded, when nothing had started loading yet: a full layout of the
     hidden page in the middle of the start-up scripts. The shell fonts start loading at
     DOMContentLoaded, so it is asked for then; with nothing loading by then there is
     nothing to wait for. */
  const whenFontsReady = (callback) => {
    const fonts = document.fonts;
    if (!fonts || !('ready' in fonts)) return;
    let starting = false;
    try {
      const entry = fonts.status === 'loaded' && document.readyState === 'interactive'
        ? performance.getEntriesByType('navigation')[0] : null;
      starting = Boolean(entry) && !(entry.domContentLoadedEventStart > 0);
    } catch (_) { starting = false; }
    if (!starting) {
      fonts.ready.then(callback, () => {});
      return;
    }
    document.addEventListener('DOMContentLoaded', () => {
      if (fonts.status === 'loading') fonts.ready.then(callback, () => {});
    }, { once: true });
  };
  const signalPaperShellReady = (measuredRevision) => {
    const html = document.documentElement;
    if (html.dataset.bqShellReady === '1') return;
    /* A warm core bundle can run before a cold stylesheet finishes. Reveal
       only the measured, styled paper shell, never its pre-wrapper layout. */
    if (!shellDomReady || !shellFontsReady || measuredRevision !== shellRevision
      || !document.getElementById('bqFullCss')?.sheet) return;
    html.dataset.bqShellReady = '1';
    window.__bqShellReady = true;
    window.dispatchEvent(new CustomEvent('bq:shell-ready'));
  };
  /* The portfolio gallery is driven by the tall-track "magic scroll" below
     (page-scroll → reel translate), NOT by the input router's nested scrollTop,
     so no sheet claims router-owned inner scroll. */
  const allowsInnerScroll = (sheet) => {
    /* Portfolio has its own reel. Other reading papers, including services,
       use the single native document track only when their copy overflows. */
    if (sheet?.classList?.contains('work')) return false;
    /* Journal / Designer / Contact are one sticky sheet; reading happens inside. */
    return Boolean(
      sheet?.classList?.contains('room-sheet--one')
      || sheet?.classList?.contains('room-sheet--scroll')
      || sheet?.dataset?.paperScroll === 'inner'
    );
  };

  /* Short home papers fit inside their frame; services may read vertically.
     A sheet marked data-paper-fit whose copy is taller than its frame is drawn
     smaller instead: --bq-paper-fit drives a CSS zoom on the frame's content
     (polish.css). zoom reflows the type at the same width, so the fitted
     height is not linear in the factor; a short bisection finds the largest
     size that fits. Below PAPER_FIT_MIN the remainder falls back to the inner
     reading track rather than shrinking type out of legibility. */
  const PAPER_FIT_MIN = 0.5;
  const PAPER_FIT_STEPS = 7;
  /* A room chapter cannot always fit a small window at a readable size, so it
     stops here and the rest reads on the page track: 5px labels and full-size
     fields helped nobody. Home papers keep shrinking instead (they never read
     inside), so their copy holds its own floor in polish.css. A scene card
     (data-scene) fits by the same floors: its extra scroll is scene time, not
     reading, and one whose content still overflows at its floor gives up its
     scene and reads on the page track like any other chapter. */
  const PAPER_READING_MIN = 0.82;
  const readingPaper = (sheet) => sheet.classList.contains?.('section')
    && ['blog', 'bio', 'contact', 'behance'].includes(sheet.closest?.('.room')?.id);
  const compactBioPaper = (sheet) => [
    'bio-kit-sheet', 'bio-proof-sheet', 'bio-record-sheet', 'bio-education-sheet',
    'bio-honors-sheet', 'bio-press-sheet', 'bio-world-sheet', 'bio-connect-sheet', 'bio-docs-sheet',
  ].some(name => sheet.classList.contains(name));
  const lastPaperFit = new WeakMap();
  /* What a paper leaves to read under its frame, taken once it is fitted. A scene on the home and
     in the Design Room shows its parts one after another in one place; where the window is too
     small for it the card is read by scrolling instead, and its stylesheet stands those parts
     under one another (.has-paper-overflow). It is laid out that way before its length is read. */
  const PAPER_OVERFLOW_SPARE = 12;   // sub-pixels and font rounding are no reading
  const readsAsList = (sheet) => Boolean(sheet.dataset?.scene) && !readingPaper(sheet);
  const readingOverflow = (sheet, scroller) => {
    const left = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    if (left <= PAPER_OVERFLOW_SPARE || !readsAsList(sheet)) return left;
    sheet.classList.add('has-paper-overflow');
    return Math.max(PAPER_OVERFLOW_SPARE + 1, scroller.scrollHeight - scroller.clientHeight);
  };
  /* A split measuring pass (bindStack) works through its papers below the fold
     in tasks of about this length, each its own task in the queue. */
  const PAPER_SPLIT_BUDGET_MS = 4;
  const paperTasks = [];
  let paperTaskChannel = null;
  const postPaperTask = (job) => {
    /* While the first view is still hidden behind the stylesheet gate, ahead
       of the page's other queued work (its load event, timers, late
       callbacks): the first view waits for these papers, and as ordinary
       tasks that work slipped in between them and pushed the first view
       back. Nothing is drawn behind the gate, so no frame is lost. Once the
       page shows they are ordinary tasks again: ahead of everything they
       would also hold back the page's frames (the opening, the deck) until
       the whole pass had run. */
    if (!window.__bqShellReady
      && document.documentElement.classList.contains('bq-css-pending')
      && typeof window.scheduler?.postTask === 'function') {
      window.scheduler.postTask(job, { priority: 'user-blocking' })
        .catch((error) => { if (typeof window.reportError === 'function') window.reportError(error); });
      return;
    }
    if (typeof MessageChannel !== 'function') {
      setTimeout(job, 0);
      return;
    }
    if (!paperTaskChannel) {
      paperTaskChannel = new MessageChannel();
      paperTaskChannel.port1.onmessage = () => {
        const next = paperTasks.shift();
        if (next) next();
      };
    }
    paperTasks.push(job);
    paperTaskChannel.port2.postMessage(0);
  };
  /* Section content follows the viewport's height even while it comfortably
     fits, and grows with a large window. So do the room heroes and the footer,
     which stood as a small block in the corner of a large screen. The old home
     hero retains its intrinsic fitting; its type is sized by the stylesheet. */
  const paperFitCeiling = (sheet) => {
    const grow = Number(window.__bqViewportGrow) || 1;
    if (!sheet.classList.contains('section')) {
      return sheet.classList.contains('room-hero') || sheet.classList.contains('footer') ? grow : 1;
    }
    const viewportScale = Number(window.__bqViewportScale)
      || ((window.innerHeight || 720) / 720);
    return Math.min(1, Math.max(PAPER_READING_MIN, viewportScale)) * grow;
  };
  const paperFits = (scroller) => (
    scroller.scrollHeight - scroller.clientHeight <= 2
    && scroller.scrollWidth - scroller.clientWidth <= 2
  );

  /* The service index opens one row at a time and its descriptions differ in
     length. The open row reserves the tallest of them, so neither the fitted
     size nor the rows around it move as the reader goes from row to row. */
  const reserveTallestPanel = (scroller) => {
    const accordion = scroller.querySelector('.service-accordion');
    if (!accordion) return;
    let tallest = 0;
    accordion.querySelectorAll('.service-detail-inner').forEach((inner) => {
      tallest = Math.max(tallest, inner.scrollHeight);
    });
    if (tallest > 0) accordion.style.setProperty('--bq-open-panel-h', `${Math.ceil(tallest)}px`);
    /* The list keeps its one-row-open height while rows trade places (see
       polish.css), so the centred layout and the column beside it never move.
       Read at rest: the measuring class stops the rows' transitions. */
    accordion.style.removeProperty('--bq-accordion-h');
    // The used height, unrounded: offsetHeight could add half a pixel and
    // tip the paper fit one step smaller.
    accordion.style.setProperty('--bq-accordion-h', getComputedStyle(accordion).height);
  };

  /* No word is cut in the middle (owner, 2026-12-01: "a word that does not fit
     must get smaller, not drop two letters onto the next line"). polish.css
     (WHOLE WORDS) keeps the words of these titles, names and labels whole;
     where one word alone is wider than its line, the element is drawn smaller
     until the word fits, the way a paper is fitted to its frame. It runs at the
     start of a paper's fit, in the layout that fit reads anyway, so the fit
     already counts the smaller title and nothing is written when every word
     fits. Names that stand side by side (the tools, the menu's rooms) take the
     smallest size among them, so one long name does not look like a mistake. */
  const WHOLE_WORDS = '.room-hero-title, .section-title, .bio-block-title, .bq-chapter-title, .sx-title, .tool-name, .index-row-title, .blog-card-title, .subscribe-title, .footer-cta-title, .service-name, .mm-link-text, .bio-card h4, .tl-card h4, .cert-item h4, .pitch-head h3, .qc-card p';
  const WHOLE_WORD_SETS = [['.tool-name', '.tools-grid'], ['.mm-link-text', '.mm-nav']];
  const WHOLE_WORD_FLOOR = 9.5;   // px: a small label is not drawn under this size to fit
  const wholeWordZoom = new WeakMap();
  const keepWordsWhole = (root) => {
    if (!root || !root.querySelectorAll) return;
    const all = root.querySelectorAll(WHOLE_WORDS);
    if (!all.length) return;
    /* back to full size where an earlier pass had made a title smaller: a wider
       window, another language or a loaded font may hold the word now */
    all.forEach((el) => {
      if (!wholeWordZoom.has(el)) return;
      el.style.zoom = '';
      wholeWordZoom.delete(el);
    });
    const wide = [];
    all.forEach((el) => { if (el.clientWidth > 0 && el.scrollWidth - el.clientWidth > 1) wide.push(el); });
    if (!wide.length) return;
    const range = document.createRange();
    const jobs = new Map();
    wide.forEach((el) => {
      const style = getComputedStyle(el);
      if (/nowrap|^pre$/.test(style.whiteSpace)) return;   // one line by design
      const box = el.getBoundingClientRect();
      if (box.width < 1 || el.offsetWidth < 1) return;
      const drawn = box.width / el.offsetWidth;            // the zoom between layout and screen
      const room = (el.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0)) * drawn;
      if (room <= 0) return;
      let widest = 0;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        /* a run the browser cannot break (non-breaking spaces join a phone number) is one word */
        const words = /[^ \t\n\r\f]+/g;
        for (let word = words.exec(node.nodeValue); word; word = words.exec(node.nodeValue)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const width = range.getBoundingClientRect().width;
          if (width > widest) widest = width;
        }
      }
      if (widest <= room + .5) return;
      const size = (parseFloat(style.fontSize) || 16) * drawn;
      const ratio = Math.max(room / widest * .985, Math.min(1, WHOLE_WORD_FLOOR / size));
      if (ratio < 1) jobs.set(el, { ratio, own: parseFloat(style.zoom) || 1 });
    });
    if (!jobs.size) return;
    /* one size for names that stand together */
    WHOLE_WORD_SETS.forEach(([name, group]) => {
      const sets = new Map();
      jobs.forEach((job, el) => {
        if (!el.matches(name)) return;
        const home = el.closest(group);
        if (home) sets.set(home, Math.min(sets.get(home) ?? 1, job.ratio));
      });
      sets.forEach((ratio, home) => {
        home.querySelectorAll(name).forEach((el) => {
          const job = jobs.get(el);
          if (job) job.ratio = ratio;
          else jobs.set(el, { ratio, own: parseFloat(getComputedStyle(el).zoom) || 1 });
        });
      });
    });
    jobs.forEach(({ ratio, own }, el) => {
      const zoom = Math.round(own * ratio * 1000) / 1000;
      el.style.zoom = String(zoom);
      wholeWordZoom.set(el, zoom);
    });
  };
  // the menu curtain is not a fitted paper: it asks for the same care when it opens
  if (typeof window !== 'undefined') window.__bqKeepWordsWhole = keepWordsWhole;

  /* A room opens on paper above and ink below (film.css, --room-cut). The stylesheet gives
     the ink a depth that suits most windows, but its words can need more: a line that wraps
     once more, a longer language, the wider air of a tall phone. The last of them, the
     room's own link, then stood on the menu bar. The rows' used heights say how deep the
     ink must be; it is never made shallower than the stylesheet has it. (The bar's row
     holds 20 px of air over the bar, --room-reserve; 14 of them are enough here, so an
     opening that stood well keeps its place.) */
  const INK_FIELD_SPARE = 6;
  const deepenInkField = (sheet, fit) => {
    const inner = sheet.querySelector('.room-hero-inner');
    if (!inner) return;
    const style = getComputedStyle(inner);
    // the title's row, three rows of words, the free row, the menu bar's row
    const rows = style.gridTemplateRows.split(' ').map(parseFloat);
    if (rows.length !== 6 || !rows.every(Number.isFinite)) return;
    // a room without a link has an empty third row: its gap is no room the words need
    const words = rows[1] + rows[2] + rows[3] + (parseFloat(style.rowGap) || 0) * (rows[3] > 0 ? 3 : 2);
    const need = Math.ceil((words + rows[5]) * fit - INK_FIELD_SPARE);
    /* on a very low window the cut may rise past its usual limit, as far as the title allows */
    const title = inner.querySelector('.room-hero-title');
    const least = title
      ? Math.ceil((title.offsetHeight + (parseFloat(getComputedStyle(title).marginBottom) || 0)) * fit) + 8
      : 0;
    [['--room-ink-need', need], ['--room-cut-least', least]].forEach(([name, size]) => {
      const value = `${size}px`;
      if (size > 0 && sheet.style.getPropertyValue(name) !== value) sheet.style.setProperty(name, value);
    });
  };

  const fitPaper = (sheet, scroller) => {
    if (!sheet.hasAttribute('data-paper-fit')) { keepWordsWhole(sheet); return; }
    const apply = (fit) => {
      sheet.style.setProperty('--bq-paper-fit', fit === 1 ? '1' : fit.toFixed(4));
      reserveTallestPanel(scroller);
    };
    /* Entrance motion parks copy a few pixels low with transforms, which the
       browser counts as scrollable overflow; measure the settled layout. */
    sheet.classList.add('is-paper-measuring');
    /* A scene card that had to be read stands in its reading layout (readingOverflow): it is
       fitted in the scene's own, or a window that grows again would still find it too tall. */
    if (readsAsList(sheet) && sheet.classList.contains('has-paper-overflow')) sheet.classList.remove('has-paper-overflow');
    keepWordsWhole(sheet);
    /* The bisection always lands on the largest step within this viewport's
       ceiling that fits. Most re-measures (a font arriving, an observer echo) change
       nothing, so first confirm the previous answer: if it still fits and the
       next step up does not, it is still the answer — two layouts instead of
       ten. A different height changes the search interval, so it receives a
       fresh search and restores the original scale as the window grows. */
    const ceiling = paperFitCeiling(sheet);
    /* The Journal's list settles how many notes stand on a page, read at the card's full size:
       what does not stand in the card goes to the next page (enhance.js, fitPages). */
    if (typeof sheet.__bqFitPages === 'function') {
      apply(ceiling);
      sheet.__bqFitPages(ceiling);
    }
    /* Biography, journal and contact used to keep authored type on a portrait
       phone and scroll the remainder inside the card. That inner track is not
       needed: every chapter scales with its frame the way the hero does, down
       to the legibility floor. Only a remainder below that floor still reads
       on the page track. */
    /* The Behance profile is a long page by nature, as on Behance: it keeps
       the window's natural size (grown on a large one) and the grid reads on
       the page track instead of being drawn smaller. */
    const floor = sheet.classList.contains?.('behance-sheet') ? ceiling
      : Math.min(ceiling, readingPaper(sheet) ? PAPER_READING_MIN : PAPER_FIT_MIN);
    const roomId = sheet.closest?.('.room')?.id;
    /* The compact service accordion also needs its reading track on tablets,
       landscape phones and desktops. Fitting its HEIGHT removed the overflow
       before measurement, so those screens could never enter the track.
       Retain width fitting, but let native page scroll read any excess height.
       The sequence below also assigns a short interval to each service,
       including when its description fits entirely inside the card. */
    const serviceReading = roomId === 'design' && sheet.classList.contains('service-showcase');
    const fits = serviceReading
      ? () => scroller.scrollWidth - scroller.clientWidth <= 2
      : () => paperFits(scroller);
    /* how much of the content the frame holds at the size just measured (read in
       the same layout as fits(), so it costs no reflow of its own) */
    const overflowRatio = serviceReading
      ? () => scroller.clientWidth / Math.max(1, scroller.scrollWidth)
      : () => Math.min(scroller.clientHeight / Math.max(1, scroller.scrollHeight),
        scroller.clientWidth / Math.max(1, scroller.scrollWidth));
    const fitStep = (ceiling - floor) / (2 ** PAPER_FIT_STEPS);
    const previousAnswer = lastPaperFit.get(sheet);
    const previous = previousAnswer?.fit;
    let fit = ceiling;
    let confirmed = false;
    let over = false;
    if (previousAnswer?.ceiling === ceiling && previous >= floor && previous < ceiling) {
      if (previousAnswer.over) {
        /* Last time it did not fit even at the floor (it reads on the page track). While
           it still does not, the floor is still the answer, since no larger size could
           fit: one layout instead of four. */
        apply(previous);
        if (!fits()) {
          confirmed = true;
          over = true;
          fit = previous;
        }
      } else {
        apply(previous + fitStep);
        if (!fits()) {
          apply(previous);
          confirmed = fits();
          if (confirmed) fit = previous;
        }
      }
    }
    if (!confirmed) {
      apply(fit);
      if (!fits()) {
        /* The answer is the largest step k of the grid floor + k * fitStep (k = 0 to
           2^STEPS) that fits, the same step a bisection from the floor lands on. It is
           found from the overflow at the ceiling instead: the copy is about as much
           too tall as the size is too large, and it rewraps a little wider as it
           shrinks, so the size in that proportion fits or nearly does. A gallop from
           there and a bisection of the last gap find the same step in about half the
           layouts (each one a forced reflow of the paper). */
        const top = 2 ** PAPER_FIT_STEPS;
        const at = (k) => floor + k * fitStep;
        let lowK = -1;          // the largest step known to fit
        let highK = top;        // the smallest step known not to fit
        if (fitStep > 0) {
          const ratio = overflowRatio();
          let k = Math.floor((fit * ratio - floor) / fitStep);
          k = Math.max(0, Math.min(highK - 1, Number.isFinite(k) ? k : 0));
          apply(at(k));
          if (fits()) {
            lowK = k;
            for (let jump = 1; lowK + jump < highK; jump *= 2) {
              apply(at(lowK + jump));
              if (fits()) lowK += jump;
              else { highK = lowK + jump; break; }
            }
          } else {
            highK = k;
            for (let jump = 1; highK > 0; jump *= 2) {
              const next = Math.max(0, highK - jump);
              apply(at(next));
              if (fits()) { lowK = next; break; }
              highK = next;
            }
          }
          while (lowK >= 0 && highK - lowK > 1) {
            const mid = (lowK + highK) >> 1;
            apply(at(mid));
            if (fits()) lowK = mid;
            else highK = mid;
          }
        }
        fit = lowK >= 0 ? at(lowK) : floor;
        over = lowK < 0;
        apply(fit);
      }
    }
    lastPaperFit.set(sheet, { fit, ceiling, over });
    if (sheet.classList.contains('room-hero')) deepenInkField(sheet, fit);
    // The caller reads the final overflow before lifting is-paper-measuring.
    sheet.classList.toggle('is-paper-fitted', fit < 1);
  };

  /* Chapters of one group (the Biography) share the smallest fit, so a
     heading on one card is the size of the heading on the next. A chapter
     that cannot fit even at the floor keeps its own reading track and does
     not drag the rest down to it. */
  const fitGroups = (entries) => {
    const smallest = new Map();
    entries.forEach(({ sheet, scroller }) => {
      const group = sheet.dataset.paperFitGroup;
      if (!group || !sheet.hasAttribute('data-paper-fit') || readingPaper(sheet)) return;
      const fit = parseFloat(sheet.style.getPropertyValue('--bq-paper-fit')) || 1;
      if (fit <= PAPER_FIT_MIN + 0.001 && !paperFits(scroller)) return;
      smallest.set(group, smallest.has(group) ? Math.min(smallest.get(group), fit) : fit);
    });
    entries.forEach(({ sheet, scroller }) => {
      const fit = smallest.get(sheet.dataset.paperFitGroup);
      if (fit == null || !sheet.hasAttribute('data-paper-fit') || readingPaper(sheet)) return;
      const own = parseFloat(sheet.style.getPropertyValue('--bq-paper-fit')) || 1;
      if (own <= PAPER_FIT_MIN + 0.001 && !paperFits(scroller)) return;
      sheet.style.setProperty('--bq-paper-fit', fit === 1 ? '1' : fit.toFixed(4));
      sheet.classList.toggle('is-paper-fitted', fit < 1);
    });
  };

  const paperLabel = (sheet, scroller) => {
    const heading = scroller?.querySelector('h1, h2, h3, .section-title, .room-hero-title');
    const fallback = String(sheet?.dataset?.paper || 'Scrollable section')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
    return heading?.textContent?.replace(/\s+/g, ' ').trim() || fallback;
  };

  const ensurePaperMeter = (sheet) => {
    if (!sheet || sheet.classList.contains('work')) return null;
    let meter = sheet.querySelector(':scope > .paper-scroll-meter');
    if (!meter) {
      meter = document.createElement('span');
      meter.className = 'paper-scroll-meter';
      meter.setAttribute('aria-hidden', 'true');
      meter.innerHTML = '<span></span>';
      sheet.appendChild(meter);
    }
    return meter;
  };

  const updatePaperMeter = (sheet, scroller, overflow, { measure = false, metrics = null } = {}) => {
    const meter = metrics ? metrics.meter : ensurePaperMeter(sheet);
    if (!meter) return;
    const active = overflow > 0;
    const previous = meter.__bqPaint || {};
    if (previous.active !== active) sheet.classList.toggle('has-paper-overflow', active);
    if (!active) {
      if (previous.active === false) return;
      sheet.classList.remove('is-paper-reading');
      meter.style.removeProperty('--bq-meter-h');
      meter.style.removeProperty('--bq-meter-y');
      delete meter.dataset.trackHeight;
      delete meter.dataset.thumbHeight;
      meter.__bqPaint = { active: false };
      return;
    }
    let trackHeight = Number(meter.dataset.trackHeight);
    let thumbHeight = Number(meter.dataset.thumbHeight);
    if (metrics || measure || !Number.isFinite(trackHeight) || !Number.isFinite(thumbHeight)) {
      trackHeight = metrics ? metrics.trackHeight : Math.max(1, meter.clientHeight || sheet.clientHeight - 112);
      thumbHeight = metrics ? metrics.thumbHeight
        : Math.min(trackHeight, Math.max(30, trackHeight * (scroller.clientHeight / scroller.scrollHeight)));
      meter.dataset.trackHeight = String(trackHeight);
      meter.dataset.thumbHeight = String(thumbHeight);
      const height = `${thumbHeight.toFixed(2)}px`;
      if (height !== previous.height) meter.style.setProperty('--bq-meter-h', height);
      previous.height = height;
    }
    const scrollTop = metrics ? metrics.scrollTop : scroller.scrollTop;
    const progress = overflow > 0 ? Math.min(1, Math.max(0, scrollTop / overflow)) : 0;
    const y = `${((trackHeight - thumbHeight) * progress).toFixed(2)}px`;
    const reading = scrollTop > 1 && scrollTop < overflow - 1;
    if (y !== previous.y) meter.style.setProperty('--bq-meter-y', y);
    if (reading !== previous.reading) sheet.classList.toggle('is-paper-reading', reading);
    meter.__bqPaint = { active, height: previous.height, y, reading };
  };

  const ensurePaperSpacer = (sheet, scroller) => {
    if (!allowsInnerScroll(sheet) || !scroller) return;
    scroller.classList.add('has-paper-reading-track');
    if (scroller.querySelector(':scope > .paper-reading-spacer')) return;
    const spacer = document.createElement('span');
    spacer.className = 'paper-reading-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    scroller.appendChild(spacer);
  };

  const wrapPaperScroll = (sheet) => {
    if (!sheet) return;
    const existing = sheet.querySelector(':scope > .paper-scroll');
    if (existing) {
      ensurePaperSpacer(sheet, existing);
      return;
    }
    const scroller = document.createElement('div');
    scroller.className = 'paper-scroll';
    while (sheet.firstChild) scroller.appendChild(sheet.firstChild);
    const label = paperLabel(sheet, scroller);
    scroller.dataset.paperLabel = label;
    /* Measurement assigns region semantics only when authored content truly
       overflows; the minimum visual reading track is not an extra landmark. */
    scroller.removeAttribute('tabindex');
    scroller.removeAttribute('role');
    scroller.removeAttribute('aria-label');
    ensurePaperSpacer(sheet, scroller);
    sheet.appendChild(scroller);
  };

  const coverProgress = (top, pin, vh) => {
    const start = vh - pin;
    const end = pin;
    if (start <= end) return top <= end ? 1 : 0;
    return clamp01((start - top) / (start - end));
  };

  /* Start fading/blurring a touch earlier so the hand-off feels soft */
  const fadeFrom = (raw) => ease(clamp01((raw - 0.02) / 0.58));
  /* The veil shades the covered paper from the first pixels of a rise (ease-out): eased in
     slowly, the first third of every rise had no visible edge and the covered card's shapes
     looked cut by nothing. */
  const veilFrom = (raw) => {
    const t = clamp01((raw - 0.01) / 0.55);
    return 1 - (1 - t) * (1 - t);
  };

  /* ---- Scene cards (window.__bqScenes) ----
     A card with data-scene stays pinned for its own time: L card heights
     (data-scene-length), then a short hold H (data-scene-hold: 0.12, or 0 on
     a deck's first card: a room's hero, the home's first card). That distance takes the place a reading
     paper's overflow would take, so the pin, the cover and its veil,
     data-paper-start, keyboard focus and the reading-position restore all
     stay the deck's own. Progress is arithmetic on the anchors the deck's
     frame has already read; a renderer writes only its own actors, and only
     when its card's state changed. "seq" takes its time from the services
     sequence track instead of adding a distance. */
  /* the finished composition rests about a quarter card before the next paper covers it
     (0.12 was about one wheel step: finished scenes were barely seen) */
  const SCENE_HOLD = 0.25;
  /* A finger moves the page much further per gesture than a wheel notch (one ordinary swipe
     played a whole short scene in 0.4 s): on touch screens every scene plays over a quarter
     more scroll and its finished composition rests a little longer. */
  const SCENE_TOUCH_STRETCH = 1.25;
  const SCENE_HOLD_TOUCH = 0.32;
  const SCENE_SMOOTH_MS = 90;
  const SCENE_SPEED_MS = 80;
  const sceneNumber = (value, fallback, max) => {
    const number = parseFloat(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(0, number)) : fallback;
  };
  let sceneMedia = null;
  const sceneQueries = () => sceneMedia || (sceneMedia = {
    fine: window.matchMedia('(hover: hover) and (pointer: fine)'),
    /* The three compositions of a card, in the same words as css/scenes/*.css:
       phone - an upright window: phones, upright tablets, a monitor turned on its side;
       wide  - a window much wider than it is tall: a phone on its side, a low browser
               window, an ultra-wide monitor (the words stand beside the picture);
       every other window takes the ordinary one. */
    phone: window.matchMedia('(max-width: 820px) and (max-aspect-ratio: 13333/10000), (max-width: 439.98px), (min-aspect-ratio: 1/3) and (max-aspect-ratio: 5/6)'),
    wide: window.matchMedia('(min-width: 440px) and (max-width: 820px) and (min-aspect-ratio: 4/3), (min-width: 440px) and (max-height: 560px) and (min-aspect-ratio: 4/3), (min-width: 440px) and (min-aspect-ratio: 7/3)'),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)'),
    coarse: window.matchMedia('(pointer: coarse)'),
  });

  const createScene = (sheet, scroller, deck) => {
    const html = document.documentElement;
    const name = sheet.dataset.scene || '';
    /* The public state other scripts read (film's guards); kept current. */
    const state = { name, start: 0, length: 0, hold: 0, p: 0, active: false };
    let renderer = null;
    let failed = false;
    let mode = '';
    let driven = false;
    let cardW = 0;
    let cardH = 0;
    let fit = 1;
    let geom = null;
    let stamp = '';
    let ps = 0;
    let v = 0;
    let lastP = null;
    let lastNow = 0;
    let near = false;
    let marked = false;
    let full = false;
    let woken = false;
    let more = false;
    /* what is heard (js/sound.js): nothing a scene sets up or measures, only what then moves */
    let heard = false;
    let settled = true;

    const report = (error) => {
      window.console?.error?.(`Scene "${name}" stopped; its card keeps the resting layout.`, error);
    };
    /* A renderer that throws is dropped, never the deck frame it runs in. */
    const invoke = (method, arg) => {
      if (method !== 'render') heard = false;
      const fn = renderer?.[method];
      if (typeof fn !== 'function') return undefined;
      try {
        return fn.call(renderer, arg);
      } catch (error) {
        const broken = renderer;
        renderer = null;
        failed = true;
        report(error);
        try { broken.reset?.(); } catch (_) { /* reported above */ }
        try { broken.destroy?.(); } catch (_) { /* reported above */ }
        return undefined;
      }
    };
    /* The carrier's class changes only on a transition (the stage walk and
       film's guards watch it). */
    const mark = (active) => {
      state.active = active;
      if (active === marked) return;
      marked = active;
      sheet.classList.toggle('is-scene-active', active);
    };
    const settle = () => {
      stamp = '';
      more = false;
      near = false;
      lastP = null;
      lastNow = 0;
      v = 0;
      mark(false);
      heard = false;
      window.__bqSound?.scene(sheet, name, null);
    };
    /* the scroll's pace over this card, in card heights a second */
    const pace = () => (cardH > 0 ? Math.abs(v) * state.length / cardH : 0);
    /* A card that only rests (its words fill a small window, nothing moves it, or it has no time of
       its own) is heard once, as it comes into its place. */
    const hearArrival = (input) => {
      const own = input.metrics[deck.index];
      if (!own || !Number.isFinite(own.naturalTop)) return;
      const next = input.metrics[deck.index + 1];
      const reach = input.pin + input.vh * .35;
      const here = own.naturalTop <= reach && !(next && next.naturalTop <= reach);
      if (here && !settled) window.__bqSound?.arrive(sheet, name);
      settled = here;
      heard = here;
    };

    const card = {
      name,
      /* measure, read pass: the frozen card, never the viewport */
      read() {
        cardH = sheet.clientHeight || scroller.clientHeight || 0;
        cardW = scroller.clientWidth || sheet.clientWidth || 0;
        fit = parseFloat(sheet.style.getPropertyValue('--bq-paper-fit')) || 1;
      },
      /* measure, write pass: this card's scene distance in px (0 = none) */
      allocate(contentOverflow, sequence) {
        const length = String(sheet.dataset.sceneLength || '').trim();
        if (length === 'seq') {
          mode = sequence ? 'seq' : 'off';
          state.length = sequence ? sequence.range : 0;
          state.hold = 0;
          return 0;
        }
        if (contentOverflow > 0 && cardH > 0 && sheet.hasAttribute('data-scene-read')) {
          /* A long paper that reads on the page track (the Behance grid): its
             time is the reading itself, so it adds no distance of its own. */
          mode = 'read';
          state.length = Math.round(contentOverflow);
          state.hold = 0;
          return 0;
        }
        if (contentOverflow > 0 || !(cardH > 0)) {
          mode = 'off';
          state.length = 0;
          state.hold = 0;
          return 0;
        }
        mode = 'scene';
        const media = sceneQueries();
        const touch = Boolean(media.coarse?.matches) && !media.fine.matches;
        state.length = Math.round(cardH * sceneNumber(length, 1, 6) * (touch ? SCENE_TOUCH_STRETCH : 1));
        state.hold = Math.round(cardH * sceneNumber(sheet.dataset.sceneHold, deck.first ? 0 : (touch ? SCENE_HOLD_TOUCH : SCENE_HOLD), 2));
        return state.length + state.hold;
      },
      /* after the deck has written its anchors */
      measured() {
        geom = {
          cardW, cardH, fit,
          rtl: html.dir === 'rtl',
          phone: sceneQueries().phone.matches,
          wide: sceneQueries().wide.matches,
          dpr: Math.min(2, Number(window.devicePixelRatio) || 1),
        };
        if (mode !== 'scene' && mode !== 'seq' && mode !== 'read') {
          /* Its content no longer fits: it reads like any paper, at rest. */
          if (driven) invoke('reset');
          driven = false;
          settle();
          return;
        }
        driven = true;
        invoke('measure', geom);
        full = true;
      },
      adopt(factory) {
        if (renderer || failed) return;
        let made = null;
        try {
          made = factory(sheet, ctx);
        } catch (error) {
          failed = true;
          report(error);
          return;
        }
        if (!made || typeof made.render !== 'function') return;
        renderer = made;
        full = true;
        /* Arriving after the deck's measure: measure it now and draw it on the
           next frame. Before that, the deck's first measure does both. */
        if (!geom) return;
        if (driven) invoke('measure', geom);
        deck.queue();
      },
      wake() {
        woken = true;
        deck.queue();
      },
      /* the theme turned the frame over: renderers read their tokens in
         measure(), so measure and draw again (no deck refit is needed) */
      restyle() {
        // A hidden room's scenes were reset; its next measure does this.
        if (!geom || !renderer || (mode !== 'scene' && mode !== 'seq' && mode !== 'read')) return;
        invoke('measure', geom);
        full = true;
        deck.queue();
      },
      /* the room was hidden: back to the CSS rest state, and no frame until the
         deck has measured the room again */
      reset() {
        invoke('reset');
        mode = '';
        woken = false;
        settle();
      },
      /* Where keyboard focus inside the card lands: start + scene distance x
         focusProgress. Without an answer it lands on the card's resting look:
         1, or 0 on a deck's first card (it rests at p = 0, so the first Tab
         of a visit never moves the page). A card already showing that
         point, pinned and not yet covered, stays where it is. */
      target(el) {
        if (mode !== 'scene') return NaN;
        const anchor = Number(scroller.dataset.paperStart);
        if (!Number.isFinite(anchor)) return NaN;
        const asked = Number(invoke('focusProgress', el));
        const at = Number.isFinite(asked) ? clamp01(asked) : (deck.first ? 0 : 1);
        const start = deck.first ? 0 : Math.max(0, anchor);
        const distance = state.length + state.hold;
        const offset = window.scrollY - start;
        /* A scene whose pieces pass by (focusExact) shows one only round its own point: land exactly there. */
        if (renderer?.focusExact && at < 1) return Math.round(start + state.length * at);
        if (offset >= state.length * at - 0.5 && offset <= distance + 0.5) return window.scrollY;
        return Math.round(start + distance * at);
      },
      /* one deck frame; true asks for another */
      frame(input) {
        if (mode !== 'scene' && mode !== 'seq' && mode !== 'read') {
          if (mode === 'off') hearArrival(input);
          return false;
        }
        const own = input.metrics[deck.index];
        if (!own || !Number.isFinite(own.naturalTop)) return false;
        const { y, pin, vh } = input;
        const top = own.naturalTop;
        /* A deck's first card starts its time at the top of the page. */
        const start = deck.first ? 0 : Math.max(0, top - pin + y);
        const p = state.length > 0 ? clamp01((y - start) / state.length) : (y >= start ? 1 : 0);
        const next = input.metrics[deck.index + 1];
        const nextTop = next ? Math.max(pin, next.naturalTop)
          : input.terminal ? (input.lastExited ? pin : input.terminalTop) : null;
        const covered = nextTop !== null && nextTop <= pin + 0.75;
        const active = !covered && (deck.first || top <= pin + 0.5);
        /* Rendered from one card height before it pins until it is covered. */
        const inside = !covered && (deck.first || top - pin <= cardH);
        state.start = start;
        state.p = p;
        mark(active);
        const leaving = near && !inside;
        near = inside;
        const due = full || woken;
        full = false;
        woken = false;
        if (!renderer) {
          hearArrival(input);
          return false;
        }
        if (due) heard = false;
        if (!inside && !leaving && !due) {
          ps = p;
          v = 0;
          lastP = null;
          lastNow = 0;
          more = false;
          heard = false;
          return false;
        }
        const gap = lastNow ? input.now - lastNow : 0;
        const dt = gap > 0 && gap <= 100 ? gap : 16.7;
        lastNow = input.now;
        if (!inside || lastP === null) {
          ps = p;
          v = 0;
        } else {
          /* Smoothing is the engine's own and settles; touch keeps the finger's p. */
          ps = input.fine ? ps + (p - ps) * (1 - Math.exp(-dt / SCENE_SMOOTH_MS)) : p;
          if (Math.abs(p - ps) < 0.0002) ps = p;
          /* The speed is measured over the time that really passed: after a slow frame (over
             100 ms) the whole jump of p was divided by one ordinary frame, so a scene read a
             visitor at rest as flying past (Years shut its milestone card and changed its
             "Next" line in view, the books leaned on a spike). */
          const span = gap > 0 ? Math.min(gap, 250) : dt;
          v += ((p - lastP) * 1000 / span - v) * (1 - Math.exp(-span / SCENE_SPEED_MS));
          if (p === lastP && Math.abs(v) < 0.002) v = 0;
        }
        lastP = inside ? p : null;
        const enter = deck.first ? 1 : coverProgress(Math.max(pin, top), pin, vh);
        const exit = nextTop === null ? 0 : coverProgress(nextTop, pin, vh);
        /* Render on a change, on request (wake, a renderer still moving), after
           a measure, and once on the way out of the window (active: false). */
        const key = `${p.toFixed(4)} ${ps.toFixed(4)} ${v.toFixed(3)} ${enter.toFixed(4)} ${exit.toFixed(4)} ${active ? 1 : 0}`;
        if (due || leaving || more || key !== stamp) {
          stamp = key;
          more = invoke('render', { p, ps, v, enter, exit, active, dt, now: input.now }) === true && inside;
        }
        if (state.length > 0) window.__bqSound?.scene(sheet, name, inside ? { p: ps, pace: pace(), active } : null);
        else hearArrival(input);
        heard = inside;
        return inside && (more || ps !== p || v !== 0);
      },
    };

    const ctx = {
      paper: scroller,
      stage: scroller.querySelector('[data-scene-stage]'),
      room: deck.room,
      lang: () => html.dataset.lang || 'en',
      rtl: () => html.dir === 'rtl',
      t: (id, fallback) => (window.BQ_DICT || {})[id] || fallback,
      get fine() { return sceneQueries().fine.matches; },
      phone: () => sceneQueries().phone.matches,
      wide: () => sceneQueries().wide.matches,
      reduced: () => sceneQueries().reduced.matches,
      wake: () => card.wake(),
      onLanguage(fn) {
        if (typeof fn !== 'function') return () => {};
        const listener = (event) => {
          try { fn(event?.detail?.lang || ctx.lang()); } catch (error) { report(error); }
        };
        document.addEventListener('bq:language', listener);
        return () => document.removeEventListener('bq:language', listener);
      },
      get works() { return window.__bqWorks; },
      get film() { return window.__bqFilm; },
      /* a moment of this card, and a sound held while something in it moves (js/sound.js); only
         while the card is on show, or from its rise on with { early: true } */
      cue(id, options) {
        if (heard && (state.active || mode === 'off' || options?.early)) window.__bqSound?.cue(id, options);
      },
      hold(id, level) {
        if (heard && (state.active || mode === 'off')) window.__bqSound?.hold(id, level, pace());
      },
    };

    sheet.__bqScene = state;
    sheet.__bqSceneCard = card;
    const factory = window.__bqScenes?.get?.(name);
    if (factory) card.adopt(factory);
    return card;
  };

  /* One pass over a deck's scene cards, inside the deck's own frame and after
     all of its reads. Nothing renders while the opening still owns the page. */
  const driveScenes = (cards, input) => {
    if (document.documentElement.classList.contains('film-splashing')) return false;
    input.now = performance.now();
    input.fine = sceneQueries().fine.matches;
    let more = false;
    cards.forEach((card) => { if (card.frame(input)) more = true; });
    return more;
  };

  /* Four services share one paper. A native document track gives each its
     own reading interval before the next paper arrives; no wheel or touch
     event is intercepted. Any genuinely overflowing copy is read in every
     interval before advancing, including on very short landscape screens. */
  const serviceSequencePosition = (offset, step, count, overflow) => {
    const index = Math.min(count - 1, Math.max(0, Math.floor(Math.max(0, offset) / step)));
    return { index, inner: Math.min(overflow, Math.max(0, offset - index * step)) };
  };
  const serviceSequences = new WeakMap();
  const setupServiceSequence = (sheet, scroller) => {
    if (!sheet.classList.contains('service-showcase')) return null;
    const panels = [...scroller.querySelectorAll('.service-panel')];
    if (panels.length < 2) return null;
    sheet.dataset.serviceSequence = '';
    const sequence = {
      panels, step: 1, range: 0, overflow: 0,
      measure(overflow) {
        this.overflow = overflow;
        this.step = overflow + Math.round(Math.max(120, Math.min(200, scroller.clientHeight * 0.24)));
        this.range = this.step * panels.length;
        scroller.dataset.paperSequenceStep = String(this.step);
        /* A sticky element's own bottom margin is subtracted from its travel
           range. Put chapter distance in a real sibling instead, so this
           paper remains pinned until the following paper fully covers it. */
        if (!this.track) {
          this.track = document.createElement('div');
          this.track.className = 'paper-sequence-track';
          this.track.setAttribute('aria-hidden', 'true');
        }
        if (sheet.nextElementSibling !== this.track) sheet.after(this.track);
        this.track.style.setProperty('height', `${this.range}px`, 'important');
      },
      activate(index) {
        panels.forEach((panel, i) => {
          const active = i === index;
          if (panel.classList.contains('is-active') === active) return;
          panel.classList.toggle('is-active', active);
          panel.querySelector('.service-trigger')?.setAttribute('aria-expanded', String(active));
        });
      },
    };
    panels.forEach((panel, index) => {
      panel.dataset.serviceStep = String(index);
      panel.querySelector('.service-trigger')?.addEventListener('click', () => {
        window.__bqScrollPaperTarget?.(panel, { behavior: 'auto', block: 'start' });
      });
    });
    serviceSequences.set(sheet, sequence);
    return sequence;
  };

  /* The paper just before a deck's last one keeps its reading distance in a
     real sibling, the way the service chapters do. Carried on its own bottom
     margin, the same distance came off its sticky travel, so on a short window
     it slid away before the last paper landed on it. */
  const readingTracks = new WeakMap();
  const deckTrack = (className) => {
    const track = document.createElement('div');
    track.className = className;
    track.setAttribute('aria-hidden', 'true');
    return track;
  };
  const setReadingTrack = (sheet, distance) => {
    let entry = readingTracks.get(sheet);
    if (!(distance > 0)) {
      if (entry) {
        entry.track.remove();
        entry.distance = 0;
      }
      return;
    }
    if (!entry) {
      entry = { track: deckTrack('paper-reading-track'), distance: 0 };
      readingTracks.set(sheet, entry);
    }
    if (sheet.nextElementSibling !== entry.track) sheet.after(entry.track);
    entry.track.style.setProperty('height', `${distance}px`, 'important');
    entry.distance = distance;
  };
  /* The home deck's two tracks go in with its cards, while the whole deck is
     styled for the first time anyway. Added by the first measure instead, a
     new child of the deck re-matched every card in it (the deck's sibling
     rules walk all its children): about a thousand elements restyled in a
     task that holds the page. They stay empty until that measure sizes them,
     and it removes one the deck turns out not to need. */
  const primeDeckTracks = (root, rootSheets) => {
    const beforeTail = rootSheets[rootSheets.length - 2];
    if (beforeTail && !readingTracks.has(beforeTail)) {
      const entry = { track: deckTrack('paper-reading-track'), distance: 0 };
      readingTracks.set(beforeTail, entry);
      beforeTail.after(entry.track);
    }
    if (rootSheets.length && !root.querySelector(':scope > .paper-tail-track')) {
      root.appendChild(deckTrack('paper-tail-track'));
    }
  };

  window.__bqScrollPaperTarget = (target, { behavior = 'smooth', block = 'start' } = {}) => {
    if (!target?.closest) return false;
    const sheet = target.matches?.('.paper-sheet') ? target : target.closest('.paper-sheet');
    const scroller = target.matches?.('.paper-scroll')
      ? target
      : sheet?.querySelector(':scope > .paper-scroll');
    if (!scroller) return false;

    const sheetStart = Number(scroller.dataset.paperStart);
    const allowInner = allowsInnerScroll(sheet);
    const liveOverflow = allowInner
      ? Math.max(0, scroller.scrollHeight - scroller.clientHeight)
      : 0;
    const innerMax = liveOverflow > 1 ? Math.ceil(liveOverflow) : 0;
    if (!Number.isFinite(sheetStart)) return false;
    /* Inside a scene card, focus lands where its renderer shows the element
       (focusProgress): start + scene distance x progress, not a pixel edge. */
    const sceneTop = target === sheet || target === scroller ? NaN : sheet?.__bqSceneCard?.target(target);
    if (Number.isFinite(sceneTop)) {
      if (Math.abs(sceneTop - window.scrollY) > 0.75) {
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: Math.max(0, sceneTop), behavior: still ? 'auto' : behavior });
      }
      return true;
    }
    const serviceStep = Number(scroller.dataset.paperSequenceStep) || 0;
    const servicePanel = serviceStep > 0 ? target.closest('.service-panel') : null;
    const chapterOffset = servicePanel ? Number(servicePanel.dataset.serviceStep) * serviceStep : 0;
    if (servicePanel && Number.isFinite(Number(servicePanel.dataset.serviceStep))) {
      if (target === servicePanel || target.matches?.('.service-trigger')) {
        const top = Math.ceil(sheetStart + chapterOffset);
        // Deliberate selection lands on its chapter, without racing through
        // intervening rows or moving focus away from the selected row.
        window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
        return true;
      }
      // Links inside a long chapter use the normal nearest-edge reveal below;
      // focusing them must not rewind that chapter's reading position.
    }
    /* Non-portfolio targets only need the sheet brought to its document anchor. */
    if (!allowInner) {
      window.__bqPaperBypassUntil = performance.now() + (behavior === 'smooth' ? 1200 : 180);
      window.scrollTo({ top: Math.max(0, sheetStart), behavior });
      return true;
    }

    let desired = 0;
    if (target !== sheet && target !== scroller) {
      const scrollerRect = scroller.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const targetTop = targetRect.top - scrollerRect.top + scroller.scrollTop;
      const targetBottom = targetTop + targetRect.height;
      if (block === 'nearest') {
        if (targetTop < scroller.scrollTop) desired = targetTop;
        else if (targetBottom > scroller.scrollTop + scroller.clientHeight) desired = targetBottom - scroller.clientHeight;
        else desired = scroller.scrollTop;
      } else if (block === 'center') {
        desired = targetTop - ((scroller.clientHeight - targetRect.height) / 2);
      } else {
        desired = targetTop;
      }
    }

    /* Long cards use the same single-owner model as Portfolio: native window
       scroll holds the paper in place and advances its interior. Mapping a
       target to the document track preserves trackpad/touch momentum and
       keeps focus navigation deterministic. */
    const innerTarget = Math.min(innerMax, Math.max(0, desired));
    const windowTarget = Math.max(0, sheetStart + chapterOffset + innerTarget);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resolvedBehavior = reduce ? 'auto' : behavior;
    window.__bqPaperBypassUntil = performance.now() + (resolvedBehavior === 'smooth' ? 1200 : 180);
    window.scrollTo({ top: windowTarget, behavior: resolvedBehavior });
    return true;
  };

  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!target?.closest) return;
    /* On the next frame, if the focus is still there: an engine without focusVisible has its ring
       taken away again at once (__bqFocus), and what is taken back moves nothing. */
    const follow = (go) => requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === target) go()?.(target, { behavior: 'auto', block: 'nearest' });
    });
    if (target.closest('.section.work > .paper-scroll')) {
      // A tap already targets visible content. If it loads another batch,
      // following that button on the next frame jumps past the new cards.
      // Keep automatic reveal for keyboard focus, where it is needed.
      if (target.matches(':focus-visible')) follow(() => window.__bqScrollWorkTarget);
      return;
    }
    const paper = target.closest('.paper-scroll.is-window-driven, .paper-scroll.is-scene-driven, .is-paper-open > .paper-scroll');
    if (!paper) return;
    // The page moves for keyboard focus only: a click or a tap already targets what is
    // on screen, and a page that moves under a pressed button loses the click.
    let keyboard = true;
    try { keyboard = target.matches(':focus-visible'); } catch (_) { /* older engines */ }
    if (keyboard) follow(() => window.__bqScrollPaperTarget);
  });

  /* The viewport's height for the frame callbacks, refreshed on resize: read every frame
     after the decks' writes, window.innerHeight could force a layout on phones. */
  let frameVh = 0;
  /* A search engine's page-tall window (index.html, viewportPaperFrame) is not a screen: read
     as one, it called every sheet half covered and shaded it. */
  const screenHeight = () => Math.max(window.__bqScreenHeight?.(window.innerHeight) ?? window.innerHeight ?? 0, 1);
  const viewportHeight = () => frameVh || (frameVh = screenHeight());
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    ['resize', 'orientationchange', 'pageshow'].forEach((type) => window.addEventListener(type, () => { frameVh = 0; }, { passive: true }));
    window.visualViewport?.addEventListener?.('resize', () => { frameVh = 0; }, { passive: true });
  }

  /* A covered paper is closed to the keyboard, so Shift+Tab jumped over all of them into the menu
     bar. For that key they open: the browser finds the control before this one, the page follows the
     focus in the next frame (above), and one frame later what is covered there closes again. */
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !event.shiftKey || event.defaultPrevented) return;
    const on = document.activeElement;
    if (!on || on === document.body || on.closest('.paper-sheet')) paperStacks.forEach((stack) => stack.open());
  });

  const bindStack = (root, sheets, { requireActive, terminalSheet = null } = {}) => {
    if (!root || sheets.length < 1) return;
    /* Scene cards of this deck (data-scene): never the portfolio track, which
       has its own reel, and never the footer, which stays independent. */
    const sceneCards = [];
    sheets.forEach((sheet, index) => {
      const scroller = sheet.querySelector(':scope > .paper-scroll');
      if (scroller) setupServiceSequence(sheet, scroller);
      if (scroller && sheet.hasAttribute?.('data-scene')
        && !sheet.classList.contains('work') && !sheet.classList.contains('paper-sheet--footer')) {
        sceneCards.push(createScene(sheet, scroller, {
          room: root.id || '', index, first: index === 0, queue: () => queue(),
        }));
      }
    });
    paperStacks.push({ root, sheets, requireActive, open: () => openCovered() });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let measureFrame = 0;
    let hasMeasured = false;
    let measuredShellRevision = -1;
    let suppressNextPreserve = false;
    /* The gallery's reel restores its own reading place; the deck that holds it
       (the Design Room) must not restore it a second time. */
    if (root.id === 'portfolio') {
      window.__bqSuppressNextPaperPreserve = () => { suppressNextPreserve = true; };
    }

    const inactive = () => requireActive && root.classList.contains('is-hidden');

    /* The pictures of the paper being read and of the next two are fetched and decoded
       ahead: every picture was lazy, and inside a moving scene the browser counted it as
       far away, so a card could rise with a blank or soft picture that filled in late.
       The gallery's reel keeps its own loading. A paper fetches at most 48 pictures (a card
       may ask for more with data-warm-max: the wall shows a hundred at once) and decodes the
       first 48. Pictures are remembered one by one, so those a scene builds after its card
       was first warmed (the wall's tiles) are fetched at the next hand-over. */
    const warmed = new WeakSet();
    let warmedFrom = -1;
    /* The papers this far ahead are marked .is-deck-near, for good: a card's spotlight dims
       (the honours rows, the websites rows, the timeline's far years) start there, two cards
       before it can be seen, so nothing changes in sight. Until then its text rests at full
       ink, and a page that has just loaded reads at full contrast all the way down. */
    /* Picture warming waits for the page's load and a quiet second, or the first scroll:
       fetched with the page, the next cards' pictures competed with its scripts. */
    let warmOpen = typeof document === 'undefined' || document.readyState === 'complete';
    let warmWanted = -1;
    const openWarm = () => {
      if (warmOpen) return;
      warmOpen = true;
      if (warmWanted >= 0) { warmedFrom = -1; warmAhead(warmWanted); }
    };
    if (!warmOpen && typeof window.addEventListener === 'function') {
      window.addEventListener('load', () => window.setTimeout(openWarm, 1000), { once: true });
      window.addEventListener('scroll', openWarm, { once: true, passive: true });
    }
    const warmAhead = (from) => {
      if (from === warmedFrom) return;   // called every frame: work only when a new paper is reached
      warmedFrom = from;
      warmWanted = from;
      const last = Math.min(sheets.length - 1, from + 2);
      for (let i = Math.max(0, from); i <= last; i += 1) {
        const sheet = sheets[i];
        sheet?.classList?.add?.('is-deck-near');
        if (!warmOpen) continue;
        if (!sheet || typeof sheet.querySelectorAll !== 'function'
          || sheet.classList?.contains?.('work')) continue;
        const max = Math.max(48, Number(sheet.dataset?.warmMax) || 0);
        let count = 0;
        sheet.querySelectorAll('img').forEach((img) => {
          if (count >= max) return;
          count += 1;
          if (warmed.has(img)) return;
          warmed.add(img);
          try {
            if (img.loading === 'lazy') img.loading = 'eager';
            if (count <= 48 && typeof img.decode === 'function') img.decode().catch(() => {});
          } catch (error) { /* a picture that cannot decode yet is left to the browser */ }
        });
      }
    };
    /* The sticky inset only moves when the deck is re-measured, but this ran
       on every rendered frame — and getComputedStyle forces a style recalc. */
    let cachedPin = null;
    const refreshPin = () => {
      cachedPin = parseFloat(getComputedStyle(sheets[0]).top) || 0;
      return cachedPin;
    };
    const readPin = () => (cachedPin === null ? refreshPin() : cachedPin);

    /* Last values actually written per sheet. Re-writing a custom property with
       the identical string still invalidates style for that sheet's whole
       subtree, and this ran for all 22 sheets on every scroll frame even though
       only the one or two mid-transition ever change. Measured on a desktop it
       cost 6-9ms a frame; on a phone that is the whole frame budget and more,
       which is why the portfolio scroll felt heavy there. */
    let coverCache = new WeakMap();

    /* Papers three or more below the one being read are not painted at all (.is-paper-deep).
       A covered paper keeps its surface, and the actors a scene switched on by hand, so a long
       deck stacked a dozen card-sized layers under the card in view. On a 2x or 3x screen that
       outgrows the tile memory a browser gives one page: from the middle of the deck parts of
       cards were drawn late, in strips, or a state behind. The two papers below the one in
       view stay painted as before: they are the surfaces a rising or a leaving card moves
       over, and a paper is back on its surface two full cards of scrolling before it can show.
       The browser moves the pinned cards ahead of this frame, so on the way up the papers the
       page will reach within DEEP_LEAD frames at its present pace are painted ahead as well,
       DEEP_AHEAD at most: a flight to the top never meets the bare bed. Painting again is
       immediate; hiding again waits for the next paper reached going down, or for the page to
       rest DEEP_REST ms (left painted after a flight up, they filled the memory again), so a
       scroll that wavers flips nothing. A mark never changes per frame. */
    const DEEP_KEEP = 2;
    const DEEP_LEAD = 24;
    const DEEP_AHEAD = 2;
    const DEEP_REST = 300;
    let opened = false;   // for one Shift+Tab, see openCovered
    let deepBelow = 0;
    let deepReached = 0;
    let deepY = null;
    let deepMoved = 0;
    let deepTimer = 0;
    const markDeep = (reached, metrics, pin, y) => {
      const now = performance.now();
      const rise = deepY === null ? 0 : Math.max(0, deepY - y);
      if (y !== deepY) deepMoved = now;
      deepY = y;
      let ahead = reached;
      if (rise > 1) {
        const lead = rise * DEEP_LEAD;
        const floor = Math.max(0, reached - DEEP_AHEAD);
        while (ahead > floor && metrics[ahead].naturalTop + lead > pin + 1) ahead -= 1;
      }
      const below = opened ? 0 : Math.max(0, ahead - DEEP_KEEP);
      const newer = reached > deepReached;
      deepReached = reached;
      if (below === deepBelow) return;
      if (below > deepBelow && !newer && now - deepMoved < DEEP_REST) {
        clearTimeout(deepTimer);
        deepTimer = setTimeout(queue, DEEP_REST + 20);
        return;
      }
      const from = Math.min(below, deepBelow);
      const to = Math.max(below, deepBelow);
      for (let i = from; i < to; i += 1) sheets[i]?.classList?.toggle?.('is-paper-deep', i < below);
      deepBelow = below;
    };

    /* Every room runs its own stack, so the three that are hidden at any moment
       were each landing here on every scroll frame and re-zeroing all of their
       sheets — 63 style writes per hidden room, per frame, to set values that
       were already zero. Reset once on the way out and stay quiet until the
       room is actually rendered again. */
    let visualsReset = false;

    const resetVisuals = () => {
      if (visualsReset) return;
      visualsReset = true;
      /* These writes go straight to the sheets, so the cache must forget what
         it thinks is on them or the next frame would skip re-applying. */
      coverCache = new WeakMap();
      sheets.forEach((sheet) => {
        sheet.style.setProperty('--bq-out', '0');
        sheet.style.setProperty('--bq-fade', '0');
        sheet.style.setProperty('--bq-veil', '0');
        sheet.classList.remove('is-paper-gone', 'is-paper-deep');
        sheet.inert = false;
      });
      deepBelow = 0;
      deepReached = 0;
      deepY = null;
      clearTimeout(deepTimer);
      /* Scenes drop their inline state with the room. */
      sceneCards.forEach((card) => card.reset());
    };

    const render = () => {
      frame = 0;
      if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) return;
      if (inactive()) {
        resetVisuals();
        return;
      }
      /* Rendering again, so the next exit owes another reset. */
      visualsReset = false;

      const vh = viewportHeight();
      const pin = readPin();
      const motionOff = reduced.matches;

      /* Gather reading positions before writing any scroll offsets or meters. The scroll
         position is read once for the frame, before anything is written: read again for the
         deep marks after the coverage writes below, it restyled and laid the page out a
         second time in the frame. */
      const y = window.scrollY;
      const reading = sheets.map((sheet) => {
        const scroller = sheet.querySelector(':scope > .paper-scroll');
        const sheetStart = Number(scroller?.dataset.paperStart);
        const overflow = Number(scroller?.dataset.paperOverflow) || 0;
        if (!scroller || !allowsInnerScroll(sheet) || overflow <= 0 || !Number.isFinite(sheetStart)) return null;
        // A scene card's distance is scene time; its paper never scrolls inside.
        if (scroller.classList?.contains?.('is-scene-driven')) return null;
        const sequence = serviceSequences.get(sheet);
        const position = sequence
          ? serviceSequencePosition(y - sheetStart, sequence.step, sequence.panels.length, sequence.overflow)
          : null;
        const innerY = position ? position.inner : Math.min(overflow, Math.max(0, y - sheetStart));
        return { sheet, scroller, overflow: sequence ? sequence.overflow : overflow,
          sequence, position, innerY, scrollTop: scroller.scrollTop };
      }).filter(Boolean);

      /* Read every geometry value together before writing transforms. */
      const metrics = sheets.map((sheet) => {
        const scroller = sheet.querySelector(':scope > .paper-scroll');
        const sheetStart = Number(scroller?.dataset.paperStart);
        return {
          naturalTop: Number.isFinite(sheetStart)
            ? sheetStart + pin - y
            : sheet.getBoundingClientRect().top,
        };
      });
      let reached = 0;
      for (let i = 0; i < metrics.length; i += 1) if (metrics[i].naturalTop <= pin + 1) reached = i;
      warmAhead(reached);
      const lastSheet = sheets[sheets.length - 1];
      const terminalTop = terminalSheet ? Math.max(pin, terminalSheet.getBoundingClientRect().top) : null;
      const lastExited = terminalSheet ? lastSheet.getBoundingClientRect().bottom <= pin + 0.75 : false;

      /* Scene cards take their time from the anchors read above: no layout
         read, and a renderer runs only when its card's state changed. */
      if (sceneCards.length && driveScenes(sceneCards, {
        y, pin, vh, metrics, terminalTop, lastExited, terminal: Boolean(terminalSheet),
      })) queue();

      /* Every long paper follows one native document scroll. All geometry
         above is read before scroll offsets and coverage change the frame. */
      reading.forEach(({ sheet, scroller, overflow, sequence, position, innerY, scrollTop }) => {
        if (sequence) sequence.activate(position.index);
        if (Math.abs(scrollTop - innerY) > 0.5) scroller.scrollTop = innerY;
        updatePaperMeter(sheet, scroller, overflow);
      });
      if (sheets.length < 2 && !terminalSheet) return;

      const applyCoverage = (curr, nextTop, toned = true) => {
        const fullyCovered = !opened && nextTop <= pin + 0.75;
        const raw = coverProgress(nextTop, pin, vh);
        const out = motionOff ? '0' : ease(raw).toFixed(4);
        const fade = motionOff ? '0' : fadeFrom(raw).toFixed(4);
        /* Two papers of one colour have no edge between them. The veil tones
           the paper being covered so the incoming sheet reads as a sheet.
           It is a tone tied to the scroll position, not a movement, so it
           stays on under Reduce Motion. The footer is not a sheet, so the
           last card keeps its paper as the footer comes into view. */
        const veil = toned ? veilFrom(raw).toFixed(4) : '0';

        /* Nothing below changes the pixels unless one of these did, so a
           settled sheet costs a WeakMap lookup and no style invalidation. */
        const was = coverCache.get(curr);
        if (was && was.out === out && was.fade === fade && was.veil === veil && was.covered === fullyCovered) return;
        coverCache.set(curr, { out, fade, veil, covered: fullyCovered });

        /* No --bq-push-y write: nothing moves a card by it, the stylesheets
           read var(--bq-push-y, 0px), and an inherited value written on a
           card marks everything in it for restyling. */
        if (!was || was.out !== out) curr.style.setProperty('--bq-out', out);
        if (!was || was.fade !== fade) curr.style.setProperty('--bq-fade', fade);
        if (!was || was.veil !== veil) curr.style.setProperty('--bq-veil', veil);
        if (!was || was.covered !== fullyCovered) {
          curr.inert = fullyCovered;
          curr.classList.toggle('is-paper-gone', fullyCovered);
        }
      };

      for (let i = 0; i < sheets.length - 1; i += 1) {
        applyCoverage(sheets[i], Math.max(pin, metrics[i + 1].naturalTop), sheets[i + 1].parentElement === root);
      }
      markDeep(reached, metrics, pin, y);

      if (terminalSheet) {
        /* The shared footer is outside secondary room roots, but it is still
           their final incoming paper. A short footer may never reach the pin
           before the last sticky card exits above the viewport, so either a
           complete cover or a complete exit retires that card from focus. */
        applyCoverage(lastSheet, lastExited ? pin : terminalTop, false);
      } else {
        /* The final card has no incoming paper and must always remain live. */
        lastSheet.inert = false;
        lastSheet.classList.remove('is-paper-gone');
      }
      if (hasMeasured) signalPaperShellReady(measuredShellRevision);
    };

    const queue = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    /* .is-paper-open keeps a transition from holding the contents back for a frame. */
    let closing = 0;
    const openCovered = () => {
      if (inactive() || (!opened && !sheets.some((sheet) => sheet.inert))) return;
      sheets.forEach((sheet) => { if (sheet.inert) sheet.classList.add('is-paper-open'); });
      opened = true;
      render();
      cancelAnimationFrame(closing);
      closing = requestAnimationFrame(() => {
        closing = requestAnimationFrame(() => {
          opened = false;
          sheets.forEach((sheet) => sheet.classList.remove('is-paper-open'));
          render();
        });
      });
    };

    const captureReadingState = () => {
      if (!hasMeasured || suppressNextPreserve || inactive()) return null;
      const y = window.__bqViewportLayout?.place?.() ?? window.scrollY;
      let current = null;
      sheets.forEach((sheet) => {
        const scroller = sheet.querySelector(':scope > .paper-scroll');
        const start = Number(scroller?.dataset.paperStart);
        if (Number.isFinite(start) && start <= y + 1) current = { sheet, scroller, start };
      });
      if (!current) return null;
      /* Portfolio owns its own tall-track geometry and preserves its reel/hold
         phase during remeasure. Treating its full page offset as generic
         handoff distance can jump into the following papers after rotation. */
      if (current.sheet.classList.contains('work')) {
        /* ... except in its first pixels, before its own pin takes hold: nobody kept that
           place, and a wider window left the reader three cards back. */
        const before = Math.max(0, y - current.start);
        return before > 24 ? null
          : { ...current, inner: 0, atEnd: false, handoff: before, phase: null, scene: false };
      }
      const overflow = Number(current.scroller.dataset.paperOverflow) || 0;
      const inner = Math.min(overflow, Math.max(0, y - current.start));
      const atEnd = overflow > 0 && inner >= overflow - 1;
      const handoff = Math.max(0, y - (current.start + overflow));
      const sequence = serviceSequences.get(current.sheet);
      /* A scene card keeps its place in scene time, not in pixels: a refit
         that changes the card's height scales its distance with it. */
      const scene = !sequence && overflow > 0
        && (window.__bqViewportLayout?.turned?.() || current.scroller.classList.contains('is-scene-driven'));
      const phase = sequence ? inner / sequence.step : scene ? inner / overflow : null;
      return { ...current, inner, atEnd, handoff, phase, scene };
    };

    /* A pass the page starts on its own after the reveal (an observer, the
       load, a font) fits the paper on screen in its frame, as it always did,
       and each paper below the fold in a short task of its own; the deck's
       distances and anchors follow in one more task. Every paper is fitted
       exactly as in a single pass, one at a time: papers do not share a
       layout, and a paper below the fold is never painted between its
       measuring class going on and coming off. A pass the visitor starts
       (a room, a language, the menu, the window) stays one task. */
    let measureNow = false;
    let splitPass = null;
    let splitAgain = false;
    const measureNext = () => {
      measureNow = true;
      queueMeasure();
    };
    /* One paper of a split pass: the single pass's own steps for it, in the
       same order. It keeps what it read (__bqPaperFitted) for the closing
       single pass, which then fits only the papers nobody fitted yet. */
    const fitEntry = (sheet) => {
      const scroller = sheet.querySelector(':scope > .paper-scroll');
      if (!scroller) return;
      const allowInner = allowsInnerScroll(sheet);
      const readingSpacer = allowInner
        ? scroller.querySelector(':scope > .paper-reading-spacer')
        : null;
      if (readingSpacer) readingSpacer.style.setProperty('display', 'none', 'important');
      fitPaper(sheet, scroller);
      const naturalOverflow = allowInner ? readingOverflow(sheet, scroller) : 0;
      sheet.__bqSceneCard?.read();
      sheet.classList.remove('is-paper-measuring');
      if (readingSpacer) readingSpacer.style.removeProperty('display');
      sheet.__bqPaperFitted = { naturalOverflow };
    };
    const fitTerminal = () => {
      const terminalScroller = terminalSheet?.querySelector(':scope > .paper-scroll');
      if (terminalScroller) fitPaper(terminalSheet, terminalScroller);
      terminalSheet.classList.remove('is-paper-measuring');
      terminalSheet.__bqPaperFitted = {};
    };
    const dropSplit = () => {
      splitPass = null;
      splitAgain = false;
      sheets.forEach((sheet) => { sheet.__bqPaperFitted = null; });
      if (terminalSheet) terminalSheet.__bqPaperFitted = null;
    };
    /* On screen: not covered by the next paper and inside the window. */
    const onScreen = (sheet, vh) => {
      if (sheet.classList.contains('is-paper-gone')) return false;
      const rect = sheet.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < vh && rect.width > 0 && rect.height > 0;
    };
    const measureSplit = () => {
      if (sheets.some((sheet) => sheet.dataset.paperFitGroup
        && sheet.hasAttribute('data-paper-fit') && !readingPaper(sheet))) return false;
      /* The shell revision this pass measures. A font or frame change that
         lands between its tasks must not let the closing pass reveal papers
         fitted before it: they are fitted again (splitAgain) and that pass
         reveals them. */
      const revision = shellRevision;
      const vh = Math.max(window.innerHeight || 0, 1);
      const later = [];
      const papers = terminalSheet ? [...sheets, terminalSheet] : sheets;
      const near = papers.map((sheet) => onScreen(sheet, vh));
      papers.forEach((sheet, index) => {
        const fit = sheet === terminalSheet ? fitTerminal : () => fitEntry(sheet);
        if (near[index]) fit();
        else later.push(fit);
      });
      if (!later.length) {
        runPass(revision);
        return true;
      }
      const pass = {};
      splitPass = pass;
      const step = () => {
        if (splitPass !== pass) return;
        if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')
          || inactive() || window.__bqViewportLayout?.defer(queueMeasure)) {
          dropSplit();
          queueMeasure();
          return;
        }
        try {
          if (later.length) {
            const started = performance.now();
            do later.shift()();
            while (later.length && performance.now() - started < PAPER_SPLIT_BUDGET_MS);
            postPaperTask(step);
            return;
          }
          const again = splitAgain;
          splitPass = null;
          splitAgain = false;
          runPass(revision);
          if (again) queueMeasure();
        } catch (error) {
          if (splitPass === pass) dropSplit();
          throw error;
        }
      };
      postPaperTask(step);
      return true;
    };

    const measure = () => {
      measureFrame = 0;
      /* Until DOMContentLoaded the page is still parsing behind its stylesheet
         gate (html.bq-css-pending draws nothing), the router has not chosen the
         room yet, and the first shell the visitor sees is fitted after the
         shell fonts, which only start loading then. A pass here measured a deck
         the route often hid a moment later (the home's, under /bio), and every
         paper again after it. DOMContentLoaded queues the first real pass. */
      if (documentStillParsing()) return;
      if (window.__bqViewportLayout?.defer(queueMeasure)) return;
      if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) return;
      if (inactive()) {
        resetVisuals();
        return;
      }
      if (!window.__bqShellReady) {
        // Refresh the initial viewport before fitting, never as a side effect
        // of the later ready/reveal event that would invalidate this fit.
        window.dispatchEvent(new CustomEvent('bq:shell-prepare'));
        if (window.__bqViewportLayout?.defer(queueMeasure)) return;
      }
      const now = measureNow;
      measureNow = false;
      if (splitPass) {
        if (!now) {
          splitAgain = true;
          return;
        }
        // The visitor's own pass replaces the one in flight, whole.
        dropSplit();
      }
      /* The first pass runs behind the startup gate (html.bq-css-pending draws
         nothing) and the shell is revealed only after its closing pass has
         measured every paper, so no one can see a paper between two of its
         tasks: it is split like a pass the page starts on its own. As one task
         it was the longest of the whole startup. The same holds for the pass
         the shell fonts ask for before the reveal. */
      const behindGate = !window.__bqShellReady
        && document.documentElement.classList.contains('bq-css-pending');
      if ((behindGate || (!now && hasMeasured && window.__bqShellReady)) && measureSplit()) return;
      runPass();
    };

    function runPass(revision = shellRevision) {
      const readingState = captureReadingState();
      const pin = refreshPin();
      /* The final card of a stack has no sibling below it, so it cannot buy its
         reading track with margin-bottom: a sticky box travels across its
         containing block's padding box INSET BY ITS OWN MARGINS, so that margin
         is added and subtracted in the same breath and the card gets zero
         travel — it slid away while its interior scrolled, doubling the
         apparent speed. Its distance goes to the root's padding instead. */
      const rootSheets = sheets.filter((sheet) => sheet.parentElement === root);
      const tailSheet = rootSheets[rootSheets.length - 1] || null;
      const beforeTail = rootSheets[rootSheets.length - 2] || null;
      let tailTrack = 0;
      const measurements = sheets.map((sheet) => {
        const scroller = sheet.querySelector(':scope > .paper-scroll');
        if (!scroller) return null;
        const allowInner = allowsInnerScroll(sheet);
        const readingSpacer = allowInner
          ? scroller.querySelector(':scope > .paper-reading-spacer')
          : null;
        return { sheet, scroller, allowInner, readingSpacer, meter: ensurePaperMeter(sheet) };
      }).filter(Boolean);
      /* Hide every breathing spacer before the first size read. Alternating
         hide/read/restore for each sheet forced layout twice per sheet. */
      measurements.forEach(({ readingSpacer }) => {
        if (readingSpacer) readingSpacer.style.setProperty('display', 'none', 'important');
      });
      /* Fitting is independent of reading ownership: the heroes and shared
         footer also have a viewport-sized frame, but never own inner scroll.
         A secondary room has that footer outside its root, so measure its
         terminal frame along with the active room's papers. A paper a split
         pass has fitted already keeps that fit and the overflow it read. */
      measurements.forEach(({ sheet, scroller }) => {
        if (!sheet.__bqPaperFitted) fitPaper(sheet, scroller);
      });
      const terminalScroller = terminalSheet?.querySelector(':scope > .paper-scroll');
      if (terminalScroller && !terminalSheet.__bqPaperFitted) fitPaper(terminalSheet, terminalScroller);
      fitGroups(measurements);
      /* Every paper is read while all of them are still measured at rest, and
         only then do their measuring classes come off. Lifting each paper's
         class before reading the next one forced a style and layout pass for
         every paper in turn; a paper's own frame is its sheet's fixed size, so
         the values read are the same. */
      measurements.forEach((entry) => {
        const { sheet, scroller, allowInner } = entry;
        const fitted = sheet.__bqPaperFitted;
        if (fitted) {
          entry.naturalOverflow = fitted.naturalOverflow;
          sheet.__bqPaperFitted = null;
          return;
        }
        entry.lift = true;
        entry.naturalOverflow = allowInner ? readingOverflow(sheet, scroller) : 0;
        // A scene card's own size, read in the same layout as its overflow.
        sheet.__bqSceneCard?.read();
      });
      measurements.forEach(({ sheet, lift }) => {
        if (lift) sheet.classList.remove('is-paper-measuring');
      });
      if (terminalSheet) terminalSheet.__bqPaperFitted = null;
      terminalSheet?.classList.remove('is-paper-measuring');
      measurements.forEach(({ readingSpacer }) => {
        if (readingSpacer) readingSpacer.style.removeProperty('display');
      });
      measurements.forEach((entry) => {
        const { sheet, scroller, allowInner, naturalOverflow } = entry;
        /* Hold a card only for reading its OWN content. This used to measure
           the authored content plus the breathing spacer — so a
           page whose content fit comfortably still held for ~80px of scroll,
           which reads as an inner scroll on a page that has nothing to scroll.
           Measuring the authored content alone means a card that fits simply
           hands over to the next one. Sub-pixel/font rounding is ignored. */
        const contentOverflow = naturalOverflow > PAPER_OVERFLOW_SPARE ? Math.ceil(naturalOverflow) : 0;
        const sequence = serviceSequences.get(sheet);
        if (sequence) sequence.measure(contentOverflow);
        /* A scene card holds for its scene time instead (window.__bqScenes);
           one whose content still overflows after fitting reads instead. */
        const sceneDistance = sheet.__bqSceneCard?.allocate(contentOverflow, sequence) || 0;
        const overflow = sequence ? sequence.range : sceneDistance || contentOverflow;
        const hasNaturalOverflow = contentOverflow > 0;
        entry.overflow = overflow;
        entry.contentOverflow = contentOverflow;

        /* Hold the paper for exactly its interior reading distance. Native
           window scroll then advances the content and releases the next card. */
        sheet.classList.toggle('is-tail-sheet', sheet === tailSheet);
        if (sequence || sheet === tailSheet) {
          if (!sequence) tailTrack = overflow;
          sheet.style.setProperty('--bq-flow-extra', '0px');
        } else if (sheet === beforeTail) {
          sheet.style.setProperty('--bq-flow-extra', '0px');
          setReadingTrack(sheet, overflow);
        } else {
          sheet.style.setProperty('--bq-flow-extra', `${overflow}px`);
        }
        scroller.classList.toggle('is-window-driven', allowInner && overflow > 0 && !sceneDistance);
        scroller.classList.toggle('is-paper-scrollable', allowInner && overflow > 0 && !sceneDistance);
        scroller.classList.toggle('is-scene-driven', sceneDistance > 0);
        sheet.classList.toggle('has-paper-natural-overflow', hasNaturalOverflow);
        scroller.dataset.paperOverflow = String(overflow);
        scroller.dataset.paperNaturalOverflow = String(hasNaturalOverflow ? Math.ceil(naturalOverflow) : 0);
        scroller.dataset.paperLabel = paperLabel(sheet, scroller);
        if (allowInner && hasNaturalOverflow) {
          /* The document is the only input owner. A focusable hidden-overflow
             container would make PageDown/Space target scrollTop directly and
             fight the page-driven mapping. Keep the named region semantic but
             let normal controls and document navigation own the tab order. */
          scroller.removeAttribute('tabindex');
          scroller.setAttribute('role', 'region');
          scroller.setAttribute('aria-label', scroller.dataset.paperLabel);
        } else {
          scroller.removeAttribute('tabindex');
          scroller.removeAttribute('role');
          scroller.removeAttribute('aria-label');
        }
        // Establish meter visibility before measuring all meters together.
        sheet.classList.toggle('has-paper-overflow', hasNaturalOverflow);
        if (allowInner) sheet.dataset.paperScroll = 'inner';
        else delete sheet.dataset.paperScroll;
      });
      measurements.forEach((entry) => {
        const { sheet, scroller, meter, contentOverflow: overflow } = entry;
        if (!meter || !overflow) { entry.meterMetrics = { meter }; return; }
        const trackHeight = Math.max(1, meter.clientHeight || sheet.clientHeight - 112);
        const thumbHeight = Math.min(trackHeight, Math.max(30, trackHeight * (scroller.clientHeight / scroller.scrollHeight)));
        entry.meterMetrics = { meter, trackHeight, thumbHeight, scrollTop: scroller.scrollTop };
      });
      measurements.forEach(({ sheet, scroller, contentOverflow, meterMetrics }) => {
        updatePaperMeter(sheet, scroller, contentOverflow, { metrics: meterMetrics });
      });

      /* Give the final card a real sibling to travel against. Padding on the
         deck cannot do this — a sticky box is held inside its containing
         block's CONTENT box — and its own margin-bottom cannot either, because
         a sticky box's range is inset by its own margins. A spacer is the one
         thing that lengthens the content box without being subtracted again.
         root.offsetHeight grows with it, so the footer offset stays correct. */
      let tailSpacer = root.querySelector(':scope > .paper-tail-track');
      if (tailTrack > 0) {
        if (!tailSpacer) tailSpacer = deckTrack('paper-tail-track');
        if (root.lastElementChild !== tailSpacer) root.appendChild(tailSpacer);
        tailSpacer.style.setProperty('height', `${tailTrack}px`, 'important');
      } else if (tailSpacer) {
        tailSpacer.remove();
      }
      /* The footer must follow this added reading distance in normal flow.
         Cancelling it with a negative margin covers a long final card before
         its interior reaches the end (including the contact submit button).
         The final card stays pinned across the spacer, so no blank gap opens. */

      /* Build stable normal-flow offsets instead of reading `offsetTop` from a
         sticky element (Chromium reports its painted/stuck position there). */
      const rootStyle = getComputedStyle(root);
      const rootTop = root.getBoundingClientRect().top + window.scrollY;
      let cursor = rootTop
        + (parseFloat(rootStyle.borderTopWidth) || 0)
        + (parseFloat(rootStyle.paddingTop) || 0);

      sheets.forEach((sheet) => {
        const scroller = sheet.querySelector(':scope > .paper-scroll');
        if (!scroller) return;
        const style = getComputedStyle(sheet);
        const marginTop = parseFloat(style.marginTop) || 0;
        const marginBottom = parseFloat(style.marginBottom) || 0;
        let naturalTop;

        if (sheet.parentElement === root) {
          naturalTop = cursor + marginTop;
          cursor = naturalTop + sheet.offsetHeight + marginBottom
            + (serviceSequences.get(sheet)?.range || 0)
            + (readingTracks.get(sheet)?.distance || 0);
        } else {
          /* Home footer lives immediately after #design (other rooms are
             display:none). Its sticky inset is also the deliberate outer gap
             between the deck and footer in normal flow. */
          naturalTop = rootTop + root.offsetHeight + pin + marginTop;
        }
        scroller.dataset.paperStart = String(naturalTop - pin);
      });

      hasMeasured = true;
      measuredShellRevision = revision;
      if (readingState) {
        const newStart = Number(readingState.scroller.dataset.paperStart);
        const newOverflow = Number(readingState.scroller.dataset.paperOverflow) || 0;
        if (Number.isFinite(newStart)) {
          const sequence = serviceSequences.get(readingState.sheet);
          const newInner = sequence && readingState.phase !== null
            ? Math.min(newOverflow, readingState.phase * sequence.step)
            : readingState.scene
            ? readingState.phase * newOverflow
            : readingState.atEnd
            ? newOverflow
            : Math.min(readingState.inner, newOverflow);
          const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const nextY = Math.min(maxY, Math.max(0, newStart + newInner + readingState.handoff));
          if (Math.abs(nextY - window.scrollY) > 0.75) {
            window.scrollTo({ top: nextY, left: 0, behavior: 'auto' });
          }
        }
      }
      suppressNextPreserve = false;
      /* Scene renderers measure their own stages now, and every scene card of
         this room is drawn once with its true state on the next frame. */
      sceneCards.forEach((card) => card.measured());
      queue();
      /* The portfolio card's pin is the deck's own end. Refresh it after this
         deck has its final paper heights (the scene cards above it included),
         or the card unpins early and the gallery's origin goes stale. */
      if (root.id === 'portfolio') window.__bqSyncWorkPin?.();
      window.__bqViewportLayout?.settled?.();
    }

    const queueMeasure = () => {
      if (window.__bqViewportLayout?.defer(queueMeasure)) return;
      if (!measureFrame) measureFrame = requestAnimationFrame(measure);
    };

    window.addEventListener('scroll', queue, { passive: true });
    if (window.__bqViewportLayout) window.__bqViewportLayout.subscribe(measureNext);
    else {
      window.addEventListener('resize', measureNext, { passive: true });
      window.visualViewport?.addEventListener('resize', measureNext, { passive: true });
    }
    window.addEventListener('orientationchange', measureNext, { passive: true });
    window.addEventListener('pageshow', (event) => {
      if (event?.persisted) measureNext();
      else queueMeasure();
    });
    window.addEventListener('load', queueMeasure, { once: true });
    window.addEventListener('bq:css-ready', queueMeasure);
    window.addEventListener('bq:shell-fonts-ready', queueMeasure);
    document.addEventListener('DOMContentLoaded', queueMeasure, { once: true });
    document.getElementById('bqFullCss')?.addEventListener('load', queueMeasure, { once: true });
    reduced.addEventListener?.('change', queue);
    document.addEventListener('bq:route', () => {
      suppressNextPreserve = true;
      measureNext();
    });
    document.addEventListener('bq:language', measureNext);
    document.addEventListener('bq:menu-closed', measureNext);

    const resizeObserver = typeof ResizeObserver === 'function'
      ? new ResizeObserver(queueMeasure)
      : null;
    const mutationObserver = typeof MutationObserver === 'function' && resizeObserver
      ? new MutationObserver((records) => {
          // Gesture prints never change the paper's layout. Fitting the whole
          // deck for every print/counter tick also disturbed the gallery pin.
          // Scene actors (.paper-decor) are drawn by renderers and take no part
          // in the paper's flow either, whether they arrive or change inside.
          const decor = (node) => node?.nodeType === 1 && Boolean(node.classList?.contains('paper-decor'));
          records = records.filter((record) => {
            const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
            if (target?.closest?.('.hero-work-trail,.hero-work-discover,.hero-work-folio,.hero-work-mark,.paper-decor')) return false;
            const nodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
            return !(nodes.length && nodes.every(decor));
          });
          if (!records.length) return;
          records.forEach((record) => {
            record.addedNodes.forEach((node) => {
              if (
                node.nodeType === 1
                && node.parentElement?.classList.contains('paper-scroll')
                && !node.classList.contains('paper-reading-spacer')
                && !node.classList.contains('paper-decor')
              ) {
                resizeObserver.observe(node);
              }
            });
          });
          queueMeasure();
        })
      : null;

    sheets.forEach((sheet) => {
      const scroller = sheet.querySelector(':scope > .paper-scroll');
      scroller?.addEventListener('scroll', () => {
        const sequence = serviceSequences.get(sheet);
        // A scene card's distance is scene time, never a reading meter.
        const reading = scroller.classList.contains('is-scene-driven') ? 0 : Number(scroller.dataset.paperOverflow) || 0;
        updatePaperMeter(sheet, scroller, sequence ? sequence.overflow : reading);
      }, { passive: true });
      if (scroller && resizeObserver) {
        // The gallery card stays viewport-sized while its outer track grows.
        // Observe that real flow height so later papers are measured after the
        // portfolio has applied new media dimensions or appended a batch.
        if (sheet.classList.contains('work')) resizeObserver.observe(sheet);
        resizeObserver.observe(scroller);
        [...scroller.children]
          .filter((child) => !child.classList.contains('paper-reading-spacer') && !child.classList.contains('paper-decor'))
          .forEach((child) => resizeObserver.observe(child));
        mutationObserver?.observe(scroller, { childList: true, subtree: true });
      }
    });
    whenFontsReady(queueMeasure);
    queueMeasure();
  };

  /* ---- Home deck ----
     The home has no hero: its first card (From pencil to Illustrator) is the
     deck's first paper, so its scene holds nothing and starts at the top of
     the page (deck.first). Every card names itself (data-paper). */
  const design = document.getElementById('design');
  if (design) {
    design.classList.add('paper-stack');

    const footer = document.querySelector('.footer.footer-v249');
    const sections = [...design.querySelectorAll(':scope > .section')];

    document.querySelectorAll('.hero-flow-spacer').forEach((node) => node.remove());

    if (sections.length) {
      sections.forEach((sheet, i) => {
        sheet.classList.add('paper-sheet');
        sheet.dataset.paper = sheet.dataset.paper || `sheet-${i + 1}`;
        sheet.style.setProperty('--bq-paper-z', String((i + 2) * 10));
        if (sheet.classList.contains('work')) {
          delete sheet.dataset.paperScroll;
          delete sheet.dataset.paperFit;
        } else {
          sheet.dataset.paperScroll = 'inner';
          /* Home papers are drawn to fit their card; one whose copy still
             overflows at its floor reads on the native page track. */
          sheet.dataset.paperFit = '';
        }
        /* The first card brings its frame in the markup (the cold-start
           paper); every other card is wrapped here. */
        wrapPaperScroll(sheet);
      });

      if (footer) {
        footer.classList.add('paper-sheet', 'paper-sheet--footer');
        footer.dataset.paper = 'footer';
        footer.dataset.paperFit = '';
        delete footer.dataset.paperScroll;
        footer.style.setProperty('--bq-paper-z', String((sections.length + 2) * 10));
        wrapPaperScroll(footer);
      }

      primeDeckTracks(design, sections);
      bindStack(design, [...sections, footer].filter(Boolean), { requireActive: true });
    }
  }

  /* ---- The Design Room / Journal / Designer / Let's talk / Behance — the same
     paper deck as the main room ---- */
  const sharedFooter = document.querySelector('.footer.footer-v249');
  if (sharedFooter) sharedFooter.dataset.paperFit = '';
  ['portfolio', 'blog', 'bio', 'contact', 'behance'].forEach((id) => {
    const room = document.getElementById(id);
    if (!room) return;
    room.classList.add('paper-stack', 'room-paper');

    const sheets = [...room.children].filter((node) => (
      node.classList?.contains('room-hero') || node.classList?.contains('section')
    ));

    sheets.forEach((sheet, index) => {
      sheet.classList.add('paper-sheet');
      sheet.classList.remove('room-sheet--one');
      // A scene card keeps the name its markup gives it (data-paper="flight").
      sheet.dataset.paper = sheet.dataset.paper || `${id}-${index + 1}`;
      sheet.style.setProperty('--bq-paper-z', String((index + 1) * 10));

      /* The gallery owns its tall track (portfolioMagicScroll below): like at
         home, it is neither fitted nor read through the deck's inner track. */
      if (sheet.classList.contains('work')) {
        delete sheet.dataset.paperScroll;
        delete sheet.dataset.paperFit;
        delete sheet.dataset.paperFitGroup;
      } else if (sheet.classList.contains('section')) {
        /* Room chapters, like the home papers, are drawn to fit their card
           (fitPaper) instead of reading inside it; the inner reading track is
           only the fallback below the smallest legible size. The hero never
           becomes a nested scroller. */
        sheet.dataset.paperFit = '';
        // Measurement adds reading distance only for genuine overflow after
        // fitting. Even a tiny window must keep every tool/certificate reachable.
        sheet.dataset.paperScroll = 'inner';
        // Certificates and compact biography directories fit independently;
        // neither should shrink the long biography's reading type.
        if (id === 'bio' && !compactBioPaper(sheet)) sheet.dataset.paperFitGroup = 'bio';
        else delete sheet.dataset.paperFitGroup;
      } else {
        delete sheet.dataset.paperScroll;
        sheet.dataset.paperFit = '';
      }

      wrapPaperScroll(sheet);
    });

    bindStack(room, sheets, { requireActive: true, terminalSheet: sharedFooter });
  });

  /* Portfolio "magic scroll" (tall-track): the work section becomes a tall
     scroll TRACK; its .paper-scroll is a sticky CARD that pins fully over the
     hero first; a .work-reel inside it is translated up by page scroll to
     reveal the gallery within the fixed frame; at the reel's end the track ends
     and the next card takes over. Purely page-scroll driven — deterministic,
     native momentum, identical on desktop and phones. */
  /* =======================================================
     Scroll state.
     The twelve filter chips each carry backdrop-filter: blur(16px), and the
     gallery reel scrolls directly behind them, so the browser re-samples and
     re-blurs twelve regions on every single frame of a portfolio scroll. That
     is the most expensive thing on the page while it moves — and a 16px blur
     is not something anyone perceives mid-scroll.

     So the blur is suspended while the page is moving and restored the moment
     it stops. At rest the design is exactly as authored; in motion it is free.
     ======================================================= */
  (function scrollState() {
    const root = document.documentElement;
    const SELECTOR = '.tab, .tab > i, .hero-cta, .rail, .mobilebar, .design-cta, .tab-card, .load-more-btn, .cookie-card';
    /* Applied inline rather than through a class: the authored blur is set at
       two-id specificity in several places, and an inline !important is the
       one thing that reliably outranks all of them without starting a
       specificity war that the next edit would lose. */
    let blurred = null;
    const suspend = () => {
      // The fixed dock already uses an opaque, unblurred surface. Rewriting
      // its (or its CTA's) filter at each idle/restart needlessly rebuilds the
      // compositing layer while the shrink transition may be reversing.
      if (!blurred) blurred = Array.from(document.querySelectorAll(SELECTOR))
        .filter((el) => !el.closest('.rail, .mobilebar'));
      for (const el of blurred) {
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      }
    };
    const restore = () => {
      if (!blurred) return;
      for (const el of blurred) {
        el.style.removeProperty('backdrop-filter');
        el.style.removeProperty('-webkit-backdrop-filter');
      }
    };
    let idle = 0;
    let moving = false;
    const stop = () => {
      if (!moving) return;
      moving = false;
      root.classList.remove('bq-scrolling');
      restore();
    };
    const onMove = () => {
      if (!moving) {
        moving = true;
        root.classList.add('bq-scrolling');
        suspend();
      }
      clearTimeout(idle);
      idle = setTimeout(stop, 140);
    };
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('wheel', onMove, { passive: true });
    window.addEventListener('blur', stop);
    /* The gallery rebuilds its chrome on a tab switch or a language change. */
    const forget = () => {
      restore();
      blurred = null;
      if (moving) suspend();
    };
    window.addEventListener('bq:gallery-built', forget);
    document.addEventListener('bq:language', forget);
  }());

  (function portfolioMagicScroll() {
    const track = document.querySelector('#portfolio.paper-stack > .section.work.paper-sheet');
    const card = track?.querySelector(':scope > .paper-scroll');
    if (!card) return;
    const phoneEntry = window.matchMedia('(max-width: 820px)');
    /* Only iPhone browsers paint the page below the viewport they report, under their
       toolbars, so only there is the incoming gallery clipped to the paper frame. Written from
       the main thread while the compositor moves the card, the clip fell behind a fling and
       cut the card short: it rose as a floating strip with the wall still showing under it
       (the Design Room study, 2026-12-01). Other browsers paint nothing below the frame. */
    const entryClipped = (() => {
      try { return Boolean(window.CSS?.supports?.('-webkit-touch-callout', 'none')); } catch (error) { return false; }
    })();
    if (entryClipped) card.classList.add('bq-entry-clipped');
    /* The card the gallery rises over stays painted under it: it fills the same frame behind
       the opaque gallery. Hidden with the others, a busy frame on the way back up left it
       hidden after the gallery had slid away, and the phone showed a black screen. */
    let beforeGallery = track.previousElementSibling;
    while (beforeGallery && !beforeGallery.classList?.contains('paper-sheet')) beforeGallery = beforeGallery.previousElementSibling;
    beforeGallery?.classList.add('bq-before-gallery');
    let vp = card.querySelector(':scope > .work-vp');
    let reel = vp && vp.querySelector(':scope > .work-reel');
    if (!vp) {
      /* Fixed head (intro + filter tabs stay put) + scrolling gallery reel. */
      const head = document.createElement('div');
      head.className = 'work-head';
      vp = document.createElement('div');
      vp.className = 'work-vp';
      reel = document.createElement('div');
      reel.className = 'work-reel';
      /* Only the filter TABS stay fixed. Everything else — the "Design Room /
         A small catalogue…" section-head, the "All Work / The full catalogue…"
         tab-header, the grid and load-more — scrolls inside the reel (so the
         intro copy is kept, and a tall title no longer collapses the viewport). */
      [...card.children].forEach((node) => {
        (node.matches && node.matches('.tabs-wrap') ? head : reel).appendChild(node);
      });
      vp.appendChild(reel);
      card.appendChild(head);
      card.appendChild(vp);
    }
    const headEl = card.querySelector(':scope > .work-head');
    const tabsWrap = headEl && headEl.querySelector('.tabs-wrap');
    /* At every width the section-head ("Design Room / A small catalogue…") sits
       in the head ABOVE the tabs, and the head flows at the card top (owner: put
       the buttons UNDER that heading; the portfolio is its own room now, so its
       tabs belong at the top, not in a side rail). On scroll the heading slides
       away and only the tabs stay pinned (see measure / drive). */
    /* Computers: the tabs are a rail of glass buttons down the side again (owner,
       2026-11-29: "bring the tab buttons back to the side, as before") and the heading
       opens the reel. Tablets and phones keep the heading above two rows of buttons. */
    const railQuery = window.matchMedia('(max-width: 1024px)');
    const placeChrome = () => {
      const sh = card.querySelector('.section-head');
      if (!headEl || !tabsWrap) return;
      const flow = railQuery.matches;
      card.classList.toggle('work-head-flow', flow);
      if (flow) {
        if (sh && (sh.parentElement !== headEl || sh.nextElementSibling !== tabsWrap)) {
          headEl.insertBefore(sh, tabsWrap);
        }
      } else if (sh && sh.parentElement === headEl) {
        sh.style.opacity = '';
        reel.insertBefore(sh, reel.firstChild);
      }
    };
    placeChrome();   /* no layout read: the first paint already has the tabs on top */
    let overflow = 0;
    let cardH = 0;
    let pinStay = 0;        /* extra track past the hand-off, so the card unpins with the deck */
    let pinTravel = 0;      /* how far the sticky card can travel down its track */
    let lastCard = false;   /* the room's last card: the shared footer follows, nothing covers it */
    let collapseDist = 0;   /* how far the head slides up before the tabs pin */
    const nextSheet = () => {
      const n = track.nextElementSibling;
      return (n && n.classList && n.classList.contains('paper-sheet')) ? n : null;
    };
    let lastY = 0;
    let holdY = null;
    let pendingAppendOffset = null;
    const REEL_CLICK = 260;   // px of the reel between two clicks
    let heardTurn = null;
    let paintedY = null, paintedHeadY = null;
    let headTitle = null, paintedTitleOpacity = null;
    let paintedPinned = null;
    let paintedUnder = null;
    let paintedAcross = null;
    const toTopButton = document.getElementById('toTop');
    let paintedEntryClip = null;
    let contentScale = 1;
    let trackOrigin = 0;
    let workReadingState = { active: false };
    let paintedGrow = null;
    const portfolioEntryClip = (top, pin, height) => Math.max(0, Math.min(height, top - pin));
    /* The reel moves inside a clipped frame, where the browser's own lazy loading starts a
       picture only once it is already in sight: every swipe through the gallery landed on grey
       cards. From four card heights before the gallery arrives, a picture is fetched as soon as
       it comes within 2000 px of the frame (the Design Room study, 2026-12-01). */
    /* Each card's art box is watched, not its picture: the art skips its own rendering while
       off screen (content-visibility), and a picture inside reports no place at all. */
    let reelWarm = null;
    const warmReel = () => {
      if (typeof IntersectionObserver !== 'function' || !vp || !reel) return;
      if (!reelWarm) {
        reelWarm = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            reelWarm.unobserve(entry.target);
            const box = entry.target;
            const pics = box.tagName === 'IMG' ? [box] : box.querySelectorAll('img');
            pics.forEach((img) => {
              try {
                if (img.loading === 'lazy') img.loading = 'eager';
                if (typeof img.decode === 'function') img.decode().catch(() => {});
              } catch (error) { /* a picture the browser will not change is left to it */ }
            });
          });
        }, { root: vp, rootMargin: '2000px 0px 2000px 0px' });   /* a phone fling moves ~2,600 px a second */
      }
      reel.querySelectorAll('img[loading="lazy"]').forEach((img) => {
        reelWarm.observe(img.closest('.card-art, .card') || img);
      });
    };
    const measure = () => {
      readGutter();
      /* Tab switches hold geometry so an empty-grid frame cannot snap the reel. */
      if (track.dataset.holdTrack === '1') {
        if (track.dataset.trackHLock) {
          track.style.setProperty('--work-track-h', track.dataset.trackHLock);
        }
        return;
      }
      /* Above a 1440 x 900 window every fitted paper's content grows with the window
         (viewportContentScale). The gallery is not a fitted paper, so its heading and
         tabs take the same factor through one property on the card (portfolio-tabs.css);
         written before the head is read below, and only when the window changes. */
      const grow = window.__bqGalleryGrow?.() || 1;
      if (grow !== paintedGrow) {
        paintedGrow = grow;
        if (grow === 1) card.style.removeProperty('--pf-grow');
        else card.style.setProperty('--pf-grow', String(grow));
      }
      cardH = card.clientHeight;
      // Content, route and viewport changes refresh the document origin.
      // Native scrolling can then advance the reel without a layout read.
      trackOrigin = track.getBoundingClientRect().top + window.scrollY;
      const nextScale = Number(window.__bqViewportScale) || 1;
      if (nextScale !== contentScale) {
        contentScale = nextScale;
        paintedY = paintedHeadY = null;
        holdY = null;
      }
      /* The head holds the section-head heading + the tabs. On scroll the
         head slides up by collapseDist so the HEADING scrolls away and ONLY the
         tabs stay pinned at the top (owner). The reel starts below the full head.
         Tab switches freeze this so the heading cannot drop back into view. */
      if (Number(track.dataset.overflowFloor) > 0) {
        /* keep collapseDist / --work-head-h as last measured */
      } else if (card.classList.contains('work-head-flow') && headEl && tabsWrap) {
        /* the pinned buttons keep a clear margin under the card's top edge */
        collapseDist = Math.max(0, (tabsWrap.offsetTop - 16) * contentScale);
        const title = headEl.querySelector(':scope > .section-head');
        headTitle = title ? { el: title, top: title.offsetTop * contentScale, h: title.offsetHeight * contentScale } : null;
        card.style.setProperty('--work-head-h', headEl.offsetHeight + 'px');
      } else {
        collapseDist = 0;
        if (headTitle) { headTitle.el.style.opacity = ''; headTitle = null; paintedTitleOpacity = null; }
        if (headEl) headEl.style.transform = '';
        paintedHeadY = null;
        card.style.removeProperty('--work-head-h');
        if (headEl) {
          // Twelve filters can exceed even a wide card's vertical space. Keep their whole
          // rail visible beside the work, with a little paper above and below it.
          const air = 2 * Math.max(8, Math.min(24, cardH * .045));
          const filterScale = Math.min(contentScale, Math.max(.1, (cardH - air) / (tabsWrap?.scrollHeight || 1)));
          headEl.style.transform = filterScale === 1 ? '' : `scale(${filterScale})`;
        }
      }
      const vpH = vp.clientHeight;
      // On a low window the reel is laid out wider and drawn smaller, so it still
      // fills the card (portfolio-tabs.css). Its visible height shrinks with it.
      const reelH = reel.scrollHeight * contentScale;
      overflow = Math.max(0, reelH - vpH);
      const floor = Number(track.dataset.overflowFloor);
      if (Number.isFinite(floor) && floor > 0) overflow = Math.max(overflow, floor);
      /* track = card + gallery-scroll + ONE card-height of HOLD, then enough
         extra length that the pinned card leaves with the rest of the deck.
         The hold is the window in which the NEXT sheet ("What I do") RISES up
         over the still-pinned card. The reel scrolls through `overflow`, then
         the card stays pinned while that sheet climbs over it. A sticky box is
         pushed out by the bottom of its own track, so a track that ended at the
         hold let the portfolio shape rise the moment "What I do" reached the
         pin — every other sheet stays put until the deck itself ends. */
      /* As the room's last card (the Design Room ends with the gallery) the reel
         scrolls through `overflow` and the card then leaves with the room: the
         shared footer comes up behind it, and no next sheet needs a hold. */
      const next = nextSheet();
      lastCard = !next;
      const baseTrack = lastCard ? cardH + overflow : cardH * 2 + overflow;
      /* Read the deck before writing the track. Resetting the track to the
         base length first pulls every later sheet up — the next measure then
         sees a short deck and deletes the extension, so the card rises again.
         An extension that is already applied ends at the deck, and the
         following margin cancels it, so this distance stays the same. */
      const deck = track.parentElement;
      let stay = 0;
      if (!lastCard && deck && typeof deck.getBoundingClientRect === 'function') {
        const padBottom = parseFloat(getComputedStyle(deck).paddingBottom) || 0;
        const deckContentBottom = deck.getBoundingClientRect().bottom + window.scrollY - padBottom;
        const currentTrack = track.getBoundingClientRect().height;
        const missing = Math.max(0, baseTrack - currentTrack);
        stay = Math.max(0, Math.round(deckContentBottom + missing - trackOrigin - baseTrack));
      }
      pinStay = stay;
      pinTravel = baseTrack + stay - cardH;
      track.style.setProperty('--work-track-h', (baseTrack + stay) + 'px');
      /* Overlap the next sheet by the hold plus the extra pin length, in fixed
         px (not the dvh CSS margin, which drifts as the mobile address bar
         hides and desyncs the hand-off). The extra overlap cancels the extra
         track, so the page does not grow and the next sheet still arrives as
         the reel finishes. */
      if (next) next.style.setProperty('margin-top', (-(cardH + stay)) + 'px', 'important');
      /* "Load more" and tab switches bring new cards: the watcher takes them too */
      if (reelWarm) warmReel();
    };
    /* getComputedStyle is a style-recalc barrier; this was being called several
       times per scroll event for a value that only changes on resize. Cached,
       refreshed wherever geometry is re-measured. */
    let cachedGutter = null;
    const readGutter = () => {
      cachedGutter = parseFloat(getComputedStyle(card).top) || 0;
      return cachedGutter;
    };
    const gutter = () => (cachedGutter === null ? readGutter() : cachedGutter);
    const reelState = () => {
      const g = gutter();
      const trackTop = trackOrigin - window.scrollY;
      const local = g - trackTop;
      const y = Math.min(overflow, Math.max(0, local));
      return { g, y, local };
    };
    /* The card stays visible the WHOLE time it is pinned — including while the next
       sheet rises up over it (that rise IS the hand-off the owner wants). It is
       hidden only the instant it UNPINS and scrolls up, by which point the next
       sheet has fully climbed over it, so hiding is invisible. Position-based, so
       the card can never leak above/beside the sheets that follow. No z-lift, no
       occlusion — a plain sticky card the next sheet rises over like any other. */
    /* Writing visibility on every frame invalidates style even when the value
       is unchanged; remembered so the write happens only on a real transition. */
    let coveredNow = null;
    const applyCovered = (cardTop, g) => {
      /* The last card is never covered: it leaves upward in plain sight while the
         footer arrives, so it stays painted the whole way. */
      const covered = !lastCard && cardTop < g - 1;
      if (covered === coveredNow) return;
      coveredNow = covered;
      card.style.visibility = covered ? 'hidden' : 'visible';
    };
    const rememberReading = (local) => {
      if (window.__bqViewportLayout?.turned?.()) return;   // the page moved by itself: keep the place of the old window
      const span = overflow + cardH;
      const active = document.body.dataset.room === 'portfolio'
        && span > 0
        && local >= -1
        && local <= span + 1;
      if (!active) {
        workReadingState = { active: false };
      } else if (local <= overflow) {
        workReadingState = {
          active: true,
          phase: 'reel',
          progress: overflow > 0 ? clamp01(local / overflow) : 0,
          /* Keep the distance, not just the fraction. "Load 24 more" doubles
             the reel, and a fraction re-applied to twice the content lands
             twice as deep — the reader was thrown a thousand pixels past the
             work they were looking at. The pixel offset is what keeps the same
             images under their eye. */
          offset: Math.max(0, local),
        };
      } else {
        workReadingState = {
          active: true,
          phase: 'hold',
          progress: cardH > 0 ? clamp01((local - overflow) / cardH) : 0,
        };
      }
    };
    let raf = 0;
    let workMeasureFrame = 0;
    let scrollPending = false;
    /* One frame = read everything, then write everything. Interleaving them is
       what made this scroll stutter: each read that followed a write forced a
       synchronous relayout, several times per scroll event. */
    /* The page position as the scroll event gave it, this frame. Read again in drive(), after
       the decks had written their styles, it forced a style and layout pass every frame
       (the Design Room study, 2026-12-01). Any other caller reads it fresh. */
    let eventScrollY = null;
    const drive = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      const fromEvent = scrollPending && eventScrollY !== null ? eventScrollY : null;
      eventScrollY = null;
      scrollPending = false;
      if (document.body.dataset.room !== 'portfolio') return;
      if (document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) return;

      /* ---- reads ---- */
      const g = gutter();
      // The sticky carrier pins until the reel and its handoff hold finish.
      // Its bounds are known from measure(), so no rectangle/style read is
      // needed after another scroll module has written its own transforms.
      // Menu motion is excluded above; closure remeasures the real origin.
      const trackTop = trackOrigin - (fromEvent !== null ? fromEvent : window.scrollY);
      const cardTop = Math.min(Math.max(g, trackTop), trackTop + pinTravel);
      const local = g - trackTop;
      if (!reelWarm && cardH > 0 && trackTop - g < cardH * 4) warmReel();
      let entryClip = 0;
      if (entryClipped && phoneEntry.matches) {
        const liveHeight = Math.max(1, (window.__bqPaperViewport?.height || window.innerHeight) - (g * 2));
        const entering = local < Math.max(0, liveHeight - cardH) || paintedEntryClip > 0;
        // Toolbar motion changes the hero's flow height before the deferred
        // deck measurement. Read the entering card only in that interval;
        // settled entry and the pinned gallery use cached geometry.
        const entryTop = entering && Math.abs(liveHeight - cardH) > 0.5
          ? card.getBoundingClientRect().top
          : cardTop;
        entryClip = portfolioEntryClip(entryTop, g, liveHeight);
      }
      let y = Math.min(overflow, Math.max(0, local));
      /* Latch the reel the instant the hold begins — the hold IS the next
         sheet's rise. Through it local >= overflow, so y is exactly `overflow`,
         and `overflow` is not a constant: measure() recomputes it from the
         reel's height, and remeasure fires from the reel's own ResizeObserver
         and from bq:gallery-built / fonts.ready. A lazy image landing or a
         video's metadata arriving mid-hand-off therefore moved the reel by that
         delta while the card stayed pinned and the incoming sheet stayed put —
         so all the reader saw was the gallery sliding under a stationary sheet,
         then stopping. Holding the value it had when the hold opened means a
         late resize lands as nothing at all. */
      if (local >= overflow) {
        if (holdY === null) holdY = y;
        y = holdY;
      } else {
        holdY = null;
      }
      if (track.dataset.holdTrack === '1') {
        const locked = Number(track.dataset.reelY);
        y = Number.isFinite(locked) ? locked : lastY;
      }
      const headY = collapseDist ? -Math.min(y, collapseDist) : null;

      /* ---- writes ---- */
      if (entryClipped && entryClip !== paintedEntryClip) {
        card.style.setProperty('--work-entry-clip', `${entryClip}px`);
        paintedEntryClip = entryClip;
      }
      lastY = y;
      /* the reel is heard turning, a click for every row or so (js/sound.js) */
      const turn = Math.floor(y / REEL_CLICK);
      if (turn !== heardTurn) {
        if (heardTurn !== null && local > 0) window.__bqSound?.cue('dial', { rate: 1.3, gap: .09, gain: .8 });
        heardTurn = turn;
      }
      if (y !== paintedY) {
        reel.style.transform = 'translate3d(0,' + (-y) + 'px,0)' + (contentScale === 1 ? '' : ` scale(${contentScale})`);
        paintedY = y;
      }
      /* slide the head up until the tabs reach the top, then hold — the heading
         scrolls away while ONLY the tabs stay pinned (owner). */
      if (headY !== null && headEl && headY !== paintedHeadY) {
        headEl.style.transform = 'translate3d(0,' + headY + 'px,0)' + (contentScale === 1 ? '' : ` scale(${contentScale})`);
        paintedHeadY = headY;
      }
      /* the heading fades as it slides away, so the card's top edge never cuts it */
      if (headTitle && headY !== null) {
        const slid = -headY;
        const start = Math.max(0, headTitle.top - 20);
        const opacity = Math.round((1 - Math.min(1, Math.max(0, (slid - start) / (headTitle.h * 0.6 + 20)))) * 100) / 100;
        if (opacity !== paintedTitleOpacity) {
          headTitle.el.style.opacity = opacity === 1 ? '' : String(opacity);
          paintedTitleOpacity = opacity;
        }
      }
      applyCovered(cardTop, g);
      /* Pinned, the gallery covers every card before it. Those cards have moved up behind it
         and showed through the gap above its top edge (owner: "an extra screen behind"), so
         they rest hidden while it is pinned and come back the moment it leaves the pin. */
      const pinned = local >= 0;
      if (pinned !== paintedPinned) {
        track.parentElement?.classList.toggle('bq-gallery-pinned', pinned);
        paintedPinned = pinned;
      }
      /* once the reel has slid under the buttons their names step back (film.css): the
         pinned card's travel along its tall track is how far the reel has moved */
      const under = cardTop - trackTop > 12;
      if (under !== paintedUnder) {
        track.classList.toggle('film-work-under', under);
        paintedUnder = under;
      }
      /* the rail of buttons stands at the left in every language, where the "to top" button of
         the right-to-left languages rests: beside the gallery it changes sides (polish.css) */
      const across = Math.abs(cardTop - g) < cardH * .35;
      if (across !== paintedAcross) {
        toTopButton?.classList.toggle('is-across', across);
        paintedAcross = across;
      }
      rememberReading(local);
    };
    const onScroll = () => {
      eventScrollY = window.scrollY;
      scrollPending = true;
      if (!raf && !workMeasureFrame) raf = requestAnimationFrame(drive);
    };
    const onEntryFrameResize = () => {
      // Refresh the clipping immediately, without treating a toolbar resize
      // as native scrolling or waiting for the full deck's 120ms refit gate.
      if (entryClipped && phoneEntry.matches && !raf && !workMeasureFrame) raf = requestAnimationFrame(drive);
    };
    const remeasure = () => {
      if (window.__bqViewportLayout?.defer(queueRemeasure)) {
        // queueRemeasure() cancelled the scroll paint it expected to replace.
        // When the measurement is postponed instead, that paint is still
        // owed: without it the reel and the phone entry clip stayed on the
        // previous scroll position until the next scroll event, so the
        // incoming portfolio was cut short or missing.
        if (scrollPending && !raf) raf = requestAnimationFrame(drive);
        return;
      }
      if (document.body.dataset.room !== 'portfolio'
        || document.body.classList.contains('menu-open') || document.body.classList.contains('menu-closing')) {
        // A cancelled scroll frame would have discarded movement while the
        // gallery was inactive. Do the same here so reopening does not treat
        // an old event as new movement and replace the saved reading offset.
        scrollPending = false;
        return;
      }
      paintedHeadY = null;
      if (track.dataset.holdTrack === '1') {
        const owed = scrollPending;
        scrollPending = false;
        if (track.dataset.trackHLock) {
          track.style.setProperty('--work-track-h', track.dataset.trackHLock);
        }
        // The held reel keeps its locked offset inside drive(); the entry
        // clip and the pin state still follow the scroll that was cancelled.
        if (owed) drive();
        return;
      }
      const oldSpan = overflow + cardH;
      const oldScale = contentScale;
      const nativeMovement = scrollPending;
      const liveLocal = gutter() - track.getBoundingClientRect().top;
      // Mobile browser chrome can resize before the scroll event from the
      // same gesture is painted. Preserve that new position, not the previous
      // frame's reading offset, or scrollTo cancels the native movement.
      if (scrollPending && pendingAppendOffset === null) rememberReading(liveLocal);
      const tolerance = Math.max(48, cardH * .25);
      const saved = pendingAppendOffset !== null
        ? { phase: 'reel', offset: pendingAppendOffset }
        : workReadingState.active
        && document.body.dataset.room === 'portfolio'
        && liveLocal >= -tolerance
        && liveLocal <= oldSpan + tolerance
        ? { ...workReadingState }
        : null;
      pendingAppendOffset = null;
      if (track.dataset.skipChrome !== '1') placeChrome();
      measure();
      if (saved) {
        window.__bqSuppressNextPaperPreserve?.();
        /* The hold is a fixed card height, so a fraction of it is stable.
           The reel is not: its length changes whenever the grid grows, so the
           reel restores by distance and only falls back to the fraction for a
           state saved before offsets were recorded. */
        const newLocal = saved.phase === 'hold'
          ? overflow + (cardH * saved.progress)
          : Number.isFinite(saved.offset)
            ? Math.min(overflow, Math.max(0, saved.offset * (nativeMovement ? 1 : contentScale / oldScale)))
            : overflow * saved.progress;
        const targetY = Math.max(0, trackOrigin - gutter() + newLocal);
        if (Math.abs(targetY - window.scrollY) > 0.75) {
          window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
        }
      }
      drive();
    };
    /* The deck measures its papers after this track. Syncing here, without
       restoring a scroll offset, keeps the pin extension on the deck's final
       height instead of the height from the first gallery frame. */
    window.__bqSyncWorkPin = () => {
      if (document.body.dataset.room !== 'portfolio') return;
      if (track.dataset.holdTrack === '1') return;
      const origin = trackOrigin;
      const saved = workReadingState.active ? { ...workReadingState } : null;
      measure();
      /* The scene cards above the gallery buy their reading distance in this
         deck measure, so the gallery can move down the page under a reader who
         is inside it. Keep the same images under the eye, as remeasure() does. */
      if (saved && (window.__bqViewportLayout?.turned?.() || Math.abs(trackOrigin - origin) > 0.75)) {
        const local = saved.phase === 'hold'
          ? overflow + (cardH * saved.progress)
          : Math.min(overflow, Math.max(0, Number.isFinite(saved.offset) ? saved.offset : overflow * saved.progress));
        const targetY = Math.max(0, trackOrigin - gutter() + local);
        if (Math.abs(targetY - window.scrollY) > 0.75) window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      }
      drive();
    };
    /* Another number of columns puts the same works at another distance: there the fraction of
       the reel finds them again, not the pixels. */
    window.__bqRecutWorkReel = () => { delete workReadingState.offset; };
    /* Sending the reel home. remeasure() restores the saved reading position
       after every measurement, and a tab switch causes several (the grid
       rebuilds, then each image lands and resizes it) — so simply scrolling to
       the top got overwritten a frame later. Instead of fighting that, the
       saved position IS the start: every later remeasure now restores to zero
       and the reel stays where the reader asked it to be. */
    window.__bqResetWorkReel = () => {
      lastY = 0;
      holdY = null;
      pendingAppendOffset = null;
      const trackTop = track.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, trackTop - gutter()), left: 0, behavior: 'auto' });
      drive();
      /* State the intent AFTER drive(), not before. drive() ends by re-deriving
         workReadingState from wherever the browser actually landed, and it does
         not always land on the track top: a category with fewer pieces makes a
         shorter document, so the scroll above gets clamped, and the derived
         local can fall outside the track entirely — which marks the state
         inactive and leaves every later remeasure with nothing to restore. The
         reader is then wherever the clamp dropped them, mid-gallery. Setting it
         last means the start is what survives. */
      workReadingState = { active: true, phase: 'reel', progress: 0, offset: 0 };
    };

    window.__bqScrollWorkTarget = (target, { behavior = 'smooth', block = 'nearest' } = {}) => {
      if (!target?.closest?.('.section.work') || !reel.contains(target)) return false;
      const targetRect = target.getBoundingClientRect();
      const reelRect = reel.getBoundingClientRect();
      const contentTop = targetRect.top - reelRect.top;
      const contentBottom = contentTop + targetRect.height;
      const safeTop = Math.max(70, collapseDist ? Math.min(collapseDist + 18, card.clientHeight * .28) : 34);
      const safeBottom = Math.max(safeTop + 80, card.clientHeight - 96);
      let desired = lastY;

      if (block === 'center') desired = contentTop - ((card.clientHeight - targetRect.height) / 2);
      else if (block === 'start') desired = contentTop - safeTop;
      else if (contentTop < lastY + safeTop) desired = contentTop - safeTop;
      else if (contentBottom > lastY + safeBottom) desired = contentBottom - safeBottom;

      desired = Math.min(overflow, Math.max(0, desired));
      const trackTop = track.getBoundingClientRect().top + window.scrollY;
      const windowTarget = Math.max(0, trackTop - gutter() + desired);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const resolvedBehavior = reduce ? 'auto' : behavior;
      window.__bqPaperBypassUntil = performance.now() + (resolvedBehavior === 'smooth' ? 1200 : 180);
      window.scrollTo({ top: windowTarget, behavior: resolvedBehavior });
      return true;
    };
    // Mobile browser chrome can emit both resize events in the same frame.
    // Gallery/font observers can join them: measure once after they settle.
    const queueRemeasure = () => {
      if (window.__bqViewportLayout?.defer(queueRemeasure)) return;
      if (workMeasureFrame) return;
      // Measurement finishes with drive(), so it also owns any scroll paint
      // already queued for this frame. Keep scrollPending for reading-position
      // preservation without running a second set of geometry reads.
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      workMeasureFrame = requestAnimationFrame(() => {
        workMeasureFrame = 0;
        remeasure();
      });
    };
    window.__bqPrepareWorkAppend = () => {
      // The load button remains visible during the handoff hold. Growing the
      // reel must keep the images here, rather than preserve the NEW reel end.
      const liveLocal = gutter() + window.scrollY - trackOrigin;
      pendingAppendOffset = liveLocal >= overflow && holdY !== null
        ? holdY : Math.min(overflow, Math.max(0, liveLocal));
      holdY = null;
      queueRemeasure();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('bq:frame-resize', onEntryFrameResize, { passive: true });
    if (window.__bqViewportLayout) window.__bqViewportLayout.subscribe(queueRemeasure);
    else {
      window.addEventListener('resize', queueRemeasure, { passive: true });
      window.visualViewport?.addEventListener('resize', queueRemeasure, { passive: true });
    }
    window.addEventListener('bq:gallery-built', queueRemeasure);
    window.addEventListener('bq:gallery-counts', queueRemeasure);
    window.addEventListener('bq:gallery-dimensions', queueRemeasure);
    window.addEventListener('bq:css-ready', queueRemeasure);
    document.addEventListener('bq:route', queueRemeasure);
    document.addEventListener('bq:menu-closed', queueRemeasure);
    document.addEventListener('bq:language', queueRemeasure);
    if (typeof ResizeObserver === 'function') {
      /* Gallery images land one by one, each resizing the reel. Un-coalesced
         that is one full remeasure — and possibly a scrollTo — per image. */
      try { new ResizeObserver(queueRemeasure).observe(reel); } catch (e) {}
    }
    if (document.fonts) whenFontsReady(queueRemeasure);
    remeasure();
  })();

})();

/* =========================================================
   STAGE WALK — shared by the lists that show one entry at a
   time (websites, honours, the journal). While its stage is
   on screen the selection walks on by itself; the wait is the
   thin line drawn across the selected row. Pointing at or
   focusing the stage holds it.
   ========================================================= */
window.__bqStageWalk = function stageWalk({ stage, count, current, select, line, dwell = 6000, followsScroll = false }) {
  if (!stage) return null;
  const sheet = stage.closest('.paper-sheet, .section');
  let run = null;
  let inView = false;
  let pointerHeld = false;
  let focusHeld = false;
  let hold = 0;

  /* A sticky sheet still intersects the viewport after the next paper has
     covered it; the deck marks that state on the sheet itself. */
  const covered = () => Boolean(sheet && (sheet.inert || sheet.classList.contains('is-paper-gone')));
  /* While its scene card is pinned, the scroll chooses the entry instead
     (the class changes only on a transition, and the observer below hears it). */
  const mayWalk = () => inView && count() > 1 && !covered()
    && !pointerHeld && !focusHeld && !hold && !document.hidden
    && !sheet?.classList.contains('is-scene-active')
    /* a stage whose scene follows the scroll (the websites) lets the scroll choose
       even while its card is still rising; the timer walks it only when the card
       reads without a scene */
    && !(followsScroll && sheet?.__bqScene?.length > 0);

  const stop = () => {
    if (!run) return;
    run.onfinish = null;
    run.cancel();
    run = null;
  };
  /* The dwell is the line itself: one Web Animation draws it and its end
     moves the selection on. It is not a CSS animation, so the Reduce Motion
     override that ends those at once cannot turn the walk into a flicker. */
  const start = () => {
    stop();
    if (!mayWalk()) return;
    const mark = line(current());
    if (!mark || typeof mark.animate !== 'function') return;
    run = mark.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: dwell, easing: 'linear', fill: 'forwards' }
    );
    run.onfinish = () => {
      /* A finished line holds its last frame; clear it before moving on so
         it never stays drawn across a row that is no longer selected. */
      stop();
      if (!mayWalk()) return;
      select((current() + 1) % count());
      start();
    };
  };
  const refresh = () => {
    if (mayWalk()) { if (!run) start(); }
    else stop();
  };

  stage.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointerHeld = true;
    stop();
  });
  stage.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointerHeld = false;
    start();
  });
  stage.addEventListener('focusin', () => { focusHeld = true; stop(); });
  stage.addEventListener('focusout', (event) => {
    if (stage.contains(event.relatedTarget)) return;
    focusHeld = false;
    start();
  });
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      refresh();
    }, { threshold: 0.5 }).observe(stage);
  }
  if (sheet && typeof MutationObserver === 'function') {
    new MutationObserver(refresh).observe(sheet, { attributes: true, attributeFilter: ['class', 'inert'] });
  }
  document.addEventListener('visibilitychange', refresh);

  return {
    restart: start,
    /* A choice made by touch keeps the stage still for a while. */
    holdFor(ms) {
      window.clearTimeout(hold);
      hold = window.setTimeout(() => { hold = 0; start(); }, ms);
      stop();
    },
  };
};

/* =========================================================
   INDEX STAGE — an index of entries and the screen that shows
   the selected one (the live websites).
   Every row is an ordinary link, so nothing here is needed to
   reach an entry. This only moves the selection: pointing at
   or focusing a row selects it, and the first tap on a touch
   screen selects instead of leaving.
   ========================================================= */
(function indexStages() {
  const TOUCH_HOLD_MS = 12000;
  const stages = new WeakMap();

  const init = (stage) => {
    if (!stage) return;
    let state = stages.get(stage);
    if (!state) {
      state = { items: [], parts: [], current: 0, pendingTap: null, select() {}, walk: null };
      stages.set(stage, state);
      // One walk per stage; its rows may be replaced, so it reads them live.
      state.walk = window.__bqStageWalk({
        stage,
        count: () => state.items.length,
        current: () => state.current,
        select: (index) => state.select(index),
        line: (index) => state.items[index]?.querySelector('.site-progress'),
        followsScroll: true,
      });
    }

    const items = Array.from(stage.querySelectorAll('.site-item[data-site]'));
    const parts = Array.from(stage.querySelectorAll('.site-note[data-site], .site-shot[data-site]'));
    const screen = stage.querySelector('[data-sites-screen]');
    const hostLabel = stage.querySelector('[data-sites-host]');
    const counter = stage.closest('.section')?.querySelector('[data-sites-current]');
    state.items = items;
    state.parts = parts;
    state.pendingTap = null;
    if (!items.length) return;

    state.select = (index) => {
      state.current = (index + items.length) % items.length;
      const active = items[state.current];
      const key = active.dataset.site;
      items.forEach((item) => item.classList.toggle('is-active', item === active));
      parts.forEach((part) => part.classList.toggle('is-active', part.dataset.site === key));
      const row = active.querySelector('.site-row');
      if (screen && row) screen.href = row.href;
      if (hostLabel) hostLabel.textContent = active.querySelector('.site-host')?.textContent || '';
      if (counter) counter.textContent = String(state.current + 1).padStart(2, '0');
    };

    const choose = (index) => {
      if (index !== state.current) state.select(index);
      state.walk?.restart();
    };

    if (items.length > 1) {
      items.forEach((item, index) => {
        const row = item.querySelector('.site-row');
        if (!row) return;
        row.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'mouse') choose(index);
        });
        row.addEventListener('focus', () => choose(index));
        /* A finger cannot hover. Its first tap on a row that is not selected
           shows that entry; the selected row opens it on the next. */
        row.addEventListener('pointerdown', (event) => {
          state.pendingTap = event.pointerType !== 'mouse' && !item.classList.contains('is-active')
            ? { index, at: performance.now() }
            : null;
        });
        row.addEventListener('click', (event) => {
          const tap = state.pendingTap;
          state.pendingTap = null;
          if (!tap || tap.index !== index || performance.now() - tap.at > 1500) return;
          event.preventDefault();
          choose(index);
          state.walk?.holdFor(TOUCH_HOLD_MS);
        });
      });
    }

    state.select(Math.max(0, items.findIndex((item) => item.classList.contains('is-active'))));
    state.walk?.restart();
  };

  document.querySelectorAll('[data-sites]').forEach(init);
})();

/* The journal teaser is filled by the intent-loaded bundle. Start it while the
   sheet is still a few screens away, so the last sheet arrives with its notes
   instead of a placeholder that swaps in front of the visitor. */
(function journalTeaserWarmup() {
  const teaser = document.querySelector('[data-latest-blog]');
  if (!teaser || typeof IntersectionObserver !== 'function') return;
  const warm = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    warm.disconnect();
    window.__bqLoadEnhance?.();
  }, { rootMargin: '250% 0px' });
  warm.observe(teaser);
})();

/* =========================================================
   FOOTER SHELL — Cloudflare can briefly retain an older HTML
   shell after deploy while serving the newest JS/CSS assets.
   Recreate the current footer structure when that happens.
   ========================================================= */
(function ensureFooterShell() {
  const footer = document.querySelector('.footer-v249');
  if (!footer) return;
  const footerContent = footer.querySelector(':scope > .paper-scroll') || footer;

  const dict = window.BQ_DICT || {};
  footer.querySelectorAll('.footer-wordmark, .footer-contact-grid, .footer-main-v249, .footer-cta-btn').forEach((el) => el.remove());

  if (!footer.querySelector('.footer-stage')) {
    const stage = document.createElement('div');
    stage.className = 'footer-stage';
    stage.innerHTML = `
      <div class="footer-stage-copy">
        <span class="footer-kicker mono">
          <span class="footer-live-dot" aria-hidden="true"></span>
          <span data-i18n="f.avail"></span>
        </span>
        <h2 class="footer-cta-title" id="footerCtaTitle" data-i18n="f.cta.title"></h2>
        <a class="footer-email" href="mailto:hello@bqurtas.com">hello@bqurtas.com</a>
      </div>`;
    stage.querySelector('[data-i18n="f.avail"]').textContent = dict['f.avail'] || 'Available for select commissions';
    stage.querySelector('[data-i18n="f.cta.title"]').innerHTML = dict['f.cta.title'] || "Let's make something <em>quietly</em> good together.";
    footerContent.prepend(stage);
  } else if (!footer.querySelector('.footer-email')) {
    const copy = footer.querySelector('.footer-stage-copy') || footer.querySelector('.footer-stage');
    const mail = document.createElement('a');
    mail.className = 'footer-email';
    mail.href = 'mailto:hello@bqurtas.com';
    mail.textContent = 'hello@bqurtas.com';
    copy?.append(mail);
  }

  if (!footer.querySelector('.footer-bottom')) {
    const bottom = document.createElement('div');
    bottom.className = 'footer-bottom mono';
    bottom.innerHTML = `
      <span data-i18n="f.loc">${dict['f.loc'] || 'Erbil — Kurdistan, Iraq'}</span>
      <div class="footer-links">
        <a class="footer-answers" href="/answers" data-lang-href="/answers" data-i18n="f.answers">${dict['f.answers'] || 'Prices &amp; answers'}</a>
        <a class="footer-answers" href="/website-design" data-lang-href="/website-design" data-i18n="f.websites">${dict['f.websites'] || 'Website design'}</a>
      </div>
      <span>© <span data-year>${Math.max(new Date().getFullYear(), new Date(Date.now() + 108e5).getUTCFullYear())}</span> <span data-i18n="name.full">${dict['name.full'] || 'Barakat Qurtas'}</span></span>`;
    footerContent.append(bottom);
  }

  /* An older shell may still carry the social row this footer no longer uses. */
  footer.querySelectorAll('.footer-social-links').forEach((el) => el.remove());
  footer.setAttribute('aria-labelledby', 'footerCtaTitle');
})();

/* =========================================================
   Footer colour scene — match VOXO's closing behaviour:
   the page itself turns into the footer colour while the
   final section is still visible, then the contact block enters.
   ========================================================= */
(function footerColourScene() {
  const footer = document.querySelector('.footer-v249');
  if (!footer) return;

  const body = document.body;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  let lastArriving, lastEntered;
  let lastUnder = false;

  /* The footer is the inverse of the cards, and the dock stays painted over
     it. Flip the glass only once the footer actually covers the bar — the
     arriving flag turns on while the dock is still on a card. */
  const dockCoverLine = () => {
    if (typeof document.querySelectorAll !== 'function') return null;
    if (typeof window.getComputedStyle !== 'function') return null;
    const nodes = document.querySelectorAll('.mobilebar, .rail');
    let line = null;
    let bestBottom = -Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || typeof node.getBoundingClientRect !== 'function') continue;
      const style = window.getComputedStyle(node);
      if (style && (style.display === 'none' || style.visibility === 'hidden')) continue;
      const box = node.getBoundingClientRect();
      if (!box || !(box.height > 8) || !(box.width > 8) || !Number.isFinite(box.top)) continue;
      if (box.bottom <= bestBottom) continue;
      bestBottom = box.bottom;
      line = box.top + box.height * .55;
    }
    return line;
  };

  /* The footer's place is read in the scroll event, before the decks write their frame:
     read inside this frame callback, after their writes, it forced a style and layout pass
     on every frame of every scroll. */
  let measuredTop = null;
  let measuredEdge;   /* the bar's line, read with the footer (undefined: not read this frame) */
  let measuredVh = 0;
  let measuredPaper = null;
  const measure = () => {
    try { measuredTop = footer.getBoundingClientRect().top; } catch (error) { measuredTop = null; }
    /* the window's height with it: read in the frame, after a scene had moved something
       (the sign-off's year), it laid a phone's page out again in every frame of that card */
    measuredVh = Math.max(window.innerHeight || 0, 1);
    /* the bar is measured here too, and only while the footer is on screen: read in the
       frame, after the decks' writes, it forced a style and layout pass on every frame of
       a footer's arrival (the Design Room study, 2026-12-01) */
    measuredEdge = measuredTop !== null && measuredTop < measuredVh ? dockCoverLine() : null;
    measuredPaper = measuredEdge != null ? paperEnd() : null;
  };
  /* Where the deck's last paper ends. Between it and the footer lies a band of the bed, the
     footer's own colour, so the bar takes the footer's look as soon as it leaves the paper:
     judged by the footer's top it kept the paper's light glass over that dark band for a
     beat (a grey blob at the bottom of the last card's hand-over). */
  const paperEnd = () => {
    const tail = document.querySelector('.room.paper-stack:not(.is-hidden) > .paper-sheet.is-tail-sheet');
    try { return tail ? tail.getBoundingClientRect().bottom : null; } catch (error) { return null; }
  };

  const render = () => {
    frame = 0;
    const vh = measuredVh || Math.max(window.innerHeight || 0, 1);
    const fresh = measuredTop !== null && measuredEdge !== undefined;
    const top = measuredTop ?? footer.getBoundingClientRect().top;
    const edgeRead = fresh ? measuredEdge : undefined;
    const paperRead = fresh ? measuredPaper : undefined;
    measuredTop = null;
    measuredEdge = undefined;
    measuredVh = 0;
    measuredPaper = null;
    const start = vh * 1.08;
    const end = vh * .48;
    const raw = Math.min(1, Math.max(0, (start - top) / Math.max(start - end, 1)));

    /* The colour variables --bq-footer-progress and --bq-footer-mix are no longer
       written. Their only readers (modern-framer.css, the page stage and footer
       backgrounds) are always overridden by polish.css `background: transparent
       !important`, so they never showed. Each write on <html> restyled every element
       of the page, every scroll frame while the footer arrived (about 24 ms a frame on
       a fast Mac). If the colour scene ever returns, write them on its own elements. */
    const arriving = raw > .001, entered = raw > .72;
    /* the bar can only be over the footer once the footer is on screen */
    const edge = top < vh ? (edgeRead !== undefined ? edgeRead : dockCoverLine()) : null;
    const paper = edge == null ? null : paperRead !== undefined ? paperRead : paperEnd();
    const paperEdge = paper !== null && paper < top ? paper : top;
    const underDock = edge == null ? false : (lastUnder ? paperEdge < edge + 28 : paperEdge <= edge);
    if (arriving !== lastArriving) body.classList.toggle('footer-arriving', lastArriving = arriving);
    if (entered !== lastEntered) body.classList.toggle('footer-entered', lastEntered = entered);
    if (underDock !== lastUnder) body.classList.toggle('footer-under-dock', lastUnder = underDock);
  };

  const queue = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };
  const onScroll = () => {
    measure();
    queue();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  window.addEventListener('orientationchange', queue, { passive: true });
  window.addEventListener('pageshow', queue);
  window.addEventListener('load', queue);
  reduced.addEventListener?.('change', queue);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) queue(); });
  document.addEventListener('click', () => setTimeout(queue, 80), { passive: true });
  window.__bqFooterScene = queue;
  /* Behind the stylesheet gate nothing is drawn: the footer's place is read in the frame
     after the reveal, not in the middle of the start-up scripts, where it laid the hidden
     page out on the spot. */
  if (document.documentElement.classList?.contains?.('bq-css-pending')) {
    window.addEventListener('bq:css-ready', queue, { once: true });
  } else render();
  setTimeout(queue, 400);
})();

/* =========================================================
   GLOBAL GO UP — the control belongs to the core interface,
   so it must not wait for the optional enhancement bundle.
   ========================================================= */
(function globalGoUp() {
  const control = document.getElementById('toTop');
  if (!control) return;

  const ring = document.getElementById('toTopProg');
  /* Claim the ring so the enhancement bundle stops painting pixel progress
     over the deck progress on every scroll event. */
  window.__bqDeckRing = true;
  const circumference = 2 * Math.PI * 20;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (ring) {
    ring.style.strokeDasharray = String(circumference);
    ring.style.strokeDashoffset = String(circumference);
  }

  /* scrollHeight is a layout barrier, so it is read once per resize rather
     than once per scroll event, and the ring is painted once per frame. */
  let cachedMax = 0;
  const readMax = () => {
    const doc = document.documentElement;
    cachedMax = Math.max(doc.scrollHeight - doc.clientHeight, 1);
  };
  /* Progress by sheet, not by pixel.
     Raw document scroll is dominated by the portfolio: its track is over half
     the page, so the ring raced through the gallery and then barely moved for
     the four sheets after it. Counting the deck instead — which card is pinned,
     and how far the next one has risen over it — makes one sheet worth one step
     whatever its track is worth in pixels. Falls back to document scroll for
     any page that is not a deck. */
  let progressSheets = [], progressPin = 10;
  /* The window's height, read when the window changes, not in the frame: read there,
     after a scene had moved something (the sign-off card's year rides its rail), it made
     the browser lay the page out again in the middle of every frame of that card. */
  let progressVh = 0;
  const readProgressVh = () => { progressVh = Math.max(window.innerHeight || 0, 1); };
  let progressMeasured = false;
  const measureGalleryProgress = () => {
    progressMeasured = true;
    const activeDeck = document.getElementById(document.body.dataset.room || 'design');
    const sheets = Array.from(activeDeck?.querySelectorAll(':scope > .paper-sheet') || []);
    progressSheets = sheets.map(sheet => sheet.querySelector(':scope > .paper-scroll'));
    if (sheets[0]) progressPin = parseFloat(getComputedStyle(sheets[0]).top) || 0;
    readProgressVh();
  };
  /* Behind the stylesheet gate nothing of the page is drawn and the deck has no anchors
     yet. Reading the sticky pin, the window, the document's end and the scroll position
     there laid the hidden page out on the spot, in the middle of the start-up scripts.
     The start-up room's event (bq:route) and the reveal (bq:css-ready) ask for them in a
     frame instead. */
  const gated = Boolean(document.documentElement.classList?.contains?.('bq-css-pending'));
  if (!gated) measureGalleryProgress();

  const deckProgress = (top) => {
    // The paper stack already measures normal-flow offsets whenever content
    // or the viewport changes. Scrolling any room needs only arithmetic,
    // not computed styles and a forced rectangle read for every sheet.
    const starts = progressSheets.map(scroller => Number(scroller?.dataset.paperStart));
    if (starts.length < 2 || starts.some(start => !Number.isFinite(start))) return null;
    let index = 0;
    for (let i = 0; i < starts.length; i++) if (starts[i] <= top + 1) index = i;
    const nextTop = starts[index + 1] + progressPin - top;
    const vh = progressVh || (readProgressVh(), progressVh);
    const within = index + 1 < starts.length
      ? Math.min(1, Math.max(0, (vh - nextTop) / Math.max(1, vh - progressPin - 1)))
      : 1;
    return Math.min(1, Math.max(0, (index + within) / starts.length));
  };

  let shownNow = null, lastRingOffset;
  /* The scroll position as the scroll event had it, before the decks wrote their frame:
     read again in this frame callback, after a scene had moved something (the figures'
     drums, the sign-off's year), it laid the page out a second time in that frame. */
  let eventTop = null;
  const update = () => {
    // A valid zero is authoritative during native restoration / menu unlock;
    // do not revive an old scrollingElement offset while Safari catches up.
    const read = eventTop;
    eventTop = null;
    const top = Math.max(0, read !== null ? read : Number.isFinite(window.scrollY)
      ? window.scrollY : (document.scrollingElement?.scrollTop || 0));
    if (!progressMeasured) measureGalleryProgress();
    if (!cachedMax) readMax();
    const deck = deckProgress(top);
    const progress = deck === null
      ? Math.min(Math.max(top / cachedMax, 0), 1)
      : deck;
    // Keep the control through small scroll corrections near its threshold.
    let shown = shownNow ? top > 40 : top > 160;
    /* The home's cards are full-screen scenes down to the dock: there the control would sit
       on their works, so it waits for the home's last card (arithmetic on the deck's own
       anchors, no layout read). The Design Room is built the same way: on its scene cards
       the control lay on their captions and links ("All posters", "Drag the line", the
       wall's count), so there it waits for the gallery, the long card it is useful on. */
    if (shown && ['design', 'portfolio'].includes(document.body.dataset.room || 'design')) {
      const lastStart = Number(progressSheets[progressSheets.length - 1]?.dataset.paperStart);
      if (Number.isFinite(lastStart) && top < lastStart) shown = false;
    }
    if (shown !== shownNow) {
      shownNow = shown;
      control.classList.toggle('is-shown', shown);
      control.setAttribute?.('aria-hidden', String(!shown));
      control.tabIndex = shown ? 0 : -1;
    }
    const offset = String(circumference * (1 - progress));
    if (ring && offset !== lastRingOffset) ring.style.strokeDashoffset = lastRingOffset = offset;
  };
  let ringFrame = 0;
  const queueUpdate = () => {
    if (ringFrame) return;
    ringFrame = requestAnimationFrame(() => { ringFrame = 0; update(); });
  };
  /* A change (the window, a room, the menu, the reveal) is read in the next frame, not in
     its event: read there, the router's and the reveal's events laid the whole page out
     once more before the frame that draws it. */
  const onResize = () => { cachedMax = 0; progressMeasured = false; queueUpdate(); };

  window.addEventListener('scroll', () => {
    eventTop = Number.isFinite(window.scrollY) ? window.scrollY : null;
    queueUpdate();
  }, { passive: true });
  window.addEventListener('touchmove', queueUpdate, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  /* a phone's toolbars change the window's height without always resizing it */
  window.visualViewport?.addEventListener?.('resize', () => { readProgressVh(); queueUpdate(); }, { passive: true });
  window.addEventListener('bq:css-ready', onResize);
  window.addEventListener('bq:gallery-built', onResize);
  document.addEventListener('bq:route', onResize);
  document.addEventListener('bq:menu-closed', onResize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onResize(); });
  window.addEventListener('pageshow', onResize);

  // The consent card is centred above the dock. Move the go-up control above
  // its measured height instead of hiding it for the lifetime of that card.
  const cookie = document.getElementById('cookieCard');
  if (cookie && typeof ResizeObserver === 'function') {
    let lastHeight = -1;
    new ResizeObserver(() => {
      const height = Math.ceil(cookie.getBoundingClientRect().height);
      if (height === lastHeight) return;
      lastHeight = height;
      // Only #toTop reads it (polish.css): set on <html> it restyled the whole page.
      control.style.setProperty('--bq-cookie-height', height + 'px');
    }).observe(cookie);
  }
  window.__bqCoreGoUpUpdate = queueUpdate;

  if (!window.__bqTopClickBound) {
    control.addEventListener('click', () => {
      const behavior = reduced.matches ? 'auto' : 'smooth';
      if (window.__bqGoDocumentTop) window.__bqGoDocumentTop(behavior);
      else window.scrollTo({ top: 0, behavior });
    });
    window.__bqTopClickBound = true;
  }

  if (!gated) update();
})();
