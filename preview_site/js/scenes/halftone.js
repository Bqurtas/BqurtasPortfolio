/* Scene: halftone (catalogue F, HALFTONE) — the home's #note card (home chunk).
   His portrait as a halftone at full card, beside "Not a list of titles. One connected
   creative practice.", the short note and "Read the full biography" (/bio).
   p 0 -> 1: the portrait forms. At p = 0 it is nearly blank paper: every dot inside the
   figure at the same tiny size, a faint grain. Then each dot develops to its own tone, the
   face first and the darkest first, out to the shoulders (a little grain in the order, so
   no ring shows): the darks swell, the lights shrink away. At p = 0.92 the halftone is
   complete; the end of the card and its hold rest on it. Scrolling back undoes it.
   Fine pointer (desktop): the dots part around the pointer and swell there (F's lens,
   19 % of the portrait; holding the button opens it to 34 %), and close after it.
   The dots are read from the card's own portrait (the image's source, decoded once), in
   the page's ink on a transparent canvas: in the light theme they draw the picture's
   darks, in the dark theme its lights, so the portrait reads the right way round on both.
   The grid follows the square's size (one dot every 8.2 CSS px, 44 to 92 a side). The bust's
   foot dissolves into the paper (the dots shrink away over the square's last fifth), as
   the owner had the same painting in #xray.
   Rest (no renderer, or a portrait that cannot be read): the picture itself (CSS). */
(function sceneHalftone() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('halftone')) return;

  const TAU = Math.PI * 2;
  const FACE_X = 0.56;         // the middle of the face in the portrait's square
  const FACE_Y = 0.32;
  const BAND = 0.42;           // the share of p over which one dot develops
  const SCREEN = 0.06;         // a dot's radius on the plain screen, in pitches: a faint grain
  const DOT = 0.56;            // a full-tone dot's radius, in pitches (example F)
  const FORM_FROM = 0.02;      // p where the first dots start to develop...
  const FORM_TO = 0.92;        // ...and where the halftone is complete
  const PITCH = 8.2;           // CSS px between dot centres
  const MIN_COLS = 44;
  const MAX_COLS = 92;
  const SUPER = 4;             // samples per dot side when the portrait is read
  const LENS = 0.19;           // the pointer's lens, a share of the square (example F)
  const HELD = 0.34;           // held down
  const PUSH = 2.4;            // a dot inside the lens moves out by up to this many pitches...
  const SWELL = 0.95;          // ...and grows by up to this share
  const FOOT = 0.8;            // from here down the square the bust dissolves into the paper

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clamp01 = (v) => clamp(v, 0, 1);
  const noise = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  /* the portrait laid into a square (contain, centred), read back as pixels; null when the
     browser will not hand them over */
  function readPixels(pic, side) {
    const iw = pic.naturalWidth || pic.width;
    const ih = pic.naturalHeight || pic.height;
    if (!iw || !ih) return null;
    const scratch = document.createElement('canvas');
    scratch.width = side;
    scratch.height = side;
    const c = scratch.getContext('2d', { willReadFrequently: true });
    if (!c) return null;
    const k = Math.min(side / iw, side / ih);
    const dw = iw * k;
    const dh = ih * k;
    c.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in c) c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, side, side);
    c.drawImage(pic, (side - dw) / 2, (side - dh) / 2, dw, dh);
    try {
      return c.getImageData(0, 0, side, side).data;
    } catch (error) {
      return null;
    }
  }

  S.define('halftone', function halftone(sheet, ctx) {
    const doc = document;
    const paper = (ctx && ctx.paper) || sheet;
    const fig = paper.querySelector('.sx-ht-fig');
    const img = fig ? fig.querySelector('img') : null;
    if (!fig || !img) return { render() { return false; } };

    const canvas = doc.createElement('canvas');
    canvas.className = 'sx-ht-dots paper-decor';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = 2;
    canvas.height = 2;
    const g = canvas.getContext('2d');
    if (!g) return { render() { return false; } };
    fig.appendChild(canvas);

    let source = null;         // the decoded portrait
    let sourceUrl = '';
    let loading = '';
    let pixels = null;         // the portrait read at cols * SUPER on a side
    let pixelsKey = '';
    let dots = null;           // { u, v, r0, r1, b, n }
    let dotsKey = '';
    let failed = false;
    let size = 0;              // the canvas's side in device pixels
    let cols = 0;              // dots on a side
    let ink = '#0f0f0f';
    let drawnP = -1;
    let drawnLens = '';
    let dirty = true;
    let live = false;
    let rect = null;           // the square on screen: left, top, w, h, at (scrollY)
    let wasActive = false;
    const lens = { x: 0.5, y: 0.4, r: 0, tx: 0.5, ty: 0.4, inside: false, held: false };

    const themeDark = () => doc.documentElement.getAttribute('data-theme') === 'dark';
    const tone = () => (themeDark() ? 'lights' : 'darks');
    const wake = () => { if (ctx && ctx.wake) ctx.wake(); };

    const readInk = () => {
      let c = '';
      try { c = getComputedStyle(fig).color; } catch (error) { c = ''; }
      if (c) ink = c;
    };

    /* every dot: where it sits, its size on the plain screen, its full size, when it develops */
    function build() {
      const n = cols;
      const side = n * SUPER;
      const area = SUPER * SUPER;
      const lights = tone() === 'lights';
      const us = [];
      const vs = [];
      const r0s = [];
      const r1s = [];
      const bs = [];
      for (let row = 0; row < n; row += 1) {
        for (let col = 0; col < n; col += 1) {
          let sumT = 0;
          let sumA = 0;
          for (let yy = 0; yy < SUPER; yy += 1) {
            let idx = ((row * SUPER + yy) * side + col * SUPER) * 4;
            for (let xx = 0; xx < SUPER; xx += 1, idx += 4) {
              const a = pixels[idx + 3] / 255;
              if (a <= 0) continue;
              const lum = (0.2126 * pixels[idx] + 0.7152 * pixels[idx + 1] + 0.0722 * pixels[idx + 2]) / 255;
              const value = lights ? (lum - 0.06) * 1.12 : (1 - lum) * 1.25 - 0.04;
              sumT += a * clamp01(value);
              sumA += a;
            }
          }
          const a = sumA / area;
          if (a < 0.04) continue;
          const t = sumT / area;
          const u = (col + 0.5) / n;
          const v = (row + 0.5) / n;
          const d = Math.min(1, Math.hypot(u - FACE_X, v - FACE_Y) / 0.8);
          /* the foot: the dots shrink away toward the square's bottom edge */
          const f = clamp01((v - FOOT) / (1 - FOOT));
          const keep = 1 - f * f * (3 - 2 * f);
          us.push(u);
          vs.push(v);
          r0s.push(SCREEN * Math.min(1, a * 1.2) * keep);
          r1s.push(t < 0.05 ? 0 : Math.sqrt(t) * DOT * keep);
          /* the face first, the darkest first, with a little grain so no ring shows */
          bs.push(clamp01(0.58 * d + 0.3 * (1 - t) + 0.12 * noise(row, col)));
        }
      }
      dots = {
        u: Float32Array.from(us), v: Float32Array.from(vs),
        r0: Float32Array.from(r0s), r1: Float32Array.from(r1s), b: Float32Array.from(bs),
        n: us.length,
      };
    }

    /* bring the pixels and the dots up to date with the portrait, the grid and the theme */
    function prepare() {
      if (!source || !cols || failed) return;
      const key = sourceUrl + '|' + cols;
      if (key !== pixelsKey) {
        pixels = readPixels(source, cols * SUPER);
        pixelsKey = key;
        dotsKey = '';
        if (!pixels) {
          failed = true;
          dots = null;
          show(false);
          return;
        }
      }
      const next = key + '|' + tone();
      if (next !== dotsKey) {
        dotsKey = next;
        build();
        dirty = true;
      }
    }

    function load() {
      const url = img.currentSrc || img.src || '';
      if (!url || url === sourceUrl || url === loading) return;
      loading = url;
      const pic = new Image();
      pic.decoding = 'async';
      pic.onload = () => {
        if (loading !== url) return;
        loading = '';
        source = pic;
        sourceUrl = url;
        failed = false;
        prepare();
        wake();
      };
      pic.onerror = () => { if (loading === url) loading = ''; };
      pic.src = url;
    }

    function draw(p) {
      const n = dots.n;
      const U = dots.u;
      const V = dots.v;
      const R0 = dots.r0;
      const R1 = dots.r1;
      const B = dots.b;
      const side = size;
      const pitch = side / cols;
      const grow = p * (1 + BAND);
      const lr = lens.r * side;
      const lr2 = lr * lr;
      const lx = lens.x * side;
      const ly = lens.y * side;
      const push = pitch * PUSH;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, side, side);
      g.fillStyle = ink;
      g.beginPath();
      for (let i = 0; i < n; i += 1) {
        let l = (grow - B[i]) / BAND;
        l = l <= 0 ? 0 : l >= 1 ? 1 : l * l * (3 - 2 * l);
        let rad = (R0[i] + (R1[i] - R0[i]) * l) * pitch;
        let x = U[i] * side;
        let y = V[i] * side;
        if (lr > 1) {
          const dx = x - lx;
          const dy = y - ly;
          const d2 = dx * dx + dy * dy;
          if (d2 < lr2) {
            const d = Math.sqrt(d2);
            const f = 1 - d / lr;
            const e = f * f * (3 - 2 * f);
            const k = (e * push) / (d || 1);
            x += dx * k;
            y += dy * k;
            rad *= 1 + e * SWELL;
          }
        }
        if (rad < 0.35) continue;
        g.moveTo(x + rad, y);
        g.arc(x, y, rad, 0, TAU);
      }
      g.fill();
    }

    function show(on) {
      if (on === live) return;
      live = on;
      fig.classList.toggle('is-live', on);
      if (!on) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        drawnP = -1;
        drawnLens = '';
        dirty = true;
      }
    }

    /* ---- the lens: a fine pointer only; the sample is stored here, used in render ---- */
    const readRect = () => {
      const r = fig.getBoundingClientRect();
      rect = { left: r.left, top: r.top, w: r.width, h: r.height, at: window.scrollY };
    };
    const aim = (event) => {
      if (!rect || rect.at !== window.scrollY) readRect();
      if (!rect || rect.w < 1 || rect.h < 1) return false;
      lens.tx = (event.clientX - rect.left) / rect.w;
      lens.ty = (event.clientY - rect.top) / rect.h;
      return true;
    };
    const mouseLike = (event) => event.pointerType === 'mouse' || event.pointerType === 'pen';
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };

    const onEnter = (event) => {
      if (!mouseLike(event) || !fine()) return;
      readRect();
      if (!aim(event)) return;
      if (lens.r < 0.004) { lens.x = lens.tx; lens.y = lens.ty; }
      lens.inside = true;
      wake();
    };
    const onMove = (event) => {
      if (!mouseLike(event) || !fine()) return;
      if (!aim(event)) return;
      if (!lens.inside) {
        if (lens.r < 0.004) { lens.x = lens.tx; lens.y = lens.ty; }
        lens.inside = true;
      }
      wake();
    };
    const onLeave = () => {
      if (!lens.inside && !lens.held) return;
      lens.inside = false;
      lens.held = false;
      wake();
    };
    const onDown = (event) => {
      if (!mouseLike(event) || event.button !== 0 || !fine()) return;
      const target = event.target;
      if (target && target.closest && target.closest('a, button, input, select, textarea, label')) return;
      if (!aim(event)) return;
      lens.inside = true;
      lens.held = true;
      wake();
    };
    const onUp = () => {
      if (!lens.held) return;
      lens.held = false;
      wake();
    };
    const onPortrait = () => { load(); };
    paper.addEventListener('pointerenter', onEnter, { passive: true });
    paper.addEventListener('pointermove', onMove, { passive: true });
    paper.addEventListener('pointerleave', onLeave, { passive: true });
    paper.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    img.addEventListener('load', onPortrait, { passive: true });

    const renderer = {
      /* also runs when the theme turns the paper over: the ink and the tone are read here */
      measure(geom) {
        const r = fig.getBoundingClientRect();
        rect = { left: r.left, top: r.top, w: r.width, h: r.height, at: window.scrollY };
        const s = Math.min(r.width, r.height);
        if (s < 8) return;
        const dpr = clamp(Number(geom && geom.dpr) || 1, 1, 2);
        const next = Math.max(16, Math.round(s * dpr));
        if (next !== size) {
          size = next;
          canvas.width = size;
          canvas.height = size;
        }
        /* the square's CSS size, in the layout's own pixels (the paper's fit zooms it) */
        const k = r.width / (fig.offsetWidth || r.width || 1) || 1;
        cols = clamp(Math.round(s / k / PITCH), MIN_COLS, MAX_COLS);
        readInk();
        load();
        prepare();
        dirty = true;
      },

      render(state) {
        const st = state || {};
        if (failed || !dots || !size) return false;
        const ps = clamp01(Number(Number.isFinite(st.ps) ? st.ps : st.p) || 0);
        const p = clamp01((ps - FORM_FROM) / (FORM_TO - FORM_FROM));
        const dt = clamp((Number(st.dt) || 16.7) / 1000, 0.001, 0.05);
        const active = Boolean(st.active);
        let moving = false;

        if (active && !wasActive) rect = null;   // it may have moved while it rose
        wasActive = active;

        if (!active || !fine()) {
          lens.r = 0;
          lens.held = false;
          if (!active) lens.inside = false;
        } else {
          const tr = lens.inside ? (lens.held ? HELD : LENS) : 0;
          const kp = 1 - Math.exp(-dt * 13);
          const kr = 1 - Math.exp(-dt * 9);
          lens.x += (lens.tx - lens.x) * kp;
          lens.y += (lens.ty - lens.y) * kp;
          lens.r += (tr - lens.r) * kr;
          if (Math.abs(lens.tx - lens.x) < 0.0005 && Math.abs(lens.ty - lens.y) < 0.0005) {
            lens.x = lens.tx;
            lens.y = lens.ty;
          } else if (lens.r > 0.002) {
            moving = true;
          }
          if (Math.abs(tr - lens.r) < 0.0006) lens.r = tr;
          else moving = true;
        }

        const lensKey = lens.r * size > 1
          ? lens.x.toFixed(4) + ',' + lens.y.toFixed(4) + ',' + lens.r.toFixed(4)
          : '';
        if (dirty || lensKey !== drawnLens || Math.abs(p - drawnP) > 0.0008
          || (p !== drawnP && (p === 0 || p === 1))) {
          draw(p);
          drawnP = p;
          drawnLens = lensKey;
          dirty = false;
        }
        show(true);
        return moving;
      },

      reset() {
        lens.inside = false;
        lens.held = false;
        lens.r = 0;
        rect = null;
        wasActive = false;
        show(false);
      },

      destroy() {
        renderer.reset();
        paper.removeEventListener('pointerenter', onEnter);
        paper.removeEventListener('pointermove', onMove);
        paper.removeEventListener('pointerleave', onLeave);
        paper.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        img.removeEventListener('load', onPortrait);
        canvas.remove();
      },
    };
    return renderer;
  });
})();
