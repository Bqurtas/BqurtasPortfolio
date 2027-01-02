/* Scene: picture-list (catalogue U) — the home card #index, "Every discipline, in
   pictures" (home chunk). The disciplines stand as a big list of type, one row per
   Design tab the markup names; each row is that tab's own link (works.tabLink: in the
   Design Room it opens the filter and lands on the gallery), named through its tab key
   and counted from works.counts().

   The active row comes to full ink, an arrow comes in, its name steps aside, a rule
   draws under it and its count spins once round on mono drums (U); the other rows step
   back to a quarter of their ink. A picture of that discipline's work floats beside it
   on a soft spring that leans into its own speed, cross-fading from one work to the
   next (U):
   - desktop, fine pointer over the list: the row under the pointer, and the picture
     follows the pointer; while the pointer rests on a row its picture turns over to the
     discipline's next work every 0.9-1.2 s, with the same cross-fade, and stops when the
     pointer leaves (the owner, 2026-11-29). A hand that stays still while the page
     scrolls gives the light back to the scroll (half a row of scroll later), until it
     moves again;
   - otherwise (phones always, desktop at rest): p walks the rows, one after another,
     over p 0 -> .88 (two works per row as the scroll passes it); on desktop the picture
     docks in the open space of the row (inside the list: the first row's picture hangs
     from it, the last row's stands on it), on a phone it hangs from the row at the end
     side;
   - keyboard focus on a row shows its next work beside its name, once for each focus.
   From p .88 the list rests whole: every row in ink, no picture (the resting card).
   New works on every visit (the owner, 2026-11-29): as the card comes near, each row is
   dealt the two works its walk shows from its discipline's pool, works this device has
   not been shown first, so nothing comes round again until the pool is used up
   (works.fresh, one pool per discipline; the book row draws this card's own covers,
   works.deal); the rest of the pool follows them, in a new order, for the pointer.
   Nothing here is a CSS transition: the row light, the drums, the spring and the fades
   are written by this renderer, so Reduce Motion keeps them, and keeps the turning over
   of a held row too: a cross-fade the pointer itself asks for, gone when it leaves. */
(function scenePictureList() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('picture-list')) return;

  const WALK = 0.88;          /* p by which the walk has passed every row */
  const PER_ROW = 2;          /* works a row shows while p walks it: the two dealt fresh */
  const HOLD = 16;            /* works a held row turns over before it comes round again */
  const BOOK_HOLD = 6;        /* covers the book row draws once a hand or the keyboard comes (the
                                 home's other cards leave about six of the deck's 82 unshown) */
  const CYCLE = 900;          /* ms a work stays while the pointer rests on its row (U): */
  const CYCLE_SPREAD = 300;   /*   0.9-1.2 s, a little different each time */
  const AHEAD = 3;            /* pictures made ahead of the one on show while a row is held */
  const IN = 620, OUT = 520, IN_FAST = 220, OUT_FAST = 160, OUT_DELAY = 80;
  const ON_MS = 130;          /* ms: a row's light */
  const DIM_MS = 170;         /* ms: the others stepping back */
  const SPIN = 800;           /* ms: a drum's turn, and SPIN_STEP more for each next digit (U) */
  const SPIN_STEP = 240;
  const DIGITS = 3;
  const CAP_ROOM = 36;        /* px under the picture for its work's name */
  const THUMB_W = 320;        /* px: a thumbnail's own width */
  /* Each discipline's pool is the works the home may show (works.pool, looked at one by
     one on 2026-11-29: no Official row, no portrait of the President, no Presidency, Region
     or party mark, no flag or martyrs' memorial, no state visit or meeting). A row with no
     pool shows no picture: a discipline is only shown once its works have been looked at. */
  /* The book row's covers are dealt (works.deal, from a deck already looked at); these
     stand in only where the helper cannot deal. */
  const BOOK_SAFE = '13 16 19 26 33 41 44 77';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const outCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const outQuint = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 5);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function make(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = 'paper-decor' + (cls ? ' ' + cls : '');
    if (text != null) node.textContent = text;
    return node;
  }
  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }
  function fill(template, values) {
    return String(template).replace(/\{(\w+)\}/g, (m, key) => (key in values ? String(values[key]) : m));
  }
  /* '1-4 6 9-11' -> [1, 2, 3, 4, 6, 9, 10, 11] */
  function numbers(spec) {
    const out = [];
    String(spec || '').trim().split(/\s+/).forEach((part) => {
      const m = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!m) return;
      for (let n = Number(m[1]), last = Number(m[2] || m[1]); n <= last; n += 1) out.push(n);
    });
    return out;
  }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }

  S.define('picture-list', function pictureList(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const list = stage && stage.querySelector('.sx-pl-list');
    if (!stage || !list) return { render() { return false; } };
    let float = stage.querySelector('.sx-pl-float');
    if (!float) {
      float = make('div', 'sx-pl-float');
      float.setAttribute('aria-hidden', 'true');
      stage.appendChild(float);
    }
    let pics = float.querySelector('.sx-pl-pics');
    if (!pics) { pics = make('div', 'sx-pl-pics'); float.appendChild(pics); }
    let capEl = float.querySelector('.sx-pl-cap');
    if (!capEl) { capEl = make('span', 'sx-pl-cap'); float.appendChild(capEl); }
    const capNode = textOf(capEl);
    const totalNode = textOf(stage.querySelector('.sx-pl-total'));
    let sumAll = 0;
    /* Sorani and Arabic count in their own digits, like the words round the sum. */
    const own = (text) => (/^(ku|ar)$/.test(ctx && typeof ctx.lang === 'function' ? ctx.lang() : '')
      ? String(text).replace(/[0-9]/g, (n) => '٠١٢٣٤٥٦٧٨٩'[n]) : String(text));
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const t = (key, fallback) => (ctx && typeof ctx.t === 'function' ? ctx.t(key, fallback) : fallback);
    const fine = () => !!(ctx && ctx.fine);
    const wake = () => { if (ctx && typeof ctx.wake === 'function') ctx.wake(); };

    const memo = new WeakMap();
    function put(el, prop, value) {
      if (!el) return;
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      if (m[prop] === value) return;
      m[prop] = value;
      if (prop.charCodeAt(0) === 45) el.style.setProperty(prop, value);
      else el.style[prop] = value;
    }
    function drop(el, prop) {
      if (!el) return;
      const m = memo.get(el);
      if (m) delete m[prop];
      if (prop.charCodeAt(0) === 45) el.style.removeProperty(prop);
      else el.style[prop] = '';
    }

    /* the rows the markup gives, each already a /design/<tab> link */
    const rows = Array.prototype.slice.call(list.querySelectorAll('.sx-pl-row[data-route-tab]')).map((a, i) => {
      const countEl = a.querySelector('.sx-pl-count');
      const li = (a.closest && a.closest('.sx-pl-item')) || a;
      /* the rule that draws under the lit row */
      let line = a.querySelector('.sx-pl-line');
      if (!line) { line = make('span', 'sx-pl-line'); a.appendChild(line); }
      return {
        i, a, li,
        /* what the row's light draws with: each is handed the value itself, since Safari
           leaves a value that is not inherited unread on the parts under the row */
        lit: [li, line, a.querySelector('.sx-pl-arrow'), a.querySelector('.sx-pl-txt'), a.querySelector('.sx-pl-ku'), countEl],
        tab: a.getAttribute('data-route-tab'),
        name: a.querySelector('.sx-pl-name'),
        txt: a.querySelector('.sx-pl-txt'),
        ku: a.querySelector('.sx-pl-ku'),
        countEl,
        n: parseInt((countEl && countEl.textContent) || '0', 10) || 0,
        on: 0, wheels: null, hidden: false,
        /* this visit's works (dealt as the card comes near), their pictures as they are
           made, and the one the row showed last */
        seq: null, imgs: [], at: -1, grown: false,
        top: 0, bottom: 0, cy: 0, nameEnd: 0
      };
    });
    if (!rows.length) return { render() { return false; } };
    let shown = rows.slice();
    let built = false;
    let dealt = false, dealTimer = 0;

    /* the picture's spring (U) and what it shows */
    const P = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0, s: 0, vs: 0, ts: 0 };
    const ptr = { x: 0, y: 0 };
    let current = null;        /* { img, row, j, w, h, work } on top */
    let wanted = null;         /* the picture asked for last: one still on its way waits for it */
    let fading = [];           /* { img, from, to, t0, dur, scale } */
    let zTop = 0;
    let shownRow = null, shownMode = '', litRow = null, walkJ = -1;
    let cycleTimer = 0, cycleDue = false;
    let hoverRow = null, focusRow = null, pointerOn = false;
    /* the scroll takes the light back from a hand that stays still: p when the pointer
       last really moved, and p at the last frame */
    let psAtMove = NaN, lastPs = 0, lastCX = NaN, lastCY = NaN;
    let dim = 0;

    /* ---------- the counts: mono drums, two turns of 0-9 each (U) ---------- */
    function buildWheels(row) {
      if (!row.countEl) return;
      const digits = String(Math.max(0, row.n)).padStart(DIGITS, '0').split('').map(Number);
      const holder = make('span', 'sx-pl-odo');
      row.wheels = digits.map((d, k) => {
        const dig = make('span', 'sx-pl-dig');
        const strip = make('span', 'sx-pl-strip');
        for (let j = 0; j < 20; j++) strip.appendChild(make('span', 'sx-pl-cell', String(j % 10)));
        dig.appendChild(strip);
        holder.appendChild(dig);
        return { strip, d, k, pos: d, from: d, to: d, t0: 0, dur: SPIN + k * SPIN_STEP };
      });
      row.countEl.textContent = '';
      row.countEl.appendChild(holder);
      row.wheels.forEach((w) => put(w.strip, 'transform', 'translate3d(0,' + (-w.pos) + 'em,0)'));
    }
    /* a lit row's drums spin once round and land on the same figures; dimmed, they roll back */
    function aimWheels(row, turn, at) {
      if (!row || !row.wheels) return;
      row.wheels.forEach((w) => {
        const to = w.d + 10 * turn;
        if (w.to === to) return;
        w.from = w.pos;
        w.to = to;
        w.t0 = at;
        w.dur = SPIN + w.k * SPIN_STEP;
      });
    }
    function stepWheels(at) {
      let moving = false;
      rows.forEach((row) => {
        if (!row.wheels) return;
        row.wheels.forEach((w) => {
          if (w.pos === w.to) return;
          const u = clamp((at - w.t0) / w.dur, 0, 1);
          w.pos = u >= 1 ? w.to : w.from + (w.to - w.from) * outQuint(u);
          put(w.strip, 'transform', 'translate3d(0,' + (-w.pos).toFixed(3) + 'em,0)');
          if (w.pos !== w.to) moving = true;
        });
      });
      return moving;
    }

    /* ---------- the catalogue: links, counts, names ---------- */
    const nameOf = (row) => ((row.txt && row.txt.textContent) || '').replace(/\s+/g, ' ').trim();
    function relabel() {
      if (built && totalNode && totalNode.data !== own(sumAll)) totalNode.data = own(sumAll);
      rows.forEach((row) => {
        if (!built) return;
        const label = fill(t('sx.picture-list.row', '{name}, {n} works'), { name: nameOf(row), n: own(row.n) });
        if (row.a.getAttribute('aria-label') !== label) row.a.setAttribute('aria-label', label);
      });
      if (current && current.work && works && typeof works.title === 'function') {
        const v = works.title(current.work, capEl);
        if (capNode && capNode.data !== v) capNode.data = v;
      }
    }

    function adopt() {
      if (built || !works || typeof works.counts !== 'function') return;
      const counts = works.counts();
      if (!(counts.all > 0)) return;
      rows.forEach((row) => {
        if (typeof works.tabLink === 'function') {
          /* the discipline's link exactly as the works helper makes it */
          const ref = works.tabLink(row.tab);
          row.a.setAttribute('href', ref.getAttribute('href'));
          row.a.setAttribute('data-route', 'portfolio');
          row.a.setAttribute('data-route-tab', ref.getAttribute('data-route-tab'));
        }
        row.n = counts[row.tab] | 0;
        row.hidden = row.n <= 0;
        put(row.li, 'display', row.hidden ? 'none' : '');
        if (!row.hidden) buildWheels(row);
      });
      shown = rows.filter((row) => !row.hidden);
      put(list, '--sx-pl-n', String(Math.max(1, shown.length)));
      sumAll = counts.all | 0;
      built = true;
      relabel();
      /* The drums take the static count's place at the same width, so the geometry of the
         last measure() stays true: nothing is read here. The works are dealt, and the
         walk's pictures made, once the card comes near (dealRows). */
      wake();
    }

    /* ---------- this visit's works: dealt as the card comes near ---------- */
    /* a discipline's pool, as owner works of its own tab */
    function poolOf(tab) {
      let found = [];
      try { found = typeof works.pool === 'function' ? works.pool(tab) || [] : []; } catch (error) { found = []; }
      return found.filter((w) => w && w.tab === tab && w.w > 0 && w.h > 0);
    }
    /* the book row: this card's own covers for the visit, n of them (the first ones stay
       the same when it asks for more) */
    function coversOf(n) {
      const safe = numbers(BOOK_SAFE).map((index) => ({ coll: 'book', index }));
      let refs = safe.slice(0, n);
      let found = [];
      try {
        if (typeof works.deal === 'function') refs = works.deal(sheet, refs) || refs;
        else if (typeof works.fresh === 'function') refs = (works.fresh('index:book', safe, safe.length) || refs).slice(0, n);
        found = works.pick(refs) || [];
      } catch (error) { found = []; }
      return found.filter((w) => w && w.coll === 'book' && w.w > 0 && w.h > 0).slice(0, n);
    }
    /* a row's works for the visit: the two its walk shows, new to this device first
       (works.fresh remembers them), then the rest of its pool in a new order for the
       pointer; the same answer for the whole visit */
    function seqFor(row) {
      if (row.tab === 'book') return coversOf(PER_ROW);
      const pool = poolOf(row.tab);
      let hand = [];
      if (typeof works.fresh === 'function') {
        try { hand = works.fresh('index:' + row.tab, pool, PER_ROW) || []; } catch (error) { hand = []; }
        hand = hand.filter((w) => pool.indexOf(w) >= 0);
      }
      if (!hand.length) hand = shuffle(pool.slice()).slice(0, PER_ROW);
      return hand.concat(shuffle(pool.filter((w) => hand.indexOf(w) < 0))).slice(0, HOLD);
    }
    /* Once, as the card comes near (asked for by render, run from a timer) or as a hand or
       the keyboard reaches the list: a visit that never reaches the card spends none of
       its works. The walk's pictures (two per row, thumbnails of a few KB) are made now,
       so a render never inserts one. */
    function dealRows() {
      clearTimeout(dealTimer);
      dealTimer = 0;
      if (dealt || !built || !works) return;
      dealt = true;
      shown.forEach((row) => {
        if (!row.seq) row.seq = seqFor(row);
        for (let j = 0; j < PER_ROW; j++) imageOf(row, j);
      });
      wake();
    }
    /* the book row draws more covers once a hand or the keyboard comes to it */
    function grow(row) {
      if (!row || row.grown || row.tab !== 'book' || !row.seq) return;
      row.grown = true;
      const seq = row.seq.slice();
      coversOf(BOOK_HOLD).forEach((w) => { if (seq.indexOf(w) < 0) seq.push(w); });
      row.seq = seq.slice(0, BOOK_HOLD);
    }
    /* a held row's next pictures are made ahead of it (an event, never a render) */
    function ahead(row, from, count) {
      const n = row && row.seq ? row.seq.length : 0;
      for (let k = 0; k < Math.min(n, count); k++) imageOf(row, (Math.max(0, from) + k) % n);
    }
    /* the work a row shows when it comes back (the one it showed last), and the next */
    function cursorOf(row) {
      const n = row.seq ? row.seq.length : 0;
      return row.at >= 0 && row.at < n ? row.at : 0;
    }
    function nextOf(row) {
      const n = row.seq ? row.seq.length : 0;
      if (!n) return 0;
      const at = current && current.row === row ? current.j : row.at;
      return (Math.max(-1, at) + 1) % n;
    }

    /* ---------- geometry (stage px), read in measure and on pointerenter ---------- */
    /* LX, LW: the list's own place in the stage; beside the words (a wide window) the stage
       is wider than the list, and the picture belongs to the list */
    let SW = 0, SH = 0, k = 1, sLeft = 0, sTop = 0, rectAt = NaN, listTop = 0, listBottom = 0, LX = 0, LW = 0;
    let dock = 0;              /* where the walk's picture hangs, across the list … */
    let room = Infinity;       /* … and how wide the rows' open space is there */
    let capZoom = 1;           /* the caption keeps its size in a card drawn small (polish.css) */
    let rtl = false, phone = false, wide = false, side = 200;
    /* the type: the longest name fits its cell with room for the step aside, never taller
       than its row would carry */
    function fitType() {
      if (!shown.length) return;
      const first = shown[0];
      const cellW = first.name ? first.name.clientWidth : 0;
      const rowH = first.li.clientHeight;
      const cs = first.name ? parseFloat(getComputedStyle(first.name).fontSize) || 0 : 0;
      let widest = 0;
      shown.forEach((row) => { if (row.txt) widest = Math.max(widest, row.txt.offsetWidth); });
      if (!(cellW > 0) || !(rowH > 0) || !(cs > 0) || !(widest > 0)) return;
      const byWidth = (cellW - 6) / (widest / cs + 0.8);
      const byHeight = rowH * (phone ? 0.62 : 0.7);
      /* a phone's names stop at 46px; on an upright tablet or a turned monitor they keep the
         phone's share of the width */
      const most = phone ? Math.max(46, LW * 0.115) : 80;
      const fs = Math.max(14, Math.min(most, byHeight, byWidth));
      put(list, '--sx-pl-fs', fs.toFixed(2) + 'px');
    }
    /* the picture's size: its share of the list's width; beside the words the list is low, so
       it takes its share of the height too, and never covers more than half of the rows */
    function sideOf() {
      const height = listBottom - listTop;
      if (wide) return clamp(Math.min(LW * 0.24, height * 0.4), 64, 280);
      if (phone) return clamp(LW * 0.3, 88, Math.max(124, height / Math.max(1, shown.length) * 1.35));
      return clamp(LW * 0.17, 132, 250);
    }
    function layout() {
      const srect = stage.getBoundingClientRect();
      const sw = stage.clientWidth;
      const sh = stage.clientHeight;
      if (!sw || !sh || !srect.width) { SW = 0; return; }
      SW = sw; SH = sh; k = srect.width / sw; sLeft = srect.left; sTop = srect.top; rectAt = window.scrollY;
      LX = list.offsetLeft || 0; LW = list.clientWidth || sw;
      fitType();
      let openA = rtl ? Infinity : -Infinity;
      let openB = rtl ? -Infinity : Infinity;
      shown.forEach((row) => {
        const rr = row.li.getBoundingClientRect();
        row.top = (rr.top - srect.top) / k;
        row.bottom = (rr.bottom - srect.top) / k;
        row.cy = (row.top + row.bottom) / 2;
        const nr = row.name ? row.name.getBoundingClientRect() : rr;
        const tw = row.txt ? row.txt.offsetWidth : 0;
        row.nameEnd = rtl ? (nr.right - srect.left) / k - tw : (nr.left - srect.left) / k + tw;
        if (!wide) return;
        /* the row's open space: from the end of its name, stepped aside, to what stands at
           its end (the Sorani name where it shows, else the count) */
        const aside = row.name ? (parseFloat(getComputedStyle(row.name).fontSize) || 0) * 0.8 : 0;
        const er = row.ku && row.ku.offsetWidth ? row.ku.getBoundingClientRect() : row.countEl ? row.countEl.getBoundingClientRect() : rr;
        const from = row.nameEnd + (rtl ? -aside : aside);
        const to = (rtl ? er.right - srect.left : er.left - srect.left) / k;
        openA = rtl ? Math.min(openA, from) : Math.max(openA, from);
        openB = rtl ? Math.max(openB, to) : Math.min(openB, to);
      });
      dock = wide ? (openA + openB) / 2 : LX + LW * (rtl ? 0.4 : 0.6);
      room = wide ? Math.abs(openB - openA) - 12 : Infinity;
      capZoom = parseFloat(getComputedStyle(capEl).zoom) || 1;
      listTop = shown.length ? shown[0].top : 0;
      listBottom = shown.length ? shown[shown.length - 1].bottom : SH;
      side = sideOf();
      if (current) { const f = fit(current.img, side); current.w = f.w; current.h = f.h; }
    }
    function measure(geom) {
      const g = geom || {};
      rtl = typeof g.rtl === 'boolean' ? g.rtl : !!(ctx && typeof ctx.rtl === 'function' && ctx.rtl());
      phone = typeof g.phone === 'boolean' ? g.phone : !!(ctx && typeof ctx.phone === 'function' && ctx.phone());
      wide = !phone && !!g.wide;
      put(list, '--sx-pl-sign', rtl ? '-1' : '1');
      /* the catalogue did not arrive the first time: ask again (works.ready never rejects) */
      if (!built && works && typeof works.ready === 'function') works.ready().then(adopt, () => {});
      layout();
      relabel();
      wake();
    }

    /* ---------- the floating picture: a damped spring that leans into its speed (U) ---------- */
    /* a work's picture, made on an event (dealRows, the hand, the keyboard, the held row's
       timer); a render only ever finds it (row.imgs[j]) */
    function imageOf(row, j) {
      if (row.imgs[j]) return row.imgs[j];
      const work = row.seq ? row.seq[j] : null;
      if (!work || !works || typeof works.thumb !== 'function') return null;
      const img = make('img', 'sx-pl-pic');
      img.alt = '';
      img.decoding = 'async';
      img.loading = 'lazy';
      img.draggable = false;
      img.width = work.w;
      img.height = work.h;
      img.src = works.thumb(work);
      img.__w = work.w || 1;
      img.__h = work.h || 1;
      img.__work = work;
      img.__op = 0;
      row.imgs[j] = img;
      fit(img, side);
      pics.appendChild(img);
      return img;
    }
    const loaded = (img) => !!img && img.complete && img.naturalWidth > 0;

    /* every work gets the same weight: a constant area, whatever its shape (U) */
    function fit(img, s) {
      const ratio = img.__w / img.__h || 0.75;
      const area = s * s * 1.12;
      let h = Math.sqrt(area / ratio);
      let w = h * ratio;
      if (w > s * 1.5) { w = s * 1.5; h = w / ratio; }
      if (h > s * 1.5) { h = s * 1.5; w = h * ratio; }
      /* beside the words the rows are short: a wide picture stays between the names and the counts */
      if (w > room && room > s * 0.7) { w = room; h = w / ratio; }
      put(img, 'width', w.toFixed(1) + 'px');
      put(img, 'height', h.toFixed(1) + 'px');
      put(img, 'margin-left', (-w / 2).toFixed(1) + 'px');
      put(img, 'margin-top', (-h / 2).toFixed(1) + 'px');
      sharpen(img, w * k);
      return { w, h };
    }
    /* where a big monitor draws the picture larger than its thumbnail, the original comes in */
    function sharpen(img, seen) {
      const work = img.__work;
      if (img.__sharp || !(seen > THUMB_W * 1.15) || !work || work.type === 'video' || !(work.w > THUMB_W)
        || !works || typeof works.full !== 'function') return;
      img.__sharp = true;
      img.sizes = Math.ceil(seen) + 'px';
      img.srcset = works.thumb(work) + ' ' + THUMB_W + 'w, ' + works.full(work) + ' ' + work.w + 'w';
    }

    function present(row, j, fast) {
      const img = row.imgs[j];
      if (!img) return;
      wanted = img;
      if (!loaded(img)) {
        /* it shows once decoded, unless another picture was asked for since */
        const go = () => {
          if (wanted === img && shownRow === row && loaded(img) && (!current || current.img !== img)) { present(row, j, fast); wake(); }
        };
        if (typeof img.decode === 'function') img.decode().then(go, () => {});
        else img.addEventListener('load', go, { once: true });
        return;
      }
      if (current && current.img === img) return;
      const f = fit(img, side);
      const t0 = now();
      const from = Number(img.__op) || 0;
      put(img, 'z-index', String(++zTop));
      fading = fading.filter((x) => x.img !== img);
      fading.push({ img, from, to: 1, t0, dur: fast ? IN_FAST : IN, scale: from > 0.5 ? 1 : 1.07 });
      if (current) {
        const prev = current.img;
        /* only the picture going and the one coming: any older one still fading goes at once */
        fading = fading.filter((x) => {
          if (x.to === 0 && x.img !== prev && x.img !== img) { x.img.__op = 0; put(x.img, 'opacity', '0'); put(x.img, 'transform', 'none'); return false; }
          return true;
        });
        fading = fading.filter((x) => x.img !== prev);
        fading.push({ img: prev, from: Number(prev.__op) || 0, to: 0, t0: t0 + (fast ? 0 : OUT_DELAY), dur: fast ? OUT_FAST : OUT, scale: 1 });
      }
      current = { img, row, j, w: f.w, h: f.h, work: img.__work };
      row.at = j;
      if (capNode && works && typeof works.title === 'function') {
        const v = works.title(img.__work, capEl);
        if (capNode.data !== v) capNode.data = v;
      }
      put(capEl, '--sx-pl-cy', ((f.h / 2 + 14) / capZoom).toFixed(1) + 'px');
    }
    function stepFades(at) {
      let moving = false;
      fading = fading.filter((f) => {
        if (at < f.t0) { moving = true; return true; }
        const u = f.dur > 0 ? clamp((at - f.t0) / f.dur, 0, 1) : 1;
        const e = f.to > f.from ? outCubic(u) : u;
        const op = f.from + (f.to - f.from) * e;
        f.img.__op = op;
        put(f.img, 'opacity', op.toFixed(3));
        const sc = f.scale !== 1 ? f.scale + (1 - f.scale) * outCubic(u) : 1;
        put(f.img, 'transform', sc === 1 ? 'none' : 'scale(' + sc.toFixed(4) + ')');
        if (u < 1) { moving = true; return true; }
        return false;
      });
      return moving;
    }
    function clearPictures() {
      rows.forEach((row) => row.imgs.forEach((img) => {
        if (!img) return;
        img.__op = 0;
        put(img, 'opacity', '0');
        put(img, 'transform', 'none');
      }));
      fading = [];
      current = null;
      wanted = null;
      if (capNode) capNode.data = '';
    }
    /* while the pointer rests on a row, its works turn over, one every 0.9-1.2 s; the
       timer makes the picture after next (an event), the render shows the next. Reduce
       Motion keeps it: the pointer asks for each change, and leaving ends it. */
    function schedule(row) {
      clearTimeout(cycleTimer);
      cycleTimer = setTimeout(() => {
        cycleTimer = 0;
        if (row && shownRow === row) ahead(row, nextOf(row), AHEAD);
        cycleDue = true;
        wake();
      }, CYCLE + Math.random() * CYCLE_SPREAD);
    }

    /* ---------- pointer and keyboard ---------- */
    const mouse = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';
    const rowOf = (target) => {
      const li = target && target.closest ? target.closest('.sx-pl-item') : null;
      return li ? shown.find((row) => row.li === li) || null : null;
    };
    /* the stage's place on screen, read again only when the page has scrolled since (an
       event read, never one in render) */
    function readRect() {
      const r = stage.getBoundingClientRect();
      if (r.width && SW) { k = r.width / SW; sLeft = r.left; sTop = r.top; }
      rectAt = window.scrollY;
    }
    function toLocal(e) {
      if (window.scrollY !== rectAt) readRect();
      return { x: (e.clientX - sLeft) / k, y: (e.clientY - sTop) / k };
    }
    function onEnter(e) {
      if (!mouse(e)) return;
      readRect();
    }
    function onMove(e) {
      if (!mouse(e) || !fine() || !built || !SW) return;
      const l = toLocal(e);
      ptr.x = l.x;
      ptr.y = l.y;
      hoverRow = rowOf(e.target);
      pointerOn = !!hoverRow;
      /* only a hand that really moved takes the light (a page scrolling under a still
         pointer moves nothing here) */
      if (e.clientX !== lastCX || e.clientY !== lastCY) psAtMove = lastPs;
      lastCX = e.clientX;
      lastCY = e.clientY;
      if (hoverRow) {
        /* the row's own work and the next few, made as the hand arrives */
        if (!dealt) dealRows();
        grow(hoverRow);
        ahead(hoverRow, cursorOf(hoverRow), AHEAD + 1);
      }
      wake();
    }
    function onLeave(e) {
      if (!mouse(e)) return;
      hoverRow = null;
      pointerOn = false;
      wake();
    }
    function onFocusIn(e) {
      const row = rowOf(e.target);
      let keyboard = false;
      try { keyboard = !!row && e.target.matches(':focus-visible'); } catch (error) { keyboard = !!row; }
      focusRow = keyboard ? row : null;
      if (focusRow && built) {
        /* its own work and the next one: each focus shows the next, once */
        if (!dealt) dealRows();
        grow(focusRow);
        ahead(focusRow, cursorOf(focusRow), 2);
      }
      wake();
    }
    function onFocusOut(e) {
      if (e.relatedTarget && list.contains(e.relatedTarget)) return;
      focusRow = null;
      wake();
    }
    list.addEventListener('pointerenter', onEnter, { passive: true });
    list.addEventListener('pointermove', onMove, { passive: true });
    list.addEventListener('pointerleave', onLeave, { passive: true });
    list.addEventListener('focusin', onFocusIn);
    list.addEventListener('focusout', onFocusOut);

    /* ---------- render ---------- */
    function stepRows(active, dt) {
      let moving = false;
      const kOn = 1 - Math.exp(-dt / ON_MS);
      rows.forEach((row) => {
        const goal = row === active ? 1 : 0;
        if (row.on !== goal) {
          row.on += (goal - row.on) * kOn;
          if (Math.abs(goal - row.on) < 0.003) row.on = goal;
          if (row.on !== goal) moving = true;
        }
        const v = row.on.toFixed(3);
        for (let n = 0; n < row.lit.length; n++) put(row.lit[n], '--sx-pl-on', v);
      });
      const goal = active ? 1 : 0;
      if (dim !== goal) {
        dim += (goal - dim) * (1 - Math.exp(-dt / DIM_MS));
        if (Math.abs(goal - dim) < 0.003) dim = goal;
        if (dim !== goal) moving = true;
      }
      const v = dim.toFixed(3);
      rows.forEach((row) => put(row.li, '--sx-pl-dim', v));
      return moving;
    }

    let springTime = 0;           /* ms owed to the spring: it steps at 60 Hz whatever the screen's rate */
    function render(state) {
      const s = state || {};
      if (!SW || !shown.length) return false;
      const p = clamp(Number(s.p) || 0, 0, 1);
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : p) || 0, 0, 1);
      const dt = clamp(Number(s.dt) || 16.7, 1, 64);
      const at = Number(s.now) || now();
      const on = s.active !== false;
      const N = shown.length;

      /* which row is lit, and why: the hand while it is there and the page has not
         scrolled half a row's worth since it last moved; then the scroll again */
      lastPs = ps;
      const handHeld = Math.abs(ps - psAtMove) <= 0.5 * WALK / N;
      let row = null;
      let mode = '';
      let sub = 0;
      if (on && built && pointerOn && hoverRow && fine() && handHeld) { row = hoverRow; mode = 'hover'; }
      else if (focusRow && built) { row = focusRow; mode = 'focus'; }
      else if (ps < WALK) {
        const x = (ps / WALK) * N;
        const i = Math.min(N - 1, Math.floor(x));
        row = shown[i];
        mode = 'walk';
        sub = clamp(x - i, 0, 1);
      }
      if (row !== litRow) {
        aimWheels(litRow, 0, at);
        aimWheels(row, 1, at);
        litRow = row;
        if (row) ctx.cue?.('photo', { gap: 0.09 });
      }
      let moving = stepRows(row, dt);
      if (stepWheels(at)) moving = true;

      /* the card is coming near (or is here): its works are dealt on a timer, outside
         this render, and the next frame shows them */
      if (!dealt && built && !dealTimer && (on || p > 0 || Number(s.enter) > 0)) dealTimer = setTimeout(dealRows, 0);

      /* the picture: on show while the card is pinned (or for the pointer and the keyboard) */
      const show = !!row && built && dealt && (mode !== 'walk' || on);
      if (show) {
        const last = row.seq ? row.seq.length - 1 : 0;
        const j = mode === 'walk' ? Math.max(0, Math.min(PER_ROW - 1, last, Math.floor(sub * PER_ROW))) : 0;
        if (row !== shownRow || mode !== shownMode) {
          shownRow = row;
          shownMode = mode;
          cycleDue = false;
          clearTimeout(cycleTimer);
          cycleTimer = 0;
          walkJ = mode === 'walk' ? j : -1;
          if (mode === 'walk') present(row, j, !!current);
          else if (mode === 'hover') {
            /* the hand arrives: the row keeps the work it shows, or shows the one it showed
               last, then turns over */
            if (!current || current.row !== row) present(row, cursorOf(row), !!current);
            schedule(row);
          } else {
            /* the keyboard: the row's next work, once; while it is still on its way over
               another row's picture, the row shows the one it showed last, so the picture
               is never another row's */
            const next = nextOf(row);
            if (current && current.row !== row && !loaded(row.imgs[next])) present(row, cursorOf(row), true);
            present(row, next, !!current);
          }
        } else if (mode === 'walk' && j !== walkJ) {
          walkJ = j;
          present(row, j, true);
        } else if (mode === 'hover' && cycleDue) {
          cycleDue = false;
          present(row, nextOf(row), false);
          schedule(row);
        } else if (mode !== 'hover' && cycleTimer) {
          clearTimeout(cycleTimer);
          cycleTimer = 0;
          cycleDue = false;
        }
        const cur = current && current.row === row ? current : null;
        const w = cur ? cur.w : side * 0.86;
        const h = cur ? cur.h : side * 1.2;
        let tx;
        let ty;
        if (mode === 'hover') { tx = ptr.x; ty = ptr.y; }
        else if (mode === 'focus') { tx = row.nameEnd + (rtl ? -1 : 1) * (w / 2 + 24); ty = row.cy; }
        else if (phone) {
          /* hanging from the row at the end side, below it in the upper half, above it lower */
          tx = rtl ? w / 2 + 2 : SW - w / 2 - 2;
          ty = row.cy < SH * 0.52 ? row.bottom + 10 + h / 2 : row.top - 10 - h / 2;
        } else {
          /* docked in the row's open space, and kept inside the list: the first row's
             picture hangs from it, the last row's stands on it, never on the foot. Beside
             the words the list ends with its stage: the work's name keeps its line there */
          const low = listBottom - h / 2 - (wide ? CAP_ROOM : 0);
          tx = dock;
          ty = clamp(row.cy, listTop + h / 2, Math.max(listTop + h / 2, low));
        }
        tx = clamp(tx, LX + w / 2 + 4, Math.max(LX + w / 2 + 4, LX + LW - w / 2 - 4));
        ty = clamp(ty, h / 2 + 4, Math.max(h / 2 + 4, SH - h / 2 - 4));
        if (P.s < 0.05) { P.x = tx; P.y = ty; P.vx = 0; P.vy = 0; P.r = 0; }
        P.tx = tx;
        P.ty = ty;
        P.ts = 1;
        if (!float.classList.contains('is-shown')) float.classList.add('is-shown');
      } else {
        P.ts = 0;
        if (shownRow) {
          shownRow = null;
          shownMode = '';
          walkJ = -1;
          clearTimeout(cycleTimer);
          cycleTimer = 0;
          cycleDue = false;
        }
      }

      if (!on && !show) {
        /* not on show: no picture left in the air */
        P.s = 0; P.vs = 0; P.vx = 0; P.vy = 0; P.r = 0;
      } else {
        /* the spring, in 60 Hz steps (U), counted in time: on a 120 Hz screen it ran twice as fast */
        springTime = Math.min(springTime + dt, 16.67 * 4);
        const steps = Math.floor(springTime / 16.67);
        springTime -= steps * 16.67;
        for (let n = 0; n < steps; n++) {
          P.vx = (P.vx + (P.tx - P.x) * 0.085) * 0.75;
          P.vy = (P.vy + (P.ty - P.y) * 0.085) * 0.75;
          P.x += P.vx;
          P.y += P.vy;
          P.vs = (P.vs + (P.ts - P.s) * 0.13) * 0.68;
          P.s += P.vs;
          P.r += (clamp(P.vx * 0.38, -9, 9) - P.r) * 0.16;
        }
      }
      const sc = Math.max(0, P.s);
      put(float, 'transform', 'translate3d(' + P.x.toFixed(2) + 'px,' + P.y.toFixed(2) + 'px,0) rotate(' + P.r.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')');
      const springing = Math.abs(P.tx - P.x) + Math.abs(P.ty - P.y) > 0.15 || Math.abs(P.vx) + Math.abs(P.vy) > 0.03
        || Math.abs(P.r) > 0.03 || Math.abs(P.ts - P.s) > 0.002 || Math.abs(P.vs) > 0.002;
      if (stepFades(at)) moving = true;
      if (P.ts === 0 && (!springing || P.s <= 0.002)) {
        P.s = 0;
        if (float.classList.contains('is-shown')) { float.classList.remove('is-shown'); clearPictures(); }
      } else if (springing) moving = true;
      return on && moving;
    }

    function reset() {
      clearTimeout(cycleTimer);
      cycleTimer = 0;
      cycleDue = false;
      /* a deal still waiting is dropped: the works stay unspent until the card comes near */
      clearTimeout(dealTimer);
      dealTimer = 0;
      hoverRow = null; focusRow = null; pointerOn = false; shownRow = null; shownMode = ''; litRow = null; walkJ = -1;
      psAtMove = NaN; lastCX = NaN; lastCY = NaN;
      P.s = 0; P.ts = 0; P.vs = 0; P.vx = 0; P.vy = 0; P.r = 0;
      float.classList.remove('is-shown');
      drop(float, 'transform');
      clearPictures();
      rows.forEach((row) => {
        row.on = 0;
        row.lit.forEach((el) => drop(el, '--sx-pl-on'));
        drop(row.li, '--sx-pl-dim');
        if (row.wheels) {
          row.wheels.forEach((w) => {
            w.pos = w.from = w.to = w.d;
            put(w.strip, 'transform', 'translate3d(0,' + (-w.d) + 'em,0)');
          });
        }
      });
      dim = 0;
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { relabel(); wake(); });
    }
    if (works && typeof works.ready === 'function') works.ready().then(adopt, () => {});

    return {
      measure,
      render,
      reset,
      /* a focused row lands where the walk lights it */
      focusProgress(el) {
        const i = shown.findIndex((row) => row.li === el || row.li.contains(el));
        if (i < 0) return 1;
        return clamp(((i + 0.5) / shown.length) * WALK, 0, 1);
      },
      destroy() {
        list.removeEventListener('pointerenter', onEnter);
        list.removeEventListener('pointermove', onMove);
        list.removeEventListener('pointerleave', onLeave);
        list.removeEventListener('focusin', onFocusIn);
        list.removeEventListener('focusout', onFocusOut);
        if (typeof unLanguage === 'function') unLanguage();
        reset();
      }
    };
  });
})();
