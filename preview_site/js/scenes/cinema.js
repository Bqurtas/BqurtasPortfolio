/* Scene: cinema (R, cinema reveal) — the Design Room's films (#films).
   Four scenes on one dark-edged screen inside the paper: three real film stills and one
   book cover. p 0 -> 1 (2.0 card heights) plays the edit: the first still rests, then each
   next scene is cut in over the one before — an iris that opens from the fingerprint of
   the identity film, blinds that part onto the book cover on paper, and a slanted curtain
   that draws across onto the last film. While a scene is cut in its picture settles from
   a slight push. Under the screen a timecode runs with p (24 frames a second over one
   minute) beside a hairline that fills; beside the screen the scene's cut and its work's
   name roll in. Everything is a function of p, so scrolling back rewinds the edit.

   Every scene is its own work link: a plain click opens the lightbox (the films play
   there), a modified click the work page. Only the scene on top takes the pointer; all four
   are focusable, and focus lands where its scene is on screen.

   Rest state (no renderer yet): the last scene on the screen, the timecode at one minute. */
(function sceneCinema() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('cinema')) return;

  const FPS = 24;
  const REEL = 60;                 /* seconds the timecode runs across p */
  const SEED = 4;                  /* the iris starts as a pinhole, css px */
  /* the edit: when each cut runs (p), and where focus lands on each scene */
  const CUTS = [
    { from: 0, to: 0 },            /* the opening scene is there from the first frame */
    { from: 0.14, to: 0.36 },
    { from: 0.44, to: 0.64 },
    { from: 0.72, to: 0.92 }
  ];
  const FOCUS_AT = [0.06, 0.4, 0.68, 1];
  const LABELS = {
    open: ['sx.films.open', 'Opening'],
    iris: ['sx.films.iris', 'Iris'],
    blinds: ['sx.films.blinds', 'Blinds'],
    curtain: ['sx.films.curtain', 'Curtain']
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (v, a, b) => (b > a ? clamp((v - a) / (b - a), 0, 1) : (v >= b ? 1 : 0));
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const two = (n) => (n < 10 ? '0' : '') + n;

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
  function parsePair(value, fallback) {
    const v = String(value || '').trim().split(/\s+/).map(Number);
    return v.length === 2 && v.every(Number.isFinite) ? v : fallback;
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

  S.define('cinema', function cinema(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('[data-scene-stage]');
    const screen = stage && stage.querySelector('.sx-cine-screen');
    if (!stage || !screen) return { render() { return false; } };
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const t = (key, fallback) => (ctx && typeof ctx.t === 'function' ? ctx.t(key, fallback) : fallback);
    const tcNode = textOf(stage.querySelector('.sx-cine-tc'));
    const fill = stage.querySelector('.sx-cine-bar i');
    const idxNode = textOf(stage.querySelector('.sx-cine-idx b'));
    const ofNode = textOf(stage.querySelector('.sx-cine-of'));
    const cutEl = stage.querySelector('.sx-cine-cut');
    const cutNode = textOf(cutEl);
    const line = stage.querySelector('.sx-cine-line');
    const titleEl = stage.querySelector('.sx-cine-title');
    const nameEl = stage.querySelector('.sx-cine-name');
    const nameNode = textOf(nameEl);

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

    /* scenes: { el (the scene), link, img, work, cut, focus [x, y], print } */
    let scenes = [];
    let n = 0;
    let live = false;
    let liveClass = false;
    let wantFull = false;
    let fullAsked = false;

    function adopt(withCatalogue) {
      /* an empty catalogue (the manifest failed) removes nothing: the links stay plain */
      const canPick = !!(withCatalogue && works && typeof works.pick === 'function'
        && typeof works.all === 'function' && works.all().length > 0);
      const found = [];
      Array.prototype.slice.call(screen.querySelectorAll('.sx-cine-scene')).forEach((el) => {
        const link = el.querySelector('a.sx-cine-link[data-work]');
        const ref = link ? parseRef(link.getAttribute('data-work')) : null;
        const picked = canPick && ref ? works.pick([ref]) : null;
        const work = (picked && picked[0]) || null;
        if (canPick && ref && !work) { el.remove(); return; }
        found.push({
          el, link, img: link ? link.querySelector('img') : null, work,
          cut: LABELS[el.getAttribute('data-cut')] ? el.getAttribute('data-cut') : 'open',
          focus: parsePair(el.getAttribute('data-focus'), [0.5, 0.5]),
          print: el.classList.contains('is-print')
        });
      });
      const pool = found.map((f) => f.work).filter(Boolean);
      found.forEach((f) => {
        if (!f.work || !f.link || !f.img || typeof works.anchor !== 'function') return;
        const a = works.anchor(f.work, pool, pool.indexOf(f.work), f.img);
        if (!a || a === f.link) return;
        f.link.classList.forEach((name) => a.classList.add(name));
        a.classList.add('paper-decor');
        a.setAttribute('draggable', 'false');
        f.link.replaceWith(a);
        f.link = a;
      });
      scenes = found;
      n = scenes.length;
      if (ofNode) ofNode.data = ' / ' + two(n);
      shownCurrent = -1;
      captionFor = -1;
      painted = '';
      live = n > 0;
      if (W && H) { irisCentre(); fitNames(); }
      if (wantFull) loadFull();
      if (!liveClass) rest();   /* the name in the page's language, also where the card never plays */
      if (ctx && ctx.wake) ctx.wake();
    }

    /* the print scene's original, once the card comes near (the stills are full frames) */
    function loadFull() {
      if (fullAsked || !live) return;
      fullAsked = true;
      scenes.forEach((f) => {
        if (!f.print || !f.work || !f.img || typeof works.full !== 'function') return;
        loadImage(works.full(f.work)).then((im) => {
          if (!im || f.img.getAttribute('src') === im.src) return;
          f.img.removeAttribute('srcset');
          f.img.removeAttribute('sizes');
          f.img.decoding = 'sync';   /* already decoded: the swap never blinks */
          f.img.src = im.src;
        });
      });
    }

    /* ---------- geometry (read in measure, or once when the works arrive) ---------- */
    let W = 0, H = 0, cx = 0, cy = 0, maxR = 0;
    let rtl = false;
    /* the iris opens from the subject of the scene it reveals, where the cover-fit picture
       shows it on this screen */
    function irisCentre() {
      const f = scenes.find((s) => s.cut === 'iris');
      cx = W / 2;
      cy = H / 2;
      if (f && f.img && W && H) {
        const iw = Number(f.img.getAttribute('width')) || f.img.naturalWidth || W;
        const ih = Number(f.img.getAttribute('height')) || f.img.naturalHeight || H;
        const s = Math.max(W / iw, H / ih);
        const pos = getComputedStyle(f.img).objectPosition.split(/\s+/).map((v) => parseFloat(v) / 100);
        const px = Number.isFinite(pos[0]) ? pos[0] : 0.5, py = Number.isFinite(pos[1]) ? pos[1] : 0.5;
        cx = (W - iw * s) * px + f.focus[0] * iw * s;
        cy = (H - ih * s) * py + f.focus[1] * ih * s;
      }
      maxR = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + 2;
    }
    function measure(geom) {
      rtl = !!(geom && geom.rtl);
      W = screen.offsetWidth;
      H = screen.offsetHeight;
      irisCentre();
      fitNames();
      painted = '';
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- the three cuts, as clip paths on the scene revealed ---------- */
    function iris(v) {
      return 'circle(' + (SEED + (maxR - SEED) * v).toFixed(1) + 'px at ' + cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px)';
    }
    function blinds(v) {
      const count = H > W ? 7 : 9;
      const h = H / count, st = 0.07, span = 1 - st * (count - 1);
      const pts = [];
      for (let i = 0; i < count; i++) {
        const o = inOut(clamp((v - i * st) / span, 0, 1));
        const c = (i + 0.5) * h, half = o * (h / 2 + 0.75);
        const a = (c - half).toFixed(1) + 'px', b = (c + half).toFixed(1) + 'px';
        pts.push('0 ' + a, W + 'px ' + a, W + 'px ' + b, '0 ' + b);
      }
      return 'polygon(' + pts.join(',') + ')';
    }
    /* a slanted edge travels from the end side to the start side (mirrored in RTL) */
    function curtain(v) {
      const lean = H * 0.38;
      if (!rtl) {
        const xt = W - v * (W + lean), xb = xt + lean;
        return 'polygon(' + xt.toFixed(1) + 'px -2px,' + (W + 2) + 'px -2px,' + (W + 2) + 'px ' + (H + 2) + 'px,' + xb.toFixed(1) + 'px ' + (H + 2) + 'px)';
      }
      const xt = v * (W + lean), xb = xt - lean;
      return 'polygon(-2px -2px,' + xt.toFixed(1) + 'px -2px,' + xb.toFixed(1) + 'px ' + (H + 2) + 'px,-2px ' + (H + 2) + 'px)';
    }
    function clipFor(cut, v) {
      if (cut === 'iris') return iris(inOut(v));
      if (cut === 'blinds') return blinds(v);
      if (cut === 'curtain') return curtain(inOut(v));
      return 'none';
    }

    /* each picture settles from a slight push while its scene is cut in */
    function settle(f, v) {
      const target = f.print ? f.link : f.img;
      if (!target) return;
      if (v >= 1) { put(target, 'transform', 'none'); return; }
      const m = out(v);
      let value;
      if (f.cut === 'iris') value = 'scale(' + (1.16 - 0.16 * m).toFixed(4) + ')';
      else if (f.cut === 'blinds') value = 'translate3d(0,' + ((1 - m) * 22).toFixed(2) + 'px,0) scale(' + (1.04 - 0.04 * m).toFixed(4) + ')';
      else if (f.cut === 'curtain') value = 'translate3d(' + ((rtl ? -1 : 1) * (1 - m) * 7).toFixed(3) + '%,0,0) scale(' + (1.06 - 0.06 * m).toFixed(4) + ')';
      else value = 'scale(' + (1.05 - 0.05 * m).toFixed(4) + ')';
      put(target, 'transform', value);
    }

    /* ---------- the caption: the cut and the work's name roll in at each cut ---------- */
    let shownCurrent = -1;
    let captionFor = -1;
    const nameOf = (f) => (f.work && works && typeof works.title === 'function' ? works.title(f.work, nameEl)
      : ((f.img && f.img.getAttribute('alt')) || '').split(' — ')[0]);
    /* a name with a word wider than its place is set as much smaller as that word needs: a word is
       never broken and never cut (f.k: its share of the size, --sx-cine-k in cinema.css) */
    function fitNames() {
      if (!titleEl || !nameNode || !n) return;
      const shown = nameNode.data, at = captionFor;
      drop(titleEl, '--sx-cine-k');
      scenes.forEach((f) => {
        nameNode.data = nameOf(f);
        const room = titleEl.clientWidth, need = titleEl.scrollWidth;
        f.k = need > room + 1 ? (room / need * 0.985).toFixed(3) : '';
      });
      nameNode.data = shown;
      captionFor = -1;
      if (liveClass) caption(at); else rest();
    }
    function caption(i) {
      if (i === captionFor || !scenes[i]) return;
      captionFor = i;
      const f = scenes[i];
      const label = LABELS[f.cut];
      if (cutNode) cutNode.data = t(label[0], label[1]);
      const name = nameOf(f);
      if (nameNode && name) nameNode.data = name;
      if (f.k) put(titleEl, '--sx-cine-k', f.k); else drop(titleEl, '--sx-cine-k');
    }
    /* at rest the last scene fills the screen: its number, its cut, its name, the reel's end */
    function rest() {
      if (!n) return;
      captionFor = -1;
      caption(n - 1);
      captionFor = -1;
      if (idxNode) idxNode.data = two(n);
      if (tcNode) tcNode.data = '00:' + two(Math.floor(REEL / 60)) + ':' + two(REEL % 60) + ':00';
    }
    function setCurrent(i) {
      if (i === shownCurrent) return;
      ctx.cue?.('clap', { gap: 0.12 });
      if (shownCurrent >= 0 && scenes[shownCurrent]) scenes[shownCurrent].el.classList.remove('is-current');
      if (scenes[i]) scenes[i].el.classList.add('is-current');
      shownCurrent = i;
      if (idxNode) idxNode.data = two(i + 1);
    }

    let painted = '';
    let frameShown = -1;
    function render(state) {
      const s = state || {};
      if (!live || !n || !W || !H) return false;
      if (!liveClass) {
        stage.classList.add('is-live');
        liveClass = true;
      }
      if (!fullAsked && (s.active || (Number(s.enter) || 0) > 0)) { wantFull = true; loadFull(); }
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const key = p.toFixed(4);
      if (key === painted) return false;
      painted = key;

      /* each cut's progress (the first scene is always fully in) */
      const v = scenes.map((f, i) => (i === 0 ? 1 : seg(p, CUTS[i] ? CUTS[i].from : 1, CUTS[i] ? CUTS[i].to : 1)));
      let current = 0;
      for (let i = 1; i < n; i++) if (v[i] >= 0.5) current = i;
      scenes.forEach((f, i) => {
        const covered = i + 1 < n && v[i + 1] >= 1;
        const visible = v[i] > 0 && !covered;
        put(f.el, 'visibility', visible ? 'visible' : 'hidden');
        put(f.el, 'clipPath', i === 0 || v[i] >= 1 || !visible ? 'none' : clipFor(f.cut, v[i]));
        if (visible) settle(f, i === 0 ? seg(p, 0, CUTS[1] ? CUTS[1].from : 0.14) : v[i]);
      });
      setCurrent(current);

      /* the caption rolls over at each cut: the old name leaves upward, the new one rises */
      let roll = 0;
      let capIndex = 0;
      for (let i = 1; i < n; i++) {
        const c = CUTS[i];
        if (!c) continue;
        const u = seg(p, c.from + (c.to - c.from) * 0.25, c.to);
        if (u <= 0) break;
        capIndex = u >= 0.5 ? i : i - 1;
        roll = u >= 1 ? 0 : u < 0.5 ? -out(u / 0.5) : 1 - out((u - 0.5) / 0.5);
      }
      caption(capIndex);
      put(line, 'transform', roll === 0 ? 'none' : 'translate3d(0,' + (roll * 112).toFixed(2) + '%,0)');
      put(cutEl, 'opacity', (1 - Math.abs(roll)).toFixed(3));

      /* the timecode and the hairline */
      const fr = Math.round(p * REEL * FPS);
      if (fr !== frameShown && tcNode) {
        frameShown = fr;
        const sec = Math.floor(fr / FPS);
        tcNode.data = '00:' + two(Math.floor(sec / 60)) + ':' + two(sec % 60) + ':' + two(fr % FPS);
      }
      put(fill, 'transform', 'scaleX(' + p.toFixed(4) + ')');
      return false;
    }

    function reset() {
      scenes.forEach((f) => {
        drop(f.el, 'visibility');
        drop(f.el, 'clipPath');
        drop(f.img, 'transform');
        drop(f.link, 'transform');
        f.el.classList.remove('is-current');
      });
      drop(line, 'transform');
      drop(cutEl, 'opacity');
      drop(fill, 'transform');
      stage.classList.remove('is-live');
      liveClass = false;
      shownCurrent = -1;
      captionFor = -1;
      frameShown = -1;
      painted = '';
      rest();
    }

    function focusProgress(el) {
      const i = scenes.findIndex((f) => f.el === el || f.el.contains(el));
      return i < 0 ? 1 : FOCUS_AT[Math.min(i, FOCUS_AT.length - 1)];
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { if (!liveClass) rest(); captionFor = -1; painted = ''; if (ctx.wake) ctx.wake(); });
    }

    /* the cut's name and the work's name are written here from now on */
    if (cutEl) cutEl.removeAttribute('data-i18n');
    if (works && typeof works.ready === 'function') {
      works.ready().then(() => adopt(true), () => adopt(false));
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
