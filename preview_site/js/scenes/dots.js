/* Scene: dots (W, the wave field) — the Design Room's hero, room 01.
   A sea of ink dots lies in perspective on the hero's paper, above the cut, behind the
   title. p 0 -> 1 (0.4 card heights, no hold): the sea swells, rises a little and its
   waves travel; a quick scroll adds a short chop that dies down. On a desktop pointer
   the dots under the pointer lift and the pointer leaves a wake (a damped wave equation
   that rings out and stops by itself); a click on the bare paper sends one wave.
   Nothing runs at rest: no clock, no idle loop. The dots under the title thin out, so
   the name of the room always reads first.

   Card: the room hero (#portfolio > .room-hero), data-scene="dots"
   data-scene-length="0.4" data-scene-hold="0". The canvas is the hero's first child
   (canvas.sx-bleed.sx-dots-sea.paper-decor); it is made here when the markup lacks it. */
(function sceneDots() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('dots')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (k, dt) => 1 - Math.pow(1 - k, dt * 60);
  const TAU = Math.PI * 2;

  /* The plane: C x R dots one unit apart, seen from a camera CH units up and pitched THETA
     down. Focal length and horizon follow the canvas height, so the sea keeps its shape at
     any size; a wider hero simply sees more of it. */
  const C = 104, R = 72, N = C * R, MID = (C - 1) / 2;
  const THETA = 0.56, ST = Math.sin(THETA), CT = Math.cos(THETA);
  const CH = 33.5, ZN = 24.7, DOT = 0.105;
  /* the water: wave speed squared (cells/s), a soft spring back to rest, damping, 60 Hz steps */
  const WAVE = 22 * 22, SPRING = 5, DAMP = 0.9, DT = 1 / 60;
  const LIFT = 3, LIFT_SIGMA = 4.4, LEVELS = 16;
  /* the swell: wave height at p = 0 and p = 1, how far the waves travel, the chop a fast
     scroll adds, and how much the sea rises in the frame */
  const AMP_REST = 0.2, AMP_FULL = 1.12, TRAVEL = 6.5, CHOP_MAX = 0.34, CHOP_GAIN = 0.12;
  const HORIZON = 0.6, RISE = 0.07;
  /* ink: the strongest dot, what is left of a dot under the title, and the soft edge there */
  const INK = 0.62, CALM = 0.34, FEATHER = 28;

  S.define('dots', function dots(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector('.paper-scroll') || sheet;
    let canvas = paper.querySelector('canvas.sx-dots-sea');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'sx-bleed sx-dots-sea paper-decor';
      canvas.setAttribute('aria-hidden', 'true');
      paper.insertBefore(canvas, paper.firstChild);
    }
    const g = canvas.getContext('2d');
    if (!g) return { render() { return false; } };
    const title = paper.querySelector('.room-hero-title');
    const fine = () => !!(ctx && ctx.fine);

    const hgt = new Float32Array(N), vel = new Float32Array(N);
    const fade = new Float32Array(N), sponge = new Float32Array(N);
    const sx = new Float32Array(N), sy = new Float32Array(N), sr = new Float32Array(N);
    const level = new Uint8Array(N), order = new Int32Array(N);
    const counts = new Int32Array(LEVELS + 2), starts = new Int32Array(LEVELS + 2);
    const colWave = new Float32Array(C), colS = new Float32Array(C), colC = new Float32Array(C);
    const rowWave = new Float32Array(R), rowS = new Float32Array(R), rowC = new Float32Array(R);

    /* ink fades into the distance and toward the sides; a soft sponge at the borders keeps
       a wave from bouncing back off them */
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const i = r * C + c;
        fade[i] = INK * (1 - smooth(0.42, 1, r / (R - 1))) * (1 - smooth(0.6, 1, Math.abs(c - MID) / MID));
        sponge[i] = 1 - 0.16 * (1 - smooth(0, 9, Math.min(c, C - 1 - c, r, R - 1 - r)));
      }
    }
    for (let c = 0; c < C; c++) { const a = (c - MID) * 0.07; colS[c] = Math.sin(a); colC[c] = Math.cos(a); }

    /* geometry (canvas CSS px), cached in measure and on pointerenter */
    let W = 0, H = 0, W2 = 0, F = 1, H0 = 0, px = 1;
    let box = null;            // the canvas on screen: left, top, k (screen px per canvas px)
    let zone = null;           // the title's box in canvas px
    let ink = '#0f0f0f';

    /* state */
    let calm = true, acc = 0, chop = 0, amp = AMP_REST, phase = 0;
    let painted = null;        // what the canvas shows: [ps, amp, H0, lift a/c/r], or null when stale
    const pointer = { x: 0, y: 0, on: false, down: null };
    const lift = { c: MID, r: 20, tc: MID, tr: 20, a: 0, ta: 0 };
    let prev = null;

    /* ---------- the wave equation on the grid ---------- */
    function step() {
      for (let r = 0; r < R; r++) {
        const up = r < R - 1 ? C : 0, dn = r > 0 ? -C : 0, row = r * C;
        for (let c = 0; c < C; c++) {
          const i = row + c;
          const lap = hgt[c > 0 ? i - 1 : i] + hgt[c < C - 1 ? i + 1 : i] + hgt[i + up] + hgt[i + dn] - 4 * hgt[i];
          vel[i] = (vel[i] + (WAVE * lap - SPRING * hgt[i] - DAMP * vel[i]) * DT) * sponge[i];
        }
      }
      let peak = 0;
      for (let i = 0; i < N; i++) {
        const h = (hgt[i] += vel[i] * DT);
        const a = (h < 0 ? -h : h) + (vel[i] < 0 ? -vel[i] : vel[i]) * 0.1;
        if (a > peak) peak = a;
      }
      if (peak < 0.004) { hgt.fill(0); vel.fill(0); calm = true; }
    }
    function poke(gc, gr, amount, sigma) {
      const reach = Math.ceil(sigma * 3), c0 = Math.round(gc), r0 = Math.round(gr), inv = 1 / (2 * sigma * sigma);
      for (let r = Math.max(1, r0 - reach); r <= Math.min(R - 2, r0 + reach); r++) {
        for (let c = Math.max(1, c0 - reach); c <= Math.min(C - 2, c0 + reach); c++) {
          const dc = c - gc, dr = r - gr;
          vel[r * C + c] += amount * Math.exp(-(dc * dc + dr * dr) * inv);
        }
      }
      calm = false;
    }

    /* the pointer's ray, down onto the plane, in grid cells (x, y in canvas px) */
    function toGrid(x, y) {
      if (!W) return null;
      const a = (x - W2) / F, b = (H0 - y) / F;
      const den = b * CT - ST;
      if (den > -0.02) return null;
      const t = -CH / den, c = a * t + MID, r = (b * ST + CT) * t - ZN;
      if (c < -2 || c > C + 1 || r < -4 || r > R + 1) return null;
      return { c, r };
    }

    function draw() {
      const A = amp, B = 0.4 * A;
      for (let c = 0; c < C; c++) colWave[c] = 0.6 * A * Math.sin((c - MID) * 0.17 + phase * 0.6);
      for (let r = 0; r < R; r++) {
        const z = ZN + r, b = z * 0.19 - phase * 0.8;
        rowWave[r] = Math.cos(z * 0.11 - phase * 0.3);
        rowS[r] = Math.sin(b);
        rowC[r] = Math.cos(b);
      }
      const la = lift.a > 0.002 ? LIFT * lift.a : 0;
      const reach = LIFT_SIGMA * 3, inv = 1 / (2 * LIFT_SIGMA * LIFT_SIGMA);
      const zx0 = zone ? zone.x0 : 0, zy0 = zone ? zone.y0 : 0, zx1 = zone ? zone.x1 : 0, zy1 = zone ? zone.y1 : 0;
      counts.fill(0);
      for (let r = 0; r < R; r++) {
        const z = ZN + r, row = r * C, dr = r - lift.r;
        const inLift = la > 0 && dr > -reach && dr < reach;
        const rw = rowWave[r], rs = rowS[r], rc = rowC[r];
        for (let c = 0; c < C; c++) {
          const i = row + c;
          let a = fade[i];
          if (a < 0.012) { level[i] = 0; continue; }
          let hh = colWave[c] * rw + B * (colS[c] * rc + colC[c] * rs) + hgt[i];
          if (inLift) {
            const dc = c - lift.c;
            if (dc > -reach && dc < reach) hh += la * Math.exp(-(dc * dc + dr * dr) * inv);
          }
          const Y = hh - CH;
          const k = F / (z * CT - Y * ST);
          const x = W2 + (c - MID) * k, y = H0 - (Y * CT + z * ST) * k;
          if (x < -6 || x > W + 6 || y < -6 || y > H + 6) { level[i] = 0; continue; }
          /* crests gather ink and swell, troughs thin out: the waves read as density */
          a *= hh > 1.8 ? 1.63 : hh < -1.85 ? 0.35 : 1 + hh * 0.35;
          if (zone) {
            let dx = zx0 - x; const ex = x - zx1; if (ex > dx) dx = ex;
            let dy = zy0 - y; const ey = y - zy1; if (ey > dy) dy = ey;
            const d = dx > dy ? dx : dy;
            if (d < FEATHER) a *= d <= 0 ? CALM : CALM + (1 - CALM) * smooth(0, FEATHER, d);
          }
          const lv = Math.round((a > 1 ? 1 : a) * LEVELS);
          level[i] = lv;
          if (!lv) continue;
          counts[lv]++;
          sx[i] = x; sy[i] = y;
          sr[i] = DOT * k * (hh > 3 ? 1.36 : hh < -3 ? 0.64 : 1 + hh * 0.12);
        }
      }
      /* one path and one fill per ink level */
      starts[1] = 0;
      for (let lv = 1; lv <= LEVELS; lv++) starts[lv + 1] = starts[lv] + counts[lv];
      for (let lv = 1; lv <= LEVELS; lv++) counts[lv] = starts[lv];
      for (let i = 0; i < N; i++) { const lv = level[i]; if (lv) order[counts[lv]++] = i; }
      g.setTransform(px, 0, 0, px, 0, 0);
      g.clearRect(0, 0, W, H);
      g.fillStyle = ink;
      for (let lv = 1; lv <= LEVELS; lv++) {
        const s = starts[lv], e = starts[lv + 1];
        if (s === e) continue;
        g.globalAlpha = lv / LEVELS;
        g.beginPath();
        for (let j = s; j < e; j++) {
          const i = order[j], x = sx[i], y = sy[i], rad = sr[i];
          if (rad < 0.75) g.rect(x - rad, y - rad, rad * 2, rad * 2);
          else { g.moveTo(x + rad, y); g.arc(x, y, rad, 0, TAU); }
        }
        g.fill();
      }
      g.globalAlpha = 1;
    }

    function recolor() {
      const from = title || paper;
      let color = '';
      try { color = getComputedStyle(from).color; } catch (e) { color = ''; }
      if (color && color !== ink) { ink = color; painted = null; }
    }

    function rectOf() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !W) return null;
      return { left: rect.left, top: rect.top, k: rect.width / W, at: window.scrollY };
    }
    /* the canvas's place on screen, read again only when the page has scrolled since */
    function local(e) {
      if (!box || box.at !== window.scrollY) box = rectOf();
      if (!box) return null;
      return { x: (e.clientX - box.left) / box.k, y: (e.clientY - box.top) / box.k };
    }
    const mouseLike = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';

    function onEnter(e) { if (mouseLike(e)) box = rectOf(); }
    function onMove(e) {
      if (!mouseLike(e) || !fine()) return;
      const l = local(e);
      if (!l) return;
      const over = l.x >= 0 && l.x <= W && l.y >= 0 && l.y <= H;
      if (!over && !pointer.on) return;
      pointer.x = l.x; pointer.y = l.y; pointer.on = over;
      if (ctx && ctx.wake) ctx.wake();
    }
    function onLeave() {
      if (!pointer.on) return;
      pointer.on = false;
      if (ctx && ctx.wake) ctx.wake();
    }
    function onDown(e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !fine()) return;
      if (e.target && e.target.closest && e.target.closest('a, button, input, select, textarea, label')) return;
      const l = local(e);
      if (!l || l.y < 0 || l.y > H || l.x < 0 || l.x > W) return;
      pointer.down = l;
      if (ctx && ctx.wake) ctx.wake();
    }
    paper.addEventListener('pointerenter', onEnter, { passive: true });
    paper.addEventListener('pointermove', onMove, { passive: true });
    paper.addEventListener('pointerleave', onLeave, { passive: true });
    paper.addEventListener('pointerdown', onDown, { passive: true });

    /* measure() also runs when the theme turns the paper over (the engine's restyle):
       the dots take the title's ink again there */
    function measure(geom) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const rect = canvas.getBoundingClientRect();
      if (!w || !h || !rect.width || !rect.height) { W = 0; return; }
      const dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(rect.width * dpr)), bh = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      W = w; H = h; W2 = w / 2; F = 1.15 * h; px = bw / w;
      box = { left: rect.left, top: rect.top, k: rect.width / w, at: window.scrollY };
      zone = null;
      if (title) {
        const t = title.getBoundingClientRect();
        if (t.width && t.height) {
          zone = {
            x0: (t.left - rect.left) / box.k - 6, y0: (t.top - rect.top) / box.k - 4,
            x1: (t.right - rect.left) / box.k + 6, y1: (t.bottom - rect.top) / box.k + 4
          };
        }
      }
      recolor();
      painted = null;
      if (ctx && ctx.wake) ctx.wake();
    }

    function render(state) {
      const s = state || {};
      if (!W) return false;
      const dt = clamp((Number(s.dt) || 16.7) / 1000, 0.001, 0.05);
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const active = s.active !== false;
      const swell = smooth(0, 1, ps);

      /* a fast scroll chops the water; it calms as soon as the scroll does */
      const chopTo = active ? Math.min(CHOP_MAX, Math.abs(Number(s.v) || 0) * CHOP_GAIN) : 0;
      chop += (chopTo - chop) * ease(0.12, dt);
      if (Math.abs(chopTo - chop) < 0.002) chop = chopTo;
      amp = AMP_REST + (AMP_FULL - AMP_REST) * swell + chop;
      phase = ps * TRAVEL;
      H0 = H * (HORIZON - RISE * swell);

      /* the pointer lifts the dots under it and leaves a wake behind it */
      const hit = active && pointer.on && fine() ? toGrid(pointer.x, pointer.y) : null;
      if (hit) {
        if (lift.a < 0.01) { lift.c = hit.c; lift.r = hit.r; }
        lift.tc = hit.c; lift.tr = hit.r; lift.ta = 1;
        if (prev) {
          const d = Math.hypot(hit.c - prev.c, hit.r - prev.r);
          if (d > 0.02) poke(hit.c, hit.r, -Math.min(8, d * 4), 1.7);
        }
        prev = hit;
      } else {
        lift.ta = 0;
        prev = null;
      }
      if (pointer.down) {
        const at = active ? toGrid(pointer.down.x, pointer.down.y) : null;
        if (at) poke(at.c, at.r, -62, 2.3);
        pointer.down = null;
      }
      const k = ease(0.2, dt);
      lift.c += (lift.tc - lift.c) * k;
      lift.r += (lift.tr - lift.r) * k;
      lift.a += (lift.ta - lift.a) * ease(0.08, dt);
      if (lift.ta === 0 && lift.a < 0.002) lift.a = 0;
      if (lift.ta === 1 && lift.a > 0.998) lift.a = 1;

      let stepped = false;
      if (!calm) {
        acc += dt;
        let n = 0;
        while (acc >= DT && n < 3) { step(); acc -= DT; n++; }
        if (n === 3) acc = 0;
        stepped = n > 0;
      } else {
        acc = 0;
      }

      const now = [ps, amp, H0, lift.a, lift.c, lift.r];
      const same = painted && !stepped && painted.every((v, i) => Math.abs(v - now[i]) < 1e-4);
      if (!same) { draw(); painted = now; }

      const following = lift.a > 0 && (Math.abs(lift.tc - lift.c) > 0.01 || Math.abs(lift.tr - lift.r) > 0.01);
      const fading = lift.a !== lift.ta;
      return active && (!calm || chop !== chopTo || following || fading);
    }

    function reset() {
      pointer.on = false;
      pointer.down = null;
      prev = null;
      hgt.fill(0);
      vel.fill(0);
      calm = true;
      acc = 0;
      chop = 0;
      lift.a = 0; lift.ta = 0;
      painted = null;
    }

    function destroy() {
      paper.removeEventListener('pointerenter', onEnter);
      paper.removeEventListener('pointermove', onMove);
      paper.removeEventListener('pointerleave', onLeave);
      paper.removeEventListener('pointerdown', onDown);
    }

    return {
      measure,
      render,
      reset,
      destroy,
      /* the hero: keyboard focus lands on it at rest */
      focusProgress() { return 0; }
    };
  });
})();
