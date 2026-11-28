/* Scene: xray (catalogue B, X-RAY) — the home's second card, #xray (home chunk).
   His line-art portrait lies over his painted portrait in one square that floats in the
   middle of the card (the whole bust, the face on the card's centre line).
   p 0 -> 1: a soft circle opens from between the eyes and the painting shows through it
   until it is whole. It never opens from a dot: it starts face-sized (R0) and only its
   strength comes in (p .05 -> .14), so the first colour is a soft wash over the face.
   Inside 70 % of the radius the painting is whole; the rim crossfades back to the line
   art (example B's soft edge). The circle grows to the farthest ink the line art shows
   (measured on the file), so the painting is whole near p = .9 and the end of the card
   and its hold rest on the finished picture. Scrolling back closes it.
   Fine pointer (desktop): a lens of 17 % of the portrait follows the pointer over the
   card and shows the other layer under it: the painting while the line art is up, the
   line art once the painting is whole; holding the button opens it over the whole
   portrait; it closes on release and when the pointer leaves.
   The painting is the card's own <img> (assets/hero-sketch.webp), laid by the CSS on
   the line-art square at x 4.69 %, y 1.25 %, side 96.4 % (registered on the eyes, nose
   and mouth). The line art (data-xr-ink: ink strokes on a transparent ground) is drawn
   once per size and theme in the page's ink on the page's paper into a cover bitmap;
   each frame copies it into one canvas over the painting and cuts the holes out of it.
   Rest (no renderer, the line art not loaded yet, reset()): the canvas is clear and the
   painting shows whole, the p = 1 look.
   Dark theme: the painting's ragged brush rim would stand on the dark paper like a cut-out.
   Under the line art the scene shows a softened copy of it instead (a second canvas, built
   once from the <img>): its own alpha, multiplied by a smooth step of its blur, so the rim
   melts over a few pixels while the whole bust (sleeves, elbows, shirt) stays. The CSS keeps
   an oval fade on the <img> only for the rest state, before that copy exists. */
(function sceneXray() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('xray')) return;

  const FACE_X = 0.571;        // the circle opens here: between the eyes, on the eye
  const FACE_Y = 0.27;         // line (shares of the line-art square)
  const CORE = 0.7;            // the painting is whole inside this share of a radius
  /* The farthest ink the line art shows from that point (its alpha, under the foot's fade:
     0.770 of the side, at the lower left shoulder; the painting's own edge reaches 0.716).
     Once the core covers it the painting is whole. */
  const FAR = 0.77;
  const R_MAX = FAR / CORE + 0.02;
  const R0 = 0.12;             // the circle's first size: the face, never a dot
  const OPEN_FROM = 0.05;      // p where the circle starts to open...
  const OPEN_TO = 0.9;         // ...and where the painting is whole
  const FADE_TO = 0.14;        // its strength comes in from OPEN_FROM to here
  const INVERT = [0.84, 0.92]; // the painting whole: the lens turns to the line art
  const LENS = 0.17;           // the pointer's lens radius, a share of the square (example B)
  const HELD = 1.5;            // held down: the lens opens over the whole portrait
  const MAX_SIDE = 2048;       // the bitmap's side, device pixels
  /* dark: the painting's rim, softened. Its alpha is multiplied by a smooth step of its own
     blur (about 5.5 px of the 768 px file), so the brush flicks past the outline fade and
     the edge melts over a few pixels; inside, the painting is untouched. */
  const SOFT_BLUR = 1 / 140;   // box radius, a share of the file's side (3 passes)
  const SOFT_LO = 0.2;         // the blurred alpha below which the rim is clear...
  const SOFT_HI = 0.8;         // ...and above which the painting is whole
  /* dark: the circle's rim no longer crossfades the white shirt into the dark ground (that
     read as a grey smudge, a shadow). The light lines fade in over the painting across the
     whole rim (from CORE), while the ground stays cut out to this share of the radius and
     closes over the last part of it: a short soft edge, then the x-ray. */
  const GROUND_CORE = 0.86;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clamp01 = (v) => clamp(v, 0, 1);
  const inOutSine = (u) => (1 - Math.cos(Math.PI * clamp01(u))) / 2;
  const seg = (v, a, b) => clamp01((v - a) / (b - a));
  const smooth = (u) => u * u * (3 - 2 * u);
  const idle = { render() { return false; } };

  /* one box-blur pass along a row (step 1) or a column (step w), edges held */
  const boxPass = (src, dst, w, h, r, along) => {
    const lines = along ? h : w;
    const len = along ? w : h;
    const step = along ? 1 : w;
    const d = 2 * r + 1;
    for (let l = 0; l < lines; l += 1) {
      const o = along ? l * w : l;
      let sum = 0;
      for (let k = -r; k <= r; k += 1) sum += src[o + clamp(k, 0, len - 1) * step];
      for (let k = 0; k < len; k += 1) {
        dst[o + k * step] = sum / d;
        sum += src[o + Math.min(len - 1, k + r + 1) * step] - src[o + Math.max(0, k - r) * step];
      }
    }
  };

  S.define('xray', function xray(sheet, ctx) {
    const doc = document;
    const paper = (ctx && ctx.paper) || sheet;
    const fig = paper.querySelector('.sx-xr-fig');
    const src = fig ? fig.getAttribute('data-xr-ink') : '';
    if (!fig || !src) return idle;

    const canvas = doc.createElement('canvas');
    canvas.className = 'sx-xr-ink paper-decor';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = 2;
    canvas.height = 2;
    const g = canvas.getContext('2d');
    if (!g) return idle;

    /* dark: the softened painting, under the line art (built once, from the card's <img>) */
    const paintImg = fig.querySelector('.sx-xr-paint');
    const soft = doc.createElement('canvas');
    soft.className = 'sx-xr-soft paper-decor';
    soft.setAttribute('aria-hidden', 'true');
    soft.width = 2;
    soft.height = 2;
    let softDone = false;      // the softened copy is drawn
    let softWant = false;      // the theme is dark (read in measure)
    let softOn = false;        // the figure shows the copy (.is-soft)
    let softWait = false;      // waiting for the <img> to load

    fig.appendChild(soft);
    fig.appendChild(canvas);

    const art = new Image();
    art.decoding = 'async';
    let ready = false;
    let side = 0;              // the canvas (and the cover) in device pixels, square
    let ink = '';              // the page's ink and paper, resolved in measure()
    let ground = '';
    let groundRGB = '';        // the paper as "r,g,b" (for the dark ground's rim)
    let probe = null;          // a 1 px canvas that reads it
    let dark = false;          // the dark theme (read in measure)
    let cover = null;          // paper + line art in ink, at `side`
    let built = '';            // what the cover was built for
    let drawn = null;          // what the canvas shows: '' clear, a key, or null (stale)
    let rect = null;           // the square on screen: left, top, w, h, at (scrollY)
    let wasActive = false;

    const lens = { x: 0.5, y: 0.4, r: 0, tx: 0.5, ty: 0.4, inside: false, held: false };

    const loaded = () => {
      if (ready || !art.naturalWidth) return;
      ready = true;
      built = '';
      drawn = null;
      if (ctx && ctx.wake) ctx.wake();
    };
    art.addEventListener('load', loaded, { once: true });
    art.src = src;
    if (art.complete) loaded();

    /* the page's ink and paper (the theme turns them over; measure() runs again then) */
    const readColours = () => {
      let c = '';
      try { c = getComputedStyle(fig).color; } catch (error) { c = ''; }
      if (c) ink = c;
      let p = '';
      try {
        const style = getComputedStyle(paper);
        p = style.backgroundColor;
        if (!p || p === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(p)) {
          p = style.getPropertyValue('--bq-paper-sheet').trim();
        }
      } catch (error) { p = ''; }
      if (p) ground = p;
      if (!ink) ink = '#0f0f0f';
      if (!ground) ground = '#f3f3f3';
      /* the paper as r,g,b for the dark ground's rim (a 1 px probe reads any colour syntax) */
      groundRGB = '';
      try {
        if (!probe) {
          probe = doc.createElement('canvas');
          probe.width = 1;
          probe.height = 1;
        }
        const pc = probe.getContext('2d', { willReadFrequently: true });
        if (pc) {
          pc.clearRect(0, 0, 1, 1);
          pc.fillStyle = 'rgba(0,0,0,0)';   // stays clear if the paper's syntax is refused
          pc.fillStyle = ground;
          pc.fillRect(0, 0, 1, 1);
          const d = pc.getImageData(0, 0, 1, 1).data;
          if (d[3] === 255) groundRGB = d[0] + ',' + d[1] + ',' + d[2];
        }
      } catch (error) {
        groundRGB = '';
      }
    };

    /* the cover: the page's paper with the line art in the page's ink, built once per
       size and theme; nothing of it shows where the holes are cut. In the dark theme the
       cover is the line art alone; paint() lays the ground under it with its own rim. */
    const split = () => dark && Boolean(groundRGB);
    const compose = () => {
      if (!ready || side < 2) return false;
      const key = side + '|' + ink + '|' + ground + '|' + (split() ? 'split' : 'whole');
      if (cover && built === key) return true;
      if (!cover) cover = doc.createElement('canvas');
      if (cover.width !== side || cover.height !== side) {
        cover.width = side;
        cover.height = side;
      }
      const c = cover.getContext('2d');
      if (!c) return false;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, side, side);
      c.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in c) c.imageSmoothingQuality = 'high';
      c.drawImage(art, 0, 0, side, side);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = ink;
      c.fillRect(0, 0, side, side);
      if (!split()) {
        c.globalCompositeOperation = 'destination-over';
        c.fillStyle = ground;
        c.fillRect(0, 0, side, side);
      }
      c.globalCompositeOperation = 'source-over';
      built = key;
      drawn = null;
      return true;
    };

    /* the softened painting: the file at its own size (the CSS lays it exactly where the
       <img> lies), its alpha times a smooth step of its blur. Theme-free, so it is built once,
       the first time the dark theme needs it; no work per frame. */
    const buildSoft = () => {
      if (softDone) return true;
      const w = paintImg ? paintImg.naturalWidth : 0;
      const h = paintImg ? paintImg.naturalHeight : 0;
      if (!w || !h || !paintImg.complete) return false;
      soft.width = w;
      soft.height = h;
      const c = soft.getContext('2d', { willReadFrequently: true });
      if (!c) return false;
      let data = null;
      try {
        c.clearRect(0, 0, w, h);
        c.drawImage(paintImg, 0, 0, w, h);
        data = c.getImageData(0, 0, w, h);
      } catch (error) {
        data = null;
      }
      if (!data) return false;
      const px = data.data;
      const n = w * h;
      const a = new Float32Array(n);
      const tmp = new Float32Array(n);
      for (let i = 0; i < n; i += 1) a[i] = px[i * 4 + 3] / 255;
      const r = Math.max(2, Math.round(Math.max(w, h) * SOFT_BLUR));
      for (let pass = 0; pass < 3; pass += 1) {
        boxPass(a, tmp, w, h, r, true);
        boxPass(tmp, a, w, h, r, false);
      }
      for (let i = 0; i < n; i += 1) {
        const t = clamp01((a[i] - SOFT_LO) / (SOFT_HI - SOFT_LO));
        px[i * 4 + 3] = Math.round(px[i * 4 + 3] * t * t * (3 - 2 * t));
      }
      c.putImageData(data, 0, 0);
      softDone = true;
      return true;
    };
    /* Built in an idle moment (a one-time ~25 ms of pixel work, kept out of measure), once
       the lazy <img> has arrived; the card is the second one, so it is ready long before
       it rises. Until then the dark rest state (the oval fade) shows. */
    let softQueued = false;
    const runSoft = () => {
      softQueued = false;
      if (softWant && !softDone && buildSoft() && ctx && ctx.wake) ctx.wake();
    };
    const queueSoft = () => {
      if (softQueued) return;
      softQueued = true;
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(runSoft, { timeout: 800 });
      else setTimeout(runSoft, 60);
    };
    const onPaintLoad = () => {
      softWait = false;
      wantSoft();
    };
    function wantSoft() {
      if (!softWant || softDone || !paintImg) return;
      if (paintImg.complete && paintImg.naturalWidth) {
        queueSoft();
        return;
      }
      if (softWait) return;
      softWait = true;
      paintImg.addEventListener('load', onPaintLoad, { once: true });
    }
    const showSoft = (on) => {
      if (on === softOn) return;
      softOn = on;
      fig.classList.toggle('is-soft', on);
    };

    const clear = () => {
      if (drawn === '') return;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawn = '';
    };

    /* one soft hole: whole inside CORE of the radius, back to the line art at the rim */
    const softDisc = (u, v, r) => {
      const R = r * side;
      const x = u * side;
      const y = v * side;
      const grad = g.createRadialGradient(x, y, 0, x, y, R);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(CORE, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      return grad;
    };
    const hole = (u, v, r) => {
      const R = r * side;
      if (R < 0.75) return;
      g.fillStyle = softDisc(u, v, r);
      g.fillRect(u * side - R, v * side - R, R * 2, R * 2);
    };
    /* dark: the ground under the lines, cut out round the face to GROUND_CORE of the radius
       (as far as the circle's strength goes) and closing over the rest of the rim */
    const groundUnder = (r, strength) => {
      const R = Math.max(r * side, 1);
      const x = FACE_X * side;
      const y = FACE_Y * side;
      const grad = g.createRadialGradient(x, y, 0, x, y, R);
      const inner = 'rgba(' + groundRGB + ',' + (1 - clamp01(strength)).toFixed(3) + ')';
      grad.addColorStop(0, inner);
      grad.addColorStop(GROUND_CORE, inner);
      grad.addColorStop(1, 'rgba(' + groundRGB + ',1)');
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = strength > 0.001 ? grad : ground;
      g.fillRect(0, 0, side, side);
    };

    /* face: the circle's radius; strength: how much of the painting it shows (0..1);
       lr: the lens's radius; inv: how far the lens has turned to the line art (0..1) */
    const paint = (face, strength, lr, inv) => {
      const lens1 = lr > 0.002
        ? lens.x.toFixed(4) + ',' + lens.y.toFixed(4) + ',' + lr.toFixed(4)
        : '';
      /* the circle's core covers every line the drawing shows: the painting is whole, and
         the lens (if any) shows the line art over it */
      if (strength >= 1 && face * CORE >= FAR) {
        if (!lens1 || inv <= 0.002) {
          clear();
          return;
        }
        const key = 'inv|' + lens1 + '|' + inv.toFixed(3);
        if (key === drawn) return;
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, side, side);
        g.drawImage(cover, 0, 0);
        if (split()) groundUnder(0, 0);
        g.globalCompositeOperation = 'destination-in';
        g.globalAlpha = inv;
        g.fillStyle = softDisc(lens.x, lens.y, Math.max(lr, 0.001));
        g.fillRect(0, 0, side, side);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        drawn = key;
        return;
      }
      const key = face.toFixed(4) + '|' + strength.toFixed(3) + '|' + lens1;
      if (key === drawn) return;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, side, side);
      g.drawImage(cover, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      if (strength > 0.001) {
        g.globalAlpha = strength;
        hole(FACE_X, FACE_Y, face);
        g.globalAlpha = 1;
      }
      if (split()) {
        groundUnder(face, strength);
        g.globalCompositeOperation = 'destination-out';
      }
      if (lens1) hole(lens.x, lens.y, lr);
      g.globalCompositeOperation = 'source-over';
      drawn = key;
    };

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
    const wake = () => { if (ctx && ctx.wake) ctx.wake(); };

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
      if (lens.r < 0.004) { lens.x = lens.tx; lens.y = lens.ty; }
      lens.inside = true;
      lens.held = true;
      wake();
    };
    const onUp = () => {
      if (!lens.held) return;
      lens.held = false;
      wake();
    };
    paper.addEventListener('pointerenter', onEnter, { passive: true });
    paper.addEventListener('pointermove', onMove, { passive: true });
    paper.addEventListener('pointerleave', onLeave, { passive: true });
    paper.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });

    const renderer = {
      /* also runs when the theme turns the paper over: colours are read here */
      measure(geom) {
        const r = fig.getBoundingClientRect();
        rect = { left: r.left, top: r.top, w: r.width, h: r.height, at: window.scrollY };
        const s = Math.min(r.width, r.height);
        if (s > 1) {
          const dpr = clamp(Number(geom && geom.dpr) || 1, 1, 2);
          const next = clamp(Math.round(s * dpr), 2, MAX_SIDE);
          if (next !== side) {
            side = next;
            canvas.width = side;
            canvas.height = side;
          }
        }
        dark = doc.documentElement.getAttribute('data-theme') === 'dark';
        readColours();
        drawn = null;
        softWant = dark;
        wantSoft();
      },

      render(state) {
        const st = state || {};
        const ps = clamp01(Number(Number.isFinite(st.ps) ? st.ps : st.p) || 0);
        /* face-sized from the start; only its strength comes in, so it never reads as a dot */
        const face = R0 + (R_MAX - R0) * inOutSine((ps - OPEN_FROM) / (OPEN_TO - OPEN_FROM));
        const strength = smooth(seg(ps, OPEN_FROM, FADE_TO));
        const inv = smooth(seg(ps, INVERT[0], INVERT[1]));
        const dt = clamp((Number(st.dt) || 16.7) / 1000, 0.001, 0.05);
        const active = Boolean(st.active);
        let moving = false;

        if (active && !wasActive) rect = null;   // it may have moved while it rose
        wasActive = active;
        showSoft(softWant && softDone);

        if (!active || !fine()) {
          lens.r = 0;
          lens.held = false;
          if (!active) lens.inside = false;
        } else {
          const tr = lens.inside ? (lens.held ? HELD : LENS) : 0;
          const kp = 1 - Math.exp(-dt * 13);
          const kr = 1 - Math.exp(-dt * (lens.held ? 5.5 : 10));
          lens.x += (lens.tx - lens.x) * kp;
          lens.y += (lens.ty - lens.y) * kp;
          lens.r += (tr - lens.r) * kr;
          if (Math.abs(lens.tx - lens.x) < 0.0006 && Math.abs(lens.ty - lens.y) < 0.0006) {
            lens.x = lens.tx;
            lens.y = lens.ty;
          } else if (lens.r > 0.002) {
            moving = true;
          }
          if (Math.abs(tr - lens.r) < 0.0008) lens.r = tr;
          else moving = true;
        }

        if (!ready || !compose()) {
          clear();
          return moving;
        }
        paint(face, strength, lens.r, inv);
        return moving;
      },

      reset() {
        lens.inside = false;
        lens.held = false;
        lens.r = 0;
        rect = null;
        wasActive = false;
        showSoft(false);
        clear();
      },

      destroy() {
        renderer.reset();
        if (paintImg) paintImg.removeEventListener('load', onPaintLoad);
        soft.remove();
        paper.removeEventListener('pointerenter', onEnter);
        paper.removeEventListener('pointermove', onMove);
        paper.removeEventListener('pointerleave', onLeave);
        paper.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        canvas.remove();
        cover = null;
      },
    };
    return renderer;
  });
})();
