/* Scene: zoom (Z, the infinite zoom) — the Design Room's gateway (#gateway).
   Ten real works from eight disciplines, each one sitting small in the centre of the
   one before; the last holds the first again. p 0 -> 1 (2.5 card heights): the zoom
   flies into the centre of the work at rest until the next one fills the frame, with a
   short rest on every work. The work being left stays vivid while it grows, then
   dissolves into the paper just before the landing; the head steps back while the
   picture moves and returns when it rests. A quiet counter reads the work's number, its
   discipline and the depth.

   The works are the card's own links (a.sx-zoom-link[data-work="coll/index"]): the
   canvas draws them, the links stay where the work at rest is, and only the current one
   takes the pointer (a plain click opens the lightbox, a modified click the work page).
   Every link is focusable; keyboard focus lands on that work at rest.
   data-crop="x y w h W H" on a link names the part of its W x H file that is the work
   itself (book and logo files carry a mock-up margin and its shadow). */
(function sceneZoom() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('zoom')) return;

  const RATIO = 5.6;    /* each work is 1/5.6 of its own size inside the one before */
  const UPSCALE = 1.16; /* a work at rest is never drawn larger than 1.16 x its own file */
  const DWELL = 0.4;    /* share of each step where the zoom rests on a work (.26 rested less than one wheel notch) */
  const DEPTH = 5;      /* works drawn at once; the next ones are smaller than a pixel */
  const HEAD_DIP = 0.9; /* how far the head steps back while the picture moves */
  const LABELS = {
    logo: 'Logo', official: 'Official', book: 'Book', posters: 'Posters', social: 'Social',
    events: 'Events', stationery: 'Stationery', image: 'Image', video: 'Video', other: 'Other',
    certificate: 'Certificate', general: 'General'
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const tabKey = (tab) => (tab === 'general' ? 'tab.all' : 'tab.' + tab);

  function parseRef(value) {
    const m = /^([a-z]+)\/(\d+)$/.exec(String(value || '').trim());
    return m ? { coll: m[1], index: Number(m[2]) } : null;
  }
  function parseCrop(value) {
    const v = String(value || '').trim().split(/\s+/).map(Number);
    if (v.length === 6 && v.every(Number.isFinite) && v[4] > 0 && v[5] > 0 && v[2] > 0 && v[3] > 0) {
      return [v[0] / v[4], v[1] / v[5], v[2] / v[4], v[3] / v[5]];
    }
    return [0, 0, 1, 1];
  }
  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }
  /* Drawn into the canvas, a picture element was decoded again on the main thread at frame
     commits (444 ms of a desktop zoom, 915 ms on a throttled phone, the Design Room study of
     2026-12-01): a bitmap is decoded once, off the main thread, and stays decoded. Its longest
     side is capped (1600 px on a touch screen, 2400 on a computer) so ten of them stay light;
     a browser without bitmaps, or one that ignores the size asked for, keeps the picture. */
  const COARSE = (() => { try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
  const BITMAP_MAX = COARSE ? 1600 : 2400;
  function asBitmap(im) {
    if (typeof window.createImageBitmap !== 'function') return Promise.resolve(im);
    const w = im.naturalWidth, h = im.naturalHeight;
    const k = Math.min(1, BITMAP_MAX / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
    let made;
    try {
      made = k < 1
        ? window.createImageBitmap(im, { resizeWidth: tw, resizeHeight: th, resizeQuality: 'high' })
        : window.createImageBitmap(im);
    } catch (e) { return Promise.resolve(im); }
    return Promise.resolve(made).then((bmp) => {
      if (!bmp || !bmp.width || bmp.width > tw + 1 || bmp.height > th + 1) {
        try { if (bmp && bmp.close) bmp.close(); } catch (e) { /* nothing held */ }
        return im;
      }
      return bmp;
    }, () => im);
  }
  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        const done = () => {
          if (!im.naturalWidth) { resolve(null); return; }
          asBitmap(im).then(resolve, () => resolve(im));
        };
        if (typeof im.decode === 'function') im.decode().then(done, done); else done();
      };
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  S.define('zoom', function zoom(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const canvas = paper.querySelector('.sx-zoom-canvas');
    if (!stage || !canvas) return { render() { return false; } };
    const g = canvas.getContext('2d');
    if (!g) return { render() { return false; } };
    const head = paper.querySelector('.sx-head');
    const hud = stage.querySelector('.sx-zoom-hud');
    const countNode = textOf(hud && hud.querySelector('.sx-zoom-count b'));
    const ofNode = textOf(hud && hud.querySelector('.sx-zoom-of'));
    const kindEl = hud && hud.querySelector('.sx-zoom-kind');
    const kindNode = textOf(kindEl);
    const fill = hud && hud.querySelector('.sx-zoom-fill');
    const magNode = textOf(hud && hud.querySelector('.sx-zoom-mag'));
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const t = (key, fallback) => (ctx && typeof ctx.t === 'function' ? ctx.t(key, fallback) : fallback);
    /* thousands as the page's language groups them */
    const GROUP = { fr: '\u00a0', sv: '\u00a0', tr: '.', kmr: '.' };
    const grouped = (v) => v.toLocaleString('en-US').replace(/,/g, GROUP[ctx && typeof ctx.lang === 'function' ? ctx.lang() : 'en'] || ',');

    /* items: { el (the link), work, crop, thumb, full, w, h (the file's own size) } */
    let items = [];
    let n = 0;
    let live = false;
    let lit = false;  /* the canvas shows the works; the page's own pictures are out of sight */
    let wantFull = false;

    /* geometry, canvas CSS px; cached in measure */
    let W = 0, H = 0, px = 1, cx = 0, cy = 0, ox = 0, oy = 0;
    let rest = [];
    let depth = 0, shown = -1, painted = NaN, kindShown = '';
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

    /* ---------- the works: the card's own links, adopted once the catalogue is in ----------
       With the catalogue, each link becomes the catalogue's own work link (lightbox on a plain
       click) and a work the manifest no longer has leaves the chain. Without it (the manifest
       failed), the links stay plain links to their work pages and their pictures are drawn. */
    function adopt(withCatalogue) {
      const canPick = !!(withCatalogue && works && typeof works.pick === 'function');
      const links = Array.prototype.slice.call(stage.querySelectorAll('a.sx-zoom-link[data-work]'));
      const found = [];
      links.forEach((link) => {
        const ref = parseRef(link.getAttribute('data-work'));
        const picked = canPick && ref ? works.pick([ref]) : null;
        const work = (picked && picked[0]) || null;
        if (canPick && ref && !work) { link.remove(); return; }
        found.push({ el: link, ref, work, img: link.querySelector('img'), crop: parseCrop(link.getAttribute('data-crop')) });
      });
      const pool = found.map((f) => f.work).filter(Boolean);
      found.forEach((f) => {
        if (f.work && typeof works.anchor === 'function') {
          const child = f.img || document.createElement('span');
          const a = works.anchor(f.work, pool, pool.indexOf(f.work), child);
          if (a && a !== f.el) {
            f.el.classList.forEach((name) => a.classList.add(name));
            a.classList.add('paper-decor');
            a.setAttribute('data-work', f.el.getAttribute('data-work'));
            f.el.replaceWith(a);
            f.el = a;
          }
        }
        const size = f.work && typeof works.size === 'function' ? works.size(f.work) : null;
        f.w = (size && size.w) || (f.work && f.work.w) || (f.img && f.img.naturalWidth) || Number(f.img && f.img.getAttribute('width')) || 1;
        f.h = (size && size.h) || (f.work && f.work.h) || (f.img && f.img.naturalHeight) || Number(f.img && f.img.getAttribute('height')) || 1;
        f.thumb = null;
        f.full = null;
        const thumbSrc = f.work && typeof works.thumb === 'function' ? works.thumb(f.work) : (f.img && (f.img.currentSrc || f.img.src));
        loadImage(thumbSrc).then((im) => { if (im) { f.thumb = im; painted = NaN; if (ctx && ctx.wake) ctx.wake(); } });
      });
      items = found;
      n = items.length;
      relabel();
      live = true;
      if (ofNode) ofNode.data = ' / ' + pad2(n);
      layout();
      if (wantFull) loadFull();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* the sharper original, once the card comes near (the thumbnail stands in until then) */
    let fullAsked = false;
    function loadFull() {
      if (fullAsked || !live) return;
      fullAsked = true;
      items.forEach((f) => {
        if (!f.work || typeof works.full !== 'function' || f.work.type === 'video') return;
        loadImage(works.full(f.work)).then((im) => {
          if (!im) return;
          /* the thumbnail's bitmap is not drawn again once the original is in: let it go */
          if (f.thumb && f.thumb !== im && typeof f.thumb.close === 'function') {
            try { f.thumb.close(); } catch (e) { /* already gone */ }
            f.thumb = null;
          }
          f.full = im;
          painted = NaN;
          if (ctx && ctx.wake) ctx.wake();
        });
      });
    }

    function relabel() {
      items.forEach((f) => {
        if (f.work && f.img && typeof works.alt === 'function') {
          const alt = works.alt(f.work);
          if (alt && f.img.alt !== alt) f.img.alt = alt;
        }
      });
      kindShown = '';
    }

    /* ---------- geometry ---------- */
    let lastGeom = null;
    function layout() {
      if (!live || !n) return;
      const crect = canvas.getBoundingClientRect();
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch || !crect.width || !crect.height) { W = 0; return; }
      const dpr = Math.min(2, (lastGeom && lastGeom.dpr) || window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(crect.width * dpr)), bh = Math.max(1, Math.round(crect.height * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      W = cw; H = ch; px = bw / cw;
      const k = crect.width / cw;
      const srect = stage.getBoundingClientRect();
      const hrect = hud ? hud.getBoundingClientRect() : null;
      ox = (srect.left - crect.left) / k;
      oy = (srect.top - crect.top) / k;
      const sw = srect.width / k;
      /* in a wide window the height is short: the counter stands closer under the picture */
      const gap = lastGeom && lastGeom.wide ? clamp(H * 0.02, 6, 22) : clamp(H * 0.028, 12, 26);
      const bottom = hrect && hrect.height ? (hrect.top - crect.top) / k - gap : oy + srect.height / k;
      const ah = Math.max(120, bottom - oy), aw = Math.max(120, sw);
      cx = ox + aw / 2;
      cy = oy + ah / 2;
      rest = items.map((f) => {
        const cwOwn = f.crop[2] * f.w, chOwn = f.crop[3] * f.h, ar = cwOwn / chOwn || 1;
        const rh = Math.min(ah, aw / ar, chOwn * UPSCALE);
        return { w: rh * ar, h: rh };
      });
      /* each link stands where its work rests */
      items.forEach((f, i) => {
        const r = rest[i];
        put(f.el, '--zx', (cx - ox - r.w / 2).toFixed(2) + 'px');
        put(f.el, '--zy', (cy - oy - r.h / 2).toFixed(2) + 'px');
        put(f.el, '--zw', r.w.toFixed(2) + 'px');
        put(f.el, '--zh', r.h.toFixed(2) + 'px');
      });
      painted = NaN;
    }

    function measure(geom) {
      lastGeom = geom || null;
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* scroll to depth, with a short rest on every work */
    function depthAt(p) {
      if (n < 2) return 0;
      const u = clamp(p, 0, 1) * (n - 1);
      const k = Math.min(n - 2, Math.floor(u));
      return k + smooth01((u - k - DWELL / 2) / (1 - DWELL));
    }

    /* draw only the part of a (possibly large) picture that falls on the canvas */
    function blit(pic, crop, x, y, w, h) {
      const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
      if (x1 <= x0 || y1 <= y0) return;
      const nw = pic.naturalWidth || pic.width, nh = pic.naturalHeight || pic.height;
      const sx0 = crop[0] * nw, sy0 = crop[1] * nh, sw = crop[2] * nw, sh = crop[3] * nh;
      const kx = sw / w, ky = sh / h;
      g.drawImage(pic, sx0 + (x0 - x) * kx, sy0 + (y0 - y) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
    }

    /* depth d: 0 = the first work at rest, 1 = the second, ... Level k is drawn RATIO^(d-k)
       times its rest size about the same centre; the one being left keeps its colour while
       it grows, then dissolves into the paper just before the landing */
    function draw(d) {
      g.setTransform(px, 0, 0, px, 0, 0);
      g.clearRect(0, 0, W, H);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      const first = Math.floor(d);
      for (let k = first; k < first + DEPTH; k++) {
        const u = d - k;
        const veil = smooth01((u - 0.52) / 0.4);
        if (veil > 0.998) continue;
        const i = ((k % n) + n) % n, r = rest[i], s = Math.pow(RATIO, u);
        const w = r.w * s, h = r.h * s;
        if (h < 1.2) break;
        const x = cx - w / 2, y = cy - h / 2;
        if (x > W || y > H || x + w < 0 || y + h < 0) continue;
        const f = items[i];
        const pic = f.full || f.thumb;
        if (!pic) continue;
        g.globalAlpha = 1 - veil;
        blit(pic, f.crop, x, y, w, h);
      }
      g.globalAlpha = 1;
    }

    function render(state) {
      const s = state || {};
      if (!live || !n || !W) return false;
      if (!lit) { stage.classList.add('is-live'); lit = true; }
      if (!fullAsked && (s.active || (Number(s.enter) || 0) > 0)) { wantFull = true; loadFull(); }
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      depth = depthAt(ps);
      if (depth !== painted) { draw(depth); painted = depth; }

      /* the work at rest (or nearest to it) is the one that takes the pointer */
      const current = clamp(Math.round(depth), 0, n - 1);
      if (current !== shown) {
        ctx.cue?.('zoom', { gap: 0.25 });
        if (shown >= 0 && items[shown]) {
          items[shown].el.classList.remove('is-current');
          drop(items[shown].el, 'transform');
        }
        items[current].el.classList.add('is-current');
        if (countNode) countNode.data = pad2(current + 1);
        shown = current;
        kindShown = '';
      }
      put(items[current].el, 'transform', 'scale(' + Math.pow(RATIO, depth - current).toFixed(4) + ')');
      const f = items[current];
      const tab = (f.work && f.work.tab) || (f.ref && LABELS[f.ref.coll] ? f.ref.coll : '');
      const label = !tab ? '' : works && typeof works.label === 'function' ? works.label(tab) : t(tabKey(tab), LABELS[tab] || '');
      if (kindNode && label !== kindShown) { kindNode.data = label; kindShown = label; }

      const frac = depth - Math.floor(depth);
      put(head, 'opacity', (1 - HEAD_DIP * Math.sin(Math.PI * frac)).toFixed(3));
      put(fill, 'transform', 'scaleX(' + (n > 1 ? depth / (n - 1) : 1).toFixed(4) + ')');
      if (magNode) {
        const z = Math.pow(RATIO, depth);
        const txt = '×' + (z < 10 ? z.toFixed(1) : grouped(Math.round(z)));
        if (magNode.data !== txt) magNode.data = txt;
      }
      return false;
    }

    function reset() {
      items.forEach((f) => { f.el.classList.remove('is-current'); drop(f.el, 'transform'); });
      drop(head, 'opacity');
      drop(fill, 'transform');
      /* a card whose content no longer fits its window reads like any paper, at rest: the last
         work stands there as a picture of the page. With the canvas empty and the pictures still
         kept out of sight for it, the card had none. */
      if (lit) {
        stage.classList.remove('is-live');
        lit = false;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        if (countNode) countNode.data = pad2(n);
        if (magNode) magNode.data = '×' + grouped(Math.round(Math.pow(RATIO, n - 1)));
      }
      shown = -1;
      painted = NaN;
      kindShown = '';
    }

    function focusProgress(el) {
      const i = items.findIndex((f) => f.el === el || (f.el && f.el.contains && f.el.contains(el)));
      if (i < 0 || n < 2) return 1;
      return i / (n - 1);
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { relabel(); if (ctx.wake) ctx.wake(); });
    }

    /* the label of the work at rest is written here from now on */
    if (kindEl) kindEl.removeAttribute('data-i18n');
    /* ready() never rejects: an empty catalogue means every source failed */
    const filled = () => !!(works && typeof works.counts === 'function' && (works.counts().all | 0) > 0);
    if (works && typeof works.ready === 'function') {
      works.ready().then(() => adopt(filled()), () => adopt(false));
    } else {
      adopt(false);
    }

    return {
      measure,
      render,
      reset,
      focusProgress,
      focusExact: true,
      destroy() {
        if (typeof unLanguage === 'function') unLanguage();
        reset();
      }
    };
  });
})();
