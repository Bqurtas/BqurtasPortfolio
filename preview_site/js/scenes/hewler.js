/* =========================================================
   Scene: hewler (Q) — the contact room's "Start a conversation" card
   (.contact-reach-sheet), data-scene="hewler" data-scene-length="0.8".

   Beside the contact details, in the paper the letter leaves free
   (under the heading when heading and details stand side by side,
   under the details when they stack on a phone), the name of the
   city gathers out of ink particles: HEWLÊR (هەولێر in Sorani,
   أربيل in Arabic), with its coordinates under it.

   p 0 -> 0.84: a loose cloud of ink settles into the word, letter
   by letter in reading order, each particle along its own slight
   curve, coming to full ink as it lands; from 0.84 the word rests.
   Scroll back and it comes apart the same way. A pure function of p.

   Desktop (fine pointer): a moving pointer blows the particles like
   wind, harder and wider the faster it moves; they drift back home
   on their own springs and the canvas stops when they are still.

   The card itself is untouched: the details stay where they are and
   keep every link; the canvas never takes the pointer. Built once:
   one layer (.sx-hewler, paper-decor) holding the canvas and the
   coordinates, placed in measure(); the word is sampled from the
   page's own Fraunces (Noto Kufi in Sorani and Arabic).
   ========================================================= */
(function sceneHewler() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('hewler')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = Math.PI * 2;
  const GATHER_FROM = 0.04;    // the first particle leaves the cloud
  const GATHER_READ = 0.42;    // p the gathering takes to cross the word
  const GATHER_SPAN = 0.3;     // p one particle takes to land
  const LEVELS = 5;            // ink levels a particle passes through as it lands
  const COORDS = '36.19° N · 44.01° E';
  const WORD = 'HEWLÊR';

  const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

  /* Any CSS colour to [r, g, b], through a 2D context's own parser. */
  let probe = null;
  const rgbOf = (value, fallback) => {
    if (!value) return fallback;
    try {
      if (!probe) probe = document.createElement('canvas').getContext('2d');
      if (!probe) return fallback;
      probe.fillStyle = '#000';
      probe.fillStyle = String(value).trim();
      const v = probe.fillStyle;
      if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
      const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(v);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : fallback;
    } catch (error) {
      return fallback;
    }
  };

  S.define('hewler', function hewler(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector(':scope > .paper-scroll') || sheet;
    const head = paper.querySelector('.section-head');
    const quick = paper.querySelector('.contact-quick');
    const titleEl = paper.querySelector('.section-title');
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };
    const t = (key, fallback) => (ctx && ctx.t ? ctx.t(key, fallback) : fallback);
    const lang = () => (ctx && ctx.lang ? ctx.lang() : (document.documentElement.dataset.lang || 'en'));

    /* the layer, built once: a box the size of the paper that clips (so a stage placed for
       an older layout can never read as overflow in the deck's fitting pass), and in it the
       stage measure() places: the canvas and the coordinates */
    const clip = document.createElement('div');
    clip.className = 'sx-hewler paper-decor';
    clip.setAttribute('aria-hidden', 'true');
    const layer = document.createElement('div');
    layer.className = 'sx-hewler-stage';
    /* out of sight until measure() gives it a place: a card taller than its window reads,
       is never measured, and the coordinates stood in its corner */
    layer.hidden = true;
    const canvas = document.createElement('canvas');
    canvas.className = 'sx-hewler-ink';
    const coords = document.createElement('span');
    coords.className = 'sx-hewler-coords sx-mono';
    coords.appendChild(document.createTextNode(COORDS));
    layer.append(canvas, coords);
    clip.appendChild(layer);
    paper.appendChild(clip);
    const g = canvas.getContext('2d');
    if (!g) {
      clip.remove();
      return { render() { return false; } };
    }

    /* geometry (layer CSS px) */
    let W = 0, H = 0, px = 1, rtl = false, on = false;
    let tag = 1;                          // the coordinates' scale: the card's own, never under 1 (hewler.css)
    let box = null;                       // the canvas on screen: left, top, k (screen px per CSS px)
    let wordH = 0;
    let ink = [20, 20, 20];
    let fills = [];                       // [tone][level] -> fillStyle
    let font = '', word = WORD, wanted = '', built = false, fontAsked = '', fontSettled = '';

    /* particles */
    let n = 0;
    let HX, HY, CX, CY, PX, PY, DL, CU, RF, TONE, LV, SK, OX, OY, VX, VY, K, D, LF, CA, SA;
    let stepPx = 2;
    let bucketStart = new Int32Array(2 * (LEVELS + 1) + 1), bucketFill = new Int32Array(2 * (LEVELS + 1) + 1), order = new Int32Array(0);
    let painted = '';
    let lastP = -1;
    let wasActive = false;

    /* the pointer's wind */
    const wind = { x: 0, y: 0, vx: 0, vy: 0, inside: false, t: 0, has: false };
    let moving = false;

    const off = document.createElement('canvas');
    const octx = off.getContext('2d', { willReadFrequently: true });

    /* Arabic script (Sorani, Arabic) in the site's Noto Kufi, Latin in its Fraunces */
    const fontFor = (size) => (/[\u0600-\u06ff]/.test(word)
      ? '700 ' + size + 'px "Noto Kufi Arabic", sans-serif'
      : '560 ' + size + 'px Fraunces, "Times New Roman", serif');

    /* Draw the word once, off screen, and sample it on a jittered grid: even, never mechanical. */
    function shape(text, count) {
      const w = Math.max(2, Math.round(W)), h = Math.max(2, Math.round(wordH));
      off.width = w;
      off.height = h;
      octx.clearRect(0, 0, w, h);
      octx.fillStyle = '#000';
      octx.textBaseline = 'alphabetic';
      if ('direction' in octx) octx.direction = rtl ? 'rtl' : 'ltr';
      octx.textAlign = rtl ? 'right' : 'left';
      /* Fraunces sets small letters wider than large ones (optical size): measured once at
         100px and drawn at 60, the word ran past the canvas and lost its last letter. So
         it is measured again at the size it takes, until that size holds. */
      let size = 100, m = null;
      for (let i = 0; i < 4; i++) {
        octx.font = fontFor(size.toFixed(1));
        m = octx.measureText(text);
        const a0 = m.actualBoundingBoxAscent || size * 0.74, d0 = m.actualBoundingBoxDescent || size * 0.04;
        const next = Math.max(10, size * Math.min(w * 0.985 / Math.max(1, m.width), h * 0.96 / Math.max(1, a0 + d0)));
        if (Math.abs(next - size) < 0.2) break;
        size = next;
      }
      octx.font = fontFor(size.toFixed(1));
      m = octx.measureText(text);
      const asc = m.actualBoundingBoxAscent || size * 0.74;
      octx.fillText(text, rtl ? w : 0, asc + 1);
      let data;
      try { data = octx.getImageData(0, 0, w, h).data; } catch (error) { return null; }
      let inkPx = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 127) inkPx++;
      if (!inkPx) return null;
      let s = Math.max(1.4, Math.sqrt(inkPx / count) * 0.94);
      let pts = [];
      for (let attempt = 0; attempt < 7; attempt++) {
        pts = [];
        for (let gy = 0; gy < h; gy += s) {
          for (let gx = 0; gx < w; gx += s) {
            for (let k = 0; k < 3; k++) {
              const x = Math.min(w - 1, gx + Math.random() * s), y = Math.min(h - 1, gy + Math.random() * s);
              if (data[((y | 0) * w + (x | 0)) * 4 + 3] > 140) { pts.push(x, y); break; }
            }
          }
        }
        if (pts.length >= count * 2) break;
        s *= 0.9;
      }
      const have = pts.length / 2;
      if (!have) return null;
      for (let i = have - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tx = pts[2 * i], ty = pts[2 * i + 1];
        pts[2 * i] = pts[2 * j]; pts[2 * i + 1] = pts[2 * j + 1];
        pts[2 * j] = tx; pts[2 * j + 1] = ty;
      }
      const out = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        if (i < have) {
          out[2 * i] = pts[2 * i];
          out[2 * i + 1] = pts[2 * i + 1];
        } else {
          const j = (Math.random() * have) | 0;
          out[2 * i] = pts[2 * j] + (Math.random() - 0.5) * s * 0.6;
          out[2 * i + 1] = pts[2 * j + 1] + (Math.random() - 0.5) * s * 0.6;
        }
      }
      let bottom = 0;
      for (let i = 1; i < out.length; i += 2) if (out[i] > bottom) bottom = out[i];
      return { pts: out, step: s, bottom };
    }

    function alloc(count) {
      n = count;
      HX = new Float32Array(n); HY = new Float32Array(n); CX = new Float32Array(n); CY = new Float32Array(n);
      PX = new Float32Array(n); PY = new Float32Array(n); DL = new Float32Array(n); CU = new Float32Array(n);
      RF = new Float32Array(n); TONE = new Uint8Array(n); LV = new Uint8Array(n); SK = new Uint8Array(n);
      OX = new Float32Array(n); OY = new Float32Array(n); VX = new Float32Array(n); VY = new Float32Array(n);
      K = new Float32Array(n); D = new Float32Array(n); LF = new Float32Array(n); CA = new Float32Array(n); SA = new Float32Array(n);
      order = new Int32Array(n);
    }

    /* Every particle gets its own weight: how stiffly it returns, how the wind catches it. */
    function build() {
      built = false;
      if (!on || W < 40 || wordH < 20) return;
      const count = Math.round(clamp(W * 3.2, 900, 3000));
      alloc(count);
      const sh = shape(word, count);
      if (!sh) return;
      stepPx = sh.step;
      const spreadX = W * 0.5, spreadY = Math.max(H, wordH * 2) * 0.9;
      /* the cloud is soft around the word and stays inside the layer by reflection: clamped,
         the points that fell outside piled onto the edges and drew a dotted frame */
      const soft = () => Math.random() + Math.random() - 1;
      const inside = (v, lo, hi) => {
        if (!(hi > lo)) return lo;
        const span = hi - lo;
        let x = (((v - lo) % (2 * span)) + 2 * span) % (2 * span);
        if (x > span) x = 2 * span - x;
        return lo + x;
      };
      for (let i = 0; i < n; i++) {
        const hx = sh.pts[2 * i], hy = sh.pts[2 * i + 1];
        HX[i] = hx;
        HY[i] = hy;
        CX[i] = inside(hx + soft() * spreadX * 0.5, 2, W - 2);
        CY[i] = inside(hy + soft() * spreadY * 0.5, 2, H - 2);
        const read = rtl ? 1 - hx / W : hx / W;
        DL[i] = GATHER_FROM + GATHER_READ * read + 0.08 * Math.random();
        CU[i] = (Math.random() - 0.5) * 0.5;
        RF[i] = 0.3 + Math.random() * 0.17;
        TONE[i] = Math.random() < 0.14 ? 1 : 0;
        K[i] = 0.011 + Math.random() * 0.014;
        D[i] = 0.875 + Math.random() * 0.06;
        LF[i] = 0.55 + Math.random() * 0.9;
        const a = (Math.random() - 0.5) * 1.15;
        CA[i] = Math.cos(a);
        SA[i] = Math.sin(a);
      }
      /* the coordinates sit under the word's lowest ink */
      coords.style.setProperty('top', Math.round(Math.min(H - 16 * tag, sh.bottom + Math.max(10, wordH * 0.12))) + 'px');
      built = true;
      painted = '';
    }

    function recolor() {
      let color = '';
      try { color = getComputedStyle(titleEl || paper).color; } catch (error) { color = ''; }
      ink = rgbOf(color, [20, 20, 20]);
      fills = [0, 1].map((tone) => {
        const row = [];
        for (let lv = 0; lv <= LEVELS; lv++) {
          const a = (0.38 + 0.62 * (lv / LEVELS)) * (tone ? 0.42 : 1);
          row.push('rgba(' + ink[0] + ',' + ink[1] + ',' + ink[2] + ',' + a.toFixed(3) + ')');
        }
        return row;
      });
      painted = '';
    }

    /* where every particle stands at p (from its cloud to its home, on its own curve) and
       how much ink it has gathered on the way */
    function place(p) {
      for (let i = 0; i < n; i++) {
        const tt = clamp((p - DL[i]) / GATHER_SPAN, 0, 1);
        if (tt >= 1) { PX[i] = HX[i]; PY[i] = HY[i]; LV[i] = LEVELS; continue; }
        if (tt <= 0) { PX[i] = CX[i]; PY[i] = CY[i]; LV[i] = 0; continue; }
        const e = easeOut(tt);
        const dx = HX[i] - CX[i], dy = HY[i] - CY[i];
        const bend = CU[i] * Math.sin(Math.PI * tt);
        PX[i] = CX[i] + dx * e - dy * bend;
        PY[i] = CY[i] + dy * e + dx * bend;
        LV[i] = Math.round(e * LEVELS);
      }
    }

    function draw() {
      g.setTransform(px, 0, 0, px, 0, 0);
      g.clearRect(0, 0, W, H);
      if (!built) return;
      /* fast particles become short ink streaks */
      g.lineCap = 'round';
      g.strokeStyle = fills[0][LEVELS];
      g.lineWidth = Math.max(1, stepPx * 0.6);
      g.beginPath();
      let streaks = 0;
      for (let i = 0; i < n; i++) {
        const vx = VX[i], vy = VY[i];
        SK[i] = vx * vx + vy * vy > 5 ? 1 : 0;
        if (!SK[i]) continue;
        const x = PX[i] + OX[i], y = PY[i] + OY[i];
        g.moveTo(x - vx * 1.4, y - vy * 1.4);
        g.lineTo(x, y);
        streaks++;
      }
      if (streaks) g.stroke();
      /* the rest as dots: one path per tone and ink level */
      const B = LEVELS + 1;
      bucketStart.fill(0);
      for (let i = 0; i < n; i++) if (!SK[i]) bucketStart[TONE[i] * B + LV[i] + 1]++;
      for (let b = 1; b <= 2 * B; b++) bucketStart[b] += bucketStart[b - 1];
      bucketFill.set(bucketStart);
      for (let i = 0; i < n; i++) if (!SK[i]) order[bucketFill[TONE[i] * B + LV[i]]++] = i;
      for (let tone = 0; tone < 2; tone++) {
        for (let lv = 0; lv <= LEVELS; lv++) {
          const b = tone * B + lv, s0 = bucketStart[b], s1 = bucketStart[b + 1];
          if (s0 === s1) continue;
          g.fillStyle = fills[tone][lv];
          g.beginPath();
          const grow = 0.72 + 0.28 * (lv / LEVELS);
          for (let j = s0; j < s1; j++) {
            const i = order[j];
            const r = stepPx * RF[i] * grow, x = PX[i] + OX[i], y = PY[i] + OY[i];
            g.moveTo(x + r, y);
            g.arc(x, y, r, 0, TAU);
          }
          g.fill();
        }
      }
    }

    /* the wind: only a moving pointer blows, harder and wider the faster it moves */
    function blow(dt) {
      const f = dt / 16.667;
      const speed = Math.hypot(wind.vx, wind.vy);
      const gusting = wind.inside && speed > 0.35;
      const reach = Math.min(220, 40 + speed * 7) * clamp(W / 900, 0.5, 1.1);
      const r2 = reach * reach, gust = Math.min(1, 0.2 + speed / 15);
      let busy = false;
      for (let i = 0; i < n; i++) {
        let vx = VX[i], vy = VY[i];
        let ox = OX[i], oy = OY[i];
        if (gusting) {
          const dx = PX[i] + ox - wind.x, dy = PY[i] + oy - wind.y, d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const d = Math.sqrt(d2) + 0.01, fall = 1 - d / reach, ff = fall * fall * LF[i] * gust * f;
            vx += ((wind.vx * CA[i] - wind.vy * SA[i]) * 0.2 + dx / d * speed * 0.05) * ff;
            vy += ((wind.vx * SA[i] + wind.vy * CA[i]) * 0.2 + dy / d * speed * 0.05) * ff;
          }
        }
        vx -= ox * K[i] * f;
        vy -= oy * K[i] * f;
        const damp = Math.pow(D[i], f);
        vx *= damp;
        vy *= damp;
        let v2 = vx * vx + vy * vy;
        if (v2 > 1600) { const k = 40 / Math.sqrt(v2); vx *= k; vy *= k; v2 = 1600; }
        ox += vx * f;
        oy += vy * f;
        if (v2 < 0.0009 && Math.abs(ox) + Math.abs(oy) < 0.3) { ox = 0; oy = 0; vx = 0; vy = 0; } else busy = true;
        VX[i] = vx; VY[i] = vy; OX[i] = ox; OY[i] = oy;
      }
      const decay = Math.pow(0.78, f);
      wind.vx *= decay;
      wind.vy *= decay;
      if (Math.abs(wind.vx) + Math.abs(wind.vy) < 0.01) { wind.vx = 0; wind.vy = 0; }
      return busy || wind.vx !== 0 || wind.vy !== 0;
    }
    function still() {
      if (!OX) return;
      OX.fill(0); OY.fill(0); VX.fill(0); VY.fill(0);
      wind.vx = 0; wind.vy = 0; wind.inside = false; wind.has = false;
      moving = false;
    }

    function rectOf() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !W) return null;
      return { left: r.left, top: r.top, k: r.width / W };
    }
    const onEnter = (event) => { if (event.pointerType === 'mouse') box = rectOf(); };
    const onMove = (event) => {
      if (event.pointerType !== 'mouse' || !fine() || !built) return;
      if (!box) box = rectOf();
      if (!box) return;
      const x = (event.clientX - box.left) / box.k, y = (event.clientY - box.top) / box.k;
      const over = x > -40 && x < W + 40 && y > -40 && y < H + 40;
      if (!over) { if (wind.inside) { wind.inside = false; wind.has = false; } return; }
      const now = performance.now();
      if (wind.has && now - wind.t < 120) {
        const span = Math.max(6, now - wind.t);
        wind.vx = wind.vx * 0.4 + ((x - wind.x) / span) * 16.667 * 0.6;
        wind.vy = wind.vy * 0.4 + ((y - wind.y) / span) * 16.667 * 0.6;
        const sp = Math.hypot(wind.vx, wind.vy);
        if (sp > 60) { wind.vx *= 60 / sp; wind.vy *= 60 / sp; }
      }
      wind.x = x;
      wind.y = y;
      wind.t = now;
      wind.has = true;
      wind.inside = true;
      moving = true;
      if (ctx && ctx.wake) ctx.wake();
    };
    const onLeave = () => { wind.inside = false; wind.has = false; };
    paper.addEventListener('pointerenter', onEnter, { passive: true });
    paper.addEventListener('pointermove', onMove, { passive: true });
    paper.addEventListener('pointerleave', onLeave, { passive: true });

    /* the page's own face for the word, before it is sampled (once its load has settled,
       even a face that never came: the canvas then samples the fallback serif) */
    function askFont() {
      font = fontFor(100);
      if (!document.fonts || !document.fonts.load) return true;
      const key = font + '|' + word;
      if (fontSettled === key) return true;
      let ready = false;
      try { ready = document.fonts.check(font, word); } catch (error) { ready = true; }
      if (ready) { fontSettled = key; return true; }
      if (fontAsked !== key) {
        fontAsked = key;
        const done = () => { fontSettled = key; wanted = ''; if (ctx && ctx.wake) ctx.wake(); };
        document.fonts.load(font, word).then(done, done);
      }
      return false;
    }

    const local = (r, base, k) => ({
      left: (r.left - base.left) / k, top: (r.top - base.top) / k,
      right: (r.right - base.left) / k, bottom: (r.bottom - base.top) / k,
      width: r.width / k, height: r.height / k
    });

    /* measure: find the paper the letter leaves free beside the details */
    function measure(geom) {
      on = false;
      if (!head || !quick) { layer.hidden = true; return; }
      rtl = Boolean((geom && geom.rtl) || (ctx && ctx.rtl && ctx.rtl()));
      const pr = paper.getBoundingClientRect();
      const pw = paper.clientWidth, ph = paper.clientHeight;
      if (!pw || !ph || !pr.width) { layer.hidden = true; return; }
      const k = pr.width / (pw + paper.clientLeft * 2 || pw);
      const base = { left: pr.left + paper.clientLeft * k, top: pr.top + paper.clientTop * k };
      const cs = getComputedStyle(paper);
      const inner = {
        left: parseFloat(cs.paddingLeft) || 0, right: pw - (parseFloat(cs.paddingRight) || 0),
        top: parseFloat(cs.paddingTop) || 0, bottom: ph - (parseFloat(cs.paddingBottom) || 0)
      };
      const hr = local(head.getBoundingClientRect(), base, k);
      const qr = local(quick.getBoundingClientRect(), base, k);
      const fit = parseFloat(cs.getPropertyValue('--bq-paper-fit')) || 1;
      tag = Math.max(1, fit);
      /* In a wide window the heading keeps the word's own room at its foot, as padding: the
         word starts where that begins. Not at the title's edge: the title waits a little
         lower for its entrance, so the word stood in one place before it and another after. */
      const under = hr.bottom - (parseFloat(getComputedStyle(head).paddingBottom) || 0) * fit;
      const gap = geom && geom.wide ? clamp(ph * 0.046, 22, 64) : clamp(ph * 0.03, 14, 34);
      const side = qr.left >= hr.right - 2 || qr.right <= hr.left + 2;
      let region = null;
      if (side) {
        region = { x: hr.left, w: hr.width, y: under + gap, h: inner.bottom - under - gap };
      } else {
        region = { x: qr.left, w: qr.width, y: qr.bottom + gap, h: inner.bottom - qr.bottom - gap };
        if (region.h < 72) region = { x: hr.left, w: hr.width, y: inner.top, h: hr.top - gap - inner.top };
      }
      /* a word needs room: below that the card simply stays as it is */
      if (!region || region.w < 160 || region.h < 60) { layer.hidden = true; return; }
      const label = 26 * tag;
      const maxWord = Math.min(region.w / 3.1, region.h - label, ph * 0.2);
      if (maxWord < 28) { layer.hidden = true; return; }
      W = Math.round(region.w);
      H = Math.round(Math.min(region.h, maxWord * 1.9 + label));
      wordH = Math.round(maxWord);
      layer.hidden = false;
      layer.style.setProperty('left', Math.round(region.x) + 'px');
      layer.style.setProperty('top', Math.round(region.y) + 'px');
      layer.style.setProperty('width', W + 'px');
      layer.style.setProperty('height', H + 'px');
      const dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(W * k * dpr)), bh = Math.max(1, Math.round(H * k * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      px = bw / W;
      box = null;
      on = true;
      recolor();
      wanted = '';
      still();
      lastP = -1;
      if (ctx && ctx.wake) ctx.wake();
    }

    function render(state) {
      const s = state || {};
      if (!on) return false;
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const active = s.active !== false;
      const next = t('sx.hewler.word', WORD) + '|' + lang() + '|' + W + 'x' + wordH + '|' + (rtl ? 1 : 0);
      if (next !== wanted) {
        word = t('sx.hewler.word', WORD);
        if (!askFont()) return false;
        wanted = next;
        build();
        lastP = -1;
      }
      if (!built) return false;
      /* the card has just pinned: read where the canvas stands again on the next move */
      if (active && !wasActive) box = null;
      wasActive = active;
      if (!active && moving) still();
      const dt = clamp(Number(s.dt) || 16.7, 1, 50);
      let busy = false;
      if (active && moving) {
        busy = blow(dt);
        if (!busy) moving = false;
      }
      const key = p.toFixed(4) + (busy ? '|' + s.now : '');
      if (key === painted && p === lastP) return false;
      place(p);
      draw();
      painted = key;
      lastP = p;
      return active && busy;
    }

    const offLanguage = ctx && ctx.onLanguage ? ctx.onLanguage(() => { wanted = ''; if (ctx.wake) ctx.wake(); }) : null;

    return {
      measure,
      render,
      reset() {
        on = false;
        layer.hidden = true;
        still();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        painted = '';
        lastP = -1;
      },
      destroy() {
        paper.removeEventListener('pointerenter', onEnter);
        paper.removeEventListener('pointermove', onMove);
        paper.removeEventListener('pointerleave', onLeave);
        if (offLanguage) offLanguage();
        clip.remove();
      }
    };
  });
})();
