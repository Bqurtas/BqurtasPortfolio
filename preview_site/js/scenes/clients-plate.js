/* =========================================================
   Scene: clients-plate (H, the torch) — the home card #clients,
   "Places & people I've worked alongside."

   The card is one dark plate of the sixteen client marks.
   p 0         a soft round light rests on the first mark (top-left,
               top-right on a right-to-left page): the plate is dark,
               one mark glows, the light is already there.
   p 0 → .76   the light walks the plate along one curve through every
               mark, row after row in reading order, settling a little
               on each, and comes to rest in the plate's centre. With
               every mark it reaches, the whole dark lifts evenly, a
               little more each time (no disc, no ring round a mark: the
               light alone is soft): dark through the first row, dawning
               through the second.
   p .76 → .94 the rest of the dark lifts evenly, with no gradient, and
               the light dissolves into it; from p .94 on the plate rests
               fully lit.
   Desktop (fine pointer): over the plate the light follows the pointer
   and glides back to its path when the pointer leaves; pressing widens
   it (example H). The pointer never changes which marks are lit: that is
   p's alone. Touch: the plate is lit by p.

   The marks lie on the plate's lit surface (white; dark mode: a lifted
   black with the marks' dark-ink variants); the dark is one canvas over
   them (.cp-cover), filled with the plate's --cp-dark (dark in both
   themes) and opened where the light falls.
   Without a renderer the cover stays empty: the CSS rest state is the
   lit plate, the p = 1 look.
   ========================================================= */
(function sceneClientsPlate() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('clients-plate')) return;

  const SWEEP_FROM = 0;         // the light stands on the first mark
  const SWEEP_TO = 0.76;        // and rests in the plate's centre, every mark reached
  const BLOOM_TO = 0.94;        // from there the rest of the dark lifts evenly; lit from here on
  const LIFT = 0.55;            // the dark the sixteen marks lift between them (more with each)
  const HINT_FROM = 0.4;        // "Move the light" fades from here…
  const HINT_TO = 0.78;         // …and is gone by here
  const TORCH_R = 1.15;         // the light's radius, in a cell's shorter side
  const TORCH_CORE = 0.4;       // whole inside this share of it (example H)
  const PRESS_R = 0.62;         // pressed, the light opens to this share of the plate's width (H)
  const FOLLOW_MS = 130;        // the light gliding to the pointer and back to its path
  const TRAIL_MS = 70;          // the light trailing the pointer
  const PRESS_MS = 220;         // the light widening and closing again
  const STEPS = 20;             // path samples between two marks
  const LINGER = 0.35;          // how much the light settles on each mark (0 = an even pace)

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (u) => {
    const x = clamp01(u);
    return x * x * (3 - 2 * x);
  };

  /* how far from p along d (unit) until it leaves the box 0..w × 0..h */
  function exitDistance(p, d, w, h) {
    const tx = d.x > 1e-6 ? (w - p.x) / d.x : d.x < -1e-6 ? -p.x / d.x : Infinity;
    const ty = d.y > 1e-6 ? (h - p.y) / d.y : d.y < -1e-6 ? -p.y / d.y : Infinity;
    const t = Math.min(tx, ty);
    return Number.isFinite(t) && t > 0 ? t : 0;
  }

  /* The light's way: along the first row of marks, then the next one from its start, and so
     on (reading order, so the last mark in the markup is the last one lit), as one
     Catmull-Rom curve through every mark's centre, ending in the middle of the plate. The
     curve is drawn from beyond the plate's edge, so its first stretch arrives on the first
     mark as a curve, not a corner. Rows are read from the layout in DOM order, so a
     right-to-left page starts at the right. Units: canvas pixels. */
  function buildPath(centres, reach, w, h) {
    if (centres.length < 2) return null;
    const rows = [];
    let row = [];
    centres.forEach((c, i) => {
      if (row.length && Math.abs(c.y - row[0].c.y) > reach * 0.35) {
        rows.push(row);
        row = [];
      }
      row.push({ c, i });
    });
    if (row.length) rows.push(row);
    const order = [];
    rows.forEach((r) => r.forEach((m) => order.push(m)));
    const away = (from, toward) => {
      const dx = from.x - toward.x;
      const dy = from.y - toward.y;
      const len = Math.hypot(dx, dy) || 1;
      const d = { x: dx / len, y: dy / len };
      const t = exitDistance(from, d, w, h) + reach * 1.08;
      return { x: from.x + d.x * t, y: from.y + d.y * t };
    };
    const first = order[0].c;
    const pts = [away(first, order[1].c), ...order.map((m) => m.c), { x: w / 2, y: h / 2 }];
    const xs = [];
    const ys = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k - 1] || pts[k];
      const p1 = pts[k];
      const p2 = pts[k + 1];
      const p3 = pts[k + 2] || pts[k + 1];
      for (let j = 0; j < STEPS; j++) {
        const t = j / STEPS;
        const t2 = t * t;
        const t3 = t2 * t;
        xs.push(0.5 * (2 * p1.x + (p2.x - p0.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (3 * p1.x - p0.x - 3 * p2.x + p3.x) * t3));
        ys.push(0.5 * (2 * p1.y + (p2.y - p0.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (3 * p1.y - p0.y - 3 * p2.y + p3.y) * t3));
      }
    }
    xs.push(pts[pts.length - 1].x);
    ys.push(pts[pts.length - 1].y);
    const len = new Float64Array(xs.length);
    for (let k = 1; k < xs.length; k++) len[k] = len[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]);
    const total = len[len.length - 1] || 1;
    /* where on the way (0..1) the light stands on each mark, by DOM index, and the same
       stops in the order the light meets them: [entry, mark, …, mark, centre] */
    const at = new Float64Array(centres.length);
    const stations = [0];
    order.forEach((m, k) => {
      at[m.i] = len[(k + 1) * STEPS] / total;
      stations.push(at[m.i]);
    });
    stations.push(1);
    /* each step's share of the sweep: an even step from mark to mark, and a long one (the
       light crossing from the end of a row to the start of the next, or on to the centre) as
       many steps as its length holds mark gaps, at most eight. With one step for the crossing
       the light whipped across the whole plate inside one wheel notch (2026-12-01); capped at
       four, the two-row plate's crossing (about seven gaps long) still ran at twice the pace
       of the rows (2026-12-02); at eight it keeps the rows' pace on every plate. */
    const gaps = [];
    for (let j = 1; j < stations.length - 2; j++) gaps.push(stations[j + 1] - stations[j]);
    const sorted = gaps.slice().sort((a, b) => a - b);
    const typical = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    const cum = [0];
    for (let j = 1; j < stations.length - 1; j++) {
      const gap = stations[j + 1] - stations[j];
      const share = typical > 0 ? Math.min(8, Math.max(1, gap / typical)) : 1;
      cum.push(cum[cum.length - 1] + share);
    }
    return { xs, ys, len, total, at, stations, cum };
  }

  /* p's share of the sweep (0..1) -> where the light is on its way: from the first mark to
     the centre, an even step from mark to mark, eased so it settles a little on each */
  function sweepAt(path, u) {
    const st = path.stations;
    const cum = path.cum;
    const last = st.length - 1;
    if (!cum || cum.length !== last || !(cum[last - 1] > 0)) {
      const x = 1 + clamp01(u) * (last - 1);
      const j = Math.min(last - 1, Math.floor(x));
      const f = x - j;
      const e = f + LINGER * (f * f * (3 - 2 * f) - f);
      return st[j] + (st[j + 1] - st[j]) * e;
    }
    const x = clamp01(u) * cum[last - 1];
    let k = 0;
    while (k < last - 2 && cum[k + 1] <= x) k++;
    const f = clamp01((x - cum[k]) / ((cum[k + 1] - cum[k]) || 1));
    const e = f + LINGER * (f * f * (3 - 2 * f) - f);
    return st[k + 1] + (st[k + 2] - st[k + 1]) * e;
  }

  function pointAt(path, s) {
    const want = clamp01(s) * path.total;
    const { len, xs, ys } = path;
    let lo = 0;
    let hi = len.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (len[mid] < want) lo = mid;
      else hi = mid;
    }
    const span = len[hi] - len[lo];
    const u = span > 0 ? (want - len[lo]) / span : 0;
    return { x: xs[lo] + (xs[hi] - xs[lo]) * u, y: ys[lo] + (ys[hi] - ys[lo]) * u };
  }

  S.define('clients-plate', function clientsPlate(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('.cp-stage');
    const plate = stage ? stage.querySelector('.cp-plate') : null;
    if (!plate) return { render() { return false; } };
    const cover = plate.querySelector('.cp-cover');
    let g = null;
    try { g = cover && typeof cover.getContext === 'function' ? cover.getContext('2d') : null; } catch (error) { g = null; }
    const cells = Array.prototype.slice.call(plate.querySelectorAll('.cp-mark'));
    const hint = plate.querySelector('.cp-hint');

    let W = 0;                 // the cover canvas, in its own pixels (one per CSS pixel: the light is soft)
    let H = 0;
    let rect = null;           // the plate on screen, for the pointer (measure, pointerenter)
    let stale = true;          // the card moved since rect was read (it pins, or measure ran)
    let centres = [];
    let unit = 0;              // a cell's shorter side, canvas pixels
    let path = null;
    let ink = '';
    let painted = '';
    let hover = false;
    let press = false;
    let px = 0;
    let py = 0;
    let fx = 0;
    let fy = 0;
    let follow = 0;
    let wide = 0;              // 0..1, the pressed light
    let wasActive = false;
    let hintShown = -1;

    /* the dark's own colour: --ink on a light card, a near-black on a dark one (never the
       light ink of a dark page: the plate stays a dark plate lit by a light) */
    const readInk = () => {
      const value = getComputedStyle(plate).getPropertyValue('--cp-dark').trim() || '#141414';
      if (value !== ink) {
        ink = value;
        painted = '';
      }
    };

    /* a soft round opening in the dark: whole inside `core`, then a smooth fall to nothing */
    const hole = (x, y, r, a, core) => {
      if (!(r > 0.5) || !(a > 0.002)) return;
      const light = g.createRadialGradient(x, y, 0, x, y, r);
      const rim = 1 - core;
      light.addColorStop(0, `rgba(0,0,0,${a.toFixed(3)})`);
      light.addColorStop(core, `rgba(0,0,0,${a.toFixed(3)})`);
      light.addColorStop(core + rim * 0.3, `rgba(0,0,0,${(a * 0.784).toFixed(3)})`);
      light.addColorStop(core + rim * 0.62, `rgba(0,0,0,${(a * 0.324).toFixed(3)})`);
      light.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = light;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };

    /* how much of the dark is left: every mark the light reaches lifts it evenly over the
       whole plate, a little more each time (a mark counts while the light closes in on it,
       whole once it stands on it), so the plate stays dark through the first row and dawns
       through the second; after the walk the rest lifts evenly. One flat fill, no gradient
       anywhere but the light's own. */
    const darkness = (p, s, bloom) => {
      let lit = centres.length;
      if (p < SWEEP_TO && path) {
        const span = (unit * TORCH_R * 0.85) / path.total;
        lit = 0;
        for (let i = 0; i < centres.length; i++) lit += smooth((s - path.at[i]) / span + 1);
      }
      const f = lit / Math.max(1, centres.length);
      return (1 - LIFT * f * f) * (1 - bloom);
    };

    const paint = (alpha, tx, ty, tr, strength) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, W, H);
      if (alpha <= 0.002) return;
      g.globalAlpha = alpha;
      g.fillStyle = ink || '#141414';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      /* the light: soft at its rim, dissolving into the even lift at the end */
      hole(tx, ty, tr, strength, TORCH_CORE);
      g.globalCompositeOperation = 'source-over';
    };

    /* ---- the pointer (desktop): the light follows it; pressing widens it. Only while the
       card is pinned: a card still rising has no fixed place to aim at. ---- */
    const usable = (e) => wasActive && Boolean(ctx && ctx.fine) && e.pointerType !== 'touch';
    const sample = (e) => {
      if (stale || !rect) {
        rect = plate.getBoundingClientRect();
        stale = false;
      }
      if (!(rect.width > 0) || !(rect.height > 0)) return;
      px = ((e.clientX - rect.left) / rect.width) * W;
      py = ((e.clientY - rect.top) / rect.height) * H;
    };
    const onEnter = (e) => {
      if (!usable(e)) return;
      rect = plate.getBoundingClientRect();
      stale = false;
      sample(e);
      if (!hover && follow < 0.01) {
        fx = px;
        fy = py;
      }
      hover = true;
      ctx.wake();
    };
    const onMove = (e) => {
      if (!usable(e)) return;
      if (!hover) {
        onEnter(e);
        return;
      }
      sample(e);
      ctx.wake();
    };
    const onLeave = () => {
      if (!hover) return;
      hover = false;
      ctx.wake();
    };
    const onUp = () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!press) return;
      press = false;
      ctx.wake();
    };
    const onDown = (e) => {
      if (!usable(e) || e.button !== 0) return;
      if (!hover) onEnter(e);
      press = true;
      window.addEventListener('pointerup', onUp, { passive: true });
      window.addEventListener('pointercancel', onUp, { passive: true });
      ctx.wake();
    };
    plate.addEventListener('pointerenter', onEnter, { passive: true });
    plate.addEventListener('pointermove', onMove, { passive: true });
    plate.addEventListener('pointerleave', onLeave, { passive: true });
    plate.addEventListener('pointerdown', onDown, { passive: true });

    const showHint = (a) => {
      if (!hint) return;
      const q = Math.round(a * 100) / 100;
      if (q === hintShown) return;
      hintShown = q;
      if (q <= 0) hint.style.removeProperty('opacity');
      else hint.style.setProperty('opacity', q.toFixed(2));
    };

    return {
      measure() {
        readInk();
        stale = true;
        if (!g) return;
        const r = plate.getBoundingClientRect();
        if (!(r.width > 1 && r.height > 1)) {
          W = 0;
          return;
        }
        rect = r;
        const w = Math.max(2, Math.round(r.width));
        const h = Math.max(2, Math.round(r.height));
        if (cover.width !== w || cover.height !== h) {
          cover.width = w;
          cover.height = h;
        }
        W = w;
        H = h;
        const sx = w / r.width;
        const sy = h / r.height;
        let shortest = Infinity;
        centres = cells.map((cell) => {
          const c = cell.getBoundingClientRect();
          shortest = Math.min(shortest, c.width * sx, c.height * sy);
          return { x: (c.left - r.left + c.width / 2) * sx, y: (c.top - r.top + c.height / 2) * sy };
        });
        unit = Number.isFinite(shortest) && shortest > 0 ? shortest : Math.min(w, h) / 4;
        path = buildPath(centres, unit * TORCH_R, w, h);
        if (!hover) {
          fx = path ? path.xs[0] : w / 2;
          fy = path ? path.ys[0] : h / 2;
        }
        painted = '';
      },

      render(state) {
        if (!g || W < 2 || !centres.length) return false;
        const p = clamp01(Number.isFinite(state.ps) ? state.ps : state.p);
        const dt = state.dt > 0 ? state.dt : 16.7;
        const active = state.active !== false;
        if (active !== wasActive) {
          /* the card pinned or let go: the plate's place on screen changed */
          wasActive = active;
          stale = true;
          if (!active) {
            hover = false;
            press = false;
          }
        }
        const goal = hover && active ? 1 : 0;
        follow += (goal - follow) * (1 - Math.exp(-dt / FOLLOW_MS));
        if (Math.abs(goal - follow) < 0.004) follow = goal;
        if (hover) {
          const k = 1 - Math.exp(-dt / TRAIL_MS);
          fx += (px - fx) * k;
          fy += (py - fy) * k;
          if (Math.abs(px - fx) + Math.abs(py - fy) < 0.3) {
            fx = px;
            fy = py;
          }
        }
        const pressGoal = press && hover && active ? 1 : 0;
        wide += (pressGoal - wide) * (1 - Math.exp(-dt / PRESS_MS));
        if (Math.abs(pressGoal - wide) < 0.004) wide = pressGoal;

        /* the light's own place: on its way (in the centre once it has walked the plate),
           or under the pointer */
        const s = path ? sweepAt(path, (p - SWEEP_FROM) / (SWEEP_TO - SWEEP_FROM)) : 1;
        const way = path ? pointAt(path, s) : { x: W / 2, y: H / 2 };
        const tx = way.x + (fx - way.x) * follow;
        const ty = way.y + (fy - way.y) * follow;
        const base = unit * TORCH_R;
        const open = Math.max(base, W * PRESS_R);
        const tr = base + (open - base) * wide;
        const bloom = smooth((p - SWEEP_TO) / (BLOOM_TO - SWEEP_TO));
        const alpha = darkness(p, s, bloom);
        const key = `${alpha.toFixed(4)} ${bloom.toFixed(4)} ${tx.toFixed(1)} ${ty.toFixed(1)} ${tr.toFixed(1)} ${W}x${H}`;
        if (key !== painted) {
          painted = key;
          paint(alpha, tx, ty, tr, 1 - bloom);
        }
        /* "Move the light" lives on the dark: it goes while the dark lifts (gone by p .78),
           and while the light is held */
        const hintA = 1 - smooth((p - HINT_FROM) / (HINT_TO - HINT_FROM));
        showHint(ctx && ctx.fine ? hintA * (1 - follow) : 0);
        return active && (follow !== goal || wide !== pressGoal || (hover && (fx !== px || fy !== py)));
      },

      reset() {
        hover = false;
        press = false;
        follow = 0;
        wide = 0;
        wasActive = false;
        stale = true;
        painted = '';
        showHint(0);
        if (g) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalCompositeOperation = 'source-over';
          g.globalAlpha = 1;
          g.clearRect(0, 0, cover.width, cover.height);
        }
      },

      destroy() {
        plate.removeEventListener('pointerenter', onEnter);
        plate.removeEventListener('pointermove', onMove);
        plate.removeEventListener('pointerleave', onLeave);
        plate.removeEventListener('pointerdown', onDown);
        onUp();
        showHint(0);
      },
    };
  });
})();
