/* Scene: flight (catalogue example C "Depth"; the new card #flight; home chunk)
   A paper card that flies through the archive. Thirty-six real works hang in depth on a
   spiral around the line of sight (posters, book covers, social posts, logos and two
   events, dealt out so no two neighbours share a discipline; no official or political
   piece: the owner's request of 2026-11-28), and the scroll moves the camera through them:
     p 0 → .68    the flight: each work comes out of the paper, grows, and passes the eye,
                  sweeping out through the paper's own edge (the field spans the paper's
                  width and fades under the head and above the dock);
                  the hairline beside the eyebrow fills as the archive goes by;
     p .58 → .94  his name types itself with the scroll, letter by letter, in Liana, ink on
                  paper and nothing else (no fade, no effect), the first letters while the
                  last works pass (the spiral keeps the middle free), so the card is never
                  empty;
     p ≥ .95      the way in: "Enter the Design Room" (/design, the router's portfolio room).
   A book cover flies as its printed face alone: the mock-up files (margin, baked shadow,
   rounded corners) are cropped to the window #shelves uses (flight.css .is-mock).
   Every work is a real link (/design/<coll>/<n>; a plain click opens the lightbox) and takes
   the pointer on desktop only; on touch the flight never catches a scrolling finger. A work
   is fetched as the camera nears it and is shown only once its image is decoded.
   Desktop (fine pointer): the camera leans a little toward the pointer (depth parallax).
   Resting state (CSS without the renderer, and p = 1): the paper with his name and the call
   to action, no work in the air. */
(function sceneFlight() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('flight')) return;

  const NAME = 'Barakat Qurtas';
  /* {coll, index} of real works, owners only (no byte-duplicates), regular sizes only,
     chosen by eye for colour and type; dealt so the disciplines alternate along the flight.
     The home features no Presidency, official or party piece (owner, 2026-11-28): the
     official tab, the Presidency letterhead and the party-emblem events and posters
     (events 1/5/11, posters 12/18) gave their places to posters, social posts, a book and
     a logo, and events 14 is the book talk of "Stations of My Life". */
  const PICKS = [
    ['posters', 1], ['book', 13], ['posters', 3], ['social', 7], ['book', 26], ['logo', 12],
    ['posters', 4], ['social', 1], ['book', 19], ['social', 16], ['posters', 6], ['social', 2],
    ['book', 16], ['social', 4], ['logo', 16], ['posters', 14], ['book', 77], ['events', 12],
    ['posters', 8], ['social', 9], ['posters', 9], ['book', 41], ['logo', 6], ['social', 3],
    ['book', 84], ['posters', 11], ['book', 97], ['social', 12], ['logo', 27], ['book', 95],
    ['logo', 26], ['posters', 2], ['social', 11], ['events', 14], ['social', 17], ['posters', 7]
  ];
  const COUNT = PICKS.length;
  /* When a pick is missing, the same disciplines top the flight up, in turn: never the
     official or events tabs (both are mostly state and party work), never a piece below. */
  const TABS = ['posters', 'book', 'social', 'logo'];
  const AVOID = ['posters/5', 'posters/12', 'posters/13', 'posters/16', 'posters/17', 'posters/18',
    'social/10', 'social/19', 'logo/1', 'logo/2', 'logo/4', 'logo/28'];
  /* Files whose thumbnail is not the usual 320 px print (works map: odd sizes). */
  const ODD = ['LogoDesign/Logo29.webp', 'Other/Other34.webp', 'Other/Other40.webp', 'Flex/Flex4.webp', 'Flex/Flex10.webp'];
  /* Every book cover file is a mock-up on a transparent ground (a margin, a baked shadow,
     rounded corners, a lit spine): a book flies as its printed face alone (flight.css
     .is-mock). The 320 x 500 files (all but four; 94-99 included) share the window
     20..291.5 x 8..454.5 that #shelves uses; BookCover1/3/5/7 are 320 x 478 with the face at
     28..292 x 19..416, cropped to 32..288 x 23..412 (.is-mock-b). */
  const MOCK_B = ['BookCover1.webp', 'BookCover3.webp', 'BookCover5.webp', 'BookCover7.webp'];
  const MOCK_ASPECT = 271.5 / 446.5;
  const MOCK_B_ASPECT = 256 / 389;

  const FLY_END = 0.68;     // the last work has left the paper by here
  const TYPE_FROM = 0.58;   // the first letter (p ≈ .606), while the last works pass
  const TYPE_TO = 0.94;     // the last letter
  const CTA_AT = 0.95;      // the call to action
  /* Depth, in focal lengths: a work at depth d is drawn at scale 1 / (1 + d). */
  const FIRST = -0.04;      // the nearest work at p = 0: already full size, at the rim
  const GAP = 0.168;        // between two works
  const FAR = 2.6;          // beyond this a work is still paper (about 15 in the air at once)
  const FAR_FULL = 2.15;    // and fully there from here
  /* Past the eye a work sweeps outward (its offset grows by 1 + RUSH·d², smooth at d = 0) and
     is dropped once it lies wholly outside the field: it leaves through the paper's edge, not
     through a fade. NEAR_FULL → NEAR is only a guard for a work still in the field by then. */
  const RUSH = 7;
  const NEAR_FULL = -0.48;
  const NEAR = -0.56;
  const RIM = 0.46;         // the spiral's radius, in half-stage units: 0.46 … 0.92
  const ENTER_BACK = 0.9;   // the camera waits this far back while the card rises
  const LOAD_AHEAD = 4.6;   // fetch a work this far ahead of the camera
  const GOLDEN = 2.399963229728653;
  const LEAN_MS = 140;      // the pointer lean's easing

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const frac = (v) => v - Math.floor(v);

  S.define('flight', function flight(sheet, ctx) {
    const paper = ctx.paper || sheet;
    const stage = ctx.stage || paper.querySelector('[data-scene-stage]');
    if (!stage) return { render() { return false; } };
    const world = stage.querySelector('.sx-flight-world');
    const end = stage.querySelector('.sx-flight-end');
    const typedEl = stage.querySelector('.sx-flight-typed');
    const cta = stage.querySelector('.sx-flight-cta');
    const fill = paper.querySelector('.sx-flight-rule-fill');
    let typedNode = typedEl ? typedEl.firstChild : null;
    if (typedNode && typedNode.nodeType !== 3) typedNode = null;

    /* ---- the works ------------------------------------------------------ */
    const items = [];
    let travel = FIRST + (COUNT - 1) * GAP - NEAR + 0.04;
    let built = false;
    let unit = 120;          // a work's side at depth 0, css px of the stage
    let halfW = 0;
    let halfH = 0;
    let fieldL = 0;          // the field's edges from the stage's centre: the paper's own sides
    let fieldR = 0;
    let offX = 0;            // the field's centre to the stage's centre
    let bleedL = '';
    let bleedR = '';
    let measured = false;
    let rtl = false;

    const regular = (work) => Boolean(work) && work.type === 'image' && work.w > 0 && work.h > 0
      && work.w / work.h >= 0.55 && work.w / work.h <= 1.9
      && ODD.indexOf(work.folder + '/' + work.file) < 0;
    const mockup = (work) => (work.folder !== 'Book' ? '' : MOCK_B.indexOf(work.file) < 0 ? 'a' : 'b');

    const choose = (works) => {
      let list = [];
      let refs = PICKS.map(([coll, index]) => ({ coll, index }));
      /* the book entries become this card's own covers for the visit (works.deal) */
      if (typeof works.deal === 'function') refs = works.deal(sheet, refs);
      try { list = works.pick(refs) || []; } catch (e) { list = []; }
      list = list.filter(regular);
      if (list.length < COUNT && typeof works.byTab === 'function') {
        const seen = new Set(list);
        const fit = (work) => regular(work) && !seen.has(work) && work.coll !== 'tickerlogo'
          && AVOID.indexOf(work.coll + '/' + work.index) < 0;
        const pools = TABS.map((tab) => {
          try { return (works.byTab(tab) || []).filter(fit); } catch (e) { return []; }
        });
        for (let round = 0; list.length < COUNT && round < 40; round++) {
          let added = false;
          pools.forEach((pool) => {
            if (list.length >= COUNT || !pool.length) return;
            const work = pool.shift();
            if (seen.has(work)) return;
            seen.add(work);
            list.push(work);
            added = true;
          });
          if (!added) break;
        }
      }
      return list.slice(0, COUNT);
    };

    const sizeItem = (item) => {
      const ratio = Math.sqrt(item.aspect);
      const w = Math.round(unit * item.scale * ratio);
      const h = Math.round(unit * item.scale / ratio);
      if (w === item.w && h === item.h) return;
      item.w = w;
      item.h = h;
      item.a.style.width = w + 'px';
      item.a.style.height = h + 'px';
    };

    /* A work's image is fetched near the camera and drawn once decoded; a thumbnail
       that fails tries its original once, then the work simply stays out of the air. */
    const load = (item) => {
      item.state = 1;
      const img = item.img;
      const done = () => {
        if (item.state !== 1) return;
        item.state = 2;
        ctx.wake();
      };
      const fail = () => {
        if (item.state !== 1) return;
        const works = ctx.works;
        const original = works && typeof works.full === 'function' ? works.full(item.work) : '';
        if (!item.retried && original) {
          item.retried = true;
          img.src = original;
          decode();
          return;
        }
        item.state = 3;
      };
      const decode = () => {
        if (typeof img.decode === 'function') img.decode().then(done, fail);
        else if (img.complete && img.naturalWidth) done();
        else {
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', fail, { once: true });
        }
      };
      img.src = item.src;
      decode();
    };

    const make = (works, list) => {
      if (!world || !list.length) return;
      const pool = list.slice();
      const fragment = document.createDocumentFragment();
      list.forEach((work, i) => {
        /* the thumbnail only: a print this size never needs the original, and a
           work that must be there at its moment should not wait on /media */
        const img = document.createElement('img');
        img.alt = typeof works.alt === 'function' ? works.alt(work) : '';
        img.width = work.w;
        img.height = work.h;
        img.decoding = 'async';
        img.draggable = false;
        if (work.key) img.setAttribute('data-work', work.key);
        let a = null;
        if (typeof works.anchor === 'function') a = works.anchor(work, pool, i, img);
        if (!a) {
          a = document.createElement('a');
          a.setAttribute('href', typeof works.link === 'function' ? works.link(work) : '/design');
        }
        if (!a.contains(img)) a.appendChild(img);
        a.classList.add('sx-flight-work', 'paper-decor');
        const mock = mockup(work);
        if (mock) a.classList.add('is-mock');
        if (mock === 'b') a.classList.add('is-mock-b');
        a.style.zIndex = String(COUNT - i + 1);
        /* a spiral around the line of sight: never in the middle, never in a clump */
        const angle = i * GOLDEN + 0.65;
        const radius = RIM + RIM * frac(i * 0.6180339887 + 0.21);
        const item = {
          work, a, img, i,
          src: typeof works.thumb === 'function' ? works.thumb(work) : '',
          aspect: mock === 'a' ? MOCK_ASPECT : mock === 'b' ? MOCK_B_ASPECT : work.w / work.h,
          scale: 0.9 + 0.24 * frac(i * 0.4142135624 + 0.37),
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius * 0.92,
          depth: FIRST + i * GAP,
          w: 0, h: 0, state: 0, retried: false,
          tf: '', op: -1, on: false
        };
        if (!item.src) item.state = 3;
        if (measured) sizeItem(item);
        items.push(item);
        fragment.appendChild(a);
      });
      travel = FIRST + (items.length - 1) * GAP - NEAR + 0.04;
      world.appendChild(fragment);
      ctx.wake();
    };

    const build = () => {
      if (built) return;
      const works = ctx.works;
      if (!works || typeof works.ready !== 'function' || typeof works.pick !== 'function') return;
      built = true;
      Promise.resolve(works.ready()).then(() => make(works, choose(works))).catch(() => {});
    };
    build();

    /* ---- the pointer lean (desktop, fine pointer only) ------------------ */
    let rect = null;
    let tx = 0;
    let ty = 0;
    let lx = 0;
    let ly = 0;
    const onEnter = (event) => {
      if (event.pointerType === 'touch' || !ctx.fine) return;
      rect = stage.getBoundingClientRect();
    };
    const onMove = (event) => {
      if (event.pointerType === 'touch' || !ctx.fine) return;
      if (!rect) rect = stage.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0)) return;
      tx = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      ty = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      ctx.wake();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      rect = null;
      ctx.wake();
    };
    stage.addEventListener('pointerenter', onEnter, { passive: true });
    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave, { passive: true });

    /* ---- what was written last (change-detected writes) ----------------- */
    let live = false;
    let typed = -1;
    let ctaOn = null;
    let fillTf = '';
    let nameSize = '';

    const renderer = {
      measure(geom) {
        const fit = geom && geom.fit > 0 ? geom.fit : 1;
        const box = stage.getBoundingClientRect();
        const w = box.width / fit;
        const h = box.height / fit;
        rect = null;
        if (!(w > 0 && h > 0)) return;
        halfW = w / 2;
        halfH = h / 2;
        rtl = Boolean(geom && geom.rtl);
        /* The field reaches out of the stage to the paper's own sides (its side padding,
           less the paper's 1 px rim), so a work leaves through the paper's rounded edge. */
        const pr = paper.getBoundingClientRect();
        const l = paper !== stage && pr.width > 0 ? clamp((box.left - pr.left) / fit - 1, 0, 120) : 0;
        const r = paper !== stage && pr.width > 0 ? clamp((pr.right - box.right) / fit - 1, 0, 120) : 0;
        const ls = l.toFixed(1) + 'px';
        const rs = r.toFixed(1) + 'px';
        if (ls !== bleedL) { bleedL = ls; stage.style.setProperty('--sx-flight-l', ls); }
        if (rs !== bleedR) { bleedR = rs; stage.style.setProperty('--sx-flight-r', rs); }
        fieldL = halfW + l;
        fieldR = halfW + r;
        offX = (l - r) / 2;
        unit = clamp(w * 0.14, 110, 220);
        measured = true;
        items.forEach(sizeItem);
        /* his name: most of a phone's width, a calm half of a desk (catalogue: 7.6vw) */
        const phone = geom && typeof geom.phone === 'boolean' ? geom.phone : w < 600;
        const size = clamp(Math.min(w * (phone ? 0.13 : 0.088), h * 0.17), 38, 118).toFixed(1) + 'px';
        if (end && size !== nameSize) {
          nameSize = size;
          end.style.setProperty('--sx-flight-name', size);
        }
      },

      render(state) {
        const s = state || {};
        const ps = clamp01(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0);
        const enter = Number.isFinite(s.enter) ? clamp01(s.enter) : 1;
        const dt = Number.isFinite(s.dt) && s.dt > 0 ? Math.min(s.dt, 64) : 16.7;
        if (!live) {
          live = true;
          stage.classList.add('is-live');
        }

        /* the lean eases toward the pointer, and lets go when the card is not pinned */
        let leaning = false;
        if (s.active && ctx.fine) {
          const k = 1 - Math.exp(-dt / LEAN_MS);
          lx += (tx - lx) * k;
          ly += (ty - ly) * k;
          if (Math.abs(tx - lx) < 0.001) lx = tx;
          if (Math.abs(ty - ly) < 0.001) ly = ty;
          leaning = lx !== tx || ly !== ty;
        } else {
          lx = 0;
          ly = 0;
        }

        /* the flight */
        const fly = clamp01(ps / FLY_END);
        const camera = fly * travel - (1 - enter) * ENTER_BACK;
        const vx = lx * 0.05 * halfW;
        const vy = ly * 0.035 * halfH;
        const cx = lx * 0.1 * halfW;
        const cy = ly * 0.07 * halfH;
        const mirror = rtl ? -1 : 1;
        /* nothing is fetched until the card is on its way in (the engine also draws a
           far card once after measuring, with enter 0), and never a work already behind
           the eye (a visitor who arrives past the flight fetches nothing for it) */
        const near = Boolean(s.active) || enter > 0 || ps > 0;
        for (let n = 0; n < items.length; n++) {
          const item = items[n];
          const d = item.depth - camera;
          if (near && item.state === 0 && d < LOAD_AHEAD && d > NEAR) load(item);
          let o = 0;
          let x = 0;
          let y = 0;
          let scale = 1;
          if (item.state === 2 && measured && d > NEAR && d < FAR) {
            scale = 1 / (1 + d);
            /* past the eye the work sweeps outward, smoothly from d = 0 */
            const k = d < 0 ? scale * (1 + RUSH * d * d) : scale;
            x = vx + (item.x * mirror * halfW - cx) * k;
            y = vy + (item.y * halfH - cy) * k;
            const hw = item.w * scale / 2;
            const hh = item.h * scale / 2;
            /* wholly outside the field (the paper's sides, the field's top and foot): gone */
            const gone = d < 0 && (x - hw > fieldR || x + hw < -fieldL || y - hh > halfH || y + hh < -halfH);
            if (!gone) {
              o = smooth(clamp01((FAR - d) / (FAR - FAR_FULL)));
              if (d < NEAR_FULL) o = Math.min(o, smooth(clamp01((d - NEAR) / (NEAR_FULL - NEAR))));
            }
          }
          o = Math.round(o * 100) / 100;
          if (o > 0) {
            const tf = 'translate3d(' + (x + offX).toFixed(1) + 'px, ' + y.toFixed(1) + 'px, 0) scale(' + scale.toFixed(4) + ') translate(-50%, -50%)';
            if (tf !== item.tf) {
              item.tf = tf;
              item.a.style.transform = tf;
            }
          }
          if (o !== item.op) {
            item.op = o;
            item.a.style.opacity = String(o);
          }
          const on = o >= 0.5;
          if (on !== item.on) {
            item.on = on;
            item.a.classList.toggle('is-on', on);
          }
        }

        /* the hairline fills as the archive goes by */
        const tfFill = 'scaleX(' + fly.toFixed(4) + ')';
        if (fill && tfFill !== fillTf) {
          fillTf = tfFill;
          fill.style.transform = tfFill;
        }

        /* his name, letter by letter with the scroll */
        const count = Math.min(NAME.length, Math.floor(clamp01((ps - TYPE_FROM) / (TYPE_TO - TYPE_FROM)) * NAME.length + 1e-6));
        if (typedNode && count !== typed) {
          typed = count;
          typedNode.data = NAME.slice(0, count);
        }

        /* then the way in */
        const show = ps >= CTA_AT;
        if (cta && show !== ctaOn) {
          ctaOn = show;
          cta.style.opacity = show ? '1' : '0';
          cta.style.pointerEvents = show ? '' : 'none';
        }

        return leaning;
      },

      /* keyboard focus lands where its work is near and whole; the way in, at the end */
      focusProgress(el) {
        const anchor = el && el.closest ? el.closest('.sx-flight-work') : null;
        if (anchor) {
          for (let n = 0; n < items.length; n++) {
            if (items[n].a === anchor) return clamp01(((items[n].depth - 0.15) / travel) * FLY_END);
          }
        }
        return 1;
      },

      reset() {
        live = false;
        stage.classList.remove('is-live');
        items.forEach((item) => {
          item.a.style.removeProperty('transform');
          item.a.style.removeProperty('opacity');
          item.a.classList.remove('is-on');
          item.tf = '';
          item.op = -1;
          item.on = false;
        });
        if (typedNode) typedNode.data = NAME;
        typed = -1;
        if (cta) {
          cta.style.removeProperty('opacity');
          cta.style.removeProperty('pointer-events');
        }
        ctaOn = null;
        if (fill) fill.style.removeProperty('transform');
        fillTf = '';
        stage.style.removeProperty('--sx-flight-l');
        stage.style.removeProperty('--sx-flight-r');
        bleedL = '';
        bleedR = '';
        tx = 0;
        ty = 0;
        lx = 0;
        ly = 0;
      },

      destroy() {
        renderer.reset();
        stage.removeEventListener('pointerenter', onEnter);
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerleave', onLeave);
      }
    };
    return renderer;
  });
})();
