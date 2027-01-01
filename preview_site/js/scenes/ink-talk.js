/* =========================================================
   Scene: ink-talk (N, ink drops) — the home card #talk.
   "Let's talk." in huge Fraunces on the paper; under it the
   e-mail and "Start a conversation". The whole card is one layer
   (.it-scene): its own paper, the ink canvas, then the words,
   which invert where the ink lies under them (difference blend:
   ink on paper, paper in the ink).

   p 0          the paper and the words; no ink.
   p .01 → .62  five drops form one after another under the foot of
                "Let's talk." (growing from 40 %), leave already moving
                and fall into the ink at the foot of the card (a drop
                crossing a word turns it to paper). The first lands on the card's bottom edge
                (p ≈ .17) and the ink appears; each one feeds it, rings
                out along its surface and throws a small crown, and the
                ink rises: past "Start a conversation", past the e-mail,
                which turn to paper as it climbs over them, and is within
                a few pixels of the title's foot by p ≈ .8.
   p .82 → 1    the surface calms; at p = 1 it rests level at the cut
                (the top of .it-pool, the CSS rest state), just under
                the title.
   The scroll's ink is a function of p: a small fixed-step simulation
   (seconds of ink per unit of p), continued while the scroll goes on
   and replayed from the start when it goes back, so the same p always
   draws the same frame and scrolling back unwrites it.

   Desktop (fine pointer, card pinned), as example N: a little liquid
   ink follows the pointer, a chain of drops on springs that breaks
   apart when the pointer is fast and runs together when it stops; left
   alone it wanders a little, then rests (not under Reduce Motion). A
   click (not on a link) lets a drop fall from the pointer; on the ink
   it ripples. When the pointer leaves, the ink it carried drips back
   down. That ink runs on its own clock, settles and stops, and is
   dropped when the card leaves. Touch: the scroll's ink only.

   Drawn as metaballs: every drop, tail, droplet and the surface's
   curve in one WebGL fragment pass with an exact one-pixel edge, or
   the same field on a 3 px grid in 2D without WebGL. The context is
   made on the first frame, handed back a few seconds after the card is
   covered and at once when the room closes. Without the renderer the
   card shows its CSS rest state: the ink at the cut (.it-pool).
   ========================================================= */
(function sceneInkTalk() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('ink-talk')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const ISO = 0.421875;        // field value at the ink's edge: a lone drop's edge sits at half its reach
  const NS = 64;               // samples along the surface
  const SECONDS = 2.8;         // seconds of ink per unit of p
  const STEPS = 2100;          // simulation steps per unit of p
  const H_STEP = SECONDS / STEPS;
  const WAVE = 380, STIFF = 18, DAMP = 3.4;   // the surface
  const TK = 900, TC = 48;                    // a falling drop's tail spring
  const FALL = 0.16;           // p a drop takes from above the top edge to the ink
  const CALM = 0.82;           // the surface flattens from here and rests at p = 1
  const SETTLE = 0.26;         // seconds the ink takes to take in a drop
  /* how hard an impact pushes the surface: the scroll's drops, a clicked drop, a droplet */
  const KICK_DROP = 0.3, KICK_LIVE = 0.36, KICK_BIT = 0.24;
  /* where each drop falls along the title (0 = its first letter, 1 = its last), when, how big */
  const DROPS = [
    { at: 0.2, p: 0.01, r: 1.15 },
    { at: 0.66, p: 0.12, r: 0.9 },
    { at: 0.42, p: 0.23, r: 1.25 },
    { at: 0.86, p: 0.34, r: 0.95 },
    { at: 0.56, p: 0.45, r: 1.08 }
  ];
  const LIVE_SUB = 1 / 120;    // the live ink's own physics step, s
  const MAX_LIVE = 4;
  const RELEASE_MS = 3000;     // a covered card keeps its context this long
  const CONTROLS = 'a, button, input, select, textarea, label, summary';
  const CHAIN = 11;            // drops in the pointer's trail (example N)
  const GROW_MS = 240;         // the trail gathering under the pointer, or letting go
  const IDLE = 1.1;            // seconds without a move before the ink wanders
  const DRIFT = 5;             // seconds of wandering before it rests

  /* The crowns throw the same droplets every time: a seeded generator per drop. */
  const seeded = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* Any CSS colour to [r, g, b] in 0..255, through a 2D context's own parser. */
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
      const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/.exec(v);
      if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return fallback;
      return [Number(m[1]), Number(m[2]), Number(m[3])];
    } catch (error) {
      return fallback;
    }
  };

  /* ---------- the two renderers: WebGL, and the same field in 2D ---------- */
  const VERT = 'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}';
  const FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform vec2 uRes;',
    'uniform float uScale;',
    'uniform vec3 uB[MAXB];',
    'uniform int uCount;',
    'uniform vec4 uS[16];',
    'uniform float uX0;',
    'uniform float uDx;',
    'uniform float uTop;',
    'uniform float uReach;',
    'uniform vec3 uInk;',
    'const float ISO = 0.421875;',
    'float bw(float t) {',
    '  t = abs(t);',
    '  if (t < 0.5) return 0.75 - t * t;',
    '  if (t < 1.5) { float a = 1.5 - t; return 0.5 * a * a; }',
    '  return 0.0;',
    '}',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;',
    '  float f = 0.0;',
    '  vec2 g = vec2(0.0);',
    '  for (int i = 0; i < MAXB; i++) {',
    '    if (i >= uCount) break;',
    '    vec3 b = uB[i];',
    '    vec2 d = p - b.xy;',
    '    float r2 = b.z * b.z;',
    '    float d2 = dot(d, d);',
    '    if (d2 < r2) {',
    '      float q = 1.0 - d2 / r2;',
    '      f += q * q * q;',
    '      g -= (6.0 * q * q / r2) * d;',
    '    }',
    '  }',
    '  if (p.y > uTop) {',
    '    float u = (p.x - uX0) / uDx;',
    '    float ys = 0.0;',
    '    for (int j = 0; j < 16; j++) {',
    '      float k = u - float(j) * 4.0;',
    '      vec4 s = uS[j];',
    '      ys += bw(k) * s.x + bw(k - 1.0) * s.y + bw(k - 2.0) * s.z + bw(k - 3.0) * s.w;',
    '    }',
    '    float dd = ys - p.y;',
    '    if (dd < uReach) {',
    '      float k = min(1.0 - dd / uReach, 3.0);',
    '      f += ISO * k * k * k;',
    '      g.y += 3.0 * ISO * k * k / uReach;',
    '    }',
    '  }',
    /* distance to the edge in device pixels from the field and its gradient: a one-pixel edge */
    '  float a = clamp((f - ISO) * uScale / max(length(g), 1e-5) + 0.5, 0.0, 1.0);',
    '  gl_FragColor = vec4(uInk * a, a);',
    '}'
  ].join('\n');

  function makeGL(cv, view) {
    const opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    let gl = null;
    try { gl = cv.getContext('webgl2', opts) || cv.getContext('webgl', opts); } catch (error) { gl = null; }
    if (!gl) return null;
    const vecs = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) || 64;
    const maxB = clamp(vecs - 30, 12, 40);
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT);
    const fs = shader(gl.FRAGMENT_SHADER, '#define MAXB ' + maxB + '\n' + FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uRes', 'uScale', 'uB', 'uCount', 'uS', 'uX0', 'uDx', 'uTop', 'uReach', 'uInk']
      .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    gl.clearColor(0, 0, 0, 0);
    return {
      gl: true, maxB, balls: new Float32Array(maxB * 3),
      resize() { gl.viewport(0, 0, cv.width, cv.height); },
      clear() { gl.clear(gl.COLOR_BUFFER_BIT); },
      draw(n, samples, top) {
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform1f(U.uScale, cv.width / view.W);
        gl.uniform3fv(U.uB, this.balls);
        gl.uniform1i(U.uCount, n);
        gl.uniform4fv(U.uS, samples);
        gl.uniform1f(U.uX0, view.x0);
        gl.uniform1f(U.uDx, view.dx);
        gl.uniform1f(U.uTop, top);
        gl.uniform1f(U.uReach, view.reach);
        gl.uniform3f(U.uInk, view.ink[0] / 255, view.ink[1] / 255, view.ink[2] / 255);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      lose() {
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
    };
  }

  /* Without WebGL: the same field on a 3 px grid, scaled up. Only where an edge can be is
     computed: the rows the drops touch and a band around the surface; deeper is solid ink. */
  function make2D(cv, view) {
    let ctx = null;
    try { ctx = cv.getContext('2d'); } catch (error) { ctx = null; }
    if (!ctx) return null;
    const CELL = 3, maxB = 40;
    let off = null, octx = null, cw = 0, ch = 0, img = null, F = null, GX = null, GY = null, tint = '';
    let from = null, solid = null, rows = null;
    const api = {
      gl: false, maxB, balls: new Float32Array(maxB * 3),
      resize() {
        cw = Math.ceil(view.W / CELL) + 2;
        ch = Math.ceil(view.H / CELL) + 2;
        if (!off) { off = document.createElement('canvas'); octx = off.getContext('2d'); }
        off.width = cw;
        off.height = ch;
        img = octx.createImageData(cw, ch);
        F = new Float32Array(cw * ch);
        GX = new Float32Array(cw * ch);
        GY = new Float32Array(cw * ch);
        from = new Int32Array(cw);
        solid = new Int32Array(cw);
        rows = new Uint8Array(ch);
        tint = '';
      },
      clear() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); },
      draw(n, samples) {
        if (!img) api.resize();
        const d = img.data, ink = view.ink, key = ink.join(',');
        if (key !== tint) {
          for (let i = 0; i < cw * ch; i++) { d[i * 4] = ink[0]; d[i * 4 + 1] = ink[1]; d[i * 4 + 2] = ink[2]; d[i * 4 + 3] = 0; }
          tint = key;
        }
        F.fill(0); GX.fill(0); GY.fill(0);
        rows.fill(0);
        const balls = api.balls;
        for (let b = 0; b < n; b++) {
          const bx = balls[b * 3], by = balls[b * 3 + 1], R = balls[b * 3 + 2], R2 = R * R;
          const c0 = Math.max(0, Math.floor((bx - R) / CELL)), c1 = Math.min(cw - 1, Math.ceil((bx + R) / CELL));
          const q0 = Math.max(0, Math.floor((by - R) / CELL)), q1 = Math.min(ch - 1, Math.ceil((by + R) / CELL));
          for (let row = q0; row <= q1; row++) {
            rows[row] = 1;
            const ddy = row * CELL - by;
            for (let col = c0; col <= c1; col++) {
              const ddx = col * CELL - bx, d2 = ddx * ddx + ddy * ddy;
              if (d2 >= R2) continue;
              const q = 1 - d2 / R2, i = row * cw + col, g = -6 * q * q / R2;
              F[i] += q * q * q; GX[i] += g * ddx; GY[i] += g * ddy;
            }
          }
        }
        /* the surface's field reaches `reach` above its line and is whole 2 × reach below it */
        const reach = view.reach;
        for (let col = 0; col < cw; col++) {
          const ys = view.surfaceAt(col * CELL, samples);
          const a = Math.max(0, Math.floor((ys - reach) / CELL));
          const s = Math.min(ch, Math.ceil((ys + 2 * reach) / CELL));
          from[col] = a;
          solid[col] = s;
          for (let row = a; row < s; row++) {
            const dd = ys - row * CELL;
            if (dd >= reach) continue;
            const k = Math.min(1 - dd / reach, 3), i = row * cw + col;
            F[i] += ISO * k * k * k; GY[i] += 3 * ISO * k * k / reach;
          }
        }
        for (let row = 0; row < ch; row++) {
          const touched = rows[row] === 1;
          for (let col = 0, i = row * cw; col < cw; col++, i++) {
            let a;
            if (row >= solid[col]) a = 255;
            else if (row < from[col] && !touched) a = 0;
            else {
              const g = Math.sqrt(GX[i] * GX[i] + GY[i] * GY[i]) * CELL;
              const v = g > 1e-6 ? (F[i] - ISO) / g + 0.5 : (F[i] > ISO ? 1 : 0);
              a = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
            }
            d[i * 4 + 3] = a;
          }
        }
        octx.putImageData(img, 0, 0);
        const k = cv.width / view.W;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, -CELL / 2 * k, -CELL / 2 * k, cw * CELL * k, ch * CELL * k);
      },
      lose() {
        off = null; octx = null; img = null; F = null; GX = null; GY = null; tint = '';
      }
    };
    return api;
  }

  S.define('ink-talk', function inkTalk(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector(':scope > .paper-scroll') || sheet;
    const layer = (ctx && ctx.stage) || paper.querySelector('.it-scene');
    if (!layer) return { render() { return false; } };
    const title = layer.querySelector('.it-title');
    const pool = layer.querySelector('.it-pool');
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };
    const reduced = () => { try { return Boolean(ctx && ctx.reduced && ctx.reduced()); } catch (error) { return false; } };
    const wake = () => { if (ctx && ctx.wake) ctx.wake(); };

    /* ---------- the canvas: the markup's, or a fresh one in its place ---------- */
    const makeCanvas = () => {
      const c = document.createElement('canvas');
      c.className = 'it-ink paper-decor';
      c.setAttribute('aria-hidden', 'true');
      return c;
    };
    let canvas = layer.querySelector('.it-ink');
    if (!canvas) {
      canvas = makeCanvas();
      layer.insertBefore(canvas, pool ? pool.nextSibling : layer.firstChild);
    }

    /* geometry and colour, from measure() */
    const view = {
      W: 0, H: 0, dpr: 1, x0: 0, dx: 1, reach: 40, ink: [20, 20, 20],
      surfaceAt(x, samples) {
        const u = (x - this.x0) / this.dx;
        const j = clamp(Math.round(u), 1, NS - 2), t = u - j;
        return samples[j - 1] * 0.5 * (0.5 - t) * (0.5 - t) + samples[j] * (0.75 - t * t) + samples[j + 1] * 0.5 * (0.5 + t) * (0.5 + t);
      }
    };
    let rb = 20, gBits = 1900, gLive = 1900, rest = 0, start = 0;
    let dropX = [], dropG = [], dropV = [];
    /* where the drops leave from: under the title's foot (owner, 2026-12-01: falling from the
       card's top edge, a drop hung there as a lone black shape whenever the scroll paused) */
    let dropY0 = 0;
    const GROW = 0.14;           // of a drop's fall: it forms under the letters, then falls
    let rect = null, stale = true;

    /* ---------- the scroll's ink: a replayable simulation ---------- */
    const sim = {
      step: -1, level: 0, goal: 0, spawned: 0,
      surf: new Float32Array(NS), vel: new Float32Array(NS), acc: new Float32Array(NS),
      drops: [], bits: []
    };
    const resetSim = () => {
      sim.step = 0;
      sim.level = start;
      sim.goal = start;
      sim.spawned = 0;
      sim.surf.fill(0);
      sim.vel.fill(0);
      sim.drops.length = 0;
      sim.bits.length = 0;
    };
    const simSurfaceAt = (x) => {
      const u = (x - view.x0) / view.dx;
      const j = clamp(Math.round(u), 1, NS - 2), t = u - j, s = sim.surf;
      return sim.level + s[j - 1] * 0.5 * (0.5 - t) * (0.5 - t) + s[j] * (0.75 - t * t) + s[j + 1] * 0.5 * (0.5 + t) * (0.5 + t);
    };
    const kick = (vel, x, vy, r, gain) => {
      const u = (x - view.x0) / view.dx;
      const amp = clamp(vy, 0, 1800) * (r / 30) * gain;
      for (let j = Math.max(0, Math.floor(u) - 5); j <= Math.min(NS - 1, Math.ceil(u) + 5); j++) {
        const q = j - u;
        vel[j] += amp * Math.exp(-q * q / 3.2);
      }
    };
    const crown = (list, x, surfaceY, vy, r, rand, scale) => {
      if (vy < 450) return;
      const n = 2 + (vy > 900 ? 1 : 0) + (rand() < 0.5 ? 1 : 0);
      for (let i = 0; i < n && list.length < 10; i++) {
        const side = i % 2 ? 1 : -1, rr = r * (0.2 + rand() * 0.13);
        list.push({
          x: x + side * r * (0.2 + rand() * 0.4), y: surfaceY - rr * 0.4,
          vx: side * (50 + rand() * 120) * scale, vy: -(260 + rand() * 180) * Math.min(1, vy / 1000) * scale,
          r: rr, r0: rr, inside: false
        });
      }
    };
    const waves = (surf, vel, acc, h) => {
      const kT = WAVE * WAVE / (view.dx * view.dx);
      for (let j = 0; j < NS; j++) {
        const l = surf[j > 0 ? j - 1 : 0], r = surf[j < NS - 1 ? j + 1 : NS - 1];
        acc[j] = kT * (l + r - 2 * surf[j]) - STIFF * surf[j] - DAMP * vel[j];
      }
      for (let j = 0; j < NS; j++) { vel[j] += acc[j] * h; surf[j] += vel[j] * h; }
    };
    /* a drop and its tail: the tail hangs above it and lags further the faster it falls */
    const moveDrop = (d, h, g, surfaceAt, onImpact) => {
      /* a scroll drop forms under the letters before it is whole */
      if (d.grow && !d.inside && d.age < d.grow) {
        d.age += h;
        const f = Math.min(1, d.age / d.grow);
        d.r = d.r0 * (0.4 + 0.6 * f);
        d.tr = d.tr0 * (0.4 + 0.6 * f);
      }
      if (!d.inside) d.vy += g * h;
      else { const k = Math.exp(-h * 7); d.vx *= k; d.vy *= k; d.r -= d.r0 * h / 0.32; }
      d.x += d.vx * h;
      d.y += d.vy * h;
      /* the tail trails a falling drop by its speed, in proportion to the drop's own size, so a
         scroll drop has the same teardrop on every screen: measured in plain pixels it was a
         phone's teardrop but a hard round disc on a desktop card (twice the size), which sat
         on the e-mail line whenever the scroll paused */
      const stretch = d.inside ? 0 : Math.min(Math.max(d.vy, 0) * 0.022 * (d.grow ? Math.max(1, d.r0 / 20) : 1), d.r0 * 0.95);
      if (!d.tin) {
        d.tvx += (TK * (d.x - d.vx * 0.03 - d.tx) - TC * (d.tvx - d.vx)) * h;
        d.tvy += (TK * (d.y - stretch - d.ty) - TC * (d.tvy - d.vy) + (d.inside ? 0 : g)) * h;
      } else { const k = Math.exp(-h * 7); d.tvx *= k; d.tvy *= k; d.tr -= d.tr0 * h / 0.26; }
      d.tx += d.tvx * h;
      d.ty += d.tvy * h;
      if (!d.inside && d.y > surfaceAt(d.x) + d.r0 * 0.15) { d.inside = true; onImpact(d); }
      if (!d.tin && d.ty > surfaceAt(d.tx) + d.tr0 * 0.1) d.tin = true;
      if (d.r < 0) d.r = 0;
      if (d.tr < 0) d.tr = 0;
      return (d.r === 0 && d.tr === 0) || d.y > view.H + 400;
    };
    const moveBit = (b, h, g, surfaceAt, onImpact) => {
      if (!b.inside) {
        b.vy += g * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
        if (b.vy > 0 && b.y > surfaceAt(b.x) + b.r0 * 0.2) { b.inside = true; onImpact(b); }
        return false;
      }
      b.r -= b.r0 * h / 0.16;
      b.y += 30 * h;
      return b.r <= 0;
    };
    /* each drop feeds the ink one share of its climb, from under the card's foot to the cut */
    const rise = () => (DROPS.length ? (start - rest) / DROPS.length : 0);
    const simStep = () => {
      const h = H_STEP;
      while (sim.spawned < DROPS.length && sim.step >= Math.round(DROPS[sim.spawned].p * STEPS)) {
        const i = sim.spawned++;
        const r0 = rb * DROPS[i].r;
        const y0 = dropY0 + r0 * 0.9;
        sim.drops.push({
          i, x: dropX[i], y: y0, vx: 0, vy: dropV[i] || 0, r: r0 * 0.4, r0, inside: false,
          tx: dropX[i], ty: y0 - r0 * 0.5, tvx: 0, tvy: dropV[i] || 0, tr: r0 * 0.22, tr0: r0 * 0.56, tin: false,
          grow: FALL * SECONDS * GROW, age: 0
        });
      }
      for (let k = sim.drops.length - 1; k >= 0; k--) {
        const d = sim.drops[k];
        if (moveDrop(d, h, dropG[d.i], simSurfaceAt, (hit) => {
          kick(sim.vel, hit.x, hit.vy, hit.r0, KICK_DROP);
          sim.goal -= rise();
          if (!replaying) ctx.cue?.('drop', { gap: 0.05 });
          crown(sim.bits, hit.x, simSurfaceAt(hit.x), hit.vy, hit.r0, seeded(1009 + hit.i * 7919), view.H / 800);
        })) sim.drops.splice(k, 1);
      }
      for (let k = sim.bits.length - 1; k >= 0; k--) {
        if (moveBit(sim.bits[k], h, gBits, simSurfaceAt, (hit) => kick(sim.vel, hit.x, hit.vy * 0.5, hit.r0, KICK_BIT))) sim.bits.splice(k, 1);
      }
      waves(sim.surf, sim.vel, sim.acc, h);
      sim.level += (sim.goal - sim.level) * (1 - Math.exp(-h / SETTLE));
      sim.step++;
    };
    /* the state at p: continued forward, replayed from the start when p went back */
    let replaying = false;    /* drops that fall again on the way back are not heard again */
    const simTo = (p) => {
      const goalStep = Math.round(clamp(p, 0, 1) * STEPS);
      replaying = sim.step < 0 || goalStep < sim.step;
      if (replaying) resetSim();
      while (sim.step < goalStep) simStep();
      replaying = false;
    };

    /* ---------- the pointer's ink: live, on its own clock ---------- */
    const live = {
      drops: [], bits: [], surf: new Float32Array(NS), vel: new Float32Array(NS), acc: new Float32Array(NS),
      lift: 0, clock: 0, lastDrop: -10, busy: false, queue: []
    };
    /* the trail: every drop chases the pointer on its own spring, each one softer than the last */
    const chain = [];
    for (let i = 0; i < CHAIN; i++) {
      const k = 560 * Math.pow(0.74, i), z = 0.5 + 0.035 * i;
      chain.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, k, c: 2 * z * Math.sqrt(k), ox: 0, oy: 0 });
    }
    const anchor = { x: 0, y: 0 };
    const ptr = { x: 0, y: 0, vx: 0, t: 0, moved: -10 };
    const drift = { on: false, armed: false, t: 0, dx: 0, dy: 0, seed: 0 };
    let hover = false, chainScale = 0, chainGoal = 0, idleTimer = 0;

    const calmChain = () => {
      drift.on = false;
      drift.armed = false;
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
      for (const b of chain) { b.ox = 0; b.oy = 0; }
    };
    const clearLive = () => {
      live.drops.length = 0;
      live.bits.length = 0;
      live.surf.fill(0);
      live.vel.fill(0);
      live.lift = 0;
      live.queue.length = 0;
      live.busy = false;
    };
    /* the card let go of the pointer (covered, unpinned, the room closed) */
    const dropLive = () => {
      clearLive();
      calmChain();
      hover = false;
      chainGoal = 0;
      chainScale = 0;
    };

    let detLevel = 0;
    const detSurf = new Float32Array(NS);
    const samples = new Float32Array(NS);
    const totalSurfaceAt = (x) => view.surfaceAt(x, samples);
    const composeSamples = () => {
      for (let j = 0; j < NS; j++) samples[j] = detLevel + detSurf[j] + live.surf[j] + live.lift;
    };
    const stepChain = (h) => {
      for (let i = 0; i < CHAIN; i++) {
        const b = chain[i];
        b.vx += (b.k * (anchor.x + b.ox - b.x) - b.c * b.vx) * h;
        b.vy += (b.k * (anchor.y + b.oy - b.y) - b.c * b.vy) * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
      }
    };
    const liveStep = (h) => {
      for (let k = live.drops.length - 1; k >= 0; k--) {
        if (moveDrop(live.drops[k], h, gLive, totalSurfaceAt, (hit) => {
          kick(live.vel, hit.x, hit.vy, hit.r0, KICK_LIVE);
          /* the ink keeps the drop for a moment, then lets it seep back */
          live.lift = Math.max(-rb * 1.2, live.lift - Math.PI * hit.r0 * hit.r0 * 1.1 / Math.max(1, view.W));
          live.lastDrop = live.clock;
          ctx.cue?.('drop', { gap: 0.07, gain: 0.8 });
          crown(live.bits, hit.x, totalSurfaceAt(hit.x), hit.vy, hit.r0, Math.random, view.H / 800);
        })) live.drops.splice(k, 1);
      }
      for (let k = live.bits.length - 1; k >= 0; k--) {
        if (moveBit(live.bits[k], h, gBits, totalSurfaceAt, (hit) => kick(live.vel, hit.x, hit.vy * 0.5, hit.r0, KICK_BIT))) live.bits.splice(k, 1);
      }
      waves(live.surf, live.vel, live.acc, h);
      live.clock += h;
    };
    /* left alone, the ink wanders a little, then comes to rest (example N) */
    const updateDrift = (dt, nowS) => {
      if (drift.armed && nowS - ptr.moved > IDLE) {
        drift.armed = false;
        if (hover && chainScale > 0.5) {
          drift.on = true;
          drift.t = 0;
          const a = Math.random() * Math.PI * 2;
          drift.dx = Math.cos(a);
          drift.dy = Math.sin(a) * 0.6;
          drift.seed = Math.random() * 6;
          live.busy = true;
        }
      }
      if (!drift.on) return;
      drift.t += dt;
      const k = Math.max(0, 1 - drift.t / DRIFT);
      const amp = rb * 1.5 * k * k;
      const nx = anchor.x + drift.dx * amp * 0.5 * dt, ny = anchor.y + drift.dy * amp * 0.5 * dt;
      if (nx > rb * 1.5 && nx < view.W - rb * 1.5) anchor.x = nx;
      if (ny > rb * 1.5 && ny < view.H - rb * 1.5) anchor.y = ny;
      for (let i = 0; i < CHAIN; i++) {
        const b = chain[i], s = drift.seed + i * 0.61;
        b.ox = amp * (0.25 + 0.075 * i) * Math.sin(drift.t * 0.9 + s);
        b.oy = amp * (0.2 + 0.06 * i) * Math.cos(drift.t * 0.7 + s * 1.3);
      }
      if (k === 0) {
        drift.on = false;
        for (const b of chain) { b.ox = 0; b.oy = 0; }
      }
    };
    const liveCalm = () => {
      if (live.drops.length || live.bits.length || live.queue.length) return false;
      if (live.lift < -0.3 || drift.on || chainScale !== chainGoal) return false;
      if (chainScale > 0) {
        for (const b of chain) {
          if (Math.abs(b.vx) + Math.abs(b.vy) > 0.8) return false;
          if (Math.abs(anchor.x + b.ox - b.x) + Math.abs(anchor.y + b.oy - b.y) > 0.4) return false;
        }
      }
      for (let j = 0; j < NS; j++) if (Math.abs(live.surf[j]) > 0.06 || Math.abs(live.vel[j]) > 0.5) return false;
      live.surf.fill(0);
      live.vel.fill(0);
      live.lift = 0;
      if (chainScale > 0) for (const b of chain) { b.x = anchor.x + b.ox; b.y = anchor.y + b.oy; b.vx = 0; b.vy = 0; }
      return true;
    };
    const advanceLive = (dt, nowS) => {
      if (!live.busy && !drift.armed) return;
      if (drift.armed || drift.on) updateDrift(dt, nowS);
      if (!live.busy) return;
      while (live.queue.length) {
        const q = live.queue.shift();
        composeSamples();
        const r0 = q.r > 0 ? q.r : rb * (0.7 + Math.random() * 0.2);
        if (q.y < totalSurfaceAt(q.x) - r0 * 0.6 && live.drops.length < MAX_LIVE) {
          live.drops.push({
            i: -1, x: q.x, y: q.y, vx: q.vx, vy: q.vy, r: r0, r0, inside: false,
            tx: q.x, ty: q.y, tvx: q.vx, tvy: q.vy, tr: r0 * 0.56, tr0: r0 * 0.56, tin: false
          });
        } else {
          kick(live.vel, q.x, 900, rb * 0.8, KICK_BIT);
        }
      }
      chainScale += (chainGoal - chainScale) * (1 - Math.exp(-dt * 1000 / GROW_MS));
      if (Math.abs(chainGoal - chainScale) < 0.004) chainScale = chainGoal;
      const moving = chainScale > 0 || chainGoal > 0;
      let left = clamp(dt, 0, 0.05);
      while (left > 1e-6) {
        const h = Math.min(LIVE_SUB, left);
        if (moving) stepChain(h);
        composeSamples();
        liveStep(h);
        left -= h;
      }
      if (live.lift < 0 && live.clock - live.lastDrop > 1.2) {
        live.lift += (0 - live.lift) * (1 - Math.exp(-dt / 0.9));
        if (live.lift > -0.3) live.lift = 0;
      }
      if (liveCalm()) live.busy = false;
    };

    /* ---------- the canvas and its renderer ---------- */
    let renderer = null, losses = 0, lossAt = 0, no3d = false, drawn = false, releaseTimer = 0, warmTask = 0;
    let usedCanvas = false, liveClass = false;
    function onLost(event) {
      if (event.target !== canvas) return;
      event.preventDefault();
      const t = performance.now();
      if (t - lossAt > 10000) losses = 0;
      losses++;
      lossAt = t;
      if (losses > 2) no3d = true;
      renderer = null;
      drawn = false;
      wake();
    }
    canvas.addEventListener('webglcontextlost', onLost, false);
    /* A canvas keeps the kind of context it was first given: a fresh one each time. */
    const freshCanvas = () => {
      const next = makeCanvas();
      next.width = canvas.width;
      next.height = canvas.height;
      next.addEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextlost', onLost, false);
      if (canvas.parentNode) canvas.parentNode.replaceChild(next, canvas);
      canvas = next;
    };
    const ensure = () => {
      if (renderer || !view.W) return renderer;
      if (usedCanvas) freshCanvas();
      usedCanvas = true;
      renderer = no3d ? null : makeGL(canvas, view);
      if (!renderer) {
        no3d = true;
        freshCanvas();
        renderer = make2D(canvas, view);
      }
      if (renderer) renderer.resize();
      return renderer;
    };
    const release = () => {
      if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = 0; }
      if (!renderer) return;
      if (renderer.gl) {
        renderer.lose();
        renderer = null;
        freshCanvas();
        usedCanvas = false;
      } else {
        renderer.clear();
        renderer.lose();
        renderer = null;
      }
      drawn = false;
    };
    /* The context and its program are made ahead, in an idle moment, while the card rises
       (or while the next card still hides the ink on the way back), so a scroll frame only
       draws: made on the scene's first frame they cost a long frame just as the card pinned. */
    const idle = typeof window.requestIdleCallback === 'function';
    const unwarm = () => {
      if (!warmTask) return;
      if (idle) window.cancelIdleCallback(warmTask); else clearTimeout(warmTask);
      warmTask = 0;
    };
    const warm = () => {
      if (renderer || warmTask || !view.W) return;
      const run = () => { warmTask = 0; if (!renderer && view.W) ensure(); };
      warmTask = idle ? window.requestIdleCallback(run, { timeout: 120 }) : setTimeout(run, 30);
    };
    const blank = () => {
      if (renderer && drawn) renderer.clear();
      drawn = false;
    };
    /* the scene draws the ink itself: the CSS pool steps aside */
    const setLive = (on) => {
      if (on === liveClass) return;
      liveClass = on;
      layer.classList.toggle('is-live', on);
      if (!on) setFootPaper(false);
    };
    /* While no ink has reached the card's foot, the foot is paper: the card's painted
       extension under a phone's retracting toolbar (polish.css) takes that tone. Flips
       at most twice a pass, never per frame. */
    let footPaper = false;
    const setFootPaper = (on) => {
      if (on === footPaper) return;
      footPaper = on;
      sheet.classList.toggle('it-foot-paper', on);
    };

    const draw = (p) => {
      const r = ensure();
      if (!r) { setLive(false); return; }
      const balls = r.balls, maxB = r.maxB;
      let n = 0;
      const put = (x, y, rad) => {
        if (rad > 0.5 && n < maxB) { balls[n * 3] = x; balls[n * 3 + 1] = y; balls[n * 3 + 2] = rad * 2; n++; }
      };
      for (const d of sim.drops) { put(d.x, d.y, d.r); put(d.tx, d.ty, d.tr); }
      if (chainScale > 0.01) for (let i = 0; i < CHAIN; i++) put(chain[i].x, chain[i].y, chain[i].r * chainScale);
      for (const d of live.drops) { put(d.x, d.y, d.r); put(d.tx, d.ty, d.tr); }
      const fade = 1 - smooth(0.95, 1, p);
      for (const b of sim.bits) put(b.x, b.y, b.r * fade);
      for (const b of live.bits) put(b.x, b.y, b.r);
      let low = Infinity;
      for (let j = 0; j < NS; j++) if (samples[j] < low) low = samples[j];
      r.draw(n, samples, low - view.reach);
      drawn = true;
    };

    /* ---------- measure ---------- */
    let lastP = -1, lastActive = false;
    const measure = (geom) => {
      const w = layer.clientWidth, h = layer.clientHeight;
      if (!w || !h) { view.W = 0; return; }
      const box = layer.getBoundingClientRect();
      const k = box.width && w ? box.width / w : 1;
      rect = box;
      stale = true;
      const dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(w * k * dpr)), bh = Math.max(1, Math.round(h * k * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      view.W = w;
      view.H = h;
      view.dpr = dpr;
      view.dx = w / (NS - 3);
      view.x0 = -view.dx;
      rb = clamp(Math.min(w, h) * 0.048, 12, 38);
      view.reach = rb * 1.6;
      gBits = 1900 * clamp(h / 800, 0.6, 1.4);
      gLive = gBits;
      view.ink = rgbOf(getComputedStyle(layer).color, [20, 20, 20]);

      /* the cut: where the CSS pool rests, under the title's foot */
      let cut = h * 0.6;
      if (pool) {
        const pr = pool.getBoundingClientRect();
        const at = (pr.top - box.top) / k;
        if (Number.isFinite(at) && at > 0) cut = at;
      }
      rest = clamp(cut, h * 0.25, h - 2);
      start = h + 2;

      /* the title: where its letters stand */
      let x0 = w * 0.25, x1 = w * 0.75;
      dropY0 = rest * 0.5;
      if (title) {
        const tr = title.getBoundingClientRect();
        if (tr.width && tr.height) {
          x0 = (tr.left - box.left) / k;
          x1 = (tr.right - box.left) / k;
          const foot = (tr.bottom - box.top) / k;
          if (Number.isFinite(foot) && foot > 0) dropY0 = Math.min(foot, rest - rb);
          try {
            const range = document.createRange();
            range.selectNodeContents(title);
            const lines = range.getClientRects();
            let a = Infinity, b = -Infinity;
            for (let i = 0; i < lines.length; i++) {
              if (lines[i].width < 1) continue;
              a = Math.min(a, lines[i].left);
              b = Math.max(b, lines[i].right);
            }
            if (Number.isFinite(a) && b > a) { x0 = (a - box.left) / k; x1 = (b - box.left) / k; }
          } catch (error) { /* the box is enough */ }
        }
      }
      const lineX0 = clamp(Math.min(x0, x1), rb * 1.5, w - rb * 1.5);
      const lineX1 = clamp(Math.max(x0, x1), lineX0 + 1, w - rb * 1.5);
      const rtl = (geom && geom.rtl) || (ctx && ctx.rtl && ctx.rtl());
      dropX = DROPS.map((d) => (rtl ? lineX1 - d.at * (lineX1 - lineX0) : lineX0 + d.at * (lineX1 - lineX0)));
      /* every drop takes the same share of p to fall, however far it falls; it leaves the
         title's foot already moving (a third of its mean speed), so it never hangs there */
      const T = FALL * SECONDS;
      dropV = [];
      dropG = DROPS.map((d, i) => {
        const r0 = rb * d.r;
        const surfaceY = start - rise() * i;
        const dist = Math.max(40, surfaceY - (dropY0 + r0 * 0.9) + r0 * 0.4);
        const v0 = (dist / T) / 3;
        dropV[i] = v0;
        return 2 * (dist - v0 * T) / (T * T);
      });

      chain.forEach((b, i) => { b.r = rb * (1 - 0.058 * i); });
      if (!hover) {
        anchor.x = w * 0.5;
        anchor.y = h * 0.4;
        chain.forEach((b) => { b.x = anchor.x; b.y = anchor.y; b.vx = 0; b.vy = 0; });
      }

      if (renderer) renderer.resize();
      sim.step = -1;
      clearLive();
      /* a trail under the pointer keeps moving through a re-measure */
      if (hover || chainScale > 0) live.busy = true;
      detLevel = start;
      detSurf.fill(0);
      lastP = -1;
      composeSamples();
    };

    /* ---------- render ---------- */
    const render = (state) => {
      const s = state || {};
      if (!view.W) { blank(); return false; }
      const active = s.active !== false;
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      if (active !== lastActive) stale = true;
      if (active) {
        if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = 0; }
      } else {
        if (hover || chainScale > 0 || live.busy || drift.armed) dropLive();
        if (Number(s.exit) < 0.999 && Number(s.enter) > 0) {
          if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = 0; }
          warm();
        } else {
          unwarm();
          if (renderer && !releaseTimer) releaseTimer = setTimeout(release, RELEASE_MS);
        }
      }
      lastActive = active;
      setLive(true);
      /* fully covered by the next card: nothing shows, so nothing is drawn (no context is
         made for it); the next visible frame draws p again */
      if (!active && Number(s.exit) >= 0.999) {
        lastP = -1;
        blank();
        return false;
      }
      const dt = clamp((Number(s.dt) || 16.7) / 1000, 0.001, 0.05);
      const wasBusy = live.busy;
      if (active) advanceLive(dt, (Number(s.now) || performance.now()) / 1000);
      const liveInk = live.busy || wasBusy || chainScale > 0;
      if (p <= 0.0005 && !liveInk) {
        lastP = p;
        blank();
        setFootPaper(true);
        return false;
      }
      if (!renderer && p >= 1 && !liveInk && view.H * (1 - (Number(s.exit) || 0)) <= rest) {
        lastP = -1;
        warm();
        return false;
      }
      if (p === lastP && !live.busy && !wasBusy && drawn) return false;
      simTo(p);
      setFootPaper(sim.level >= view.H - 1);
      /* the surface calms toward its resting line: level, at the cut */
      const calm = smooth(CALM, 1, p);
      detLevel = sim.level + (sim.goal - sim.level) * calm;
      for (let j = 0; j < NS; j++) detSurf[j] = sim.surf[j] * (1 - calm);
      composeSamples();
      draw(p);
      lastP = p;
      return active && live.busy;
    };

    /* ---------- the pointer (desktop) ---------- */
    const usable = (event) => fine() && lastActive && view.W > 0 && event.pointerType !== 'touch';
    const local = (event) => {
      if (stale || !rect) { rect = layer.getBoundingClientRect(); stale = false; }
      const k = rect.width && view.W ? rect.width / view.W : 1;
      return { x: (event.clientX - rect.left) / k, y: (event.clientY - rect.top) / k };
    };
    const armIdle = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
      if (reduced()) { drift.armed = false; return; }
      drift.armed = true;
      idleTimer = setTimeout(() => { idleTimer = 0; wake(); }, IDLE * 1000 + 40);
    };
    const follow = (event) => {
      const q = local(event), t = performance.now() / 1000;
      const span = Math.max(0.008, t - ptr.t);
      ptr.vx += ((q.x - ptr.x) / span - ptr.vx) * 0.35;
      ptr.x = q.x;
      ptr.y = q.y;
      ptr.t = t;
      ptr.moved = t;
      anchor.x = q.x;
      anchor.y = q.y;
      if (drift.on) { drift.on = false; for (const b of chain) { b.ox = 0; b.oy = 0; } }
      armIdle();
    };
    const onEnter = (event) => {
      if (!usable(event)) return;
      rect = layer.getBoundingClientRect();
      stale = false;
      const fresh = chainScale < 0.02;
      follow(event);
      if (fresh) {
        ptr.vx = 0;
        for (const b of chain) { b.x = anchor.x; b.y = anchor.y; b.vx = 0; b.vy = 0; b.ox = 0; b.oy = 0; }
      }
      hover = true;
      chainGoal = 1;
      live.busy = true;
      wake();
    };
    const onMove = (event) => {
      if (!usable(event)) return;
      if (!hover) { onEnter(event); return; }
      follow(event);
      live.busy = true;
      wake();
    };
    const onLeave = () => {
      if (!hover) return;
      hover = false;
      chainGoal = 0;
      calmChain();
      /* the ink it carried drips back down */
      if (lastActive && chainScale > 0.3 && live.queue.length < MAX_LIVE) {
        const head = chain[0];
        live.queue.push({ x: clamp(head.x, rb, view.W - rb), y: head.y, vx: clamp(head.vx * 0.3, -260, 260), vy: Math.max(40, head.vy), r: rb * 0.8 * chainScale });
      }
      live.busy = true;
      wake();
    };
    const onDown = (event) => {
      if (!usable(event) || event.button !== 0) return;
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      const target = event.target;
      if (target && target.closest && target.closest(CONTROLS)) return;
      if (!hover) onEnter(event);
      else follow(event);
      if (live.queue.length < MAX_LIVE) {
        live.queue.push({ x: clamp(anchor.x, rb, view.W - rb), y: anchor.y, vx: clamp(ptr.vx * 0.15, -260, 260), vy: 40, r: 0 });
      }
      for (let i = 0; i < 4; i++) chain[i].vy -= 90;
      live.busy = true;
      wake();
    };
    layer.addEventListener('pointerenter', onEnter, { passive: true });
    layer.addEventListener('pointermove', onMove, { passive: true });
    layer.addEventListener('pointerleave', onLeave, { passive: true });
    layer.addEventListener('pointerdown', onDown, { passive: true });

    return {
      measure,
      render,
      reset() {
        unwarm();
        dropLive();
        sim.step = -1;
        lastP = -1;
        lastActive = false;
        stale = true;
        release();
        blank();
        setLive(false);
      },
      destroy() {
        layer.removeEventListener('pointerenter', onEnter);
        layer.removeEventListener('pointermove', onMove);
        layer.removeEventListener('pointerleave', onLeave);
        layer.removeEventListener('pointerdown', onDown);
        unwarm();
        dropLive();
        release();
        canvas.removeEventListener('webglcontextlost', onLost, false);
        setLive(false);
      }
    };
  });
})();
