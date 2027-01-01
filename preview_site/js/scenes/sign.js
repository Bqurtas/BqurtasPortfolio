/* =========================================================
   Scene: sign (I) — "Sign your letter", a new card after the pitch
   form in the contact room (#signLetter, data-scene="sign",
   data-scene-length="0.3").

   A signing pad: the visitor writes with the mouse, a pen or a
   finger, inside the pad only (touch-action: none is on the pad
   alone; the rest of the card scrolls as any card does). The line
   follows the hand like a soft ink pen: slow and full, quick and
   fine, a pen's pressure when there is one. Fresh ink stays wet a
   moment, then dries: it settles a touch lighter and finer, and
   stays. "Clear" wipes the pad. Nothing is stored or sent anywhere;
   the signature lives in this page until it is reloaded.

   p (with the card's arrival): the signing line draws itself across
   the pad from the reading side, then the × and the "Sign here" hint
   appear. At rest (no renderer, p = 1) the pad is complete.

   The ink is painted as solid tones between the pad and the page's
   ink, so overlapping pieces of a stroke never darken into beads.
   It is redrawn only while some ink is still wet.
   ========================================================= */
(function sceneSign() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('sign')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const TAU = Math.PI * 2;
  const WET = 260;             // ms fresh ink stays wet
  const DRY = 1100;            // ms it takes to dry
  const DRY_TONE = 0.82;       // dry ink, as a share of the page's ink over the pad
  const DRY_THIN = 0.06;       // and how much finer it settles
  const LEVELS = 40;
  const PAD_TINT = 0.045;      // the pad: the page's ink at 4.5 % over the paper (sign.css says the same)

  /* Any CSS colour to [r, g, b, a], through a 2D context's own parser. */
  let probe = null;
  const rgbaOf = (value, fallback) => {
    if (!value) return fallback;
    try {
      if (!probe) probe = document.createElement('canvas').getContext('2d');
      if (!probe) return fallback;
      probe.fillStyle = '#000';
      probe.fillStyle = String(value).trim();
      const v = probe.fillStyle;
      if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
      const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/.exec(v);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : fallback;
    } catch (error) {
      return fallback;
    }
  };

  S.define('sign', function sign(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const pad = sheet.querySelector('.sx-sign-pad');
    const canvas = pad ? pad.querySelector('.sx-sign-ink') : null;
    const g = canvas ? canvas.getContext('2d') : null;
    if (!pad || !g) return { render() { return false; } };
    const rule = pad.querySelector('.sx-sign-rule');
    const mark = pad.querySelector('.sx-sign-x');
    const hint = pad.querySelector('.sx-sign-hint');
    const clearButton = sheet.querySelector('.sx-sign-clear');

    let W = 0, H = 0, k = 1, dpr = 1, scale = 1;
    let shades = [];
    const strokes = [];           // { s: samples [{x, y, w, t, ux, uy}], raw: [...], done }
    let live = null, livePointer = null, box = null;
    let wetLeft = false, painted = false, dirty = true;
    /* The engine drives the card (measure/render) while its scene plays. If a very short
       window makes the deck switch the scene off, the pad still works: it sizes itself and
       paints on its own frame, only while ink is wet. */
    let driven = false, ownFrame = 0;
    const held = new Map();       // element -> last written value

    /* ---------- the hand: speed and pressure set the line ---------- */
    const widthFor = (v, pressure) => (1.25 + 4.6 * Math.exp(-v / 0.85)) * scale * pressure;
    const pressureOf = (e) => {
      if (e.pointerType === 'pen') return 0.55 + (e.pressure || 0.5) * 0.9;
      if (e.pointerType === 'touch') return 1.05;
      return 1;
    };
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, w: (p.w + q.w) / 2, t: (p.t + q.t) / 2 });
    function push(st, x, y, w, t) {
      const list = st.s, q = list[list.length - 1];
      if (!q) { list.push({ x, y, w, t, ux: 1, uy: 0 }); return; }
      const dx = x - q.x, dy = y - q.y, len = Math.hypot(dx, dy);
      if (len < 0.4) return;
      list.push({ x, y, w, t, ux: dx / len, uy: dy / len });
    }
    function curve(st, a, c, b) {
      const n = Math.max(1, Math.min(16, Math.ceil((Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y)) / 3)));
      for (let j = 1; j <= n; j++) {
        const s = j / n, u = 1 - s;
        push(st, u * u * a.x + 2 * u * s * c.x + s * s * b.x, u * u * a.y + 2 * u * s * c.y + s * s * b.y,
          a.w + (b.w - a.w) * s, a.t + (b.t - a.t) * s);
      }
    }
    const tip = { v: 0.6, w: 0 };
    function add(x, y, t, pressure) {
      if (!live) {
        live = { s: [], raw: [], done: false };
        strokes.push(live);
        tip.v = 0.6;
        tip.w = widthFor(0.6, pressure) * 0.7;
        live.raw.push({ x, y, w: tip.w, t });
        push(live, x, y, tip.w, t);
        dirty = true;
        return;
      }
      const r = live.raw, q = r[r.length - 1];
      const dist = Math.hypot(x - q.x, y - q.y);
      if (dist < 1.5) return;
      const dt = Math.max(1, t - q.t);
      tip.v += (dist / dt - tip.v) * (1 - Math.exp(-dt / 50));
      tip.w += (widthFor(tip.v, pressure) - tip.w) * (1 - Math.exp(-dt / 60));
      r.push({ x, y, w: tip.w, t });
      dirty = true;
      if (r.length > 3) r.shift();
      if (r.length === 2) curve(live, r[0], r[0], mid(r[0], r[1]));
      else curve(live, mid(r[0], r[1]), r[1], mid(r[1], r[2]));
    }
    /* lifting the pen finishes the last half curve and tapers it */
    function finish() {
      if (!live) return;
      const r = live.raw;
      if (r.length >= 2) {
        const z = r[r.length - 1], a = mid(r[r.length - 2], z), b = { x: z.x, y: z.y, w: z.w * 0.4, t: z.t };
        curve(live, a, mid(a, b), b);
      }
      live.done = true;
      live = null;
      dirty = true;
    }

    /* ---------- the ink: wet, then dry; one fill per tone ---------- */
    const toneAt = (age) => (age <= WET ? 1 : 1 - (1 - DRY_TONE) * smooth(0, 1, (age - WET) / DRY));
    const thinAt = (age) => (age <= WET ? 1 : 1 - DRY_THIN * smooth(0, 1, (age - WET) / DRY));
    function disc(x, y, r) { g.moveTo(x + r, y); g.arc(x, y, r, 0, -TAU, true); }
    function band(q, p, rq, r, ux, uy) {
      const nx = -uy, ny = ux;
      g.moveTo(q.x + nx * rq, q.y + ny * rq);
      g.lineTo(p.x + nx * r, p.y + ny * r);
      g.lineTo(p.x - nx * r, p.y - ny * r);
      g.lineTo(q.x - nx * rq, q.y - ny * rq);
      g.closePath();
    }
    function paintStroke(st, now) {
      const list = st.s;
      let level = -1;
      const flush = () => { if (level >= 0) { g.fillStyle = shades[level]; g.fill(); } };
      for (let i = 0; i < list.length; i++) {
        const p = list[i], q = i ? list[i - 1] : null;
        const age = now - p.t;
        if (age < WET + DRY) wetLeft = true;
        const lv = Math.round(toneAt(age) * LEVELS);
        if (lv !== level) { flush(); g.beginPath(); level = lv; }
        const r = Math.max(0.45, p.w * 0.5 * thinAt(age));
        if (q) band(q, p, Math.max(0.45, q.w * 0.5 * thinAt(now - q.t)), r, p.ux, p.uy);
        disc(p.x, p.y, r);
      }
      /* the live stroke reaches all the way to the pen */
      if (st === live && st.raw.length > 1 && list.length) {
        const z = st.raw[st.raw.length - 1], q = list[list.length - 1];
        const dx = z.x - q.x, dy = z.y - q.y, len = Math.hypot(dx, dy);
        if (len > 0.5) {
          if (level !== LEVELS) { flush(); g.beginPath(); level = LEVELS; }
          band(q, z, Math.max(0.45, q.w * 0.5), Math.max(0.45, z.w * 0.5), dx / len, dy / len);
          disc(z.x, z.y, Math.max(0.45, z.w * 0.5));
        }
      }
      flush();
    }
    function paint(now) {
      g.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      wetLeft = false;
      for (let i = 0; i < strokes.length; i++) paintStroke(strokes[i], now);
      painted = true;
      dirty = false;
    }

    function recolor() {
      const ink = rgbaOf(getComputedStyle(pad).color, [20, 20, 20, 1]);
      const sheetColor = rgbaOf(getComputedStyle(paper).backgroundColor, [243, 243, 243, 1]);
      /* the pad's own colour: the ink's tint laid over the paper */
      const bg = [0, 1, 2].map((i) => sheetColor[i] * (1 - PAD_TINT) + ink[i] * PAD_TINT);
      shades = [];
      for (let lv = 0; lv <= LEVELS; lv++) {
        const f = lv / LEVELS;
        shades.push('rgb(' + [0, 1, 2].map((i) => Math.round(bg[i] + (ink[i] - bg[i]) * f)).join(',') + ')');
      }
    }

    /* the pad's size and the canvas behind it (measure, or the pad itself when undriven) */
    function size(geom) {
      const w = pad.clientWidth, h = pad.clientHeight;
      if (!w || !h) { W = 0; return false; }
      const r = pad.getBoundingClientRect();
      k = r.width ? r.width / w : 1;
      dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      /* a new size keeps the signature where it was on the pad */
      if (W && H && (w !== W || h !== H)) {
        const sx = w / W, sy = h / H, sw = Math.min(sx, sy);
        strokes.forEach((st) => {
          st.s.forEach((pt) => { pt.x *= sx; pt.y *= sy; pt.w *= sw; });
          st.raw.forEach((pt) => { pt.x *= sx; pt.y *= sy; pt.w *= sw; });
        });
      }
      W = w;
      H = h;
      scale = clamp(w / 720, 0.8, 1.15);
      const bw = Math.max(1, Math.round(w * k * dpr)), bh = Math.max(1, Math.round(h * k * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      recolor();
      painted = false;
      return true;
    }
    function ownTick() {
      ownFrame = 0;
      if (driven || !W) return;
      paint(performance.now());
      if (wetLeft) ownFrame = requestAnimationFrame(ownTick);
    }
    const ask = () => {
      if (driven) { if (ctx && ctx.wake) ctx.wake(); return; }
      if (!ownFrame) ownFrame = requestAnimationFrame(ownTick);
    };

    /* ---------- input: inside the pad only ---------- */
    const toLocal = (e) => ({ x: (e.clientX - box.left) / k, y: (e.clientY - box.top) / k });
    const signed = () => {
      const has = strokes.length > 0;
      pad.classList.toggle('is-signed', has);
      if (clearButton) clearButton.disabled = !has;
    };
    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!driven && !size(null)) return;
      if (!W) return;
      finish();
      const r = pad.getBoundingClientRect();
      k = pad.clientWidth ? r.width / pad.clientWidth : 1;
      box = { left: r.left, top: r.top };
      livePointer = e.pointerId;
      try { pad.setPointerCapture(e.pointerId); } catch (error) { /* capture is optional */ }
      const at = toLocal(e);
      add(at.x, at.y, e.timeStamp || performance.now(), pressureOf(e));
      signed();
      ask();
    };
    const onMove = (e) => {
      if (livePointer === null || e.pointerId !== livePointer || !box) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { end(e); return; }
      /* the nib is heard under the hand, louder the faster it goes */
      window.__bqSound?.hold('pen', Math.min(1, 0.35 + Math.hypot(e.movementX || 0, e.movementY || 0) / 28));
      const pressure = pressureOf(e);
      const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
      if (list.length) {
        for (const c of list) { const at = toLocal(c); add(at.x, at.y, c.timeStamp, pressure); }
      } else {
        const at = toLocal(e);
        add(at.x, at.y, e.timeStamp || performance.now(), pressure);
      }
      ask();
    };
    function end(e) {
      if (livePointer === null || (e && e.pointerId !== livePointer)) return;
      livePointer = null;
      finish();
      ask();
    }
    pad.addEventListener('pointerdown', onDown, { passive: true });
    pad.addEventListener('pointermove', onMove, { passive: true });
    pad.addEventListener('pointerup', end, { passive: true });
    pad.addEventListener('pointercancel', end, { passive: true });
    pad.addEventListener('lostpointercapture', end, { passive: true });

    const onClear = () => {
      livePointer = null;
      live = null;
      strokes.length = 0;
      signed();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      painted = false;
      dirty = true;
      ask();
    };
    if (clearButton) clearButton.addEventListener('click', onClear);

    /* ---------- the card's time: the line draws in, then the × and the hint ---------- */
    function write(el, prop, value) {
      if (!el) return;
      const rec = held.get(el) || {};
      if (rec[prop] === value) return;
      if (value === '') el.style.removeProperty(prop);
      else el.style.setProperty(prop, value);
      rec[prop] = value;
      held.set(el, rec);
    }
    function rest() {
      held.forEach((rec, el) => { Object.keys(rec).forEach((prop) => el.style.removeProperty(prop)); });
      held.clear();
    }

    return {
      measure(geom) {
        driven = true;
        if (ownFrame) { cancelAnimationFrame(ownFrame); ownFrame = 0; }
        if (!size(geom)) return;
        if (ctx && ctx.wake) ctx.wake();
      },
      render(state) {
        const s = state || {};
        const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
        const enter = clamp(Number(s.enter) || 0, 0, 1);
        /* the card's own time, part of it while it rises into place */
        const q = clamp(0.4 * enter + 0.6 * p, 0, 1);
        if (p >= 1 || q >= 1) {
          if (held.size) rest();
        } else {
          const e = easeOut(q / 0.72);
          write(rule, 'transform', e >= 1 ? '' : 'scaleX(' + e.toFixed(4) + ')');
          const m = smooth(0.38, 0.72, q);
          write(mark, 'opacity', m >= 1 ? '' : m.toFixed(3));
          const hOp = smooth(0.55, 0.95, q);
          write(hint, 'opacity', hOp >= 1 ? '' : hOp.toFixed(3));
        }
        if (!W) return false;
        /* redraw only for new ink, or while some of it is still drying */
        if (painted && !dirty && !wetLeft) return false;
        paint(typeof s.now === 'number' ? s.now : performance.now());
        return wetLeft;
      },
      reset() {
        rest();
        livePointer = null;
        finish();
        painted = false;
        driven = false;
      },
      /* keyboard focus (the Clear button) lands on the complete pad */
      focusProgress() { return 1; },
      destroy() {
        pad.removeEventListener('pointerdown', onDown);
        pad.removeEventListener('pointermove', onMove);
        pad.removeEventListener('pointerup', end);
        pad.removeEventListener('pointercancel', end);
        pad.removeEventListener('lostpointercapture', end);
        if (clearButton) clearButton.removeEventListener('click', onClear);
        if (ownFrame) cancelAnimationFrame(ownFrame);
        ownFrame = 0;
        rest();
      }
    };
  });
})();
