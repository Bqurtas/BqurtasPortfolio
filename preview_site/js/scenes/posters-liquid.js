/* Scene: posters-liquid (J, liquid) — the Design Room's posters (#posters).
   Six real posters, one frame. p 0 -> 1 (1.75 card heights): each poster rests, then the
   next one pours in from a point on it, behind a travelling ring of water that bends the
   picture and shades its slopes in black and white only, and settles flat before the
   next rest. The pour is a function of p alone, so scrolling back un-pours it exactly.
   On a fine pointer the water stirs where the pointer moves (time-based: it settles in
   about a second and a half, and stays off under Reduce Motion).

   WebGL draws only while something moves; at rest the poster is the card's own <img>,
   which is also the link (a plain click opens the lightbox, a modified click the work
   page). Without WebGL a 2D canvas pours the same way with a strip ripple; with neither,
   the two pictures cross-fade. The GL context is released when the room is left (reset)
   and made again on return.

   Rest state (no renderer yet): the last poster, contained in the frame, its link live. */
(function scenePostersLiquid() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('posters-liquid')) return;

  const DWELL = 0.32;          /* share of each step where a poster rests */
  const AMP = 10;              /* the pour's largest bend, css px */
  const WAVE = 44;             /* ripple wavelength, css px */
  const SHADE = 0.1;           /* strongest black/white slope shading */
  const RIPPLES = 6;           /* pointer ripples drawn at once */
  const RIPPLE_SPEED = 320;    /* css px per second */
  const RIPPLE_LIFE = 1.6;     /* seconds */
  const RIPPLE_AMP = 5.5;      /* css px */
  const RADIUS = 4;            /* the poster's corner, css px (as in the CSS) */
  /* where each pour starts, in poster units (one per hand-over, then repeating): the map on
     the conference poster, the lamp on the generator poster, the heart on the social one */
  const ORIGINS = [[0.6, 0.48], [0.86, 0.6], [0.24, 0.38], [0.49, 0.5], [0.8, 0.63], [0.5, 0.46]];
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const pad2 = (n) => (n < 10 ? '0' : '') + n;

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

  /* ---------- the water, as a shader (WebGL 1, GLSL ES 1.00) ---------- */
  const VS = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');
  /* A ring bends the picture along its radius: a crest at the front and a wake that fades
     behind it. Inside the pour's front the next poster shows. Slopes are shaded toward
     white or black only. The water stays inside the poster: its outline is taken from the
     still surface, so the edges and the round corners stay exact (the output is
     premultiplied; outside the corners it is the card itself). */
  const FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv;',
    'uniform sampler2D uA;',
    'uniform sampler2D uB;',
    'uniform vec2 uSize;',
    'uniform vec4 uRect;',
    'uniform float uPx;',
    'uniform vec3 uFront;',
    'uniform float uAmp;',
    'uniform vec4 uRip[' + RIPPLES + '];',
    'const float WAVE = ' + WAVE.toFixed(1) + ';',
    'const float NORM = ' + (SHADE / AMP).toFixed(5) + ';',
    'const float RADIUS = ' + RADIUS.toFixed(1) + ';',
    'float box(vec2 p, vec2 b, float r) {',
    '  vec2 q = abs(p) - b + r;',
    '  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;',
    '}',
    'vec2 ring(vec2 p, vec2 c, float R, float a, float wake) {',
    '  vec2 o = p - c;',
    '  float r = length(o);',
    '  if (r < 0.001) return vec2(0.0);',
    '  float x = r - R;',
    '  float env = x > 0.0 ? exp(-x * x / (WAVE * WAVE * 0.1)) : exp(x / (WAVE * wake));',
    '  return o / r * (a * env * sin(x * 6.2831853 / WAVE));',
    '}',
    'void main() {',
    '  vec2 px = vUv * uSize;',
    '  vec2 d = vec2(0.0);',
    '  if (uFront.z >= 0.0) d += ring(px, uFront.xy, uFront.z, uAmp, 1.1);',
    '  for (int i = 0; i < ' + RIPPLES + '; i++) {',
    '    vec4 q = uRip[i];',
    '    if (q.w != 0.0) d += ring(px, q.xy, q.z, q.w, 0.7);',
    '  }',
    '  vec2 p = px - d;',
    '  vec2 hs = uRect.zw * 0.5;',
    '  float cover = clamp(0.5 - box(px - uRect.xy - hs, hs, RADIUS) * uPx, 0.0, 1.0);',
    '  vec2 uv = clamp((p - uRect.xy) / uRect.zw, 0.0, 1.0);',
    '  vec3 col = texture2D(uA, uv).rgb;',
    '  if (uFront.z >= 0.0) {',
    '    float r = length(p - uFront.xy);',
    '    col = mix(texture2D(uB, uv).rgb, col, smoothstep(uFront.z - 9.0, uFront.z + 9.0, r));',
    '  }',
    '  float s = clamp(dot(d, vec2(0.7071, 0.7071)) * NORM, -0.2, 0.2);',
    '  col = mix(col, vec3(s > 0.0 ? 1.0 : 0.0), abs(s));',
    '  gl_FragColor = vec4(col * cover, cover);',
    '}'
  ].join('\n');

  S.define('posters-liquid', function postersLiquid(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('[data-scene-stage]');
    const frame = stage && stage.querySelector('.sx-pl-frame');
    if (!stage || !frame) return { render() { return false; } };
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const hud = stage.querySelector('.sx-pl-hud');
    const countNode = textOf(hud && hud.querySelector('.sx-pl-count b'));
    const ofNode = textOf(hud && hud.querySelector('.sx-pl-of'));
    const nameEl = hud && hud.querySelector('.sx-pl-name');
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

    /* items: { el (the link), img, work, full (the decoded original) } */
    let items = [];
    let n = 0;
    let live = false;
    let liveClass = false;
    let wantFull = false;
    let fullAsked = false;
    let current = -1;
    let nameShown = '';
    let sceneActive = false;
    let stirClass = null;

    /* ---------- the works: the card's own links, adopted once the catalogue is in ----------
       With the catalogue, each link becomes the catalogue's own work link (lightbox on a
       plain click) and a poster the manifest no longer has leaves the series. Without it,
       the links stay plain links to their work pages. */
    function adopt(withCatalogue) {
      /* an empty catalogue (the manifest failed) removes nothing: the links stay plain */
      const canPick = !!(withCatalogue && works && typeof works.pick === 'function'
        && typeof works.all === 'function' && works.all().length > 0);
      const links = Array.prototype.slice.call(frame.querySelectorAll('a.sx-pl-link[data-work]'));
      const found = [];
      links.forEach((link) => {
        const ref = parseRef(link.getAttribute('data-work'));
        const picked = canPick && ref ? works.pick([ref]) : null;
        const work = (picked && picked[0]) || null;
        if (canPick && ref && !work) { link.remove(); return; }
        found.push({ el: link, work, img: link.querySelector('img'), full: null });
      });
      const pool = found.map((f) => f.work).filter(Boolean);
      found.forEach((f) => {
        if (!f.work || !f.img || typeof works.anchor !== 'function') return;
        const a = works.anchor(f.work, pool, pool.indexOf(f.work), f.img);
        if (!a || a === f.el) return;
        f.el.classList.forEach((name) => a.classList.add(name));
        a.classList.add('paper-decor');
        a.setAttribute('draggable', 'false');
        f.el.replaceWith(a);
        f.el = a;
      });
      items = found;
      n = items.length;
      current = -1;
      nameShown = '';
      if (ofNode) ofNode.data = ' / ' + pad2(n);
      rest();
      live = n > 0;
      if (FW) measure();   /* measured before the names came */
      if (wantFull) loadFull();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* The sharper originals, once the card comes near: the <img> takes each one (the
       thumbnail stood in until then) and so do the textures. A failed original keeps
       its thumbnail. */
    function loadFull() {
      if (fullAsked || !live) return;
      fullAsked = true;
      items.forEach((f) => {
        if (!f.work || typeof works.full !== 'function') return;
        loadImage(works.full(f.work)).then((im) => {
          if (!im) return;
          f.full = im;
          if (f.img && f.img.getAttribute('src') !== im.src) {
            f.img.removeAttribute('srcset');
            f.img.removeAttribute('sizes');
            f.img.decoding = 'sync';   /* already decoded: the swap never blinks */
            f.img.src = im.src;
          }
          drawnKey = '';
          if (ctx && ctx.wake) ctx.wake();
        });
      });
    }
    /* the best decoded picture of item i, or null */
    function picture(i) {
      const f = items[i];
      if (!f) return null;
      if (f.full) return f.full;
      const img = f.img;
      return img && img.complete && img.naturalWidth ? img : null;
    }

    /* ---------- geometry (read in measure only) ---------- */
    let FW = 0, FH = 0;        /* the frame, local css px */
    let dpr = 1;
    let frameRect = null;      /* viewport rect, cached for the pointer */
    let rectScroll = 0;
    let zoom = 1;              /* visual px per local css px (the paper's fit) */

    /* ---------- the canvas: WebGL first, a 2D canvas otherwise ---------- */
    let canvas = null;
    let mode = '';             /* '' (not made yet), 'gl', '2d', 'none' */
    let gl = null, g2 = null, loc = null, texA = null, texB = null;
    let holdA = -1, holdB = -1, verA = '', verB = '';
    let shown = false;         /* the canvas is the visible picture */
    let drawnKey = '';

    function makeCanvas() {
      canvas = document.createElement('canvas');
      canvas.className = 'sx-pl-gl paper-decor';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = 1;
      canvas.height = 1;
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        /* let it go; the next pour makes a new one */
        gl = null;
        loc = null;
        texA = texB = null;
        mode = '';
        if (canvas && canvas.parentNode) canvas.remove();
        canvas = null;
        shown = false;
        drawnKey = '';
        if (ctx && ctx.wake) ctx.wake();
      });
      frame.appendChild(canvas);
      sizeCanvas();
    }

    function initGL() {
      const opts = {
        alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
        preserveDrawingBuffer: false, powerPreference: 'low-power'
      };
      let c = null;
      try { c = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (error) { c = null; }
      if (!c) return false;
      const make = (type, src) => {
        const s = c.createShader(type);
        c.shaderSource(s, src);
        c.compileShader(s);
        return c.getShaderParameter(s, c.COMPILE_STATUS) ? s : null;
      };
      const vs = make(c.VERTEX_SHADER, VS), fs = make(c.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return false;
      const prog = c.createProgram();
      c.attachShader(prog, vs);
      c.attachShader(prog, fs);
      c.linkProgram(prog);
      if (!c.getProgramParameter(prog, c.LINK_STATUS)) return false;
      c.useProgram(prog);
      c.bindBuffer(c.ARRAY_BUFFER, c.createBuffer());
      c.bufferData(c.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), c.STATIC_DRAW);
      const at = c.getAttribLocation(prog, 'aPos');
      c.enableVertexAttribArray(at);
      c.vertexAttribPointer(at, 2, c.FLOAT, false, 0, 0);
      loc = {};
      ['uA', 'uB', 'uSize', 'uRect', 'uPx', 'uFront', 'uAmp', 'uRip'].forEach((name) => {
        loc[name] = c.getUniformLocation(prog, name);
      });
      c.uniform1i(loc.uA, 1);
      c.uniform1i(loc.uB, 2);
      c.pixelStorei(c.UNPACK_ALIGNMENT, 1);
      const texture = () => {
        const t = c.createTexture();
        c.bindTexture(c.TEXTURE_2D, t);
        c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MIN_FILTER, c.LINEAR);
        c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MAG_FILTER, c.LINEAR);
        c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE);
        c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE);
        return t;
      };
      texA = texture();
      texB = texture();
      holdA = holdB = -1;
      verA = verB = '';
      gl = c;
      gl.viewport(0, 0, canvas.width, canvas.height);
      return true;
    }

    /* the drawing surface, made on first need: WebGL, else 2D, else none (a CSS fade) */
    function ensureSurface() {
      if (mode === 'gl' && gl && canvas) return true;
      if (mode === '2d' && g2 && canvas) return true;
      if (mode === 'none') return false;
      if (!canvas) makeCanvas();
      if (initGL()) { mode = 'gl'; return true; }
      /* when WebGL is refused, the same canvas has no context yet */
      try { g2 = canvas.getContext('2d'); } catch (error) { g2 = null; }
      if (g2) { mode = '2d'; return true; }
      mode = 'none';
      if (canvas.parentNode) canvas.remove();
      canvas = null;
      return false;
    }

    function releaseSurface() {
      if (gl) {
        try {
          const lose = gl.getExtension('WEBGL_lose_context');
          if (lose) lose.loseContext();
        } catch (error) { /* the context goes with its canvas anyway */ }
      }
      gl = null;
      g2 = null;
      loc = null;
      texA = texB = null;
      holdA = holdB = -1;
      if (canvas && canvas.parentNode) canvas.remove();
      canvas = null;
      if (mode !== 'none') mode = '';
      shown = false;
      drawnKey = '';
    }

    /* the canvas lies exactly on the frame; its geometry is ours (CSSOM) */
    function sizeCanvas() {
      if (!canvas || !FW || !FH) return;
      put(canvas, 'width', FW.toFixed(2) + 'px');
      put(canvas, 'height', FH.toFixed(2) + 'px');
      const bw = Math.max(1, Math.min(4096, Math.round(FW * zoom * dpr)));
      const bh = Math.max(1, Math.min(4096, Math.round(FH * zoom * dpr)));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        drawnKey = '';
      }
      if (gl) gl.viewport(0, 0, bw, bh);
    }

    /* the pair (a, b) on the two texture units; upload only what changed */
    function bindPair(a, b) {
      const pa = picture(a), pb = picture(b);
      if (!pa || !pb) return false;
      const va = pa.currentSrc || pa.src, vb = pb.currentSrc || pb.src;
      try {
        if (holdA !== a || verA !== va) {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, texA);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pa);
          holdA = a;
          verA = va;
        }
        if (holdB !== b || verB !== vb) {
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, texB);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pb);
          holdB = b;
          verB = vb;
        }
      } catch (error) {
        holdA = holdB = -1;
        return false;
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      return true;
    }

    const ripData = new Float32Array(RIPPLES * 4);
    function reachOf(origin) {
      return Math.max(
        Math.hypot(origin[0], origin[1]), Math.hypot(origin[0] - FW, origin[1]),
        Math.hypot(origin[0], origin[1] - FH), Math.hypot(origin[0] - FW, origin[1] - FH)) + 16;
    }
    function drawGL(a, b, t, origin, ripList) {
      if (!bindPair(a, b)) return false;
      gl.uniform2f(loc.uSize, FW, FH);
      gl.uniform4f(loc.uRect, 0, 0, FW, FH);
      gl.uniform1f(loc.uPx, canvas.width / FW);
      if (t > 0 && t < 1) {
        gl.uniform3f(loc.uFront, origin[0], origin[1], smooth01(t) * reachOf(origin));
        gl.uniform1f(loc.uAmp, AMP * Math.pow(Math.sin(Math.PI * t), 0.8));
      } else {
        gl.uniform3f(loc.uFront, 0, 0, -1);
        gl.uniform1f(loc.uAmp, 0);
      }
      ripData.fill(0);
      for (let i = 0; i < ripList.length && i < RIPPLES; i++) {
        ripData[i * 4] = ripList[i].x;
        ripData[i * 4 + 1] = ripList[i].y;
        ripData[i * 4 + 2] = ripList[i].r;
        ripData[i * 4 + 3] = ripList[i].a;
      }
      gl.uniform4fv(loc.uRip, ripData);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }

    /* the 2D pour: the poster in thin strips that sway with the wave (each strip a little
       wider than the frame, so the frame stays full), the next one inside a growing circle
       from the same point, all clipped to the poster's round corners */
    const SWAY = AMP * 0.55;
    function strips(pic, t, phase) {
      const iw = pic.naturalWidth || pic.width, ih = pic.naturalHeight || pic.height;
      if (!iw || !ih) return;
      const step = 3;
      const env = Math.pow(Math.sin(Math.PI * t), 0.8);
      for (let y = 0; y < FH; y += step) {
        const h = Math.min(step, FH - y);
        const dx = SWAY * env * Math.sin((y / WAVE) * TAU + phase + t * 7);
        g2.drawImage(pic, 0, (y / FH) * ih, iw, (h / FH) * ih, dx - SWAY, y, FW + 2 * SWAY, h);
      }
    }
    function draw2D(a, b, t, origin) {
      const pa = picture(a), pb = picture(b);
      if (!pa || !pb) return false;
      const px = canvas.width / FW;
      g2.setTransform(px, 0, 0, px, 0, 0);
      g2.clearRect(0, 0, FW, FH);
      g2.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in g2) g2.imageSmoothingQuality = 'high';
      g2.save();
      g2.beginPath();
      if (typeof g2.roundRect === 'function') g2.roundRect(0, 0, FW, FH, RADIUS);
      else g2.rect(0, 0, FW, FH);
      g2.clip();
      strips(pa, t, 0);
      const r = smooth01(t) * reachOf(origin);
      if (r > 0.5) {
        g2.save();
        g2.beginPath();
        g2.arc(origin[0], origin[1], r, 0, TAU);
        g2.clip();
        strips(pb, t, 1.7);
        g2.restore();
      }
      g2.restore();
      return true;
    }

    /* ---------- pointer ripples (fine pointer, WebGL, not under Reduce Motion) ---------- */
    const rips = [];           /* { x, y, born (ms), a0 } in canvas css px */
    const ripView = [];        /* { x, y, r, a } for the frame being drawn */
    let last = null;           /* the previous pointer sample */
    function stirrable() {
      return !!(ctx && ctx.fine) && !(ctx && typeof ctx.reduced === 'function' && ctx.reduced())
        && (mode === '' || mode === 'gl');
    }
    function cacheRect() {
      frameRect = frame.getBoundingClientRect();
      rectScroll = window.scrollY;
    }
    function onEnter(event) {
      if (event.pointerType === 'touch') return;
      cacheRect();
      last = null;
    }
    function onMove(event) {
      if (event.pointerType === 'touch' || !live || !sceneActive || !stirrable()) return;
      if (!frameRect || window.scrollY !== rectScroll) cacheRect();
      const kk = frameRect.width && FW ? frameRect.width / FW : 1;
      const x = (event.clientX - frameRect.left) / kk;
      const y = (event.clientY - frameRect.top) / kk;
      const now = performance.now();
      if (last) {
        const dist = Math.hypot(x - last.x, y - last.y);
        const dt = Math.max(1, now - last.t);
        if (dist < 14 && !(dt > 70 && dist > 2.5)) return;
        if (rips.length >= RIPPLES) rips.shift();
        rips.push({ x, y, born: now, a0: RIPPLE_AMP * clamp(dist / dt / 1.1, 0.3, 1) });
        if (ctx && ctx.wake) ctx.wake();
      }
      last = { x, y, t: now };
    }
    function onLeave() { last = null; }
    frame.addEventListener('pointerenter', onEnter, { passive: true });
    frame.addEventListener('pointermove', onMove, { passive: true });
    frame.addEventListener('pointerleave', onLeave, { passive: true });

    /* ---------- which picture shows ---------- */
    function showImages() {
      if (canvas) put(canvas, 'opacity', '0');
      shown = false;
    }
    function showCanvas() {
      put(canvas, 'opacity', '1');
      shown = true;
    }
    /* the CSS cross-fade, when nothing can be drawn (no surface, pictures not in yet) */
    function fade(a, b, t) {
      items.forEach((f, i) => {
        const o = i === a ? 1 - smooth01(t) : i === b ? smooth01(t) : 0;
        put(f.el, 'opacity', o.toFixed(3));
      });
    }
    function clearFade() {
      items.forEach((f) => drop(f.el, 'opacity'));
    }

    function setCurrent(i) {
      if (i === current) return;
      if (current >= 0 && items[current]) items[current].el.classList.remove('is-current');
      if (items[i]) items[i].el.classList.add('is-current');
      current = i;
      if (countNode) countNode.data = pad2(i + 1);
      relabel();
    }
    /* at rest the last poster fills the frame: its number and its name */
    function rest() {
      if (n && countNode) countNode.data = pad2(n);
      relabel();
    }
    function labelOf(f, el) {
      return !f ? '' : f.work && works && typeof works.title === 'function' ? works.title(f.work, el)
        : ((f.img && f.img.getAttribute('alt')) || '').split(' — ')[0];
    }
    function relabel() {
      const label = labelOf(items[current < 0 ? n - 1 : current], nameNode && nameNode.parentElement);
      if (nameNode && label !== nameShown) {
        nameNode.data = label;
        nameShown = label;
      }
    }
    function syncStir() {
      const on = live && stirrable();
      if (on !== stirClass) {
        stage.classList.toggle('is-stirrable', on);
        stirClass = on;
      }
    }

    /* Where the labels may wrap (a phone) a long name takes two or three lines. They keep the
       room of the longest one, or the poster jumps, and on a small phone shrinks under its own
       water, in the middle of a pour. */
    function holdLabels() {
      if (!hud || !nameNode) return;
      drop(hud, '--sx-pl-hold');
      if (n < 2 || getComputedStyle(hud).flexWrap !== 'wrap') return;
      let room = 0;
      items.forEach((f) => { nameNode.data = labelOf(f); room = Math.max(room, hud.offsetHeight); });
      nameNode.data = nameShown;
      put(hud, '--sx-pl-hold', room + 'px');
    }

    /* ---------- measure ---------- */
    function measure(geom) {
      dpr = Math.min(2, (geom && geom.dpr) || window.devicePixelRatio || 1);
      holdLabels();
      FW = frame.offsetWidth;
      FH = frame.offsetHeight;
      cacheRect();
      zoom = FW && frameRect.width ? frameRect.width / FW : 1;
      sizeCanvas();
      drawnKey = '';
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- render ---------- */
    function render(state) {
      const s = state || {};
      if (!live || !n) return false;
      if (!liveClass) {
        stage.classList.add('is-live');
        liveClass = true;
      }
      sceneActive = !!s.active;
      syncStir();
      if (!fullAsked && (s.active || (Number(s.enter) || 0) > 0)) { wantFull = true; loadFull(); }
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);

      /* which pair, and how far the pour has gone */
      let a = 0, b = 0, t = 0;
      if (n > 1) {
        const u = ps * (n - 1);
        a = Math.min(n - 2, Math.floor(u));
        b = a + 1;
        t = smooth01((u - a - DWELL / 2) / (1 - DWELL));
      }
      setCurrent(t < 0.5 ? a : b);

      /* the ripples left by the pointer, aged by the frame's clock */
      const now = Number(s.now) || performance.now();
      if (!s.active || !stirrable()) rips.length = 0;
      ripView.length = 0;
      for (let i = rips.length - 1; i >= 0; i--) {
        const age = (now - rips[i].born) / 1000;
        if (age >= RIPPLE_LIFE) { rips.splice(i, 1); continue; }
        const fall = 1 - Math.max(0, age) / RIPPLE_LIFE;
        ripView.push({ x: rips[i].x, y: rips[i].y, r: Math.max(0, age) * RIPPLE_SPEED, a: rips[i].a0 * fall * fall });
      }
      const pouring = t > 0 && t < 1;
      const stirring = ripView.length > 0;
      if (pouring) ctx.hold?.('pour');
      else if (stirring) ctx.hold?.('pour', 0.3);

      if (!pouring && !stirring) {
        /* at rest: the poster is the card's own image */
        if (shown) showImages();
        clearFade();
        drawnKey = '';
        return false;
      }
      if (!FW || !FH || !ensureSurface()) {
        fade(a, b, pouring ? t : (current === b ? 1 : 0));
        return false;
      }
      const o = ORIGINS[a % ORIGINS.length];
      const origin = [o[0] * FW, o[1] * FH];
      const pa = pouring ? a : current, pb = pouring ? b : current;
      const tt = pouring ? t : 0;
      const key = pa + ' ' + pb + ' ' + tt.toFixed(4) + (stirring ? ' ' + now.toFixed(1) : '');
      let ok = true;
      if (key !== drawnKey) {
        ok = mode === 'gl' ? drawGL(pa, pb, tt, origin, ripView) : draw2D(pa, pb, tt, origin);
        drawnKey = ok ? key : '';
      }
      if (ok) {
        clearFade();
        showCanvas();
      } else {
        if (shown) showImages();
        fade(a, b, pouring ? t : (current === b ? 1 : 0));
      }
      return stirring && !!s.active;
    }

    function reset() {
      rips.length = 0;
      last = null;
      releaseSurface();
      clearFade();
      items.forEach((f) => f.el.classList.remove('is-current'));
      stage.classList.remove('is-live', 'is-stirrable');
      liveClass = false;
      stirClass = null;
      current = -1;
      nameShown = '';
      drawnKey = '';
      rest();
    }

    function focusProgress(el) {
      const i = items.findIndex((f) => f.el === el || (f.el && f.el.contains && f.el.contains(el)));
      if (i < 0 || n < 2) return 1;
      return i / (n - 1);
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { nameShown = ''; relabel(); if (ctx.wake) ctx.wake(); });
    }

    /* the poster's name is written here from now on */
    if (nameEl) nameEl.removeAttribute('data-i18n');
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
        frame.removeEventListener('pointerenter', onEnter);
        frame.removeEventListener('pointermove', onMove);
        frame.removeEventListener('pointerleave', onLeave);
        reset();
      }
    };
  });
})();
