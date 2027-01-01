/* =========================================================
   Scene: certificates — the Designer room's certificates card
   (bio chunk). The scans gallery.js lays into #certGrid rise
   into their cells one by one with the scroll: each scan comes
   up from below its cell and into full ink, the first third
   while the card rises into place, the rest with the scroll
   inside it; all are in by p = 0.86 and the card holds still to
   the end. Only the scans move; the grid's hairlines stay put.
   Links: once the works catalogue is in, every tile becomes the
   real link to its work page (/design/certificate/<n>, made by
   __bqWorks.anchor): a plain click opens the lightbox on the pool
   of all the scans, a modified click or a visit without the
   lightbox opens the page itself. The honours rows that carry
   data-cert open their own certificate in the same lightbox.
   Resting state (CSS, no renderer, and p = 1): every scan in its
   cell. Inline values exist only on scans still on their way.
   ========================================================= */
(function sceneCertificates() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('certificates')) return;

  const END = 0.86;   // progress by which every scan is in
  const LEAD = 0.55;  // share of the arrival that happens while the card rises
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);

  /* the site's lightbox, started if it has not been yet; null on a page without one */
  function lightbox() {
    let open = window.__bqOpenLightboxPool;
    if (typeof open !== 'function' && typeof window.__bqInitLightbox === 'function') {
      try { window.__bqInitLightbox(); } catch (error) { return null; }
      open = window.__bqOpenLightboxPool;
    }
    return typeof open === 'function' ? open : null;
  }

  /* certificate n in the lightbox, among every certificate scan */
  function openCertificate(n) {
    const open = lightbox();
    if (!open) return false;
    const W = window.__bqWorks;
    const items = [];
    let at = -1;
    const list = W && typeof W.byTab === 'function'
      ? W.byTab('certificate').filter((work) => work.coll === 'certificate').sort((a, b) => a.index - b.index)
      : [];
    list.forEach((work) => {
      const item = { full: W.full(work), type: work.type, named: !!work.name };
      Object.defineProperty(item, 'title', { enumerable: true, get: () => W.title(work) });
      if (work.index === n) at = items.length;
      items.push(item);
    });
    if (at < 0) {
      /* before the catalogue is in: the tiles gallery.js built carry the same files */
      items.length = 0;
      document.querySelectorAll('#certGrid .cert-item').forEach((el) => {
        if (!el.dataset.full) return;
        if (Number(el.dataset.idx) === n) at = items.length;
        items.push({ full: el.dataset.full, title: el.dataset.title || '', type: 'image' });
      });
    }
    if (at < 0 || !items.length) return false;
    open(items, at);
    return true;
  }

  /* An honour with its certificate (a row with data-cert): main.js shows the honour in the
     preview as before, and the scan opens over it. Modified clicks are left alone. */
  document.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    const row = target && target.closest ? target.closest('#honorsIndex [data-cert]') : null;
    if (!row) return;
    const n = parseInt(row.getAttribute('data-cert'), 10);
    if (n > 0) openCertificate(n);
  });

  S.define('certificates', function certificates(sheet, ctx) {
    const grid = sheet.querySelector('#certGrid') || sheet.querySelector('.cert-grid');
    if (!grid) return null;

    let items = [];
    let span = 0.5;
    let stagger = 0;
    let rise = 34;
    let pending = null;

    const release = (it) => {
      if (!it.k) return;
      it.wrap.style.removeProperty('opacity');
      it.wrap.style.removeProperty('translate');
      it.wrap.style.removeProperty('transition');
      it.k = '';
    };
    const releaseAll = () => items.forEach(release);
    const hold = (it, t) => {
      const e = outCubic(t);
      const o = e.toFixed(3);
      const y = (rise * (1 - e)).toFixed(2);
      const key = o + '|' + y;
      if (it.k === key) return;
      /* exact to the scroll: no transition of the tile's own may smooth these */
      if (!it.k) it.wrap.style.setProperty('transition', 'none');
      it.wrap.style.setProperty('opacity', o);
      it.wrap.style.setProperty('translate', '0 ' + y + 'px');
      it.k = key;
    };

    /* Whole cells arrive, a row at a time: with only the scan moving, a phone's fling showed a
       grid of numbers and captions waiting for their pictures (the rooms study, 2026-12-01). */
    function collect() {
      const tiles = Array.from(grid.querySelectorAll('.cert-item'));
      const next = tiles.map((el) => {
        const wrap = el;
        const kept = items.find((it) => it.wrap === wrap || it.el === el);
        if (kept) {
          if (kept.wrap !== wrap) release(kept);
          kept.el = el;
          kept.wrap = wrap;
          return kept;
        }
        return { el, wrap, k: '', row: 0 };
      });
      items.forEach((it) => { if (next.indexOf(it) < 0) release(it); });
      items = next;
      /* the rows as laid out: cells sharing the first cell's top make a row */
      const firstTop = items.length ? items[0].el.offsetTop : 0;
      const cols = Math.max(1, items.filter((it) => Math.abs(it.el.offsetTop - firstTop) < 2).length);
      items.forEach((it, i) => { it.row = Math.floor(i / cols); });
      const rows = items.length ? items[items.length - 1].row + 1 : 0;
      span = rows > 1 ? Math.min(0.5, (3 * END) / (rows + 2)) : 0.5;
      stagger = rows > 1 ? (END - span) / (rows - 1) : 0;
    }

    /* gallery.js builds buttons; each becomes the real link to its work page, around the
       same scan (so its error fallback, its relabelling and the grid's look all carry on) */
    const alone = (event) => { event.stopPropagation(); };
    function upgrade() {
      pending = null;
      const W = window.__bqWorks;
      if (!W || typeof W.anchor !== 'function' || typeof W.get !== 'function' || !grid.isConnected) return;
      const tiles = Array.from(grid.querySelectorAll('.cert-item'));
      const works = tiles.map((el) => W.get({ coll: 'certificate', index: Number(el.dataset.idx) }));
      const pool = works.filter(Boolean);
      if (!pool.length) return;
      tiles.forEach((el, i) => {
        const work = works[i];
        if (!work || el.tagName !== 'BUTTON') return;
        const link = W.anchor(work, pool, pool.indexOf(work), null);
        link.setAttribute('class', (el.getAttribute('class') || 'cert-item') + ' sx-cert');
        Object.keys(el.dataset).forEach((key) => { link.dataset[key] = el.dataset[key]; });
        while (el.firstChild) link.appendChild(el.firstChild);
        /* the grid's own click handler would open the lightbox a second time */
        link.addEventListener('click', alone);
        el.replaceWith(link);
      });
      collect();
    }
    function upgradeWhenReady() {
      if (pending || !grid.querySelector('button.cert-item')) return;
      const W = window.__bqWorks;
      if (!W || typeof W.ready !== 'function') return;
      pending = W.ready().then(upgrade, () => { pending = null; });
    }

    collect();
    upgradeWhenReady();

    return {
      measure(g) {
        rise = g && g.phone ? 22 : 34;
        collect();
        upgradeWhenReady();
      },
      render(state) {
        if (!state) return false;
        const p = clamp01(Number(state.p) || 0);
        /* past its time, or out of its window below: the resting card */
        if (p >= 1 || (!state.active && (Number(state.enter) || 0) <= 0 && p <= 0)) {
          releaseAll();
          return false;
        }
        const ps = clamp01(Number(Number.isFinite(state.ps) ? state.ps : p) || 0);
        const q = clamp01(LEAD * clamp01(Number(state.enter) || 0) + (1 - LEAD) * ps);
        items.forEach((it) => {
          const t = clamp01((q - it.row * stagger) / span);
          if (t > 0 !== it.begun) {
            it.begun = t > 0;
            if (it.begun) ctx?.cue?.('seal', { early: true, gap: 0.12 });
          }
          if (t >= 1) release(it);
          else hold(it, t);
        });
        return false;
      },
      reset() {
        releaseAll();
      },
      /* keyboard focus on a tile lands where its scan has fully arrived */
      focusProgress(el) {
        const it = items.find((x) => x.el === el || x.el.contains(el));
        if (!it) return 1;
        const q = Math.min(END, it.row * stagger + span);
        return clamp01((q - LEAD) / (1 - LEAD));
      },
      destroy() {
        releaseAll();
        items = [];
      }
    };
  });
})();
