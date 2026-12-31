/* Scene: books-strip (G, the momentum strip) — book covers on one shelf (#books).
   A horizontal strip of real book covers runs across the card with the scroll (ps, the
   engine's smoothed progress) and leans into the scroll's speed (v); the lean springs
   back as soon as the scroll rests. Behind it the outlined words move the other way, a
   third as fast. p 0 -> 1 (1.2 card heights) carries the strip from its first cover to
   its last. Mirrored under RTL: the shelf starts at the right and runs to the left.

   The covers are the card's own links (a.sx-books-cover[data-work="coll/index"]): a
   plain click opens them in the lightbox, a modified click the work page. */
(function sceneBooksStrip() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('books-strip')) return;

  const LEAN = 0.08;     /* degrees of lean per px of scroll per frame: a breath, not a shear */
  const LEAN_MAX = 3.5;  /* never more than this */
  const GHOST = 0.35;    /* the outlined words move this share of the strip's travel, the other way */
  const HAIR = 0.08;     /* less than this share of a cut cover is no cover, only a line */

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (k, dt) => 1 - Math.pow(1 - k, dt * 60);

  function parseRef(value) {
    const m = /^([a-z]+)\/(\d+)$/.exec(String(value || '').trim());
    return m ? { coll: m[1], index: Number(m[2]) } : null;
  }

  S.define('books-strip', function booksStrip(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const track = stage && stage.querySelector('.sx-books-track');
    if (!stage || !track) return { render() { return false; } };
    const ghost = stage.querySelector('.sx-books-ghost');
    const works = (ctx && ctx.works) || window.__bqWorks || null;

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

    /* covers: { el, cx, w } — cx is the cover's centre from the track's left edge, w its width */
    let covers = [];
    /* link -> { img, work }: the picture gets its sharper original once its width is known.
       The card draws everything at its own scale (fit): on a large monitor a cover is half as
       wide again as its css width, and the thumbnail was stretched over it. */
    const pictures = new WeakMap();
    let fit = 1;
    function sharpen(el, cssWidth) {
      const pic = pictures.get(el);
      if (!pic || !works || typeof works.full !== 'function' || typeof works.thumb !== 'function') return;
      const { img, work } = pic;
      if (work.type !== 'image' || !(work.w > 320) || !(cssWidth > 0)) return;
      const sizes = Math.ceil(cssWidth * fit) + 'px';
      if (img.getAttribute('sizes') !== sizes) img.setAttribute('sizes', sizes);
      if (!img.getAttribute('srcset')) img.setAttribute('srcset', works.thumb(work) + ' 320w, ' + works.full(work) + ' ' + work.w + 'w');
    }
    function collect() {
      covers = Array.prototype.slice.call(track.querySelectorAll('.sx-books-cover')).map((el) => ({ el, cx: 0, w: 0 }));
    }

    function adopt() {
      const filled = works && typeof works.counts === 'function' && (works.counts().all | 0) > 0
        && typeof works.pick === 'function' && typeof works.anchor === 'function';
      if (filled) {
        const links = Array.prototype.slice.call(track.querySelectorAll('a.sx-books-cover[data-work]'));
        const found = [];
        links.forEach((link) => {
          const ref = parseRef(link.getAttribute('data-work'));
          const work = ref ? works.pick([ref])[0] : null;
          if (!work) { link.remove(); return; }
          found.push({ link, work });
        });
        const pool = found.map((f) => f.work);
        found.forEach((f, i) => {
          const img = f.link.querySelector('img');
          const a = works.anchor(f.work, pool, i, img || document.createElement('span'));
          if (!a || a === f.link) return;
          f.link.classList.forEach((name) => a.classList.add(name));
          a.classList.add('paper-decor');
          if (img) {
            /* the catalogue keeps its alt in the current language from now on */
            img.setAttribute('data-work', f.work.key || f.link.getAttribute('data-work'));
            if (typeof works.alt === 'function') img.alt = works.alt(f.work);
            pictures.set(a, { img, work: f.work });
          }
          f.link.replaceWith(a);
        });
      }
      collect();
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- geometry (stage px) ---------- */
    let SW = 0, TW = 0, T = 0, rtl = false, run = 0, past = 0;
    let cardH = 0;
    function layout() {
      const sw = stage.clientWidth;
      if (!sw) { SW = 0; return; }
      SW = sw;
      TW = track.offsetWidth;
      T = Math.max(0, TW - SW);
      rtl = !!(ctx && typeof ctx.rtl === 'function' ? ctx.rtl() : document.documentElement.dir === 'rtl');
      const widths = covers.map((c) => {
        c.w = c.el.offsetWidth;
        c.cx = c.el.offsetLeft + c.w / 2;
        const img = c.el.querySelector('img');
        return img ? img.offsetWidth : c.w;
      });
      /* At rest the last hair of a cut cover is only a line beside the next one: the shelf goes
         on the little bit that takes it out (split.js does the same with its columns). */
      past = 0;
      covers.forEach((c) => {
        const seen = rtl ? SW - (c.cx - c.w / 2) : c.cx + c.w / 2 - T;
        if (seen > 0 && seen < c.w * HAIR) past = seen;
      });
      /* px of page scroll per unit of p: the lean reads the strip's speed in px per frame */
      const info = typeof S.info === 'function' ? S.info(sheet) : null;
      run = info && info.length > 10 ? info.length : (cardH || 800) * 1.2;
      covers.forEach((c, i) => sharpen(c.el, widths[i]));
      painted = NaN;
    }
    function measure(geom) {
      if (geom && geom.cardH) cardH = geom.cardH;
      if (geom && geom.fit > 0) fit = geom.fit;
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    let painted = NaN, lean = 0;
    function render(state) {
      const s = state || {};
      if (!SW) return false;
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const dt = clamp((Number(s.dt) || 16.7) / 1000, 0.001, 0.05);
      const active = s.active !== false;
      /* the strip's speed in px per 60 Hz frame leans it, against its motion */
      const speed = active ? (Number(s.v) || 0) * run / 60 : 0;
      const target = clamp(-speed * LEAN, -LEAN_MAX, LEAN_MAX) * (rtl ? -1 : 1);
      lean += (target - lean) * ease(0.18, dt);
      if (Math.abs(target - lean) < 0.02) lean = target;
      const x = (rtl ? 1 : -1) * ps * (T + past);
      const key = x.toFixed(1) + '|' + lean.toFixed(2);
      if (key !== painted) {
        put(track, 'transform', 'translate3d(' + x.toFixed(1) + 'px,0,0) skewX(' + lean.toFixed(2) + 'deg)');
        put(ghost, 'transform', 'translate3d(' + (-x * GHOST).toFixed(1) + 'px,0,0)');
        painted = key;
      }
      return active && (lean !== target || Math.abs(lean) > 0.02);
    }

    function reset() {
      drop(track, 'transform');
      drop(ghost, 'transform');
      lean = 0;
      painted = NaN;
    }

    /* keyboard focus lands where that cover stands in the middle of the card */
    function focusProgress(el) {
      if (!T) return 1;
      const c = covers.find((cover) => cover.el === el || cover.el.contains(el));
      if (!c) return 1;
      const u = rtl ? (TW - c.cx - SW / 2) / T : (c.cx - SW / 2) / T;
      return clamp(u, 0, 1);
    }

    collect();
    if (works && typeof works.ready === 'function') works.ready().then(adopt, adopt);
    else adopt();

    return {
      measure,
      render,
      reset,
      focusProgress,
      focusExact: true,
      destroy() { reset(); }
    };
  });
})();
