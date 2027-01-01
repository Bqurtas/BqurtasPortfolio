/* Scene: wall (E, magnifier wall) — the Design Room's wall (#wall).
   A dense wall of real works, square tiles in even rows, wider than the card. p 0 -> 1 (1.2
   card heights) pans it from its first column to its last (mirrored in RTL). On a fine
   pointer the tiles near the pointer grow like a dock, up to 2.3 times, the nearest on top
   (E's magnifier, no ring); everywhere else a magnifying band stands on the wall and
   travels slowly across it with p, the columns under it growing and making room, the rows
   spreading from the middle as under a glass rod. Every tile is a link to its work (a plain
   click opens the lightbox with the whole wall); the tiles are a picture for the eye and
   stay out of the tab order and the accessibility tree; the gallery link under the wall is
   the way in for keyboards and screen readers.

   The wall is built from the catalogue (an even mix of disciplines, the same selection as
   the card's markup), reusing the tiles the markup already has; images load lazily, each
   from its thumbnail. Only a tile that is drawn larger than its thumbnail holds takes the
   original, once the wall rests.

   Rest state (no renderer yet): the wall's last fifty works filling the stage. */
(function sceneWall() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('wall')) return;

  const COUNT = 144;               /* works on the wall at most */
  /* the round in which disciplines take their turn: an even mix of the archive */
  const PLAN = ['book', 'official', 'image', 'logo', 'book', 'social', 'official', 'posters', 'image', 'general', 'events'];
  const SKIP = new Set(['certificate', 'invoices', 'business', 'flex', 'tickerlogo']);
  const GROW = 1.3;                /* the dock: up to 1 + 1.3 at the pointer */
  const BAND = 0.85;               /* the band: up to 1 + 0.85 under its middle */
  const BAND_REACH = 1.75;         /* the band's half width, in tile pitches */
  const SHARP = 400;               /* a picture drawn wider than this (screen pixels) takes its original */
  const SETTLE = 180;              /* ms the wall rests before one does */

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        const done = () => resolve(im.naturalWidth ? im : null);
        if (typeof im.decode === 'function') im.decode().then(done, done); else done();
      };
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  /* the wall's works: disciplines in turn, still images only, no extreme strips */
  function wallList(all, count) {
    const byTab = {};
    for (const w of all) {
      if (!w || w.type !== 'image' || SKIP.has(w.coll) || !w.w || !w.h) continue;
      const ar = w.w / w.h;
      if (ar < 0.55 || ar > 1.9) continue;
      (byTab[w.tab] = byTab[w.tab] || []).push(w);
    }
    const out = [], at = {};
    let more = true;
    while (out.length < count && more) {
      more = false;
      for (const tab of PLAN) {
        const pool = byTab[tab], i = at[tab] || 0;
        if (!pool || i >= pool.length) continue;
        out.push(pool[i]);
        at[tab] = i + 1;
        more = true;
        if (out.length >= count) break;
      }
    }
    return out;
  }

  /* The band's lens. Its stretch is 1 + grow (1 - t^2)^2 across its width (t = -1..1);
     this is the extra distance it adds up to t, so a point at t lands at
     t + grow * lensShift(t) (in reach units): what is under the glass grows, the columns
     beyond it make room by a constant, and nothing overlaps. */
  function lensShift(t) {
    const a = Math.abs(t);
    const g = a >= 1 ? 8 / 15 : a - (2 * a * a * a) / 3 + (a * a * a * a * a) / 5;
    return t < 0 ? -g : g;
  }

  S.define('wall', function wall(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('[data-scene-stage]');
    const view = stage && stage.querySelector('.sx-wall-view');
    const grid = view && view.querySelector('.sx-wall-grid');
    if (!stage || !view || !grid) return { render() { return false; } };
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const nameEl = stage.querySelector('.sx-wall-name');
    const nameNode = textOf(nameEl);
    const countNode = textOf(stage.querySelector('.sx-wall-n'));
    let sumAll = 0;
    /* Sorani and Arabic count in their own digits, like the words round the sum. */
    const own = (text) => (/^(ku|ar)$/.test(ctx && typeof ctx.lang === 'function' ? ctx.lang() : '')
      ? String(text).replace(/[0-9]/g, (n) => '٠١٢٣٤٥٦٧٨٩'[n]) : String(text));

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
      if (!m || m[prop] === undefined) return;
      delete m[prop];
      if (prop.charCodeAt(0) === 45) el.style.removeProperty(prop);
      else el.style[prop] = '';
    }

    /* tiles: { el, img, work, over (how much wider than its tile the picture is drawn: a
                cover's crop, a mock-up's margins), sharp (it has asked for its original),
                on (in the view), s (current scale), dx, dy, painted } in wall order */
    let tiles = [];
    let live = false;
    let liveClass = false;

    function cropClass(work) {
      return work.coll === 'book' ? 'is-book' : work.coll === 'logo' ? 'is-logo' : '';
    }
    function adopt() {
      if (!works || typeof works.all !== 'function') return;
      let list = wallList(works.all(), COUNT);
      /* the wall's covers are this card's own for the visit (works.deal) */
      if (typeof works.deal === 'function') list = works.deal(sheet, list);
      if (!list.length) return;
      /* the markup's tiles, by work */
      const have = new Map();
      Array.prototype.slice.call(grid.querySelectorAll('a.sx-wall-tile[data-work]')).forEach((a) => {
        const owner = typeof works.get === 'function' ? works.get(a.getAttribute('data-work')) : null;
        if (owner && !have.has(owner.key)) have.set(owner.key, a);
        else a.remove();
      });
      const made = [];
      list.forEach((work, i) => {
        const old = have.get(work.key);
        let child = old ? old.querySelector('img') : null;
        if (!child && typeof works.img === 'function') child = works.img(work, { decorative: true });
        if (!child) return;
        child.setAttribute('draggable', 'false');
        child.alt = '';
        child.setAttribute('aria-hidden', 'true');
        /* from its thumbnail: a 3x phone would otherwise fetch every original for a 65px square */
        if (child.srcset) {
          child.srcset = child.getAttribute('src') + ' 1x';
          child.removeAttribute('sizes');
        }
        const a = typeof works.anchor === 'function' ? works.anchor(work, list, i, child) : null;
        if (!a) return;
        a.className = 'sx-wall-tile paper-decor';
        const crop = cropClass(work);
        if (crop) a.classList.add(crop);
        a.setAttribute('data-work', work.key);
        a.setAttribute('tabindex', '-1');
        a.setAttribute('aria-hidden', 'true');
        a.setAttribute('draggable', 'false');
        if (old) {
          old.replaceWith(a);
          have.delete(work.key);
        }
        const over = crop === 'is-book' ? 1.073 : crop === 'is-logo' ? 1.173 : Math.max(1, work.w / work.h);
        made.push({ el: a, img: child, work, over, sharp: false, on: false, s: 1, dx: 0, dy: 0, painted: '' });
      });
      have.forEach((a) => a.remove());
      /* the wall in its order, every tile placed once */
      made.forEach((t) => grid.appendChild(t.el));
      tiles = made;
      live = tiles.length > 0;
      if (countNode && typeof works.counts === 'function') {
        sumAll = works.counts().all;
        if (sumAll > 0) countNode.data = own(sumAll);
      }
      if (view.offsetWidth) layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- geometry ---------- */
    let VW = 0, VH = 0;          /* the view, local css px */
    let rows = 1, T = 0, gap = 6;
    let pitch = 1, rowPitch = 1; /* from one column to the next, from one row to the next */
    let first = 0;               /* tiles before this one are left off this layout */
    let shown = 0;               /* tiles on the wall in this layout */
    let cols = 0, wallW = 0, range = 0;
    let grow = BAND, lead = 0;   /* the band's strength; how much further the pan goes for it */
    let rtl = false, phone = false;
    let zoom = 1, viewRect = null, viewScroll = 0;
    let cardH = 0;
    function cacheRect() {
      viewRect = view.getBoundingClientRect();
      viewScroll = window.scrollY;
      zoom = VW && viewRect.width ? viewRect.width / VW : 1;
    }
    /* The band pushes what stands beyond it outwards. On a screen wide enough for the wall's
       last column to stand clear of it (a tablet, a large phone on its side) that left a
       strip of the column at the view's edge: there the pan goes further by as much, and both
       ends of the wall stand whole. A strip at the other edge is taken in by a slightly
       stronger band. */
    function clearEnds() {
      const side = VW * 0.3;     /* from the band's middle to that edge, at both ends of the pan */
      const reach = BAND_REACH * pitch;
      const push = (d) => grow * reach * lensShift(d / reach);
      const clear = side > T && T - push(side - T) < T / 3;
      for (let pass = 0; pass < 3; pass++) {
        let d = side;
        for (let i = 0; clear && i < 12; i++) d = side - push(d);
        lead = side - d;
        const strip = (VW - lead - push(VW)) % pitch;
        if (strip < 0.5 || strip > T / 4) break;
        grow *= 1 + (strip + gap + 1) / (lead + push(VW));
      }
    }
    /* rows from the view's height, columns from the scene's length: the pan moves at about
       the speed of the scroll. Only full columns: a last column cut short left a hole at the
       wall's end. Where the works are too few to cover a very wide view, fewer rows of
       larger tiles do. */
    function layout() {
      VW = view.offsetWidth;
      VH = view.offsetHeight;
      if (!VW || !VH || !tiles.length) return;
      gap = phone ? 5 : 6;
      const target = phone ? 74 : 94;
      const travel = 0.85 * 1.2 * (cardH || VH * 1.6);
      rows = clamp(Math.round((VH + gap) / target), 3, 10);
      for (;;) {
        T = Math.max(24, (VH - (rows - 1) * gap) / rows);
        pitch = rowPitch = T + gap;
        const want = Math.max(Math.ceil((VW + gap) / pitch) + 1, Math.ceil((VW + travel) / pitch));
        cols = Math.max(1, Math.min(want, Math.floor(tiles.length / rows)));
        wallW = cols * T + (cols - 1) * gap;
        if (wallW >= VW || rows === 1) break;
        rows -= 1;
      }
      /* a strip of one more column at the view's edge reads as a mistake: the columns stand up
         to 2.5px further apart until it is gone */
      grow = BAND;
      lead = 0;
      if (ctx && ctx.fine) {
        const seen = Math.floor((VW + gap) / pitch), strip = VW - seen * pitch;
        const spread = strip > 0 && seen > 1 ? (strip + gap) / (seen - 1) : 0;
        if (spread <= 2.5) {
          pitch += spread;
          wallW += (cols - 1) * spread;
        }
      } else {
        clearEnds();
      }
      shown = Math.min(tiles.length, cols * rows);
      first = tiles.length - shown;
      range = Math.max(0, wallW - VW);
      put(grid, '--sx-wall-rows', String(rows));
      put(grid, '--sx-wall-t', T.toFixed(2) + 'px');
      put(grid, '--sx-wall-gap', gap + 'px ' + (pitch - T).toFixed(2) + 'px');
      tiles.forEach((t, i) => {
        const on = i >= first;
        t.el.classList.toggle('is-off', !on);
        if (!on) {
          t.on = false;
          t.s = 1;
          t.dx = t.dy = 0;
        }
      });
      cacheRect();
    }
    function measure(geom) {
      rtl = !!(geom && geom.rtl);
      phone = !!(geom && geom.phone);
      cardH = (geom && geom.cardH) || 0;
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* once the wall rests: a tile in view whose picture is drawn wider than its thumbnail
       holds (under the glass, or on a large screen) takes the original, decoded first so
       nothing blinks */
    let settle = 0;
    function sharpen() {
      if (!liveClass || !works || typeof works.full !== 'function') return;
      const px = T * zoom * (window.devicePixelRatio || 1);
      for (let i = first; i < tiles.length; i++) {
        const t = tiles[i];
        if (t.sharp || !t.on || px * t.over * t.s <= SHARP) continue;
        t.sharp = true;
        loadImage(works.full(t.work)).then((im) => {
          if (!im) return;
          t.img.removeAttribute('srcset');
          t.img.decoding = 'sync';
          t.img.src = im.src;
        });
      }
    }

    /* ---------- the pointer (fine pointer only) ----------
       The hand is placed in the view's own px here, in the event (the view's rect is read
       again only when the page has scrolled since); render reads no layout. */
    let hand = null;             /* { x, y } in view css px, or null */
    function onEnter(event) {
      if (event.pointerType === 'touch') return;
      cacheRect();
    }
    function onMove(event) {
      if (event.pointerType === 'touch' || !(ctx && ctx.fine) || !VW) return;
      if (!viewRect || window.scrollY !== viewScroll) cacheRect();
      hand = { x: (event.clientX - viewRect.left) / zoom, y: (event.clientY - viewRect.top) / zoom };
      if (ctx && ctx.wake) ctx.wake();
    }
    function onLeave() {
      hand = null;
      if (ctx && ctx.wake) ctx.wake();
    }
    view.addEventListener('pointerenter', onEnter, { passive: true });
    view.addEventListener('pointermove', onMove, { passive: true });
    view.addEventListener('pointerleave', onLeave, { passive: true });

    /* ---------- render ---------- */
    let nameShown = '';
    let nameWork = null;
    let tapped = null;      /* the tile last heard: under the pointer or in the band, else the column passing */
    function setName(work) {
      if (work === nameWork) return;
      nameWork = work;
      const label = work && works && typeof works.title === 'function' ? works.title(work, nameNode && nameNode.parentElement) : '';
      if (nameNode && label !== nameShown) {
        nameNode.data = label;
        nameShown = label;
      }
    }

    function render(state) {
      const s = state || {};
      if (!live || !shown || !VW) return false;
      if (!liveClass) {
        stage.classList.add('is-live');
        liveClass = true;
      }
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const fine = !!(ctx && ctx.fine);
      const reduced = !!(ctx && typeof ctx.reduced === 'function' && ctx.reduced());
      const at = hand && s.active && fine ? hand : null;

      /* the pan: the wall's start at the view's start at p = 0, its end at its end at p = 1 */
      const pan = (rtl ? 1 : -1) * (range * ps + lead * (2 * ps - 1));
      put(grid, 'transform', 'translate3d(' + pan.toFixed(2) + 'px,0,0)');
      const x0 = rtl ? VW - wallW : 0;       /* the wall's left edge in the view, before the pan */
      const y0 = (VH - (rows * T + (rows - 1) * gap)) / 2;

      /* the focus: the pointer on a fine pointer, else the band travelling with p */
      const band = !fine;
      const bx = VW * (rtl ? 0.7 - 0.4 * ps : 0.3 + 0.4 * ps);
      const reach = band ? BAND_REACH * pitch : Math.max(150, VW * 0.17);
      const dt = Math.min(64, Math.max(1, Number(s.dt) || 16.7));
      /* the dock eases (and lets go at once when the card is not on screen) */
      const k = reduced || !s.active ? 1 : 1 - Math.exp(-dt / 62);
      let moving = false;
      let nearest = null, nearestD = Infinity;

      for (let i = first; i < tiles.length; i++) {
        const t = tiles[i];
        const j = i - first;
        const col = Math.floor(j / rows), row = j % rows;
        const cxw = rtl ? wallW - (col * pitch + T / 2) : col * pitch + T / 2;
        const X = x0 + cxw + pan;
        const Y = y0 + row * rowPitch + T / 2;
        t.on = X > -T && X < VW + T;
        let gs = 1, gdx = 0, gdy = 0;
        if (band) {
          /* both edges of the column go through the lens, so tiles and gaps grow together */
          const d = X - bx;
          const l = d - T / 2, r = d + T / 2;
          const l2 = l + grow * reach * lensShift(l / reach);
          const r2 = r + grow * reach * lensShift(r / reach);
          gs = (r2 - l2) / T;
          gdx = (l2 + r2) / 2 - d;
          gdy = (Y - VH / 2) * (gs - 1);
          if (Math.abs(d) < pitch / 2 && Math.abs(Y - VH / 2) < rowPitch / 2 + 1) {
            const dd = Math.abs(d) + Math.abs(Y - VH / 2);
            if (dd < nearestD) { nearestD = dd; nearest = t; }
          }
        } else if (at) {
          const d = Math.hypot(at.x - X, at.y - Y);
          const f = clamp(1 - d / reach, 0, 1);
          gs = 1 + GROW * f * f * (3 - 2 * f);
          if (d < nearestD && d < pitch * 0.75) { nearestD = d; nearest = t; }
        }
        if (band) {
          /* the band follows p exactly: no spring */
          t.s = gs;
          t.dx = gdx;
          t.dy = gdy;
        } else {
          t.s += (gs - t.s) * k;
          t.dx += (gdx - t.dx) * k;
          t.dy += (gdy - t.dy) * k;
          if (Math.abs(gs - t.s) < 0.002 && Math.abs(gdx - t.dx) < 0.05 && Math.abs(gdy - t.dy) < 0.05) {
            t.s = gs;
            t.dx = gdx;
            t.dy = gdy;
          } else {
            moving = true;
          }
        }
        const value = t.s === 1 && !t.dx && !t.dy ? 'none'
          : 'translate3d(' + t.dx.toFixed(2) + 'px,' + t.dy.toFixed(2) + 'px,0) scale(' + t.s.toFixed(4) + ')';
        if (value !== t.painted) {
          t.painted = value;
          put(t.el, 'transform', value);
          put(t.el, 'zIndex', t.s > 1.001 ? String(1 + Math.round((t.s - 1) * 24)) : '');
        }
      }
      setName(nearest ? nearest.work : null);
      const tap = band || at ? nearest : Math.round(pan / pitch);
      if (tap !== tapped) {
        tapped = tap;
        if (tap !== null) ctx.cue?.('tile', { gap: 0.1, gain: 0.7 });
      }
      if (s.active && !moving) {
        clearTimeout(settle);
        settle = setTimeout(sharpen, SETTLE);
      }
      return moving && !!s.active;
    }

    function reset() {
      clearTimeout(settle);
      tiles.forEach((t) => {
        drop(t.el, 'transform');
        drop(t.el, 'zIndex');
        t.el.classList.remove('is-off');
        t.s = 1;
        t.dx = t.dy = 0;
        t.painted = '';
      });
      drop(grid, 'transform');
      drop(grid, '--sx-wall-rows');
      drop(grid, '--sx-wall-t');
      drop(grid, '--sx-wall-gap');
      stage.classList.remove('is-live');
      liveClass = false;
      hand = null;
      setName(null);
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => {
        if (countNode && sumAll > 0) countNode.data = own(sumAll);
        const w = nameWork;
        nameWork = null;
        nameShown = '';
        setName(w);
      });
    }

    if (works && typeof works.ready === 'function') {
      works.ready().then(adopt, () => {});
    }

    return {
      measure,
      render,
      reset,
      destroy() {
        if (typeof unLanguage === 'function') unLanguage();
        view.removeEventListener('pointerenter', onEnter);
        view.removeEventListener('pointermove', onMove);
        view.removeEventListener('pointerleave', onLeave);
        reset();
      }
    };
  });
})();
