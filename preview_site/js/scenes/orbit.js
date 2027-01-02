/* Scene: orbit (catalogue O) — the home card #orbit, "What I do" (home chunk).
   The four services ride a large tilted orbit around his name, written in Liana at the
   centre: the catalogue's orbit at full card. Each service is a real piece of its work:
   a logo, a book cover and a photograph (works.anchor: a plain click opens the
   lightbox, a modified click the work page) and a website he built (the live site, in a
   new tab).

   p 0 -> 1 (1.6 card heights) steps through the services, a quarter each. The current
   one comes to the front of the orbit on a spring that swings a little past and settles
   (stiffness 110/s², damping ratio .68), and inside each quarter the orbit drifts a few
   degrees with the scroll, so the scroll is felt the whole way. The caption beside the
   orbit (under it on a phone) names the front service (its name, its one-line
   description, on desktop its sentence, and its three points); a four-step meter fills
   with p. Only the front picture is labelled (its number, then its name, fading in as it
   comes round), so no label lands on his name or on the ring; the near pictures are
   whole, the one behind his name faint. A fine pointer tilts the orbit's
   plane toward itself and lifts the picture under it. RTL: the orbit turns the other way
   (the next service arrives from the left).

   Resting state (no renderer, and p = 1): the fourth service in front, its caption
   shown, the meter full, the ring drawn as a still ellipse. */
(function sceneOrbit() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('orbit')) return;

  const TAU = Math.PI * 2;
  const SPRING_K = 110;                            // stiffness, 1/s²
  const SPRING_C = 2 * 0.68 * Math.sqrt(SPRING_K); // damping ratio .68: one small swing past, then still
  const STILL_PX = 0.08;                           // nearer than this (px at the ring) counts as resting
  const DRIFT = 0.12;                              // radians the orbit drifts across one quarter of p
  const TICKS = 72;                                // a dial of 72 ticks turns with the services (O)
  const POP = 0.18;                                // the front picture is this much larger
  const LIFT = 0.06;                               // and the one under a fine pointer this much
  const NAME_EM = 6.53;                            // "Barakat Qurtas" in Liana is 6.53 em wide (Liana.ttf advances)
  const NAME_LOW = 0.372;                          // and its lowest loop hangs this far under its middle
  const PANEL_IN = 80;                            // ms: the caption's time constants, in and out
  const PANEL_OUT = 40;
  const LIGHT_MS = 90;                             // ms: a pointer's lift
  const THUMB_W = 320;                             // a gallery thumbnail's own width, px

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);

  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }
  function parseRef(value) {
    const m = /^([a-z]+)\/(\d+)$/.exec(String(value || '').trim());
    return m ? { coll: m[1], index: Number(m[2]) } : null;
  }

  S.define('orbit', function orbit(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const space = stage && stage.querySelector('.sx-orb-space');
    const satEls = space ? Array.prototype.slice.call(space.querySelectorAll('.sx-orb-sat')) : [];
    const panelEls = stage ? Array.prototype.slice.call(stage.querySelectorAll('.sx-orb-panel')) : [];
    const COUNT = Math.min(satEls.length, panelEls.length);
    if (!stage || !space || COUNT < 2) return { render() { return false; } };
    const STEP = TAU / COUNT;

    const svg = space.querySelector('.sx-orb-ring');
    const ringBack = space.querySelector('.sx-orb-ring-back');
    const ringFront = space.querySelector('.sx-orb-ring-front');
    const tickBack = space.querySelector('.sx-orb-tick-back');
    const tickFront = space.querySelector('.sx-orb-tick-front');
    const nameEl = space.querySelector('.sx-orb-name');
    const nowNode = textOf(stage.querySelector('.sx-orb-now'));
    const segs = Array.prototype.slice.call(stage.querySelectorAll('.sx-orb-seg > span'));
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const fine = () => !!(ctx && ctx.fine);

    /* the still ellipse the markup draws for the resting card, given back on reset */
    const restRing = {
      box: svg ? svg.getAttribute('viewBox') : null,
      back: ringBack ? ringBack.getAttribute('d') : null,
      front: ringFront ? ringFront.getAttribute('d') : null
    };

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
    function flag(el, cls, on) {
      if (!el) return;
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      const v = on ? 1 : 0;
      if (m['.' + cls] === v) return;
      m['.' + cls] = v;
      el.classList.toggle(cls, !!on);
    }

    const sats = satEls.slice(0, COUNT).map((el, i) => ({ el, i, hv: 0, w: 0 }));
    const panels = panelEls.slice(0, COUNT).map((el, i) => ({ el, i, o: i === COUNT - 1 ? 1 : 0 }));

    /* ---------- the pictures become the works' own links ---------- */
    /* Each service shows three of its works, new on every visit (owner, 2026-11-29: "more
       works, and new ones on every visit, none again until all have been seen"): while its
       quarter passes in front, its picture turns over to the next with the scroll (a third
       of the quarter each, a short cross-fade); a service already passed shows its last,
       one still to come its first, so the resting card (p = 1) shows each service's last.
       They are drawn from the works the home may show (works.pool: no official or
       political piece), those this device has not been shown first (works.fresh, a pool
       per service), in the proportion of the service's picture: square marks, a book's
       page for editorial (two of this card's own covers, works.deal, and a poster or a
       post), a photograph's for photo & film (photographs and films). The website stays
       one. */
    const PER = 3;
    const FADE_MS = 120;                             // the cross-fade's time constant
    let adopted = false;
    function adopt() {
      const ready = works && typeof works.pick === 'function' && typeof works.anchor === 'function'
        && typeof works.counts === 'function' && (works.counts().all | 0) > 0;
      if (!ready || adopted) return;
      adopted = true;
      const shape = (lo, hi) => (work) => !!work && work.w > 0 && work.h > 0 && work.w / work.h >= lo && work.w / work.h <= hi;
      const poolOf = (tab, keep) => {
        let list = [];
        try { list = typeof works.pool === 'function' ? works.pool(tab) || [] : []; } catch (e) { list = []; }
        return list.filter(keep);
      };
      const drawn = (key, pool, n) => {
        let hand = [];
        if (typeof works.fresh === 'function') {
          try { hand = (works.fresh(key, pool, n) || []).filter((w) => pool.indexOf(w) >= 0); } catch (e) { hand = []; }
        }
        return hand.length ? hand : pool.slice(0, n);
      };
      /* a service's works for the visit, from the work its markup names */
      function stackOf(work, ref) {
        if (work.tab === 'logo') return drawn('orbit:identity', poolOf('logo', shape(0.9, 1.1)), PER);
        if (work.tab === 'image') {
          return drawn('orbit:photo', poolOf('image', shape(0.6, 0.8)).concat(poolOf('video', shape(0.5, 0.85))), PER);
        }
        if (work.tab === 'book') {
          let books = [ref, { coll: 'book', index: 33 }];
          if (typeof works.deal === 'function') {
            try { books = works.deal(sheet, books) || books; } catch (e) { /* the markup's own */ }
          }
          books = works.pick(books).filter((w) => w && w.coll === 'book');
          const other = drawn('orbit:editorial', poolOf('posters', shape(0.6, 0.8)).concat(poolOf('social', shape(0.6, 0.8))), 1);
          return books.slice(0, 1).concat(other, books.slice(1, 2)).filter(Boolean);
        }
        return [];
      }
      const found = [];
      sats.forEach((s) => {
        const link = s.el.querySelector('a.sx-orb-link[data-work]');
        const ref = link ? parseRef(link.getAttribute('data-work')) : null;
        const work = ref ? works.pick([ref])[0] : null;
        if (!link || !work) return;
        let list = [];
        try { list = stackOf(work, ref); } catch (e) { list = []; }
        if (!list.length) list = [work];
        found.push({ s, link, list });
      });
      const pool = [];
      found.forEach((f) => f.list.forEach((w) => { if (pool.indexOf(w) < 0) pool.push(w); }));
      found.forEach((f) => {
        const anchors = [];
        f.list.forEach((work) => {
          /* the work's own picture: its alt text follows the language (data-work) */
          const img = typeof works.img === 'function' ? works.img(work) : null;
          const a = works.anchor(work, pool, pool.indexOf(work), img || document.createElement('span'));
          if (!a) return;
          f.link.classList.forEach((cls) => a.classList.add(cls));
          a.classList.add('paper-decor');
          anchors.push(a);
        });
        if (!anchors.length) return;
        f.link.replaceWith.apply(f.link, anchors);
        f.s.stack = anchors.map((a, k) => ({ a, o: k === anchors.length - 1 ? 1 : 0 }));
        f.s.at = -1;
        turnTo(f.s, anchors.length - 1);
        f.s.stack.forEach((it) => flag(it.a, 'is-off', it.o === 0));
      });
    }
    /* the work on show takes the keyboard and the pointer; the others step out of both */
    function turnTo(s, at) {
      if (!s.stack || s.at === at) return;
      s.at = at;
      s.stack.forEach((it, k) => {
        if (k === at) {
          it.a.removeAttribute('tabindex');
          it.a.removeAttribute('aria-hidden');
        } else {
          it.a.setAttribute('tabindex', '-1');
          it.a.setAttribute('aria-hidden', 'true');
        }
      });
    }
    /* each service's work for this p, and the cross-fade toward it */
    function paintStacks(ps, ch, dt, snap) {
      let moving = false;
      const q = clamp(ps * COUNT - ch, 0, 0.999);
      const k = snap ? 1 : 1 - Math.exp(-dt / FADE_MS);
      sats.forEach((s) => {
        if (!s.stack || s.stack.length < 2) return;
        const n = s.stack.length;
        turnTo(s, s.i < ch ? n - 1 : s.i > ch ? 0 : Math.min(n - 1, Math.floor(q * n)));
        s.stack.forEach((it, j) => {
          const goal = j === s.at ? 1 : 0;
          if (it.o !== goal) {
            it.o += (goal - it.o) * k;
            if (Math.abs(goal - it.o) < 0.01) it.o = goal;
            if (it.o !== goal) moving = true;
          }
          put(it.a, 'opacity', it.o.toFixed(3));
          flag(it.a, 'is-off', it.o === 0 && goal === 0);
        });
      });
      return moving;
    }

    /* The front picture is drawn half as large again, and a large monitor scales the whole
       card: where that passes the thumbnail, the work on show in front asks for its original,
       and no other does (an original that fails gives its thumbnail back: works.js). */
    let sharpKey = '';
    function sharpen() {
      const s = sats[chapter];
      const it = s && s.stack ? s.stack[s.at] : null;
      if (!it || !s.w) return;
      const key = chapter + '|' + s.at + '|' + unit.toFixed(1) + '|' + fit;
      if (key === sharpKey) return;
      sharpKey = key;
      const need = Math.ceil(unit * s.w * nearest * (1 + POP) * fit);
      const img = it.a.querySelector('img[srcset]');
      if (img && need * dpr > THUMB_W * 1.1) img.sizes = need + 'px';
    }

    /* the website's name follows the language (it is a proper name in most of them) */
    const siteLinks = Array.prototype.slice.call(space.querySelectorAll('a.sx-orb-link[data-orb-site]'));
    function relabel() {
      siteLinks.forEach((a) => {
        const host = a.getAttribute('data-orb-site') || '';
        const label = ctx.t('sites.sun.title', 'Sun of Erbil') + ' — ' + host;
        if (a.getAttribute('aria-label') !== label) a.setAttribute('aria-label', label);
      });
    }
    const unLanguage = ctx && typeof ctx.onLanguage === 'function'
      ? ctx.onLanguage(() => { relabel(); ctx.wake(); })
      : null;

    /* ---------- geometry (space px) ---------- */
    let W = 0;
    let H = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    let F = 1;
    let unit = 80;
    let tauMin = 0.12;
    let tauMax = 0.3;
    let tauRest = 0.24;
    let phone = false;
    let wide = false;          // the caption stands at the orbit's side, the title over it
    let widest = 1.44;         // the widest picture, in units (read in a wide window only)
    let foot = 0;              // the front picture's label, where the stylesheet says how high it is
    let nearest = 1.31;        // how much larger the perspective draws the front picture
    let fit = 1;               // the card's own scale, and the screen's
    let dpr = 1;
    let dir = -1;              // the next service arrives from the right (from the left in RTL)
    let chapter = -1;
    let target = Math.PI / 2;
    let theta = NaN;
    let omega = 0;
    let tau = NaN;
    let roll = 0;
    let ringKey = '';
    let tickKey = '';
    let live = false;
    let hover = -1;
    const pointer = { inside: false, nx: 0, ny: 0, rect: null, at: NaN };

    const targetOf = (ch) => Math.PI / 2 - dir * ch * STEP;

    function goLive(on) {
      if (live === on) return;
      live = on;
      space.classList.toggle('is-live', on);
    }

    function forget() {
      ringKey = '';
      tickKey = '';
    }

    /* Fit the orbit to its space (O). The pictures resting at the sides and his name share
       the width: the pictures take the size the height gives them as long as his name
       keeps its floor between them, and the radius is what is left, so the side pictures
       end just inside the space. The tilt comes from the height, so the back picture's top
       and the front picture's label both stay inside; the orbit is centred on its real
       extent (the front picture's lift and label below, the back picture above).
       In a wide window the space is the card's whole height, nearly square on a small phone
       and twice as wide as high on a large monitor: the pictures take a quarter of it and the
       plane tilts as far as it must to fill it. An upright monitor has height to spare too:
       past a phone's and a tablet's measures (112) the pictures go on growing, and his name
       and the tilt with them (tall, 0 to 1). */
    function place() {
      const half = wide ? widest / 2 : phone ? 0.475 : 0.72;  // half the widest picture (the screen), in units
      const rtlNow = dir > 0;
      const label = foot || (phone ? (rtlNow ? 38 : 32) : (rtlNow ? 44 : 38));  // the front label: number over name
      const edge = wide ? 6 : phone ? 4 : 10;          // a side picture's margin to the space's edge
      const air = wide ? 12 : phone ? 10 : 18;         // the air between a side picture and his name
      const nameMin = phone ? Math.min(W * 0.5, 170) : Math.min(W * (wide ? 0.46 : 0.42), 320);
      unit = wide ? clamp(H * 0.24 + 14, 40, 210) : phone ? clamp(H * 0.25, 54, 172) : clamp(H * 0.21, 64, 140);
      unit = Math.min(unit, Math.max(40, (W / 2 - edge - air - nameMin / 2) / (2 * half)));
      const tall = phone ? clamp((unit - 112) / 60, 0, 1) : 0;
      R = Math.max(40, Math.min(W / 2 - half * unit - edge, wide ? 900 : 560));
      F = R * 4.2;
      /* his name between the side pictures, never under one; where the orbit is drawn large
         the paper beside his name grows with it */
      const nameMax = wide ? Math.min(R * 1.4, 560) : phone ? 200 + 120 * tall : 440;
      const nameW = Math.max(0, Math.min(nameMax, 2 * (R - half * unit - air - (wide ? 4 : 8 * tall))));
      let sf = F / (F - R);
      let sb = F / (F + R);
      let top = 0;
      let bottom = 0;
      let b = 0;
      /* a steep plane brings its front less near: where the height is to be filled the tilt is
         solved for the depth it really has */
      for (let turn = 0; turn < (wide || tall ? 4 : 1); turn += 1) {
        if (turn) {
          const depth = R * Math.cos(tauMax);
          sf = F / (F - depth);
          sb = F / (F + depth);
        }
        top = (unit / 2) * sb + 6;
        bottom = (unit / 2 + label) * sf * (1 + POP) + 6;
        b = clamp((H - top - bottom) / (sf + sb), R * 0.08, R * (wide ? 0.84 : phone ? 0.72 + 0.12 * tall : 0.5));
        tauMax = Math.asin(clamp(b / R, 0, 1));
      }
      tauMin = tauMax * 0.45;
      /* where the height is to be filled the orbit rests nearly full; on a phone gently, but as
         steep as it takes to keep the front picture under his name */
      const near = F / (F - R * Math.cos(tauMax));
      const under = Math.asin(clamp(((unit / 2) * (1 + POP) + (NAME_LOW * nameW / NAME_EM + 2) / near) / R, 0, 1));
      tauRest = wide ? tauMax * 0.98 : phone ? clamp(under, tauMax * (0.8 + 0.16 * tall), tauMax * 0.98) : tauMax * 0.8;
      nearest = F / (F - R * Math.cos(tauRest));
      const used = top + b * (sf + sb) + bottom;
      cx = W / 2;
      cy = Math.max(0, (H - used) / 2) + top + b * sb;
      put(space, '--sx-orb-unit', unit.toFixed(1) + 'px');
      put(space, '--sx-orb-name', (nameW / NAME_EM).toFixed(2) + 'px');
      put(nameEl, 'transform', 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,-50%)');
      if (svg) svg.setAttribute('viewBox', '0 0 ' + W.toFixed(1) + ' ' + H.toFixed(1));
    }

    /* a point on the orbit: tilt the plane, roll it, then perspective (O) */
    const P = { x: 0, y: 0, z: 0, s: 1 };
    let sT = 0;
    let cT = 1;
    let sR = 0;
    let cR = 1;
    function project(phi, r) {
      const px = r * Math.cos(phi);
      const pd = r * Math.sin(phi);
      const y = pd * sT;
      const z = pd * cT;
      const xr = px * cR - y * sR;
      const yr = px * sR + y * cR;
      const s = F / (F - z);
      P.x = cx + xr * s;
      P.y = cy + yr * s;
      P.z = z;
      P.s = s;
      return P;
    }

    /* the orbit line: the half behind his name dotted, the near half solid */
    function drawRing() {
      if (!ringBack || !ringFront) return;
      let back = '';
      let front = '';
      let side = 0;
      const steps = 144;
      for (let k = 0; k <= steps; k++) {
        project((k / steps) * TAU, R);
        const pt = P.x.toFixed(1) + ' ' + P.y.toFixed(1);
        const s = P.z >= 0 ? 1 : -1;
        if (s !== side) {
          if (side === 1) front += 'L' + pt;
          else if (side === -1) back += 'L' + pt;
          if (s === 1) front += 'M' + pt;
          else back += 'M' + pt;
          side = s;
        } else if (s === 1) front += 'L' + pt;
        else back += 'L' + pt;
      }
      ringBack.setAttribute('d', back);
      ringFront.setAttribute('d', front);
    }

    /* the dial: long marks between the services, a short one every five degrees */
    function drawTicks() {
      if (!tickBack || !tickFront) return;
      let back = '';
      let front = '';
      for (let k = 0; k < TICKS; k++) {
        const phi = theta + dir * (k / TICKS) * TAU;
        const major = k % 18 === 9;
        const mid = k % 6 === 0;
        const r0 = R * (major ? 0.93 : 0.978);
        const r1 = R * (major ? 1.08 : mid ? 1.036 : 1.014);
        project(phi, r0);
        const x0 = P.x;
        const y0 = P.y;
        const z = P.z;
        project(phi, r1);
        const seg = 'M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + 'L' + P.x.toFixed(1) + ' ' + P.y.toFixed(1);
        if (z >= 0) front += seg;
        else back += seg;
      }
      tickBack.setAttribute('d', back);
      tickFront.setAttribute('d', front);
    }

    /* the pictures: nearer is larger; the near ones are whole (the ring never shows through
       them), the one behind his name faint and passing under it. Only the front one is
       labelled: its number as it comes round, then its name; the pictures at the sides
       carry none, where the ring and the dial pass. */
    function paintSats() {
      for (let n = 0; n < sats.length; n++) {
        const s = sats[n];
        const phi = theta + dir * s.i * STEP;
        project(phi, R);
        const depth = Math.sin(phi);                    // 1 at the front, -1 behind his name
        const pop = smooth(clamp((depth - 0.55) / 0.45, 0, 1));
        const scale = P.s * (1 + POP * pop + LIFT * s.hv);
        put(s.el, 'transform', 'translate3d(' + P.x.toFixed(1) + 'px,' + P.y.toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + scale.toFixed(4) + ')');
        put(s.el, 'opacity', (0.4 + 0.6 * smooth(clamp((depth + 0.8) / 0.6, 0, 1))).toFixed(3));
        put(s.el, 'z-index', String(depth >= 0 ? 1001 + Math.round(depth * 400) : 999 + Math.round(depth * 400)));
        put(s.el, '--sx-orb-no-o', smooth(clamp((depth - 0.2) / 0.35, 0, 1)).toFixed(3));
        put(s.el, '--sx-orb-word-o', smooth(clamp((depth - 0.5) / 0.35, 0, 1)).toFixed(3));
        flag(s.el, 'is-front', pop > 0.5);
      }
    }

    function paint() {
      sT = Math.sin(tau);
      cT = Math.cos(tau);
      sR = Math.sin(roll);
      cR = Math.cos(roll);
      const rk = W + '|' + H + '|' + tau.toFixed(4) + '|' + roll.toFixed(4);
      if (rk !== ringKey) { ringKey = rk; drawRing(); }
      const tk = rk + '|' + theta.toFixed(4);
      if (tk !== tickKey) { tickKey = tk; drawTicks(); }
      paintSats();
    }

    /* ---------- the caption: the front service, one at a time ---------- */
    function paintPanels(dt, snap) {
      let moving = false;
      let others = 0;
      panels.forEach((pn) => { if (pn.i !== chapter) others = Math.max(others, pn.o); });
      panels.forEach((pn) => {
        const goal = pn.i === chapter ? 1 : 0;
        if (snap) pn.o = goal;
        else if (pn.o !== goal) {
          /* the next one waits until the last one has nearly gone: two captions never overlap */
          if (goal === 1 && others > 0.05) moving = true;
          else {
            const k = 1 - Math.exp(-dt / (goal ? PANEL_IN : PANEL_OUT));
            pn.o += (goal - pn.o) * k;
            if (Math.abs(goal - pn.o) < 0.004) pn.o = goal;
            if (pn.o !== goal) moving = true;
          }
        }
        put(pn.el, 'opacity', pn.o.toFixed(3));
        const y = goal ? (1 - pn.o) * 10 : (1 - pn.o) * -6;
        put(pn.el, 'transform', Math.abs(y) < 0.05 ? 'none' : 'translate3d(0,' + y.toFixed(2) + 'px,0)');
      });
      return moving;
    }

    function paintMeter(ps) {
      segs.forEach((b, i) => {
        const f = clamp(ps * COUNT - i, 0, 1);
        put(b, 'transform', 'scaleX(' + f.toFixed(4) + ')');
      });
      if (nowNode) {
        const v = String(Math.max(0, chapter) + 1).padStart(2, '0');
        if (nowNode.data !== v) nowNode.data = v;
      }
    }

    /* ---------- pointer (fine pointers only): a tilt of the plane and a lift ---------- */
    function readRect() {
      pointer.rect = space.getBoundingClientRect();
      pointer.at = window.scrollY;
    }
    function sample(event) {
      if (!pointer.rect || window.scrollY !== pointer.at) readRect();
      const r = pointer.rect;
      if (!r || r.width < 1 || r.height < 1) return;
      pointer.nx = clamp(((event.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      pointer.ny = clamp(((event.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    }
    const mouse = (event) => event.pointerType === 'mouse' || event.pointerType === 'pen';
    function onEnter(event) {
      if (!mouse(event) || !fine() || phone) return;
      readRect();
      pointer.inside = true;
      sample(event);
      ctx.wake();
    }
    function onMove(event) {
      if (!mouse(event) || !fine() || phone) return;
      pointer.inside = true;
      sample(event);
      const el = event.target && event.target.closest ? event.target.closest('.sx-orb-sat') : null;
      hover = el ? satEls.indexOf(el) : -1;
      ctx.wake();
    }
    function onLeave(event) {
      if (!mouse(event)) return;
      pointer.inside = false;
      hover = -1;
      ctx.wake();
    }
    space.addEventListener('pointerenter', onEnter, { passive: true });
    space.addEventListener('pointermove', onMove, { passive: true });
    space.addEventListener('pointerleave', onLeave, { passive: true });

    /* ---------- the engine ---------- */
    function measure(geom) {
      const g = geom || {};
      const rtl = typeof g.rtl === 'boolean' ? g.rtl : !!(ctx.rtl && ctx.rtl());
      const nextDir = rtl ? 1 : -1;
      if (nextDir !== dir) { dir = nextDir; theta = NaN; }
      phone = typeof g.phone === 'boolean' ? g.phone : !!(ctx.phone && ctx.phone());
      wide = typeof g.wide === 'boolean' ? g.wide : !!(ctx.wide && ctx.wide());
      fit = g.fit > 0 ? g.fit : 1;
      dpr = g.dpr > 0 ? g.dpr : 1;
      if (phone) { pointer.inside = false; hover = -1; }
      pointer.rect = null;
      relabel();
      /* the catalogue did not arrive the first time: ask again (works.ready never rejects) */
      if (!adopted && works && typeof works.ready === 'function') works.ready().then(adopt, () => {});
      const w = space.clientWidth;
      const h = space.clientHeight;
      if (w < 80 || h < 80) {
        /* no room for an orbit: the card keeps its resting pose */
        if (live) reset();
        W = 0;
        return;
      }
      W = w;
      H = h;
      sats.forEach((st) => { st.w = parseFloat(getComputedStyle(st.el).getPropertyValue('--sx-orb-w')) || 0; });
      /* the stylesheet composes the wide windows and the lowest phones: it says how high the
         label is (one line in a low window), at the size the card's floor gives it, and how
         wide the pictures are */
      const lab = space.querySelector('.sx-orb-lab');
      foot = (parseFloat(getComputedStyle(space).getPropertyValue('--sx-orb-foot')) || 0)
        * (lab ? parseFloat(getComputedStyle(lab).zoom) || 1 : 1);
      if (wide) widest = sats.reduce((most, st) => Math.max(most, st.w), 0) || 1.44;
      place();
      if (!Number.isFinite(tau) || tau > tauMax || tau < tauMin) tau = tauRest;
      /* pose it now on the service the card is at, so no frame shows the pictures unplaced */
      if (!Number.isFinite(theta)) {
        const info = typeof S.info === 'function' ? S.info(sheet) : null;
        const p = info ? clamp(Number(info.p) || 0, 0, 1) : 1;
        chapter = Math.min(COUNT - 1, Math.floor(p * COUNT));
        target = targetOf(chapter);
        theta = target;
        omega = 0;
        panels.forEach((pn) => { pn.o = pn.i === chapter ? 1 : 0; });
      }
      goLive(true);
      forget();
      paint();
      paintPanels(16.7, true);
      ctx.wake();
    }

    function render(state) {
      if (!W) return false;
      const s = state || {};
      const p = clamp(Number(s.p) || 0, 0, 1);
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : p) || 0, 0, 1);
      const dt = clamp(Number(s.dt) || 16.7, 1, 64);
      const on = s.active !== false;
      goLive(true);

      const ch = Math.min(COUNT - 1, Math.floor(p * COUNT));
      if (ch !== chapter) {
        chapter = ch;
        /* a brand's stamp, a book laid down, a shutter, the Enter key: what each service is made with */
        ctx.cue?.(['stamp', 'book', 'shutter', 'enter'][ch] || 'stamp', { gap: 0.2 });
      }
      /* inside a quarter the orbit drifts with the scroll; the first quarter starts, and the
         last one ends, with its service exactly in front */
      let sub = clamp(ps * COUNT - ch, 0, 1);
      if (ch === 0) sub = 0.5 + sub * 0.5;
      if (ch === COUNT - 1) sub *= 0.5;
      target = targetOf(ch) - dir * (sub - 0.5) * DRIFT;

      const tilt = on && !phone && pointer.inside && fine();
      const tauGoal = tilt ? tauMin + (tauMax - tauMin) * (pointer.ny + 1) / 2 : tauRest;
      const rollGoal = tilt ? pointer.nx * 0.12 : 0;
      let moving = false;

      if (!on || !Number.isFinite(theta)) {
        /* not on show (rising, or covered): rest on the service at once */
        theta = target;
        omega = 0;
        tau = tauGoal;
        roll = rollGoal;
        sats.forEach((st) => { st.hv = 0; });
      } else {
        let left = dt / 1000;
        while (left > 1e-6) {
          const h = Math.min(left, 1 / 120);
          omega += (SPRING_K * (target - theta) - SPRING_C * omega) * h;
          theta += omega * h;
          left -= h;
        }
        const still = STILL_PX / Math.max(R, 1);
        if (Math.abs(target - theta) < still && Math.abs(omega) < still * 20) {
          theta = target;
          omega = 0;
        }
        const k = 1 - Math.exp(-dt / 125);
        tau += (tauGoal - tau) * k;
        roll += (rollGoal - roll) * k;
        if (Math.abs(tauGoal - tau) < still) tau = tauGoal;
        if (Math.abs(rollGoal - roll) < still) roll = rollGoal;
        const kl = 1 - Math.exp(-dt / LIGHT_MS);
        sats.forEach((st) => {
          const goal = st.i === hover && tilt ? 1 : 0;
          st.hv += (goal - st.hv) * kl;
          if (Math.abs(goal - st.hv) < 0.004) st.hv = goal;
          if (st.hv !== goal) moving = true;
        });
        moving = moving || theta !== target || omega !== 0 || tau !== tauGoal || roll !== rollGoal;
      }
      paint();
      if (paintStacks(ps, ch, dt, !on)) moving = true;
      if (on) sharpen();
      if (paintPanels(dt, !on)) moving = true;
      paintMeter(ps);
      return on && moving;
    }

    /* room hidden: back to the markup's resting card; the next measure poses it again */
    function reset() {
      goLive(false);
      theta = NaN;
      omega = 0;
      tau = NaN;
      roll = 0;
      chapter = -1;
      hover = -1;
      pointer.inside = false;
      pointer.rect = null;
      forget();
      sats.forEach((s) => {
        s.hv = 0;
        drop(s.el, 'transform');
        drop(s.el, 'opacity');
        drop(s.el, 'z-index');
        drop(s.el, '--sx-orb-no-o');
        drop(s.el, '--sx-orb-word-o');
        flag(s.el, 'is-front', false);
        /* each service rests on its last work, as at p = 1 */
        if (s.stack) {
          turnTo(s, s.stack.length - 1);
          s.stack.forEach((it, k) => {
            it.o = k === s.at ? 1 : 0;
            drop(it.a, 'opacity');
            flag(it.a, 'is-off', it.o === 0);
          });
        }
      });
      panels.forEach((pn) => {
        pn.o = pn.i === COUNT - 1 ? 1 : 0;
        drop(pn.el, 'opacity');
        drop(pn.el, 'transform');
      });
      segs.forEach((b) => drop(b, 'transform'));
      drop(nameEl, 'transform');
      drop(space, '--sx-orb-unit');
      drop(space, '--sx-orb-name');
      if (nowNode) nowNode.data = String(COUNT).padStart(2, '0');
      if (svg && restRing.box) svg.setAttribute('viewBox', restRing.box);
      if (ringBack && restRing.back !== null) ringBack.setAttribute('d', restRing.back);
      if (ringFront && restRing.front !== null) ringFront.setAttribute('d', restRing.front);
      if (tickBack) tickBack.setAttribute('d', '');
      if (tickFront) tickFront.setAttribute('d', '');
    }

    if (works && typeof works.ready === 'function') works.ready().then(adopt, () => {});
    relabel();

    return {
      measure,
      render,
      reset,
      /* keyboard focus on a picture lands where that work is on show, in its own third of its
         service's quarter: in the quarter's middle the next work stands there, and the focused
         one, hidden, lost the focus */
      focusExact: true,
      focusProgress(el) {
        for (let i = 0; i < sats.length; i++) {
          if (sats[i].el !== el && !sats[i].el.contains(el)) continue;
          const stack = sats[i].stack || [];
          const at = stack.findIndex((it) => it.a === el || it.a.contains(el));
          return (i + (at < 0 ? 0.5 : (at + 0.5) / stack.length)) / COUNT;
        }
        return 1;
      },
      destroy() {
        space.removeEventListener('pointerenter', onEnter);
        space.removeEventListener('pointermove', onMove);
        space.removeEventListener('pointerleave', onLeave);
        if (typeof unLanguage === 'function') unLanguage();
        reset();
      }
    };
  });
})();
