/* =========================================================
   Scene: ink-drops (N) — "Let's talk.", the contact room's hero.
   Card: #contact > .room-hero, data-scene="ink-drops"
   data-scene-length="0.6" data-scene-hold="0". p = 0 is today's
   hero: under the film's cut, the title on paper above 61.8 % and
   the ink field below it.

   p 0 -> 1: five drops of ink fall one after another from the top
   edge onto the title, run through its letters (the canvas lies under
   the type, so where a drop meets a letter they are one ink) and
   plunge into the ink field. Each one sends a ripple along the cut
   and throws a small crown; the field keeps their ink and rises until
   it meets the foot of the title. From p = 0.84 the water calms, and
   at p = 1 the cut rests, level, just under the letters.

   The scene is a function of p alone: a small fixed-step simulation
   (seconds of ink per unit of p) is continued while the scroll goes
   on and replayed from the start when it goes back, so the same p
   always draws the same frame and scrolling back unwrites it.

   Desktop (fine pointer): a click on the paper lets a drop fall from
   the pointer, a click on the field ripples it. That ink runs on its
   own clock, settles and stops; it is dropped when the card leaves.

   Drawn as metaballs, the field of every drop and of the cut's curve:
   one WebGL fragment pass with an exact one-pixel edge, or the same
   field on a 3 px grid in 2D when WebGL is missing. Nothing is drawn
   at p = 0. The context is made on the first frame that needs it and
   handed back a few seconds after the card is covered, or at once
   when the room closes.
   ========================================================= */
(function sceneInkDrops() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('ink-drops')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const ISO = 0.421875;        // field value at the ink's edge: a lone drop's edge sits at half its reach
  const NS = 64;               // samples along the cut
  const SECONDS = 2.6;         // seconds of ink per unit of p
  const STEPS = 2000;          // simulation steps per unit of p
  const H_STEP = SECONDS / STEPS;
  const WAVE = 380, STIFF = 18, DAMP = 3.4;   // the field's surface
  const TK = 900, TC = 48;                    // a falling drop's tail spring
  const FALL = 0.2;            // p a drop takes from above the top edge to the ink
  const CALM = 0.84;           // the cut flattens from here and rests at p = 1
  const SETTLE = 0.35;         // seconds the field takes to take in a drop's ink
  /* how hard an impact pushes the cut: the scroll's drops land calmly, a clicked drop a
     little harder (it falls a shorter way), a droplet of the crown softly */
  const KICK_DROP = 0.26, KICK_LIVE = 0.36, KICK_BIT = 0.24;
  /* where each drop falls along the title (0 = its first letter, 1 = its last), when, how big */
  const DROPS = [
    { at: 0.16, p: 0.02, r: 1.0 },
    { at: 0.62, p: 0.13, r: 0.74 },
    { at: 0.38, p: 0.25, r: 1.1 },
    { at: 0.86, p: 0.36, r: 0.82 },
    { at: 0.52, p: 0.47, r: 0.92 }
  ];
  const LIVE_SUB = 1 / 120;    // the live ink's own physics step, s
  const MAX_LIVE = 4;
  const RELEASE_MS = 3000;     // a covered card keeps its context this long
  const CONTROLS = 'a, button, input, select, textarea, label, summary';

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
    'uniform float uCut;',
    'uniform float uDeep;',
    'uniform vec3 uInk;',
    'uniform vec3 uCard;',
    'const float ISO = 0.421875;',
    'float bw(float t) {',
    '  t = abs(t);',
    '  if (t < 0.5) return 0.75 - t * t;',
    '  if (t < 1.5) { float a = 1.5 - t; return 0.5 * a * a; }',
    '  return 0.0;',
    '}',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;',
    '  vec4 c = vec4(0.0);',
    '  if (p.y <= uDeep) {',
    '    float f = 0.0;',
    '    vec2 g = vec2(0.0);',
    '    for (int i = 0; i < MAXB; i++) {',
    '      if (i >= uCount) break;',
    '      vec3 b = uB[i];',
    '      vec2 d = p - b.xy;',
    '      float r2 = b.z * b.z;',
    '      float d2 = dot(d, d);',
    '      if (d2 < r2) {',
    '        float q = 1.0 - d2 / r2;',
    '        f += q * q * q;',
    '        g -= (6.0 * q * q / r2) * d;',
    '      }',
    '    }',
    '    if (p.y > uTop) {',
    '      float u = (p.x - uX0) / uDx;',
    '      float ys = 0.0;',
    '      for (int j = 0; j < 16; j++) {',
    '        float k = u - float(j) * 4.0;',
    '        vec4 s = uS[j];',
    '        ys += bw(k) * s.x + bw(k - 1.0) * s.y + bw(k - 2.0) * s.z + bw(k - 3.0) * s.w;',
    '      }',
    '      float dd = ys - p.y;',
    '      if (dd < uReach) {',
    '        float k = min(1.0 - dd / uReach, 3.0);',
    '        f += ISO * k * k * k;',
    '        g.y += 3.0 * ISO * k * k / uReach;',
    '      }',
    '    }',
    /* distance to the edge in device pixels from the field and its gradient: a one-pixel edge */
    '    float a = clamp((f - ISO) * uScale / max(length(g), 1e-5) + 0.5, 0.0, 1.0);',
    /* under the cut the canvas paints over the film's field: ink, or paper where the cut dips */
    '    if (p.y >= uCut) c = vec4(mix(uCard, uInk, a), 1.0);',
    '    else c = vec4(uInk * a, a);',
    '  }',
    '  gl_FragColor = c;',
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
    ['uRes', 'uScale', 'uB', 'uCount', 'uS', 'uX0', 'uDx', 'uTop', 'uReach', 'uCut', 'uDeep', 'uInk', 'uCard']
      .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    gl.clearColor(0, 0, 0, 0);
    return {
      gl: true, maxB, balls: new Float32Array(maxB * 3),
      resize() { gl.viewport(0, 0, cv.width, cv.height); },
      clear() { gl.clear(gl.COLOR_BUFFER_BIT); },
      draw(n, samples, top, cut, deep) {
        gl.uniform2f(U.uRes, cv.width, cv.height);
        gl.uniform1f(U.uScale, cv.width / view.W);
        gl.uniform3fv(U.uB, this.balls);
        gl.uniform1i(U.uCount, n);
        gl.uniform4fv(U.uS, samples);
        gl.uniform1f(U.uX0, view.x0);
        gl.uniform1f(U.uDx, view.dx);
        gl.uniform1f(U.uTop, top);
        gl.uniform1f(U.uReach, view.reach);
        gl.uniform1f(U.uCut, cut);
        gl.uniform1f(U.uDeep, deep);
        gl.uniform3f(U.uInk, view.ink[0] / 255, view.ink[1] / 255, view.ink[2] / 255);
        gl.uniform3f(U.uCard, view.card[0] / 255, view.card[1] / 255, view.card[2] / 255);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      lose() {
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
    };
  }

  /* Without WebGL: the same field on a 3 px grid, scaled up. */
  function make2D(cv, view) {
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    const CELL = 3, maxB = 40;
    let off = null, octx = null, cw = 0, ch = 0, img = null, F = null, GX = null, GY = null, tint = '';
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
        tint = '';
      },
      clear() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); },
      draw(n, samples, top, cut, deep) {
        if (!img) api.resize();
        const d = img.data, ink = view.ink, key = ink.join(',');
        if (key !== tint) {
          for (let i = 0; i < cw * ch; i++) { d[i * 4] = ink[0]; d[i * 4 + 1] = ink[1]; d[i * 4 + 2] = ink[2]; d[i * 4 + 3] = 0; }
          tint = key;
        }
        const r0 = 0, r1 = Math.min(ch - 1, Math.ceil(deep / CELL) + 1);
        F.fill(0); GX.fill(0); GY.fill(0);
        const balls = api.balls;
        for (let b = 0; b < n; b++) {
          const bx = balls[b * 3], by = balls[b * 3 + 1], R = balls[b * 3 + 2], R2 = R * R;
          const c0 = Math.max(0, Math.floor((bx - R) / CELL)), c1 = Math.min(cw - 1, Math.ceil((bx + R) / CELL));
          const q0 = Math.max(r0, Math.floor((by - R) / CELL)), q1 = Math.min(r1, Math.ceil((by + R) / CELL));
          for (let row = q0; row <= q1; row++) {
            const ddy = row * CELL - by;
            for (let col = c0; col <= c1; col++) {
              const ddx = col * CELL - bx, d2 = ddx * ddx + ddy * ddy;
              if (d2 >= R2) continue;
              const q = 1 - d2 / R2, i = row * cw + col, g = -6 * q * q / R2;
              F[i] += q * q * q; GX[i] += g * ddx; GY[i] += g * ddy;
            }
          }
        }
        const reach = view.reach;
        for (let col = 0; col < cw; col++) {
          const ys = view.surfaceAt(col * CELL, samples);
          for (let row = Math.max(r0, Math.floor((ys - reach) / CELL)); row <= r1; row++) {
            const dd = ys - row * CELL;
            if (dd >= reach) continue;
            const k = Math.min(1 - dd / reach, 3), i = row * cw + col;
            F[i] += ISO * k * k * k; GY[i] += 3 * ISO * k * k / reach;
          }
        }
        for (let i = 0; i < cw * ch; i++) {
          const g = Math.sqrt(GX[i] * GX[i] + GY[i] * GY[i]) * CELL;
          const a = g > 1e-6 ? (F[i] - ISO) / g + 0.5 : (F[i] > ISO ? 1 : 0);
          d[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
        }
        octx.putImageData(img, 0, 0);
        const k = cv.width / view.W;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (cut < deep) {
          ctx.fillStyle = 'rgb(' + view.card.join(',') + ')';
          ctx.fillRect(0, Math.floor(cut * k), cv.width, Math.ceil((deep - cut) * k) + 1);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, cv.width, Math.ceil(deep * k));
        ctx.clip();
        ctx.drawImage(off, -CELL / 2 * k, -CELL / 2 * k, cw * CELL * k, ch * CELL * k);
        ctx.restore();
      },
      lose() {
        off = null; octx = null; img = null; F = null; GX = null; GY = null; tint = '';
      }
    };
    return api;
  }

  S.define('ink-drops', function inkDrops(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector(':scope > .paper-scroll') || sheet;
    const title = paper.querySelector('.room-hero-title');
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };

    let canvas = null;
    const makeCanvas = () => {
      const c = document.createElement('canvas');
      c.className = 'sx-ink paper-decor';
      c.setAttribute('aria-hidden', 'true');
      c.addEventListener('webglcontextlost', onLost, false);
      return c;
    };
    canvas = makeCanvas();
    paper.insertBefore(canvas, paper.firstChild);

    /* geometry, colours and the cut, all from measure() */
    const view = {
      W: 0, H: 0, dpr: 1, x0: 0, dx: 1, reach: 40, ink: [10, 10, 10], card: [243, 243, 243],
      surfaceAt(x, samples) {
        const u = (x - this.x0) / this.dx;
        const j = clamp(Math.round(u), 1, NS - 2), t = u - j;
        return samples[j - 1] * 0.5 * (0.5 - t) * (0.5 - t) + samples[j] * (0.75 - t * t) + samples[j + 1] * 0.5 * (0.5 + t) * (0.5 + t);
      }
    };
    let band = false, cut = 0, rest = 0, target = 0, rb = 20, gBits = 1900, gLive = 1900;
    let lineX0 = 0, lineX1 = 0, dropX = [], dropG = [];

    /* ---------- the scroll's ink: a replayable simulation ---------- */
    const sim = {
      step: -1, level: 0, goal: 0, spawned: 0,
      surf: new Float32Array(NS), vel: new Float32Array(NS), acc: new Float32Array(NS),
      drops: [], bits: []
    };
    const resetSim = () => {
      sim.step = 0;
      sim.level = rest;
      sim.goal = rest;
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
      if (!d.inside) d.vy += g * h;
      else { const k = Math.exp(-h * 7); d.vx *= k; d.vy *= k; d.r -= d.r0 * h / 0.32; }
      d.x += d.vx * h;
      d.y += d.vy * h;
      const stretch = d.inside ? 0 : Math.min(Math.max(d.vy, 0) * 0.022, d.r0 * 0.95);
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
    const rise = () => (DROPS.length ? (rest - target) / DROPS.length : 0);
    const simStep = () => {
      const h = H_STEP;
      while (sim.spawned < DROPS.length && sim.step >= Math.round(DROPS[sim.spawned].p * STEPS)) {
        const i = sim.spawned++;
        const r0 = rb * DROPS[i].r;
        sim.drops.push({
          i, x: dropX[i], y: -r0 * 2.2, vx: 0, vy: 0, r: r0, r0, inside: false,
          tx: dropX[i], ty: -r0 * 2.2 - r0 * 0.5, tvx: 0, tvy: 0, tr: r0 * 0.56, tr0: r0 * 0.56, tin: false
        });
      }
      for (let k = sim.drops.length - 1; k >= 0; k--) {
        const d = sim.drops[k];
        if (moveDrop(d, h, dropG[d.i], simSurfaceAt, (hit) => {
          kick(sim.vel, hit.x, hit.vy, hit.r0, KICK_DROP);
          sim.goal -= rise();
          if (!replaying) ctx.cue?.('plunge', { gap: 0.06 });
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
    const clearLive = () => {
      live.drops.length = 0;
      live.bits.length = 0;
      live.surf.fill(0);
      live.vel.fill(0);
      live.lift = 0;
      live.queue.length = 0;
      live.busy = false;
    };
    let detLevel = 0;
    let detSurf = new Float32Array(NS);
    const samples = new Float32Array(NS);
    const totalSurfaceAt = (x) => view.surfaceAt(x, samples);
    const composeSamples = () => {
      for (let j = 0; j < NS; j++) samples[j] = detLevel + detSurf[j] + live.surf[j] + live.lift;
    };
    const liveStep = (h) => {
      for (let k = live.drops.length - 1; k >= 0; k--) {
        if (moveDrop(live.drops[k], h, gLive, totalSurfaceAt, (hit) => {
          kick(live.vel, hit.x, hit.vy, hit.r0, KICK_LIVE);
          /* the field keeps the drop's ink for a moment, then lets it seep back */
          live.lift = Math.max(-rb * 1.2, live.lift - Math.PI * hit.r0 * hit.r0 * 1.1 / Math.max(1, view.W));
          live.lastDrop = live.clock;
          ctx.cue?.('plunge', { gap: 0.07, gain: 0.8 });
          crown(live.bits, hit.x, totalSurfaceAt(hit.x), hit.vy, hit.r0, Math.random, view.H / 800);
        })) live.drops.splice(k, 1);
      }
      for (let k = live.bits.length - 1; k >= 0; k--) {
        if (moveBit(live.bits[k], h, gBits, totalSurfaceAt, (hit) => kick(live.vel, hit.x, hit.vy * 0.5, hit.r0, KICK_BIT))) live.bits.splice(k, 1);
      }
      waves(live.surf, live.vel, live.acc, h);
      live.clock += h;
    };
    const liveCalm = () => {
      if (live.drops.length || live.bits.length || live.queue.length) return false;
      if (live.lift < -0.25) return false;
      for (let j = 0; j < NS; j++) if (Math.abs(live.surf[j]) > 0.06 || Math.abs(live.vel[j]) > 0.5) return false;
      live.surf.fill(0);
      live.vel.fill(0);
      live.lift = 0;
      return true;
    };
    const advanceLive = (dt) => {
      if (!live.busy) return;
      while (live.queue.length) {
        const q = live.queue.shift();
        composeSamples();
        const surface = totalSurfaceAt(q.x);
        if (q.y < surface - rb * 0.6 && live.drops.length < MAX_LIVE) {
          const r0 = rb * 0.85;
          live.drops.push({
            i: -1, x: q.x, y: q.y, vx: 0, vy: 40, r: r0, r0, inside: false,
            tx: q.x, ty: q.y, tvx: 0, tvy: 40, tr: r0 * 0.56, tr0: r0 * 0.56, tin: false
          });
        } else {
          kick(live.vel, q.x, 900, rb * 0.8, KICK_BIT);
        }
      }
      let left = clamp(dt, 0, 0.05);
      while (left > 1e-6) {
        const h = Math.min(LIVE_SUB, left);
        composeSamples();
        liveStep(h);
        left -= h;
      }
      if (live.lift < 0 && live.clock - live.lastDrop > 2.2) {
        live.lift += (0 - live.lift) * (1 - Math.exp(-dt / 1.6));
        if (live.lift > -0.25) live.lift = 0;
      }
      if (liveCalm()) live.busy = false;
    };

    /* ---------- the canvas and its renderer ---------- */
    let renderer = null, losses = 0, lossAt = 0, no3d = false, drawn = false, releaseTimer = 0;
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
      if (ctx && ctx.wake) ctx.wake();
    }
    /* A canvas keeps the kind of context it was first given: a fresh one each time. */
    const freshCanvas = () => {
      const next = makeCanvas();
      next.width = canvas.width;
      next.height = canvas.height;
      canvas.removeEventListener('webglcontextlost', onLost, false);
      if (canvas.parentNode) canvas.parentNode.replaceChild(next, canvas);
      canvas = next;
    };
    let usedCanvas = false;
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
    const blank = () => {
      if (renderer && drawn) renderer.clear();
      drawn = false;
    };

    const draw = (p) => {
      const r = ensure();
      if (!r) return;
      const balls = r.balls, maxB = r.maxB;
      let n = 0;
      const put = (x, y, rad) => {
        if (rad > 0.5 && n < maxB) { balls[n * 3] = x; balls[n * 3 + 1] = y; balls[n * 3 + 2] = rad * 2; n++; }
      };
      for (const d of sim.drops) { put(d.x, d.y, d.r); put(d.tx, d.ty, d.tr); }
      const fade = 1 - smooth(0.95, 1, p);
      for (const b of sim.bits) put(b.x, b.y, b.r * fade);
      for (const d of live.drops) { put(d.x, d.y, d.r); put(d.tx, d.ty, d.tr); }
      for (const b of live.bits) put(b.x, b.y, b.r);
      let low = Infinity, high = -Infinity;
      for (let j = 0; j < NS; j++) { const v = samples[j]; if (v < low) low = v; if (v > high) high = v; }
      /* Above the cut the ink is drawn on clear glass; from 1.5 px above it the canvas
         paints over the film's own field (ink, or paper where the cut dips) down to the
         deepest trough, and below that the field shows through untouched. */
      const top = low - view.reach;
      const cutAt = cut - 1.5;
      const deep = clamp(high + view.reach + 2, cut + 2, view.H);
      r.draw(n, samples, top, cutAt, deep);
      drawn = true;
    };

    /* ---------- measure ---------- */
    let lastP = -1, lastActive = false;
    const measure = (geom) => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) { view.W = 0; return; }
      const dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const k = rect.width && w ? rect.width / w : 1;
      const bw = Math.max(1, Math.round(w * k * dpr)), bh = Math.max(1, Math.round(h * k * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      view.W = w;
      view.H = h;
      view.dpr = dpr;
      view.dx = w / (NS - 3);
      view.x0 = -view.dx;
      rb = clamp(Math.min(w, h) * 0.034, 11, 26);
      view.reach = rb * 1.6;
      gBits = 1900 * clamp(h / 800, 0.6, 1.4);
      gLive = gBits;

      /* the film's cut: the ink field is the paper's ::before (film.css, the rooms) */
      let before = null;
      try { before = getComputedStyle(paper, '::before'); } catch (error) { before = null; }
      const content = before ? before.content : 'none';
      const top = before ? parseFloat(before.top) : NaN;
      band = Boolean(before) && content !== 'none' && content !== 'normal' && Number.isFinite(top) && top > h * 0.2 && top < h;
      if (!band) {
        /* no film, no field: render() keeps the canvas empty */
        if (renderer) renderer.resize();
        clearLive();
        sim.step = -1;
        lastP = -1;
        return;
      }
      const paperStyle = getComputedStyle(paper);
      cut = top;
      view.ink = rgbOf(before.backgroundColor, [10, 10, 10]);
      view.card = rgbOf(paperStyle.getPropertyValue('--film-card'), rgbOf(paperStyle.getPropertyValue('--bq-paper-sheet'), [243, 243, 243]));

      /* the title: where its letters stand, and its foot */
      let x0 = w * 0.12, x1 = w * 0.62, foot = h * 0.55;
      if (title) {
        const tr = title.getBoundingClientRect();
        if (tr.width && tr.height) {
          foot = (tr.bottom - rect.top) / k;
          x0 = (tr.left - rect.left) / k;
          x1 = (tr.right - rect.left) / k;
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
            if (Number.isFinite(a) && b > a) { x0 = (a - rect.left) / k; x1 = (b - rect.left) / k; }
          } catch (error) { /* the box is enough */ }
        }
      }
      lineX0 = clamp(Math.min(x0, x1), rb * 1.5, w - rb * 1.5);
      lineX1 = clamp(Math.max(x0, x1), lineX0 + 1, w - rb * 1.5);
      const rtl = (geom && geom.rtl) || (ctx && ctx.rtl && ctx.rtl());
      dropX = DROPS.map((d) => (rtl ? lineX1 - d.at * (lineX1 - lineX0) : lineX0 + d.at * (lineX1 - lineX0)));

      /* the field rises to meet the title's foot (never more than 9 % of the card) */
      rest = cut;
      const gap = clamp(h * 0.008, 3, 8);
      target = clamp(Math.min(cut, foot + gap), cut - h * 0.09, cut);
      /* every drop takes the same share of p to fall, whatever the card's height */
      const T = FALL * SECONDS;
      dropG = DROPS.map((d, i) => {
        const r0 = rb * d.r;
        const surfaceY = rest - rise() * i;
        const dist = Math.max(40, surfaceY - (-r0 * 2.2) + r0 * 0.4);
        return 2 * dist / (T * T);
      });

      if (renderer) renderer.resize();
      sim.step = -1;
      clearLive();
      detLevel = rest;
      detSurf.fill(0);
      lastP = -1;
      if (ctx && ctx.wake) ctx.wake();
    };

    /* ---------- render ---------- */
    const render = (state) => {
      const s = state || {};
      /* Without the film's cut there is no field to fall into: the hero stays as it is. */
      if (!view.W || !band) { blank(); return false; }
      const active = s.active !== false;
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      if (active) {
        if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = 0; }
      } else {
        if (live.busy) clearLive();
        if (renderer && !releaseTimer) releaseTimer = setTimeout(release, RELEASE_MS);
      }
      lastActive = active;
      const dt = clamp((Number(s.dt) || 16.7) / 1000, 0.001, 0.05);
      const wasBusy = live.busy;
      if (active) advanceLive(dt);
      if (p <= 0.0005 && !live.busy && !wasBusy) {
        lastP = p;
        blank();
        return false;
      }
      if (p === lastP && !live.busy && !wasBusy && drawn) return false;
      simTo(p);
      /* the cut calms toward its resting line: level, at the title's foot */
      const calm = smooth(CALM, 1, p);
      detLevel = sim.level + (sim.goal - sim.level) * calm;
      for (let j = 0; j < NS; j++) detSurf[j] = sim.surf[j] * (1 - calm);
      composeSamples();
      draw(p);
      lastP = p;
      return active && live.busy;
    };

    /* ---------- the pointer (desktop): a click drops ink ---------- */
    const onDown = (event) => {
      if (!fine() || !lastActive || !view.W || !band) return;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      const target = event.target;
      if (target && target.closest && target.closest(CONTROLS)) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const k = rect.width / view.W;
      const x = (event.clientX - rect.left) / k, y = (event.clientY - rect.top) / k;
      if (x < 0 || x > view.W || y < 0 || y > view.H) return;
      live.queue.push({ x: clamp(x, rb, view.W - rb), y });
      live.busy = true;
      if (ctx && ctx.wake) ctx.wake();
    };
    paper.addEventListener('pointerdown', onDown, { passive: true });

    return {
      measure,
      render,
      reset() {
        clearLive();
        sim.step = -1;
        lastP = -1;
        lastActive = false;
        release();
        blank();
      },
      /* the hero rests at p = 0: keyboard focus never moves the page */
      focusProgress() { return 0; },
      destroy() {
        paper.removeEventListener('pointerdown', onDown);
        release();
        canvas.removeEventListener('webglcontextlost', onLost, false);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  });
})();
