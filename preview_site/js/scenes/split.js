/* Scene: split (S, the split scroll) — posters, book covers and social media (#split).
   Two columns of real works run in opposite directions: the first rises, the second
   falls. The second is stacked the other way round, so the same discipline meets the
   centre line in both columns at once, and the centre names it (posters -> book covers
   -> social media), the name turning over on a hairline. Works are at full size on the
   centre line and settle back a little towards the edges. p 0 -> 1 (1.75 card heights);
   one column on a narrow phone, the name beside it.

   The works are the card's own links (a.sx-split-tile[data-work="coll/index"]): a plain
   click opens them in the lightbox, a modified click their work page. The three names
   are the disciplines' own links (in the room they open that filter). */
(function sceneSplit() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('split')) return;

  const ONE_BELOW = 560;  /* stage width (px) under which an upright window shows one column */
  const PAD = 0.22;       /* the empty run before the first and after the last work */
  const PAD_WIDE = 0.12;  /* the same in a wide window: its little height is for the works */
  const NAME_MIN = 21;    /* px as the eye sees them: a name on one line is never smaller */
  const SETTLE = 0.07;    /* how much smaller a work is at the edge than on the line */
  const HAIR = 0.045;     /* of the stage's height: half of the fade at its two edges */

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function parseRef(value) {
    const m = /^([a-z]+)\/(\d+)$/.exec(String(value || '').trim());
    return m ? { coll: m[1], index: Number(m[2]) } : null;
  }

  S.define('split', function split(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    if (!stage) return { render() { return false; } };
    const colA = stage.querySelector('.sx-split-col--a');
    const colB = stage.querySelector('.sx-split-col--b');
    const reels = [colA && colA.querySelector('.sx-split-reel'), colB && colB.querySelector('.sx-split-reel')];
    if (!reels[0] || !reels[1]) return { render() { return false; } };
    const groups = reels.map((reel) => Array.prototype.slice.call(reel.querySelectorAll('.sx-split-grp')));
    const rolls = Array.prototype.slice.call(stage.querySelectorAll('.sx-split-roll'));
    const nameWin = stage.querySelector('.sx-split-win--w');
    const nameRoll = stage.querySelector('.sx-split-win--w .sx-split-roll');
    const names = nameRoll ? Array.prototype.slice.call(nameRoll.children) : [];
    const lineWin = stage.querySelector('.sx-split-win--k');
    const lineItems = lineWin ? Array.prototype.slice.call(lineWin.querySelectorAll('.sx-split-roll > *')) : [];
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

    /* tiles: { el, side, y, h } — y is the tile's centre in its reel, h half its height */
    let tiles = [];
    /* link -> { img, work }: the picture gets its sharper original once its width is known.
       The card draws everything at its own scale (fit): on a large monitor a work is half as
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
      tiles = [];
      reels.forEach((reel, side) => {
        reel.querySelectorAll('.sx-split-tile').forEach((el) => tiles.push({ el, side, y: 0, h: 0 }));
      });
    }

    /* ---------- the works: adopted once the catalogue is in ---------- */
    function adopt() {
      const filled = works && typeof works.counts === 'function' && (works.counts().all | 0) > 0
        && typeof works.pick === 'function' && typeof works.anchor === 'function';
      if (filled) {
        const links = Array.prototype.slice.call(stage.querySelectorAll('a.sx-split-tile[data-work]'));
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
      stage.classList.add('is-live');
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* A Sorani line never begins with the lone «و»: it stays with the word before it. The
       language switch writes the plain sentence again, and the deck measures after it. */
    function bindAnd(el) {
      for (let c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 && c.data.indexOf(' و ') >= 0) c.data = c.data.replace(/ و /g, '\u00a0و ');
      }
    }

    /* ---------- geometry (stage px); each discipline gets the same height in both columns,
       so the two hand-overs line up to the pixel ---------- */
    let H = 0, T = 0, b1 = 0, b2 = 0, w = 0, one = false, two = false, wide = false;
    let past = [0, 0];
    /* works are at full size on the centre line and settle back towards the edges */
    const settle = (away) => {
      const d = Math.min(1, Math.abs(away) / (H * 0.62));
      return 1 - SETTLE * d * d;
    };
    /* The whole name is always shown. Where the longest of the three (they change with the
       language) is wider than its place, all three get smaller together; where one line would
       make them small print, the accent turns onto a second line. */
    const room = () => names.reduce((k, el) => (el.scrollWidth > el.clientWidth + 1
      ? Math.min(k, el.clientWidth / el.scrollWidth) : k), 1);
    function fitNames() {
      drop(stage, '--sx-name-k');
      stage.classList.remove('is-two');
      two = false;
      if (!nameWin || !names.length) return;
      let k = room();
      if (k < 1 && !one && parseFloat(getComputedStyle(nameWin).fontSize) * fit * k < NAME_MIN) {
        stage.classList.add('is-two');
        const k2 = room();
        two = k2 > k;
        if (two) k = k2;
        else stage.classList.remove('is-two');
      }
      if (k < 1) put(stage, '--sx-name-k', (k * 0.985).toFixed(3));
    }
    function layout() {
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) { H = 0; return; }
      one = !wide && width < ONE_BELOW;
      stage.classList.toggle('is-one', one);
      fitNames();
      H = height;
      const pad = Math.round(H * (wide ? PAD_WIDE : PAD));
      reels.forEach((reel) => put(reel, 'padding-block', pad + 'px'));
      groups.forEach((list) => list.forEach((g) => drop(g, 'height')));
      const count = groups[0].length;
      const G = [];
      for (let k = 0; k < count; k++) {
        const a = groups[0][k] ? groups[0][k].offsetHeight : 0;
        /* the second column runs the other way: its group k is counted from the end */
        const b = !one && groups[1][count - 1 - k] ? groups[1][count - 1 - k].offsetHeight : 0;
        G[k] = Math.max(a, b);
      }
      for (let k = 0; k < count; k++) {
        if (groups[0][k]) put(groups[0][k], 'height', G[k] + 'px');
        if (!one && groups[1][count - 1 - k]) put(groups[1][count - 1 - k], 'height', G[k] + 'px');
      }
      T = Math.max(0, reels[0].offsetHeight - H);
      b1 = pad + (G[0] || 0);
      b2 = b1 + (G[1] || 0);
      /* the labels roll over this much scroll on either side of a hand-over; on a phone the
         names stand on two lines, and a long roll left two names cut through their middle in
         the window for ~200 px of scroll (the Design Room study, 2026-12-01) */
      w = one || two ? Math.min(H * 0.09, 84) : Math.min(H * 0.16, 150);
      const widths = tiles.map((t) => {
        t.h = t.el.offsetHeight / 2;
        t.y = t.el.offsetTop + t.h;
        /* a cropped book draws its file a little wider than the tile */
        const img = t.el.querySelector('img');
        return img ? img.offsetWidth : t.el.offsetWidth;
      });
      /* A work cut by the edge belongs to the scene; at rest the last hair of one, half faded,
         is a smudge on the paper. That column comes to rest the little bit further that hides it. */
      past = [0, 0];
      tiles.forEach((t) => {
        if (one && t.side) return;
        const at = t.side ? t.y : t.y - T, half = t.h * settle(at - H / 2);
        const seen = t.side ? H - (at - half) : at + half;
        if (seen > 0 && seen < H * HAIR) past[t.side] = seen;
      });
      if (lineWin) {
        drop(lineWin, '--sx-kh');
        let kh = 0;
        lineItems.forEach(bindAnd);
        lineItems.forEach((el) => { kh = Math.max(kh, el.offsetHeight); });
        if (kh) put(lineWin, '--sx-kh', Math.ceil(kh) + 'px');
      }
      tiles.forEach((t, i) => sharpen(t.el, widths[i]));
      painted = -1;
    }
    function measure(geom) {
      if (geom) {
        wide = !!geom.wide;
        if (geom.fit > 0) fit = geom.fit;
      }
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    let painted = -1, shown = -1;
    function render(state) {
      const s = state || {};
      if (!H) return false;
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      if (p === painted) return false;
      painted = p;
      const yl = -p * (T + past[0]), yr = p * past[1] - (1 - p) * T;
      put(reels[0], 'transform', 'translate3d(0,' + yl.toFixed(1) + 'px,0)');
      if (!one) put(reels[1], 'transform', 'translate3d(0,' + yr.toFixed(1) + 'px,0)');
      /* c: the point of the first column that sits on the centre line right now */
      const c = H / 2 + p * T;
      let f1 = 0;
      rolls.forEach((roll, i) => {
        const lag = (i - 1) * w * 0.4;
        const f = smooth(b1 - w + lag, b1 + w + lag, c) + smooth(b2 - w + lag, b2 + w + lag, c);
        if (roll === nameRoll) f1 = f;
        put(roll, 'transform', 'translate3d(0,' + (-f * 100 / 3).toFixed(3) + '%,0)');
      });
      const at = clamp(Math.round(f1), 0, Math.max(0, names.length - 1));
      if (at !== shown) {
        names.forEach((el, i) => el.classList.toggle('is-on', i === at));
        shown = at;
        ctx.cue?.('flap', { gap: 0.1 });
      }
      tiles.forEach((t) => {
        if (one && t.side) return;
        put(t.el, 'transform', 'scale(' + settle((t.side ? yr : yl) + t.y - H / 2).toFixed(3) + ')');
      });
      return false;
    }

    function reset() {
      reels.forEach((reel) => drop(reel, 'transform'));
      rolls.forEach((roll) => drop(roll, 'transform'));
      tiles.forEach((t) => drop(t.el, 'transform'));
      names.forEach((el) => el.classList.remove('is-on'));
      painted = -1;
      shown = -1;
    }

    /* keyboard focus lands where the work or the name is on the centre line */
    function focusProgress(el) {
      if (!H || !T) return 1;
      const tile = tiles.find((t) => t.el === el || t.el.contains(el));
      if (tile) {
        const u = (tile.y - H / 2) / T;
        return clamp(tile.side ? 1 - u : u, 0, 1);
      }
      const i = names.findIndex((n) => n === el || n.contains(el));
      if (i === 0) return 0;
      if (i === 1) return clamp(((b1 + b2) / 2 - H / 2) / T, 0, 1);
      return 1;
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
