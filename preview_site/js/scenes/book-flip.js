/* Scene: book-flip (catalogue P, the page flip) — the home card #pages.
   A big open book in the middle of the card. Its pages are his real book covers, two to a
   spread, and its nine leaves turn one by one with the scroll (ps, the engine's smoothed
   progress), the way a Kurdish book turns, in every language: the left page lifts and lies
   down on the right.
     p 0 → .05    the book lies open on its title spread: the title page "100+ Books" on the
                  right, the first cover on the left;
     p .05 → .92  the leaves turn in turn, each a chain of twelve hinged strips that curls
                  with its free edge leading (the curl follows the scroll's direction) and
                  catches a little light; between two turns the spread rests (a leaf turns in
                  .047 of the scene and the spread then rests .057: with the card's length of
                  2.7 card heights, at 1440 x 900 about 110 and 134 px of scroll). A leaf
                  crosses upright quickly (smootherstep), so a scroll that stops at random
                  mostly finds the book lying open;
     p .92 → 1    the last spread lies open: the last cover on the right, the end page (an
                  ampersand the size of the title page's "100+" over the sentence that sends
                  the reader to the archive) on the left; the way to every book cover is
                  always in view (the head's pill on a desk, the pill under the book on a phone).
   The page edges along each side grow and thin as the leaves cross (by --sx-flip-edge-step a
   leaf, read from the stylesheet); the folio beside the book (under it on a phone) names the
   spread ("03 / 09"). On a desk with a
   mouse, while the card is pinned, the page under the pointer lifts a little at its edge,
   more toward the outer edge (a peek, never a drag).

   The covers are new on every visit (owner, 2026-11-29): the card is dealt (data-deal="book",
   works.js), so each page turns into a cover of the visit's deck before this renderer adopts
   it, those this device has not been shown first, none twice on the home.
   Every page is the card's own link (a.sx-flip-face[data-work="book/<n>"]): once the catalogue
   is in, it becomes the catalogue's anchor (a plain click opens the lightbox on the book's
   covers, a modified click the work page). Only real, canonical works: a page the catalogue
   does not confirm keeps its plain link to its work page. What is seen and what is clicked
   are kept apart: .is-on shows a page, .is-hit takes the pointer, so a click always opens the
   cover the eye is on (a lifted or turning leaf is drawn by the leaf chain, which never takes
   the pointer: the page it carries does, invisible, underneath).
   The covers come in as the card comes near: the shown spread and the next two are fetched
   sharp (the /media original past the 320 px thumbnail) and decoded; an original that fails
   falls back to its thumbnail.
   Resting state (CSS, no renderer): the last spread open, as at p = 1. */
(function sceneBookFlip() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('book-flip')) return;

  const STRIPS = 12;        /* hinged strips per leaf */
  const POOL = 3;           /* leaves that can be in the air at once (a turn and a settling peek) */
  const CURL = 66;          /* degrees of bend across a leaf mid-turn */
  const LIFT = 2;           /* a leaf in the air rides this far above the pages (px) */
  const OPEN = 0.05;        /* the title spread rests until here */
  const CLOSE = 0.92;       /* the last spread rests from here */
  const TURN = 0.45;        /* share of each leaf's step it spends in the air */
  const LEAD_MS = 140;      /* the curl turns round when the scroll does */
  const PEEK_MS = 110;      /* the hover lift eases in and out */
  const PEEK_MIN = 2.5;     /* degrees: a page under the pointer lifts this much at the spine… */
  const PEEK_MAX = 13;      /* …and this much at its outer edge */
  const EDGE_BASE = 1.5;    /* px of page edge a side shows with no leaf on it (--sx-flip-edge-base) */
  const EDGE_STEP = 0.9;    /* px per leaf lying on that side (--sx-flip-edge-step; .45 on a phone) */
  const AHEAD = 2;          /* spreads ahead of the reader whose covers are fetched and decoded */
  const CROP = 1.167883;    /* a cover's picture is this much wider than its page (320 / 274) */
  const THUMB_W = 320;
  const D2R = Math.PI / 180;
  const LX = -0.41;         /* light from the front, a little to the left */
  const LZ = 0.912;
  const REF = /^([a-z]+)\/(\d+)$/;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  /* smootherstep: flat at both ends, steep through the middle, so a leaf spends little of
     its turn standing upright */
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const cssUrl = (src) => 'url("' + String(src).replace(/["\\\n\r]/g, '') + '")';
  /* the page has <base href="/">: a leaf's picture is written as a root path */
  const rooted = (src) => {
    const raw = String(src || '');
    return raw && raw.charAt(0) !== '/' && !/^[a-z]+:/i.test(raw) ? '/' + raw : raw;
  };
  const textOf = (el) => {
    if (!el) return null;
    return el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : el.appendChild(document.createTextNode(''));
  };

  /* Bend: the free edge leads, the spine follows; flat at both ends of the turn. */
  const bend = (a, lead, s) => {
    const v = a + lead * CURL * Math.sin(a * D2R) * (s * s - 1 / 3);
    return v < 0 ? 0 : v > 180 ? 180 : v;
  };
  /* Light on a strip at angle phi (0 = lying on the right, 180 = on the left): white as a face
     turns to the light, black as it turns away, a little more black at the spine of a steep
     page. Alpha only, never a colour, and only on the leaf in the air. */
  const tone = (phi, s, back) => {
    const r = phi * D2R;
    const sn = Math.sin(r);
    const cs = Math.cos(r);
    const lit = back ? Math.max(0, sn * LX - cs * LZ) : Math.max(0, -sn * LX + cs * LZ);
    const rel = lit - LZ;
    let dark = rel < 0 ? Math.min(0.24, -rel * 0.36) : 0;
    const light = rel > 0 ? Math.min(0.14, rel * 1.8) : 0;
    dark += 0.1 * Math.max(0, 1 - s / 0.1) * Math.pow(Math.abs(cs), 6);
    return [dark, light];
  };
  const grad = (a, b) => 'linear-gradient(90deg,rgba(255,255,255,' + a[1].toFixed(3)
    + '),rgba(255,255,255,' + b[1].toFixed(3) + ')),linear-gradient(90deg,rgba(0,0,0,'
    + a[0].toFixed(3) + '),rgba(0,0,0,' + b[0].toFixed(3) + '))';

  S.define('book-flip', function bookFlip(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('[data-scene-stage]');
    const book = stage ? stage.querySelector('.sx-flip-book') : null;
    const titlePlate = book ? book.querySelector('.sx-flip-plate--title') : null;
    const endPlate = book ? book.querySelector('.sx-flip-plate--end') : null;
    let pages = book ? Array.prototype.slice.call(book.querySelectorAll('a.sx-flip-face[data-page]')) : [];
    pages.sort((x, y) => Number(x.getAttribute('data-page')) - Number(y.getAttribute('data-page')));
    if (!stage || !book || !titlePlate || !endPlate || pages.length < 2) return { render() { return false; } };
    const N = pages.length;
    const K = Math.floor(N / 2);   /* leaves: page 2j+1 on the left, 2j+2 on the right */
    const edgeL = book.querySelector('.sx-flip-edge--l');
    const edgeR = book.querySelector('.sx-flip-edge--r');
    /* the folio: beside the book on a desk, under it on a phone */
    const nowTexts = [textOf(paper.querySelector('.sx-flip-tally-now'))].filter(Boolean);
    const restNow = nowTexts.map((t) => t.data);
    const tallyOf = textOf(paper.querySelector('.sx-flip-tally-of'));
    if (tallyOf) tallyOf.data = '/ ' + pad2(K + 1);

    /* ---- the pages lying open (.is-on) and the pages that take the pointer (.is-hit) --- */
    let shownL = -9;      /* index into pages, or -1 = the end page */
    let shownR = -9;      /* index into pages, or -1 = the title page */
    let elL = null;
    let elR = null;
    let hitL = null;
    let hitR = null;
    function show(side, index) {
      const el = side < 0 ? (index < 0 ? endPlate : pages[index]) : (index < 0 ? titlePlate : pages[index]);
      if (side < 0) {
        if (index === shownL && el === elL) return;
        if (elL && elL !== el) elL.classList.remove('is-on');
        el.classList.add('is-on');
        elL = el;
        shownL = index;
      } else {
        if (index === shownR && el === elR) return;
        if (elR && elR !== el) elR.classList.remove('is-on');
        el.classList.add('is-on');
        elR = el;
        shownR = index;
      }
    }
    function hit(side, el) {
      if (side < 0) {
        if (el === hitL) return;
        if (hitL) hitL.classList.remove('is-hit');
        if (el) el.classList.add('is-hit');
        hitL = el;
      } else {
        if (el === hitR) return;
        if (hitR) hitR.classList.remove('is-hit');
        if (el) el.classList.add('is-hit');
        hitR = el;
      }
    }
    function clearShown() {
      pages.forEach((face) => face.classList.remove('is-on', 'is-hit'));
      titlePlate.classList.remove('is-on', 'is-hit');
      endPlate.classList.remove('is-on', 'is-hit');
      elL = null;
      elR = null;
      hitL = null;
      hitR = null;
      shownL = -9;
      shownR = -9;
    }

    /* ---- the catalogue: each page becomes its work's own anchor ------------------------- */
    const works = () => (ctx && ctx.works) || window.__bqWorks || null;
    const pageWork = new Array(N).fill(null);
    const imgOf = (i) => pages[i].querySelector('img');
    function adopt() {
      const w = works();
      const filled = w && typeof w.counts === 'function' && (w.counts().all | 0) > 0
        && typeof w.pick === 'function' && typeof w.anchor === 'function';
      if (filled) {
        const refs = pages.map((face) => {
          const m = REF.exec(String(face.getAttribute('data-work') || '').trim());
          return m ? { coll: m[1], index: Number(m[2]) } : null;
        });
        const found = refs.map((ref) => {
          const work = ref ? w.pick([ref])[0] : null;
          return work && work.coll === ref.coll && work.index === ref.index ? work : null;
        });
        const pool = found.filter(Boolean);
        const swapped = new Map();
        pages = pages.map((face, i) => {
          const work = found[i];
          if (!work) return face;
          pageWork[i] = work;
          const img = face.querySelector('img');
          const a = w.anchor(work, pool, pool.indexOf(work), img || document.createElement('span'));
          if (!a || a === face) return face;
          face.classList.forEach((name) => a.classList.add(name));
          a.classList.add('paper-decor');
          a.setAttribute('data-page', face.getAttribute('data-page'));
          if (img) {
            img.setAttribute('data-work', work.key || face.getAttribute('data-work'));
            if (typeof w.alt === 'function') img.alt = w.alt(work);
          }
          face.replaceWith(a);
          swapped.set(face, a);
          return a;
        });
        /* the shown and hit pages carry their classes over: follow them to their new anchors,
           and leave no class on a page that is neither */
        const re = (el) => (el && swapped.has(el) ? swapped.get(el) : el);
        elL = re(elL);
        elR = re(elR);
        hitL = re(hitL);
        hitR = re(hitR);
        pages.forEach((face) => {
          if (face !== elL && face !== elR) face.classList.remove('is-on');
          if (face !== hitL && face !== hitR) face.classList.remove('is-hit');
        });
      }
      primed = -9;
      chains.forEach(detach);
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---- the leaves in the air: a small pool of strip chains -------------------------------- */
    const chains = [];
    for (let c = 0; c < POOL; c += 1) {
      const top = document.createElement('div');
      top.className = 'sx-flip-leaf paper-decor';
      top.setAttribute('aria-hidden', 'true');
      top.style.display = 'none';
      const chain = { el: top, strips: [], shR: [], shL: [], tf: [], sr: [], sl: [], leaf: -1, front: '', back: '' };
      let parent = null;
      for (let k = 0; k < STRIPS; k += 1) {
        const strip = k === 0 ? top : document.createElement('div');
        if (k > 0) strip.className = 'sx-flip-s';
        strip.style.setProperty('--k', String(k));
        const front = document.createElement('b');
        const back = document.createElement('b');
        front.className = 'sx-flip-f sx-flip-fR';
        back.className = 'sx-flip-f sx-flip-fL';
        const frontShade = document.createElement('i');
        const backShade = document.createElement('i');
        front.appendChild(frontShade);
        back.appendChild(backShade);
        strip.appendChild(front);
        strip.appendChild(back);
        if (parent) parent.appendChild(strip);
        parent = strip;
        chain.strips.push(strip);
        chain.shR.push(frontShade);
        chain.shL.push(backShade);
      }
      book.insertBefore(top, book.querySelector('.sx-flip-fold'));
      chains.push(chain);
    }

    /* ---- geometry (measure) -------------------------------------------------------------- */
    let pw = 0;           /* a page, css px */
    let ph = 0;
    let bookX = 0;        /* the book's left and top inside the scene */
    let bookY = 0;
    let fit = 1;
    let dpr = 1;
    let live = false;
    let edgeBase = EDGE_BASE;
    let edgeStep = EDGE_STEP;

    /* ---- the covers: fetched sharp and decoded only near the reader ---------------------- */
    const loaded = new Uint8Array(N);   /* 1: sharpened (srcset and sizes), 2: warmed (eager, decoded) */
    let sizes = '';
    let primed = -9;
    /* Past the 320 px thumbnail the original comes in (the browser picks it by sizes and DPR).
       An original that fails falls back to the thumbnail, and any leaf carrying it lets go. */
    function sharpen(i) {
      const img = imgOf(i);
      if (!img || !sizes) return;
      if (loaded[i] & 1) {
        if (img.hasAttribute('srcset') && img.getAttribute('sizes') !== sizes) img.setAttribute('sizes', sizes);
        return;
      }
      const w = works();
      const work = pageWork[i];
      if (!work || !w || typeof w.full !== 'function' || typeof w.thumb !== 'function'
        || work.type !== 'image' || !(work.w > THUMB_W)) return;
      loaded[i] |= 1;
      if (img.hasAttribute('srcset')) return;
      const thumb = w.thumb(work);
      img.addEventListener('error', () => {
        img.removeAttribute('srcset');
        img.removeAttribute('sizes');
        if (img.getAttribute('src') !== thumb) img.setAttribute('src', thumb);
        chains.forEach(detach);
        if (ctx && ctx.wake) ctx.wake();
      }, { once: true });
      img.setAttribute('sizes', sizes);
      img.setAttribute('srcset', thumb + ' ' + THUMB_W + 'w, ' + w.full(work) + ' ' + work.w + 'w');
      /* already warmed on its thumbnail: decode the sharp one too, before its spread opens */
      if ((loaded[i] & 2) && typeof img.decode === 'function') img.decode().catch(() => {});
    }
    function warm(i) {
      if (loaded[i] & 2) return;
      const img = imgOf(i);
      if (!img) return;
      loaded[i] |= 2;
      if (img.loading !== 'eager') img.loading = 'eager';
      if (typeof img.decode === 'function') img.decode().catch(() => {});
    }
    /* the spread on show, one behind and two ahead: pages 2s-3 … 2(s+AHEAD) */
    function prime(spread) {
      if (spread === primed) return;
      primed = spread;
      const from = Math.max(0, 2 * spread - 3);
      const to = Math.min(N - 1, 2 * (spread + AHEAD));
      for (let i = from; i <= to; i += 1) {
        sharpen(i);
        warm(i);
      }
    }
    /* a leaf's picture: the one its page already shows (decoded, in the cache), else the
       thumbnail; never a picture that failed */
    function srcOf(i) {
      const img = imgOf(i);
      if (img && img.complete && img.naturalWidth > 0 && img.currentSrc) return img.currentSrc;
      const w = works();
      const work = pageWork[i];
      if (work && w && typeof w.thumb === 'function') return rooted(w.thumb(work));
      return rooted(img ? img.getAttribute('src') : '');
    }

    /* ---- the turn ------------------------------------------------------------------------- */
    const gap = K > 1 ? (CLOSE - OPEN) / (K - 1 + TURN) : CLOSE - OPEN;
    const span = K > 1 ? TURN * gap : CLOSE - OPEN;
    const turnOf = (j, p) => smoother(clamp01((p - (OPEN + j * gap)) / span));
    const T = new Float32Array(K);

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

    /* a chain takes on leaf j: page 2j+1 on its back (lying left), 2j+2 on its front (right) */
    function attach(chain, j) {
      const back = cssUrl(srcOf(2 * j));
      const front = cssUrl(srcOf(2 * j + 1));
      if (back !== chain.back) { chain.back = back; chain.el.style.setProperty('--sx-flip-back', back); }
      if (front !== chain.front) { chain.front = front; chain.el.style.setProperty('--sx-flip-front', front); }
      for (let k = 0; k < STRIPS; k += 1) {
        chain.tf[k] = '';
        chain.sr[k] = '';
        chain.sl[k] = '';
      }
      chain.leaf = j;
      chain.el.style.display = '';
    }
    function detach(chain) {
      if (chain.leaf < 0 && chain.el.style.display === 'none') return;
      chain.leaf = -1;
      chain.el.style.display = 'none';
    }

    const EDGE = new Float32Array(STRIPS + 1);
    function paint(chain, a, lead) {
      let prev = 0;
      for (let k = 0; k < STRIPS; k += 1) {
        const phi = bend(a, lead, (k + 0.5) / STRIPS);
        const tf = k === 0
          ? 'translateZ(' + LIFT + 'px) rotateY(' + (-phi).toFixed(2) + 'deg)'
          : 'rotateY(' + (prev - phi).toFixed(2) + 'deg)';
        prev = phi;
        if (tf !== chain.tf[k]) {
          chain.tf[k] = tf;
          chain.strips[k].style.transform = tf;
        }
      }
      for (let e = 0; e <= STRIPS; e += 1) EDGE[e] = bend(a, lead, e / STRIPS);
      for (let k = 0; k < STRIPS; k += 1) {
        const s0 = k / STRIPS;
        const s1 = (k + 1) / STRIPS;
        const gR = grad(tone(EDGE[k], s0, false), tone(EDGE[k + 1], s1, false));
        if (gR !== chain.sr[k]) {
          chain.sr[k] = gR;
          chain.shR[k].style.background = gR;
        }
        /* the back face is turned over, so its left edge is the strip's right edge */
        const gL = grad(tone(EDGE[k + 1], s1, true), tone(EDGE[k], s0, true));
        if (gL !== chain.sl[k]) {
          chain.sl[k] = gL;
          chain.shL[k].style.background = gL;
        }
      }
    }

    /* ---- the curl follows the scroll; the hover peek ------------------------------------------- */
    let dir = 1;          /* +1 the scroll goes on, -1 it goes back */
    let curl = 1;         /* eased toward dir */
    const peek = { leaf: -1, side: 0, amt: 0 };
    const hover = { on: false, xn: 0, yn: 0 };
    let spread = -1;
    let lifted = -1;      /* leaves off the right-hand side, turned or in the air: each one is heard */
    let edgeKey = '';
    let lastP = 0;
    let pinned = false;

    /* The scene's rect is read on pointerenter, after a measure and once after the card pins
       (a pinned card does not move), never per scroll. */
    let rect = null;
    let rectDirty = true;
    function sample(event) {
      if (!(pw > 0)) return;
      if (rectDirty || !rect) {
        rect = (book.parentElement || stage).getBoundingClientRect();
        rectDirty = false;
      }
      const x = (event.clientX - rect.left) / fit;
      const y = (event.clientY - rect.top) / fit;
      hover.xn = (x - (bookX + pw)) / pw;
      hover.yn = (y - bookY) / ph;
      hover.on = Math.abs(hover.xn) <= 1.03 && hover.yn >= -0.03 && hover.yn <= 1.03;
    }
    const mouse = (event) => ctx && ctx.fine && (!event.pointerType || event.pointerType === 'mouse');
    const onEnter = (event) => {
      if (!mouse(event)) return;
      rectDirty = true;
      sample(event);
      ctx.wake();
    };
    const onMove = (event) => {
      if (!mouse(event)) return;
      const was = hover.on;
      const xn = hover.xn;
      sample(event);
      if (hover.on || was) {
        if (hover.on !== was || Math.abs(hover.xn - xn) > 0.004) ctx.wake();
      }
    };
    const onLeave = () => {
      if (!hover.on) return;
      hover.on = false;
      ctx.wake();
    };
    stage.addEventListener('pointerenter', onEnter, { passive: true });
    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave, { passive: true });

    function goLive() {
      if (live) return;
      live = true;
      stage.classList.add('is-live');
    }

    const renderer = {
      measure(geom) {
        fit = geom && geom.fit > 0 ? geom.fit : 1;
        dpr = geom && geom.dpr > 0 ? geom.dpr : 1;
        pw = titlePlate.offsetWidth || 0;
        ph = titlePlate.offsetHeight || 0;
        bookX = book.offsetLeft || 0;
        bookY = book.offsetTop || 0;
        rectDirty = true;
        /* the page edges: thinner on a phone, so the book stays inside the content box */
        const cs = window.getComputedStyle(book);
        const base = parseFloat(cs.getPropertyValue('--sx-flip-edge-base'));
        const step = parseFloat(cs.getPropertyValue('--sx-flip-edge-step'));
        edgeBase = Number.isFinite(base) && base >= 0 ? base : EDGE_BASE;
        edgeStep = Number.isFinite(step) && step >= 0 ? step : EDGE_STEP;
        edgeKey = '';
        /* the picture is drawn CROP x the page, at the card's own scale (a large monitor draws
           the card up to three times larger): past the thumbnail the original comes in */
        const next = pw > 0 ? Math.ceil(pw * CROP * fit) + 'px' : '';
        if (next !== sizes) {
          sizes = next;
          for (let i = 0; i < N; i += 1) if (loaded[i] & 1) sharpen(i);
        }
        /* a new size: every leaf repaints from scratch */
        chains.forEach((chain) => {
          for (let k = 0; k < STRIPS; k += 1) {
            chain.tf[k] = '';
            chain.sr[k] = '';
            chain.sl[k] = '';
          }
        });
      },

      render(state) {
        const s = state || {};
        const ps = clamp01(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0);
        const dt = Number.isFinite(s.dt) && s.dt > 0 ? Math.min(s.dt, 64) : 16.7;
        const v = Number(s.v) || 0;
        const active = s.active !== false;
        const enter = Number(s.enter) || 0;
        lastP = clamp01(Number(s.p) || 0);
        goLive();
        /* a pinned card stands still: its rect is read again once, on the next pointer move */
        const nowPinned = active && enter >= 1;
        if (nowPinned !== pinned) {
          pinned = nowPinned;
          rectDirty = true;
        }

        /* the curl leads in the direction the scroll is going */
        if (v > 0.02) dir = 1;
        else if (v < -0.02) dir = -1;
        curl += (dir - curl) * (1 - Math.exp(-dt / LEAD_MS));
        if (Math.abs(dir - curl) < 0.01) curl = dir;

        /* where every leaf is: 0 lying on the left, 1 on the right */
        let turned = 0;
        let lifted = 0;
        let nR = 0;
        for (let j = 0; j < K; j += 1) {
          const t = turnOf(j, ps);
          T[j] = t;
          if (t >= 1) turned += 1;
          if (t > 0) lifted += 1;
          nR += t;
        }

        /* the peek: only on a pinned card, while every leaf lies still, on the page under the pointer */
        let want = -1;
        let wantSide = 0;
        let wantAmt = 0;
        if (pinned && hover.on && ctx.fine && lifted === turned) {
          if (hover.xn < 0 && lifted < K) { want = lifted; wantSide = -1; }
          else if (hover.xn >= 0 && turned > 0) { want = turned - 1; wantSide = 1; }
          if (want >= 0) {
            const edge = clamp01((Math.abs(hover.xn) - 0.3) / 0.7);
            wantAmt = PEEK_MIN + (PEEK_MAX - PEEK_MIN) * Math.pow(edge, 1.3);
          }
        }
        /* a peeked leaf that is no longer on top of its side lets go at once */
        if (peek.leaf >= 0) {
          const t = T[peek.leaf];
          const onTop = peek.side < 0 ? (peek.leaf === lifted || (t > 0 && t < 1)) : (peek.leaf === turned - 1 || (t > 0 && t < 1));
          if (!onTop || !pinned) { peek.leaf = -1; peek.side = 0; peek.amt = 0; }
        }
        const kp = 1 - Math.exp(-dt / PEEK_MS);
        if (peek.leaf >= 0 && (want !== peek.leaf || wantSide !== peek.side)) {
          peek.amt += (0 - peek.amt) * kp;
          if (peek.amt < 0.05) { peek.leaf = -1; peek.side = 0; peek.amt = 0; }
        }
        if (peek.leaf < 0 && want >= 0) { peek.leaf = want; peek.side = wantSide; peek.amt = 0; }
        let peekMoving = false;
        if (peek.leaf >= 0) {
          const target = peek.leaf === want && peek.side === wantSide ? wantAmt : 0;
          peek.amt += (target - peek.amt) * kp;
          if (Math.abs(target - peek.amt) < 0.03) peek.amt = target;
          else peekMoving = true;
          if (peek.amt <= 0 && target <= 0) { peek.leaf = -1; peek.side = 0; peek.amt = 0; }
        }

        /* each leaf's angle: 180 on the left, 0 on the right */
        const angleOf = (j) => {
          let a = 180 * (1 - T[j]);
          if (j === peek.leaf && peek.amt > 0) a = peek.side < 0 ? Math.min(a, 180 - peek.amt) : Math.max(a, peek.amt);
          return a;
        };

        /* the pages lying open: under the top leaf of each side, or a plate */
        let leftLeaf = lifted;
        if (peek.leaf >= 0 && peek.side < 0 && peek.leaf === leftLeaf && peek.amt > 0) leftLeaf += 1;
        let rightLeaf = turned - 1;
        if (peek.leaf >= 0 && peek.side > 0 && peek.leaf === rightLeaf && peek.amt > 0) rightLeaf -= 1;
        show(-1, leftLeaf < K ? 2 * leftLeaf : -1);
        show(1, rightLeaf >= 0 ? 2 * rightLeaf + 1 : -1);

        /* the pointer goes to the cover the eye is on: a peeked leaf's own page, a turning
           leaf's page on the side it is over, else the page lying open */
        let hl = elL;
        let hr = elR;
        if (peek.leaf >= 0 && peek.amt > 0) {
          if (peek.side < 0) hl = pages[2 * peek.leaf];
          else hr = pages[2 * peek.leaf + 1];
        }
        for (let j = 0; j < K; j += 1) {
          const t = T[j];
          if (t > 0 && t < 1) {
            if (t <= 0.5) hl = pages[2 * j];
            else hr = pages[2 * j + 1];
          }
        }
        hit(-1, hl);
        hit(1, hr);

        /* leaves in the air: a chain each; a chain whose leaf has landed lets go */
        chains.forEach((chain) => {
          if (chain.leaf < 0) return;
          const a = angleOf(chain.leaf);
          if (!(a > 0.01 && a < 179.99)) detach(chain);
        });
        for (let j = 0; j < K; j += 1) {
          const a = angleOf(j);
          if (!(a > 0.01 && a < 179.99)) continue;
          let chain = null;
          for (let c = 0; c < chains.length; c += 1) if (chains[c].leaf === j) chain = chains[c];
          if (!chain) {
            for (let c = 0; c < chains.length && !chain; c += 1) if (chains[c].leaf < 0) chain = chains[c];
            if (!chain) continue;
            attach(chain, j);
          }
          const turning = T[j] > 0 && T[j] < 1;
          paint(chain, a, turning ? -curl : (j === peek.leaf && peek.side > 0 ? 1 : -1));
        }

        /* the spread the reader is on: a leaf past upright already counts */
        let now = turned;
        let up = turned;
        for (let j = 0; j < K; j += 1) {
          if (T[j] > 0.5 && T[j] < 1) now += 1;
          if (T[j] > 0.12 && T[j] < 1) up += 1;
        }
        if (up !== lifted) {
          lifted = up;
          ctx.cue?.('page', { gap: 0.16 });
        }
        if (now !== spread) {
          spread = now;
          const label = pad2(now + 1);
          nowTexts.forEach((t) => { if (t.data !== label) t.data = label; });
        }

        /* the covers come in as the card comes near, a few spreads at a time */
        if (enter > 0 || active) prime(now);

        /* the page edges: as thick as the leaves lying on each side */
        const wl = (edgeBase + (K - nR) * edgeStep).toFixed(2);
        const wr = (edgeBase + nR * edgeStep).toFixed(2);
        const key = wl + '|' + wr;
        if (key !== edgeKey) {
          edgeKey = key;
          put(edgeL, 'width', wl + 'px');
          put(edgeR, 'width', wr + 'px');
        }

        return active && (curl !== dir || peekMoving);
      },

      /* keyboard focus lands in the middle of the rest that shows that page */
      focusExact: true,
      focusProgress(el) {
        const face = el && el.closest ? el.closest('.sx-flip-face, .sx-flip-plate') : null;
        if (!face) return lastP;
        let s = -1;
        if (face === titlePlate) s = 0;
        else if (face === endPlate) s = K;
        else {
          const n = Number(face.getAttribute('data-page'));
          if (n > 0) s = n % 2 ? (n - 1) / 2 : n / 2;
        }
        if (s < 0) return lastP;
        if (s === 0) return OPEN / 2;
        if (s >= K) return (CLOSE + 1) / 2;
        const from = OPEN + (s - 1) * gap + span;
        const to = OPEN + s * gap;
        return clamp01((from + to) / 2);
      },

      reset() {
        live = false;
        stage.classList.remove('is-live');
        chains.forEach(detach);
        clearShown();
        drop(edgeL, 'width');
        drop(edgeR, 'width');
        edgeKey = '';
        nowTexts.forEach((t, i) => { t.data = restNow[i]; });
        spread = -1;
        peek.leaf = -1;
        peek.side = 0;
        peek.amt = 0;
        hover.on = false;
        pinned = false;
        rectDirty = true;
        dir = 1;
        curl = 1;
      },

      destroy() {
        renderer.reset();
        stage.removeEventListener('pointerenter', onEnter);
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerleave', onLeave);
        chains.forEach((chain) => chain.el.remove());
      }
    };

    const w = works();
    if (w && typeof w.ready === 'function') w.ready().then(adopt, adopt);
    else adopt();
    return renderer;
  });
})();
