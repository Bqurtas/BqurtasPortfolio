/* Scene: flight (catalogue example C "Depth"; the new card #flight; home chunk)
   A paper card that flies through the archive. Forty-four real works, new on every visit,
   hang in depth on a spiral around the line of sight (posters, book covers, social posts
   and logos, dealt out so no two neighbours share a discipline; no official or political
   piece: the owner's request of 2026-11-28), and the scroll moves the camera through them:
     p 0 → .68    the flight: each work comes out of the paper, grows, and passes the eye,
                  sweeping out through the paper's own edge (the field spans the paper's
                  width and fades under the head and above the dock);
                  the hairline beside the eyebrow fills as the archive goes by. In a low,
                  wide window the words stand beside the field, and a work that sweeps out
                  toward them dissolves before it reaches them;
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
  /* Forty-four works, new on every visit (owner, 2026-11-29: "more works, and new ones on
     every visit, none again until all have been seen"). Each place in the flight belongs to
     a discipline, spread so no two neighbours share one (MIX, dealt by ORDER); its work is
     drawn for the visit from the discipline's pool of works the home may show (works.pool:
     no official, political or party piece), those this device has not been shown first
     (works.fresh, one pool per discipline), and the book places take this card's own covers
     (works.deal). Events gave their places to the others: of the three the home may show
     only one is not a wide banner, so it would have come round on every visit. */
  const MIX = { book: 14, logo: 11, social: 11, posters: 8 };
  const COUNT = Object.keys(MIX).reduce((sum, tab) => sum + MIX[tab], 0);
  /* the book places' stand-ins, all in the deck, until the deal turns them into covers */
  const BOOKS = [13, 26, 19, 16, 77, 41, 84, 33, 44, 24, 36, 50, 66, 88];
  /* The disciplines along the flight: a smooth weighted round, so each comes back at its
     own even pace and no two neighbours are the same. */
  const ORDER = (() => {
    const tabs = Object.keys(MIX);
    const acc = tabs.map(() => 0);
    const out = [];
    for (let k = 0; k < COUNT; k++) {
      let best = -1;
      tabs.forEach((tab, i) => {
        acc[i] += MIX[tab];
        if (best < 0 || acc[i] > acc[best] || (acc[i] === acc[best] && out[out.length - 1] === tabs[best])) best = i;
      });
      if (out.length && tabs[best] === out[out.length - 1]) {
        let next = -1;
        tabs.forEach((tab, i) => { if (i !== best && (next < 0 || acc[i] > acc[next])) next = i; });
        if (next >= 0) best = next;
      }
      acc[best] -= COUNT;
      out.push(tabs[best]);
    }
    return out;
  })();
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
  /* A work wider than this at the eye, in the screen's real pixels, outgrows its 320 px
     thumbnail (a large monitor): its original follows once the work is this near. */
  const THUMB_ENOUGH = 400;
  const SHARP_AHEAD = 1.2;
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
    const nameEl = stage.querySelector('.sx-flight-name');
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
    let spread = 0;          // half the width the spiral takes
    let fieldL = 0;          // the field's edges from the spiral's centre: the paper's own sides
    let fieldR = 0;
    let offX = 0;            // the field's centre to the spiral's centre
    let soft = false;        // the field stands beside the words: its edges dissolve but the paper's
    let bleedL = '';
    let bleedR = '';
    let measured = false;
    let rtl = false;
    let pixels = 1;          // the screen's real pixels in one css px of the stage

    const regular = (work) => Boolean(work) && work.type === 'image' && work.w > 0 && work.h > 0
      && work.w / work.h >= 0.55 && work.w / work.h <= 1.9
      && ODD.indexOf(work.folder + '/' + work.file) < 0;
    const mockup = (work) => (work.folder !== 'Book' ? '' : MOCK_B.indexOf(work.file) < 0 ? 'a' : 'b');

    const choose = (works) => {
      const own = (tab) => {
        let list = [];
        try { list = typeof works.pool === 'function' ? works.pool(tab) || [] : []; } catch (e) { list = []; }
        return list.filter((work) => regular(work) && work.coll === tab);
      };
      /* each discipline's works for this visit: new to this device first */
      const hands = {};
      Object.keys(MIX).forEach((tab) => {
        if (tab === 'book') return;
        const pool = own(tab);
        let hand = [];
        if (typeof works.fresh === 'function') {
          try { hand = (works.fresh('flight:' + tab, pool, MIX[tab]) || []).filter((work) => pool.indexOf(work) >= 0); } catch (e) { hand = []; }
        }
        if (!hand.length) hand = pool.slice().sort(() => Math.random() - 0.5).slice(0, MIX[tab]);
        hands[tab] = hand;
      });
      /* the book places: this card's own covers for the visit (works.deal) */
      let books = BOOKS.slice(0, MIX.book).map((index) => ({ coll: 'book', index }));
      if (typeof works.deal === 'function') {
        try { books = works.deal(sheet, books) || books; } catch (e) { /* the stand-ins */ }
      }
      try { books = (works.pick(books) || []).filter(regular); } catch (e) { books = []; }
      hands.book = books;
      const list = [];
      const used = new Set();
      ORDER.forEach((tab) => {
        const hand = hands[tab] || [];
        while (hand.length) {
          const work = hand.shift();
          if (work && !used.has(work)) {
            used.add(work);
            list.push(work);
            return;
          }
        }
      });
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

    /* The thumbnail flies until the original is decoded, then gives it its place. */
    const outgrown = (item) => item.w * (item.mock ? 1.18 : 1) * pixels > THUMB_ENOUGH;
    const sharpen = (item) => {
      item.sharp = true;
      const works = ctx.works;
      const url = item.work.w > 320 && works && typeof works.full === 'function' ? works.full(item.work) : '';
      if (!url || item.retried) return;
      const original = new Image();
      const swap = () => {
        if (!(original.naturalWidth > item.img.naturalWidth)) return;
        item.img.decoding = 'sync';
        item.img.src = url;
      };
      original.src = url;
      if (typeof original.decode === 'function') original.decode().then(swap, () => {});
      else original.addEventListener('load', swap, { once: true });
    };

    const make = (works, list) => {
      if (!world || !list.length) return;
      const pool = list.slice();
      const fragment = document.createDocumentFragment();
      list.forEach((work, i) => {
        /* the thumbnail first: a work that must be there at its moment should not wait
           on /media (sharpen() brings the original where a work is drawn larger) */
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
          work, a, img, i, mock: Boolean(mock), sharp: false,
          src: typeof works.thumb === 'function' ? works.thumb(work) : '',
          aspect: mock === 'a' ? MOCK_ASPECT : mock === 'b' ? MOCK_B_ASPECT : work.w / work.h,
          scale: 0.9 + 0.24 * frac(i * 0.4142135624 + 0.37),
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius * 0.92,
          lane: Math.sin(angle) * radius * 0.92,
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
      setLanes();
      world.appendChild(fragment);
      ctx.wake();
    };

    /* The first letters are written while the last two works pass. Where his name takes the
       stage's whole width (a phone, an upright sheet, the narrow stage beside the words) those
       two pass over its line or under it, whichever is nearer, and never behind a letter. */
    let line = null;         // the name's line, from the stage's centre: { top, foot }
    const setLanes = () => {
      items.forEach((item, n) => {
        item.lane = item.y;
        if (!line || !(halfH > 0) || n < items.length - 2) return;
        const air = halfH * 0.08;
        const up = line.top * (line.top < 0 ? 1.25 : 1) - air - item.h / 2;
        const down = line.foot * (line.foot > 0 ? 1.25 : 1) + air + item.h / 2;
        const y = item.y * halfH;
        if (y > up && y < down) item.lane = (Math.abs(up) < Math.abs(down) ? up : down) / halfH;
      });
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
           less the paper's 1 px rim), so a work leaves through the paper's rounded edge.
           Where the words stand beside it (wide) it begins at the stage. */
        const wide = Boolean(geom && geom.wide);
        const most = wide ? 4000 : 120;
        const pr = paper.getBoundingClientRect();
        const l = paper !== stage && pr.width > 0 && !(wide && !rtl) ? clamp((box.left - pr.left) / fit - 1, 0, most) : 0;
        const r = paper !== stage && pr.width > 0 && !(wide && rtl) ? clamp((pr.right - box.right) / fit - 1, 0, most) : 0;
        const ls = l.toFixed(1) + 'px';
        const rs = r.toFixed(1) + 'px';
        if (ls !== bleedL) { bleedL = ls; stage.style.setProperty('--sx-flight-l', ls); }
        if (rs !== bleedR) { bleedR = rs; stage.style.setProperty('--sx-flight-r', rs); }
        /* the spiral stands on the stage; beside the words, on the whole field, which runs on
           to the paper's end edge (a third of the stage and more on a 32:9 monitor) */
        spread = wide ? halfW + (l + r) / 2 : halfW;
        fieldL = wide ? spread : halfW + l;
        fieldR = wide ? spread : halfW + r;
        offX = wide ? 0 : (l - r) / 2;
        soft = wide;
        /* a third of the field's height at the eye; beside the words the field is low and wide,
           so there the height sets it */
        unit = wide ? clamp(h * 0.33, 100, 280) : clamp(w * 0.14, 110, 220);
        /* (on a large monitor a work is still looked at as it grows past the eye) */
        pixels = fit * (window.devicePixelRatio || 1) * (fit > 1 ? 1.25 : 1);
        measured = true;
        items.forEach(sizeItem);
        /* his name: most of a phone's width, a calm half of a desk (catalogue: 7.6vw), and
           beside the words nearly the whole stage */
        const phone = geom && typeof geom.phone === 'boolean' ? geom.phone : w < 600;
        const size = (wide ? clamp(Math.min(w * 0.134, h * 0.4), 32, 260)
          : clamp(Math.min(w * (phone ? 0.13 : 0.088), h * 0.17), 38, 118)).toFixed(1) + 'px';
        if (end && size !== nameSize) {
          nameSize = size;
          end.style.setProperty('--sx-flight-name', size);
        }
        line = null;
        if (nameEl && (wide || phone)) {
          const nr = nameEl.getBoundingClientRect();
          if (nr.height > 0) line = { top: (nr.top - box.top) / fit - halfH, foot: (nr.bottom - box.top) / fit - halfH };
        }
        setLanes();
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
          else if (near && item.state === 2 && !item.sharp && d < SHARP_AHEAD && d > NEAR && outgrown(item)) sharpen(item);
          let o = 0;
          let x = 0;
          let y = 0;
          let scale = 1;
          if (item.state === 2 && measured && d > NEAR && d < FAR) {
            scale = 1 / (1 + d);
            /* past the eye the work sweeps outward, smoothly from d = 0 */
            const k = d < 0 ? scale * (1 + RUSH * d * d) : scale;
            x = vx + (item.x * mirror * spread - cx) * k;
            y = vy + (item.lane * halfH - cy) * k;
            const hw = item.w * scale / 2;
            const hh = item.h * scale / 2;
            /* wholly outside the field (the paper's sides, the field's top and foot): gone */
            const gone = d < 0 && (x - hw > fieldR || x + hw < -fieldL || y - hh > halfH || y + hh < -halfH);
            if (!gone) {
              o = smooth(clamp01((FAR - d) / (FAR - FAR_FULL)));
              if (d < NEAR_FULL) o = Math.min(o, smooth(clamp01((d - NEAR) / (NEAR_FULL - NEAR))));
              /* half out through a soft edge (toward the words, the top, the foot) it dissolves
                 with what is left of it: never a sliver of colour alone beside the words */
              if (soft && d < 0) {
                const left = Math.min((x * mirror + spread) / hw, (halfH - Math.abs(y)) / hh) + 1;
                if (left < 1) o = Math.min(o, smooth(clamp01(left)));
              }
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
          ctx.cue?.('type', { gap: 0.045 });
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
      focusExact: true,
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
