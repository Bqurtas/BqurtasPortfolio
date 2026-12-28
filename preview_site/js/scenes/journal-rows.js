/* =========================================================
   Scene: journal-rows — the Journal's reading list (.blog-index-sheet),
   data-scene="journal-rows" data-scene-length="1.0".

   The scroll reads the list aloud: p walks down the page's rows (up
   to eight), one after another. The row being read comes to full ink
   while the others step back; it becomes the list's active row the
   site's own way (its rule turns ink, the preview beside the list
   shows that note), and its cover is revealed with a scroll-mapped
   mask: it wipes open from the reading side as the row arrives and
   wipes on, out of view, as the next row takes over. On a phone,
   where the preview column is gone, the cover opens in the row's own
   number column (when the row carries its cover, data-cover).

   On a desktop pointer the reader leads: while the pointer is over
   the list or the preview, hover works exactly as today and the scene
   only lets the rows come back to full ink.

   Before the notes arrive, when there are none, or when they could
   not be loaded, the list is a ruled page waiting for notes: hairline
   rules draw themselves under the journal's own message with p, and
   after an error a "Try again" asks the journal to load once more.

   Rows arrive late (a fetch, a filter, a page, a language): the deck
   measures whenever they change, and the scene finds them again in
   measure(), building its own nodes once per list render (paper-decor,
   so the deck does not refit for them).
   ========================================================= */
(function sceneJournalRows() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('journal-rows')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const OPEN = 0.24;           // a cover stays fully open within this distance of its row
  const RULES = 4;             // rules on the waiting page, at most
  const RADIUS = 16;           // the preview cover's own corners (polish.css)

  S.define('journal-rows', function journalRows(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector(':scope > .paper-scroll') || sheet;
    const layout = paper.querySelector('#blogIndex') || paper.querySelector('.index-layout--blog');
    const list = paper.querySelector('#blogList') || (layout && layout.querySelector('.index-list'));
    const card = paper.querySelector('#blogCard');
    const cover = card ? card.querySelector('.blog-card-cover') : null;
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };
    const t = (key, fallback) => (ctx && ctx.t ? ctx.t(key, fallback) : fallback);
    if (!layout || !list) return { render() { return false; } };

    /* ---------- the waiting page: built once, inside a box the size of the paper that
       clips, so a page placed for an older layout never reads as overflow ---------- */
    const clip = document.createElement('div');
    clip.className = 'sx-jr-clip paper-decor';
    const wait = document.createElement('div');
    wait.className = 'sx-jr-wait';
    wait.hidden = true;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'sx-jr-retry';
    retry.hidden = true;
    const retryIcon = document.createElement('i');
    retryIcon.className = 'fa-solid fa-rotate';
    retryIcon.setAttribute('aria-hidden', 'true');
    const retryLabel = document.createElement('span');
    const retryText = document.createTextNode(t('sx.journal.retry', 'Try again'));
    retryLabel.appendChild(retryText);
    retry.append(retryIcon, retryLabel);
    const rules = [];
    for (let i = 0; i < RULES; i++) {
      const rule = document.createElement('span');
      rule.className = 'sx-jr-rule';
      rule.setAttribute('aria-hidden', 'true');
      rules.push(rule);
      wait.appendChild(rule);
    }
    wait.appendChild(retry);
    clip.appendChild(wait);
    paper.appendChild(clip);
    const onRetry = () => {
      if (typeof window.__bqReloadBlog === 'function') window.__bqReloadBlog();
    };
    retry.addEventListener('click', onRetry);

    /* ---------- state ---------- */
    let rows = [];               // the rows of the current list render
    let thumbs = [];             // per row: { el, img } or null (a phone, a row with its cover)
    let ready = false;           // the journal has rows to read
    let preview = false;         // the preview column is on screen (desktop)
    let rtl = false;
    let ruleCount = 0;
    let lastActive = -1;
    let userIn = false, user = 0;  // the desktop pointer leads; user eases 0 -> 1
    const written = new Map();   // element -> { prop: value }

    const write = (el, prop, value) => {
      const rec = written.get(el) || {};
      if (rec[prop] === value) return;
      if (value === '') el.style.removeProperty(prop);
      else el.style.setProperty(prop, value);
      rec[prop] = value;
      written.set(el, rec);
    };
    const restAll = () => {
      written.forEach((rec, el) => { Object.keys(rec).forEach((prop) => el.style.removeProperty(prop)); });
      written.clear();
    };

    const dropThumbs = () => {
      thumbs.forEach((th, i) => {
        if (th && th.el.parentNode) th.el.parentNode.removeChild(th.el);
        if (rows[i]) write(rows[i], '--sx-jr-cover', '');
      });
      thumbs = [];
    };
    /* a phone shows the cover in the row itself: built once per list render */
    const buildThumbs = () => {
      dropThumbs();
      thumbs = rows.map((row) => {
        const src = row.getAttribute('data-cover') || '';
        if (!src) return null;
        const el = document.createElement('span');
        el.className = 'sx-jr-thumb paper-decor';
        el.setAttribute('aria-hidden', 'true');
        const img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        img.loading = 'lazy';
        img.width = 84;
        img.height = 108;
        img.src = src;
        el.appendChild(img);
        row.appendChild(el);
        return { el, img };
      });
    };

    const local = (r, base, k) => ({ left: (r.left - base.left) / k, top: (r.top - base.top) / k, width: r.width / k, height: r.height / k, bottom: (r.bottom - base.top) / k });

    /* the pointer leads on a desktop */
    const onEnter = (event) => {
      if (event.pointerType !== 'mouse' || !fine()) return;
      userIn = true;
      if (ctx && ctx.wake) ctx.wake();
    };
    const onLeave = () => {
      if (!userIn) return;
      userIn = false;
      lastActive = -1;
      if (ctx && ctx.wake) ctx.wake();
    };
    layout.addEventListener('pointerenter', onEnter, { passive: true });
    layout.addEventListener('pointerleave', onLeave, { passive: true });

    const offLanguage = ctx && ctx.onLanguage
      ? ctx.onLanguage(() => { retryText.data = t('sx.journal.retry', 'Try again'); })
      : null;

    function measure(geom) {
      rtl = Boolean((geom && geom.rtl) || (ctx && ctx.rtl && ctx.rtl()));
      const found = Array.from(list.querySelectorAll(':scope > .index-row'));
      const state = layout.getAttribute('data-blog-state') || 'loading';
      ready = state === 'ready' && found.length > 0;
      preview = Boolean(card && card.offsetWidth > 0 && card.getClientRects().length > 0);
      const same = found.length === rows.length && found.every((row, i) => row === rows[i]);
      if (!same) {
        restAll();
        rows = found;
        lastActive = -1;
        dropThumbs();
      }
      if (ready && !preview) {
        const want = rows.some((row) => row.hasAttribute('data-cover') && row.getAttribute('data-cover'));
        if (want && !thumbs.length) buildThumbs();
      } else if (thumbs.length) {
        dropThumbs();
      }
      retryText.data = t('sx.journal.retry', 'Try again');

      /* the waiting page: under the journal's own message, as many rules as the paper holds */
      ruleCount = 0;
      if (ready) { wait.hidden = true; return; }
      const pr = paper.getBoundingClientRect();
      const pw = paper.clientWidth, ph = paper.clientHeight;
      if (!pw || !ph || !pr.width) { wait.hidden = true; return; }
      const k = pr.width / (pw + paper.clientLeft * 2 || pw);
      const base = { left: pr.left + paper.clientLeft * k, top: pr.top + paper.clientTop * k };
      const cs = getComputedStyle(paper);
      const bottom = ph - (parseFloat(cs.paddingBottom) || 0);
      const lr = local(list.getBoundingClientRect(), base, k);
      const status = list.querySelector('.blog-feed-status');
      let top = lr.top;
      if (status && !status.hidden && status.offsetHeight) top = local(status.getBoundingClientRect(), base, k).bottom;
      const spacing = clamp(ph * 0.075, 44, 76);
      top += spacing * 0.25;
      ruleCount = clamp(Math.floor((bottom - top) / spacing), 0, RULES);
      if (!ruleCount || lr.width < 120) { wait.hidden = true; ruleCount = 0; return; }
      wait.hidden = false;
      wait.style.setProperty('left', Math.round(lr.left) + 'px');
      wait.style.setProperty('top', Math.round(top) + 'px');
      wait.style.setProperty('width', Math.round(lr.width) + 'px');
      wait.style.setProperty('height', Math.round(ruleCount * spacing) + 'px');
      rules.forEach((rule, i) => {
        rule.hidden = i >= ruleCount;
        rule.style.setProperty('top', Math.round((i + 1) * spacing - 1) + 'px');
      });
      /* "Try again" sits in the first ruled line, centred on it (the button is 32 px tall) */
      retry.hidden = state !== 'error';
      retry.style.setProperty('top', Math.round(spacing / 2 - 16) + 'px');
    }

    /* how open a cover is: fully near its row, closed on the way between two rows; the
       side it is cut from (start while it opens, end while it leaves) */
    const clipFor = (open, leaving) => {
      if (open >= 0.999) return '';
      const cut = ((1 - open) * 100).toFixed(2) + '%';
      const start = leaving ? cut : '0%', end = leaving ? '0%' : cut;
      const left = rtl ? end : start, right = rtl ? start : end;
      return 'inset(0 ' + right + ' 0 ' + left + ' round ' + RADIUS + 'px)';
    };
    const thumbClip = (open, leaving) => {
      if (open <= 0.001) return rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
      if (open >= 0.999) return 'inset(0 round 6px)';
      const cut = ((1 - open) * 100).toFixed(2) + '%';
      const start = leaving ? cut : '0%', end = leaving ? '0%' : cut;
      const left = rtl ? end : start, right = rtl ? start : end;
      return 'inset(0 ' + right + ' 0 ' + left + ' round 6px)';
    };

    function render(state) {
      const s = state || {};
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const active = s.active !== false;
      const dt = clamp(Number(s.dt) || 16.7, 1, 50);

      /* the pointer leads (desktop): ease toward the list as it is */
      const lead = userIn && active && fine() ? 1 : 0;
      if (user !== lead) {
        user += (lead - user) * (1 - Math.exp(-dt / 110));
        if (Math.abs(lead - user) < 0.004) user = lead;
      }
      const easing = user !== lead;

      if (!ready) {
        /* the waiting page: the rules draw themselves in turn */
        const q = clamp(0.35 * clamp(Number(s.enter) || 0, 0, 1) + 0.65 * p, 0, 1);
        for (let i = 0; i < ruleCount; i++) {
          const e = easeOut((q - 0.06 - 0.14 * i) / 0.4);
          write(rules[i], 'transform', e >= 1 ? '' : 'scaleX(' + e.toFixed(4) + ')');
        }
        return easing;
      }

      const n = rows.length;
      const r = n > 1 ? p * (n - 1) : 0;
      const at = clamp(Math.round(r), 0, n - 1);
      const d = r - at;

      /* the row being read becomes the list's active row, the site's own way */
      if (!lead && active && at !== lastActive) {
        const row = rows[at];
        if (row && !row.classList.contains('is-active')) {
          try { row.dispatchEvent(new MouseEvent('mouseenter')); } catch (error) { /* an old engine: hover still works */ }
        }
        lastActive = at;
      }

      /* the others step back; under a leading pointer they all return to full ink */
      for (let i = 0; i < n; i++) {
        const near = 1 - smooth(0, 1, Math.abs(r - i));
        const on = near + (1 - near) * user;
        write(rows[i], '--sx-jr-on', on >= 0.999 ? '' : on.toFixed(3));
      }

      /* the cover: open near its row, wiped on between two rows */
      const open = n > 1 ? 1 - smooth(OPEN, 0.5, Math.abs(d)) : 1;
      const shown = open + (1 - open) * user;
      if (preview && cover) write(cover, 'clip-path', clipFor(shown, d > 0));
      if (!preview && thumbs.length) {
        for (let i = 0; i < thumbs.length; i++) {
          const th = thumbs[i];
          if (!th) continue;
          const own = i === at ? open : 0;
          write(th.el, 'clip-path', thumbClip(own, d > 0));
          write(rows[i], '--sx-jr-cover', own <= 0.001 ? '' : own.toFixed(3));
        }
      }
      return easing;
    }

    return {
      measure,
      render,
      reset() {
        restAll();
        lastActive = -1;
        user = 0;
        userIn = false;
        wait.hidden = true;
      },
      /* keyboard focus on a row lands where the scroll reads that row */
      focusProgress(el) {
        const i = rows.findIndex((row) => row === el || row.contains(el));
        if (i < 0 || rows.length < 2) return 1;
        return i / (rows.length - 1);
      },
      destroy() {
        layout.removeEventListener('pointerenter', onEnter);
        layout.removeEventListener('pointerleave', onLeave);
        retry.removeEventListener('click', onRetry);
        if (offLanguage) offLanguage();
        restAll();
        dropThumbs();
        if (clip.parentNode) clip.parentNode.removeChild(clip);
      }
    };
  });
})();
