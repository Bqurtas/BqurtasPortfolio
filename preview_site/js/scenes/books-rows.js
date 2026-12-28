/* Scene: books-rows (G, the momentum strip, doubled) — two rows of book covers (#shelves, home).
   Two shelves of real book covers fill the card from edge to edge and run in opposite
   directions with the scroll (ps, the engine's smoothed progress): the first from its first
   cover toward the start side, the second from its first cover (it stands at the end side:
   that row's track is laid out reversed, so its links come in the order the scroll reveals
   them, and Tab walks both rows forward with the scroll) toward the end side. Both lean
   (skewX) into the scroll's speed (v), each against its own motion, and stand up again as
   soon as the scroll rests. p 0 -> 1 (1.2 card heights) carries each row from one end to the
   other; the card's edge always cuts a cover at both ends, so a shelf never shows where it
   stops. While the card arrives and while the next card covers it, the rows already move a
   little, the same way. Mirrored under RTL: the first row starts at the right and runs to the
   right.

   Where the rows rest is composed, not left to the card's width (shelve()): at p = 0 the two
   rows stand half a cover apart, like bricks, and every edge cuts its cover clearly (never a
   sliver, never a cover that only just touches the edge). The travel makes p = 1 the same
   picture turned round (each row's last cover where the other row's first one stood), so the
   hold rests half a cover apart too. Where a card's width cannot give exact bricks and clean
   edges together, the two give way evenly (the stagger scores full from 45% of a pitch).
   In a low, wide window the words stand beside the shelves: the field then begins where the
   stage does (its CSS lets the covers dissolve there) and only its end reaches the paper's edge.

   The covers are the card's own links (a.sx-rows-cover[data-work="coll/index"], crawlable
   without JavaScript). Once the catalogue is in, each becomes the catalogue's own link: a
   plain click opens the lightbox on its row, a modified click the work page. A cover the
   catalogue does not know, a copy another collection owns, or one the other row already
   shows, leaves the shelf.

   Keyboard: focus on a cover lands where that cover stands in the middle of the card
   (focusProgress). Where the page stays put instead (the engine keeps a card that already
   shows a later point), the row itself slides the cover fully into view, as little as it
   can, and slides back once focus leaves the row.

   Resting state (CSS, no renderer, and p = 0): both rows standing still, each first cover
   --sx-rows-cut past its edge until the scene has measured, then where shelve() put it
   (--sx-rows-a / --sx-rows-b on the stage, which stay through reset()). */
(function sceneBooksRows() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('books-rows')) return;

  /* A breath of lean, not a shear: at ordinary speeds the covers leaned 5-10° and read as
     broken shapes (owner, 2026-12-01). */
  const LEAN = 0.08;            /* degrees of lean per px of page scroll per frame */
  const LEAN_MAX = 3.5;         /* never more than this */
  const CUT = 0.35;             /* the cut before the scene measures (css --sx-rows-cut), and the one shelve() leans to */
  const DRIFT = 0.6;            /* of that cut: how far a row moves while the card arrives, and leaves */
  const PICTURE = 320 / 271.5;  /* a picture's width over its cover's (css: the crop window 20..291.5) */
  const THUMB_ENOUGH = 400;     /* a picture this wide on the screen, in its real pixels, still reads from its 320 px thumbnail */
  /* shelve(): an edge cover keeps at least this much hidden and this much in view (of its
     width), and the rows stand at least JOG of a pitch apart before the edges give way */
  const HIDE = 0.1;
  const SHOW = 0.18;
  const JOG = 0.45;

  const DEG = 180 / Math.PI;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (k, dt) => 1 - Math.pow(1 - k, dt * 60);
  const mod = (a, b) => ((a % b) + b) % b;

  /* The resting composition for a field FW wide, covers w wide every P px. a: how far the
     first row's first cover runs past the start edge at p = 0; b: the same for the second
     row's first cover at the end edge. Every edge's cut follows from those two (the rows are
     regular), and so does the rows' offset; p = 1 is the same picture turned round (the
     travel is chosen so, in layout()), so judging p = 0 judges both rests. Exactly half a
     pitch apart scores best, then the anchored cuts nearest CUT. */
  function shelve(FW, w, P) {
    const sigma = mod(w - FW, P);   /* a row's start cut plus its end cut, modulo a pitch */
    const edge = (cut) => {
      const c = mod(cut, P);
      if (c > w) return -1;         /* the edge falls in a gap: a whole cover, then paper */
      const h = c / w;
      return Math.min(1, (1 - h) / SHOW, h / HIDE);
    };
    let best = -Infinity, a = CUT * w, b = CUT * w;
    const step = Math.max(1, w / 90);
    for (let a0 = step / 2; a0 < w; a0 += step) {
      const qa = Math.min(edge(a0), edge(sigma - a0));
      if (qa * 1000 < best) continue;   /* nothing with this first cut can score better */
      for (let o = 0.25 * P; o <= 0.75 * P; o += step) {
        const b0 = mod(sigma + o - a0, P);
        if (b0 >= w) continue;
        const jog = Math.min(o, P - o) / P;
        const q = Math.min(qa, Math.min(1, jog / JOG), edge(b0), edge(sigma - b0));
        /* ties: the truer bricks, then cuts nearer CUT, then the first row's first cover the
           more visible (where the eye starts) */
        const score = q * 1000 - Math.abs(0.5 - jog) * 20 - Math.abs(a0 / w - CUT) - Math.abs(b0 / w - CUT) - a0 / w * 0.01;
        if (score > best) { best = score; a = a0; b = b0; }
      }
    }
    return { a, b };
  }

  function parseRef(value) {
    const m = /^([a-z]+)\/(\d+)$/.exec(String(value || '').trim());
    return m ? { coll: m[1], index: Number(m[2]) } : null;
  }

  S.define('books-rows', function booksRows(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const field = stage && stage.querySelector('.sx-rows-field');
    const tracks = field ? Array.prototype.slice.call(field.querySelectorAll('.sx-rows-track')) : [];
    if (!stage || !field || !tracks.length) return { render() { return false; } };
    const paper = (ctx && ctx.paper) || sheet;
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const wake = () => { if (ctx && typeof ctx.wake === 'function') ctx.wake(); };

    /* way: +1 runs toward the start side as p grows (the first row), -1 toward the end side.
       covers: { el, w, s } — its width, and its centre from the track's inline start.
       nudge: the keyboard's slide in inline px (+ toward the end side), eased to nudgeTo. */
    const rows = tracks.map((track, i) => ({
      track, way: i % 2 ? -1 : 1, covers: [], TW: 0, T: 0, cut: 0, key: '', nudge: 0, nudgeTo: 0, shift: 0
    }));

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

    /* link -> { img, work }. On a large monitor or a dense screen a cover is drawn larger than
       its thumbnail (crisp, set in layout()): its original is fetched when the cover comes into
       view, and takes the thumbnail's place once it is decoded, so nothing blinks. */
    const pictures = new WeakMap();
    let crisp = false;
    function sharpen(c) {
      const pic = pictures.get(c.el);
      if (!pic || !works || typeof works.full !== 'function') return;
      c.sharp = true;
      const { img, work } = pic;
      const url = work.type === 'image' && work.w > 320 ? works.full(work) : '';
      if (!url) return;
      const original = new Image();
      const swap = () => {
        if (!(original.naturalWidth > img.naturalWidth)) return;
        img.decoding = 'sync';
        img.src = url;
      };
      original.src = url;
      if (typeof original.decode === 'function') original.decode().then(swap, () => {});
      else original.addEventListener('load', swap, { once: true });
    }
    /* the covers of a row that stand in the field now, and one more on either side */
    function look(row) {
      const from = origin(row) + row.shift;
      row.covers.forEach((c) => {
        if (c.sharp || !(c.w > 0)) return;
        const at = from + c.s;
        if (at > -c.w && at < FW + c.w) sharpen(c);
      });
    }
    function collect() {
      rows.forEach((row) => {
        row.covers = Array.prototype.slice.call(row.track.querySelectorAll('.sx-rows-cover')).map((el) => ({ el, w: 0, s: 0 }));
      });
    }

    /* Once the catalogue is in, every cover becomes the catalogue's own link (lightbox on a
       plain click, its row as the pool). The replacement is one for one, so the covers keep
       the measures they had. Nothing here reads layout: when the catalogue is already in as
       the scene starts, this runs before the engine's first measure; when it arrives later, a
       shelf that lost a cover keeps its measures until the deck measures again (measure()
       lays the shelves out anew). No cover of today's rows is lost: each is its own canonical
       work in "book". */
    function adopt() {
      const filled = works && typeof works.counts === 'function' && (works.counts().all | 0) > 0
        && typeof works.pick === 'function' && typeof works.anchor === 'function';
      if (!filled) return;
      const seen = new Set();
      rows.forEach((row) => {
        const found = [];
        Array.prototype.slice.call(row.track.querySelectorAll('a.sx-rows-cover[data-work]')).forEach((link) => {
          const ref = parseRef(link.getAttribute('data-work'));
          const work = ref ? works.pick([ref])[0] : null;
          if (!work || work.coll !== ref.coll || seen.has(work)) {
            link.remove();
            return;
          }
          seen.add(work);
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
          const cover = row.covers.find((c) => c.el === f.link);
          if (cover) cover.el = a;
          f.link.replaceWith(a);
        });
        row.covers = row.covers.filter((c) => row.track.contains(c.el));
      });
      rows.forEach((row) => { row.key = ''; });   /* the next frame looks at the covers again */
      wake();
    }

    /* The covers further along a row lie outside the card until the scroll brings them:
       fetch them as the card arrives, so none comes in empty. */
    let warmed = false;
    function warm() {
      warmed = true;
      rows.forEach((row) => row.covers.forEach((c) => {
        if (!(c.w > 0)) return;   /* not on this shelf at this size (phones show nine a row) */
        const img = c.el.querySelector('img');
        if (img && img.loading !== 'eager') img.loading = 'eager';
      }));
    }

    /* ---- geometry (the field's own px; inline = from the field's inline-start edge) ---- */
    let FW = 0, rtl = false, wide = false, fit = 1, run = 0, cardH = 0;
    let half = 0;                   /* half a row's height: how far the lean moves a corner, per unit of tan */
    let driftIn = 0, driftOut = 0;  /* px a row moves while the card arrives / while it is covered */
    /* The rows run to the paper's own edges: the field reaches out of the stage by the
       paper's side padding, measured as a share of the stage's width (so the paper's fit
       zoom never enters into it). Beside the words (wide) it stays at the stage's start, and
       on a 32:9 monitor the margin at its end is a third of the stage and more. */
    function bleed() {
      const pr = paper.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      if (!(sr.width > 0 && pr.width > 0)) return;
      const k = 100 / sr.width;
      const most = wide ? 400 : 40;
      const l = wide && !rtl ? 0 : clamp((sr.left - pr.left) * k, 0, most);
      const r = wide && rtl ? 0 : clamp((pr.right - sr.right) * k, 0, most);
      put(stage, '--sx-rows-l', l.toFixed(3) + '%');
      put(stage, '--sx-rows-r', r.toFixed(3) + '%');
    }
    function layout() {
      const fw = field.clientWidth;
      if (!fw) { FW = 0; return; }
      FW = fw;
      let w = 0, P = 0;
      half = 0;
      rows.forEach((row) => {
        row.TW = row.track.offsetWidth;
        const lefts = [];
        row.covers.forEach((c) => {
          c.w = c.el.offsetWidth;
          const cx = c.el.offsetLeft + c.w / 2;
          c.s = rtl ? row.TW - cx : cx;
          if (c.w > 0) {
            lefts.push(c.el.offsetLeft);
            if (!w) w = c.w;
          }
        });
        /* the pitch: first to last cover over the steps between them (the covers are regular) */
        if (!P && lefts.length > 1) {
          lefts.sort((x, y) => x - y);
          P = (lefts[lefts.length - 1] - lefts[0]) / (lefts.length - 1);
        }
        if (!half) half = row.track.offsetHeight / 2;
        row.key = '';
        row.nudge = 0;
        row.nudgeTo = 0;
      });
      if (!(P > w)) P = w * 1.12;
      crisp = w * PICTURE * fit * (window.devicePixelRatio || 1) > THUMB_ENOUGH;
      /* the rest: a for the first row, b for the second; one travel for both, the one that
         turns the p = 0 picture round (the first row's last cover stops b past the end edge,
         the second row's a past the start edge) */
      const rest = w > 0 ? shelve(FW, w, P) : { a: 0, b: 0 };
      const cuts = [rest.a, rest.b];
      const shortest = rows.reduce((m, row) => Math.min(m, row.TW), Infinity);
      const T = Math.max(0, shortest - FW - rest.a - rest.b);
      rows.forEach((row, i) => {
        row.cut = cuts[i % 2];
        row.T = T;
      });
      /* the arrival and the hand-off drift never pull a row's end into the card */
      const most = DRIFT * CUT * w;
      driftIn = clamp(Math.min(rest.a, rest.b) - 2, 0, most);
      driftOut = clamp(Math.min.apply(null, rows.map((row) => row.TW - FW - row.cut - row.T)) - 2, 0, most);
      put(stage, '--sx-rows-a', rest.a.toFixed(2) + 'px');
      put(stage, '--sx-rows-b', rest.b.toFixed(2) + 'px');
      if (warmed) warm();
      /* px of page scroll per unit of p: the lean reads the scroll's speed in px per frame */
      const info = typeof S.info === 'function' ? S.info(sheet) : null;
      run = info && info.length > 10 ? info.length : (cardH || 800) * 1.2;
    }
    function measure(geom) {
      if (geom && geom.cardH) cardH = geom.cardH;
      fit = geom && geom.fit > 0 ? geom.fit : 1;
      wide = !!(geom && geom.wide);
      rtl = !!(ctx && typeof ctx.rtl === 'function' ? ctx.rtl() : document.documentElement.dir === 'rtl');
      bleed();
      layout();
      wake();
    }
    /* where a row's track starts, inline, before the scroll moves it */
    const origin = (row) => (row.way > 0 ? -row.cut : FW + row.cut - row.TW);

    /* a keyboard slide lasts while focus stays in its row */
    function release() {
      const focused = document.activeElement;
      rows.forEach((row) => {
        if (row.nudgeTo !== 0 && !(focused && row.track.contains(focused))) row.nudgeTo = 0;
      });
    }
    const sliding = () => rows.some((row) => row.nudgeTo !== 0 || row.nudge !== 0);
    function onFocusOut() { if (sliding()) wake(); }
    stage.addEventListener('focusout', onFocusOut);

    let lean = 0;
    function render(state) {
      const s = state || {};
      if (!FW) return false;
      const p = clamp(Number(s.p) || 0, 0, 1);
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const dt = clamp((Number(s.dt) || 16.7) / 1000, 0.001, 0.05);
      const active = s.active !== false;
      const enter = clamp(Number.isFinite(s.enter) ? s.enter : 1, 0, 1);
      const exit = clamp(Number(s.exit) || 0, 0, 1);
      if (!warmed && (active || enter > 0 || p > 0)) warm();
      const side = rtl ? -1 : 1;
      /* The scroll's speed in px per 60 Hz frame leans the rows, each against its motion,
         whenever the card is on screen (pinned, rising, or being covered: the engine keeps v
         there), so a lean also eases out after the card lets go on the way up instead of
         snapping upright. At rest (v = 0) it eases back to exactly zero; off screen it is 0. */
      const shown = enter > 0 && exit < 1;
      const speed = shown ? (Number(s.v) || 0) * run / 60 : 0;
      const target = clamp(-speed * LEAN, -LEAN_MAX, LEAN_MAX) * side;
      if (shown) {
        lean += (target - lean) * ease(0.18, dt);
        if (Math.abs(target - lean) < 0.02) lean = target;
      } else {
        lean = 0;
      }
      let moving = lean !== target;
      if (sliding()) release();
      let room = Infinity;
      rows.forEach((row) => {
        if (row.nudge !== row.nudgeTo) {
          if (active) {
            row.nudge += (row.nudgeTo - row.nudge) * ease(0.16, dt);
            if (Math.abs(row.nudgeTo - row.nudge) < 0.5) row.nudge = row.nudgeTo;
          } else {
            row.nudge = row.nudgeTo;
          }
          if (row.nudge !== row.nudgeTo) moving = true;
        }
        /* px along its run: the scene's travel, and a little before and after it */
        const along = ps * row.T + (enter - 1) * driftIn + exit * driftOut;
        row.shift = row.nudge - row.way * along;
        /* how far the row's own ends now lie past the card's edges */
        const from = origin(row) + row.shift;
        room = Math.min(room, -from, from + row.TW - FW);
      });
      /* a lean moves a row's corners by half its height x tan(lean): never so far that a
         row's own end comes into the card (both rows keep one lean, mirrored) */
      const most = half > 0 ? Math.atan(Math.max(0, room - 1) / half) * DEG : 0;
      const bent = clamp(lean, -most, most);
      rows.forEach((row) => {
        const x = side * row.shift;
        const tilt = bent * row.way;
        const key = x.toFixed(1) + '|' + tilt.toFixed(2);
        if (key === row.key) return;
        row.key = key;
        put(row.track, 'transform', 'translate3d(' + x.toFixed(1) + 'px,0,0) skewX(' + tilt.toFixed(2) + 'deg)');
        if (crisp && warmed) look(row);
      });
      return moving && shown;
    }

    function reset() {
      rows.forEach((row) => {
        drop(row.track, 'transform');
        row.key = '';
        row.nudge = 0;
        row.nudgeTo = 0;
      });
      lean = 0;
    }

    /* Keyboard focus. The engine scrolls to start + its distance x the answer, unless the card
       already shows that point or a later one, pinned (then the page stays). The answer here
       is the p at which the cover stands in the middle of the card, put in the engine's terms;
       the page's resulting p is worked out the engine's way, and if the cover would stand
       outside the card there, its row slides it in. Anything else in the card (the call to
       action) is always in view: the page stays where it is. */
    function focusProgress(el) {
      const info = typeof S.info === 'function' ? S.info(sheet) : null;
      const L = info && info.length > 0 ? info.length : 0;
      const D = L + (info && info.hold > 0 ? info.hold : 0);
      const now = info ? clamp(Number(info.p) || 0, 0, 1) : 0;
      const answer = (q) => (L > 0 ? q * L / D : q);
      let row = null, cover = null;
      for (let r = 0; r < rows.length && !cover; r += 1) {
        const c = rows[r].covers.find((one) => one.el === el || one.el.contains(el));
        if (c) { row = rows[r]; cover = c; }
      }
      if (!cover || !FW || !(cover.w > 0)) return answer(now);
      const at = row.T > 0 ? clamp(row.way * (origin(row) + cover.s - FW / 2) / row.T, 0, 1) : now;
      const asked = answer(at);
      let q = at;
      const anchor = Number(paper.dataset && paper.dataset.paperStart);
      if (L > 0 && Number.isFinite(anchor)) {
        const offset = window.scrollY - Math.max(0, anchor);
        if (offset >= L * asked - 0.5 && offset <= D + 0.5) q = clamp(offset / L, 0, 1);
      }
      /* the cover's centre there, and the band where the whole cover and its focus ring show */
      const u = origin(row) + cover.s - row.way * q * row.T;
      const margin = Math.max(12, cover.w * 0.08);
      let lo = cover.w / 2 + margin;
      let hi = FW - cover.w / 2 - margin;
      if (lo > hi) lo = hi = FW / 2;
      const next = clamp(u + row.nudgeTo, lo, hi) - u;
      let changed = Math.abs(next - row.nudgeTo) > 0.5;
      if (changed) row.nudgeTo = next;
      rows.forEach((other) => {
        if (other !== row && other.nudgeTo !== 0) { other.nudgeTo = 0; changed = true; }
      });
      if (changed) wake();
      return asked;
    }

    collect();
    /* the catalogue already in: adopt now, before the engine measures this scene */
    const ready = works && typeof works.counts === 'function' && (works.counts().all | 0) > 0;
    if (!ready && works && typeof works.ready === 'function') works.ready().then(adopt, adopt);
    else adopt();

    return {
      measure,
      render,
      reset,
      focusProgress,
      destroy() {
        stage.removeEventListener('focusout', onFocusOut);
        reset();
        drop(stage, '--sx-rows-l');
        drop(stage, '--sx-rows-r');
        drop(stage, '--sx-rows-a');
        drop(stage, '--sx-rows-b');
      }
    };
  });
})();
