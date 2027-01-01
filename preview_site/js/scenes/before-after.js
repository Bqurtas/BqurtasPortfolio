/* Scene: before-after (Y, before / after) — the Design Room's process (#process).
   Four real works, each shown twice in one place: a pencil study on the start side of a
   plain 1px ink line, the finished work on the other. p 0 -> 1 (1.75 card heights): a work
   arrives as its pencil study, the line sweeps across it and the colour comes in behind
   it, the finished work rests, then the next study fades in where it stood. On a fine
   pointer the line can be dragged across the current work to compare; the next bit of
   scroll glides it back to where the page has it. Touch never drags (the page scrolls).

   The pencil study is drawn honestly from the final itself, in the browser: the work's
   own pixels as graphite, a colour-dodge of its luminance over its blurred negative, the
   way a pencil rendering is made by hand from a photograph (no edge filter, no texture).
   It is computed in idle time from the thumbnail first, then again from the original.

   The finished work is the link (a plain click opens the lightbox, a modified click the
   work page; a drag never opens it). Mock-up margins and shadows in the files are cropped
   (data-crop = x y w h of a W x H file).

   Rest state (no renderer yet): the last work, finished, no line. */
(function sceneBeforeAfter() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('before-after')) return;

  const XF = 0.14;          /* share of a step for the next study to fade in */
  const S0 = 0.3;           /* the sweep starts ... */
  const S1 = 0.82;          /* ... and ends, as shares of a step */
  const EDGE = 18;          /* the line fades out this close to an edge, css px */
  const TAG_GAP = 10;       /* the labels sit this far inside the work's top corners */
  const GLIDE = 0.03;       /* after a drag, this much p hands the line back to the page */
  const MAX_SIDE = 1100;    /* the pencil study's longest side, px */

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const idle = (fn) => (typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(fn, { timeout: 900 })
    : window.setTimeout(fn, 16));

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
  /* data-crop "x y w h W H" -> fractions of the file */
  function parseCrop(value) {
    const v = String(value || '').trim().split(/\s+/).map(Number);
    if (v.length === 6 && v.every(Number.isFinite) && v[2] > 0 && v[3] > 0 && v[4] > 0 && v[5] > 0) {
      return [v[0] / v[4], v[1] / v[5], v[2] / v[4], v[3] / v[5]];
    }
    return [0, 0, 1, 1];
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

  /* one box-blur pass of radius r along rows or columns, the ends held (a running sum over
     the window [i - r, i + r]); lines [from, to) of it, each line on its own */
  function boxPass(src, dst, w, h, r, vertical, from, to) {
    const len = vertical ? h : w;
    const step = vertical ? w : 1, lineStep = vertical ? 1 : w;
    const norm = 1 / (2 * r + 1);
    const at = (base, j) => src[base + (j < 0 ? 0 : j >= len ? len - 1 : j) * step];
    for (let l = from; l < to; l++) {
      const base = l * lineStep;
      let acc = 0;
      for (let j = -r - 1; j <= r - 1; j++) acc += at(base, j);
      for (let i = 0; i < len; i++) {
        acc += at(base, i + r) - at(base, i - r - 1);
        dst[base + i * step] = acc * norm;
      }
    }
  }
  /* graphite: the dodge result, deepened (gamma 2.2) and kept off pure black */
  const GRAPHITE = new Uint8ClampedArray(1025);
  for (let i = 0; i <= 1024; i++) GRAPHITE[i] = Math.round(38 + Math.pow(i / 1024, 2.2) * 217);

  /* The pencil study of a picture's crop, as ImageData: graphite on white, the picture's
     own transparency kept. Throws if the pixels cannot be read. The work is a run of
     stages over rows and lines, done a few at a time inside each idle period (work(deadline)
     returns the study once the last stage is done, null before), so the page never waits
     on it; every pixel is the same as when it ran in one go. */
  const SLICE_MS = 8;   /* at most this long per idle period */
  const SLICE_LINES = 8;   /* rows or lines between clock checks */
  function pencilWork(pic, crop) {
    const iw = pic.naturalWidth || pic.width, ih = pic.naturalHeight || pic.height;
    const sx = crop[0] * iw, sy = crop[1] * ih, sw = crop[2] * iw, sh = crop[3] * ih;
    const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
    const w = Math.max(8, Math.round(sw * k)), h = Math.max(8, Math.round(sh * k));
    const scratch = document.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
    const g = scratch.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
    g.drawImage(pic, sx, sy, sw, sh, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    const n = w * h;
    const lum = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n);
    /* three box passes each way: a soft gaussian of the negative */
    const sigma = Math.max(1.5, w / 220);
    const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    /* stage 0: luminance rows; 1-6: the box passes (rows, then columns, three times);
       7: dodge rows; 8: done */
    let stage = 0, at = 0;
    const chunk = () => {
      if (stage === 0 || stage === 7) {
        const end = Math.min(h, at + SLICE_LINES);
        const i1 = end * w;
        if (stage === 0) {
          for (let i = at * w, j = i * 4; i < i1; i++, j += 4) {
            const al = px[j + 3] / 255;
            /* the picture over white, as a hand would see it on the sheet */
            const y = (0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]) / 255;
            lum[i] = y * al + (1 - al);
            a[i] = 1 - lum[i];
          }
        } else {
          /* colour dodge: the luminance over its blurred negative leaves the edges in graphite */
          for (let i = at * w, j = i * 4; i < i1; i++, j += 4) {
            let s = lum[i] / Math.max(0.001, 1 - a[i]);
            s = s >= 1 ? 1 : s <= 0 ? 0 : s;
            px[j] = px[j + 1] = px[j + 2] = GRAPHITE[(s * 1024) | 0];
          }
        }
        at = end;
        if (at >= h) { stage += 1; at = 0; }
        return;
      }
      const vertical = (stage - 1) % 2 === 1;
      const lines = vertical ? w : h;
      const end = Math.min(lines, at + SLICE_LINES);
      if (vertical) boxPass(b, a, w, h, r, true, at, end);
      else boxPass(a, b, w, h, r, false, at, end);
      at = end;
      if (at >= lines) { stage += 1; at = 0; }
    };
    return function work(deadline) {
      const left = deadline && typeof deadline.timeRemaining === 'function' ? deadline.timeRemaining() : SLICE_MS;
      const until = performance.now() + Math.min(SLICE_MS, Math.max(0, left));
      do {
        chunk();
        if (stage === 8) return data;
      } while (performance.now() < until);
      return null;
    };
  }

  S.define('before-after', function beforeAfter(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('[data-scene-stage]');
    const well = stage && stage.querySelector('.sx-ba-well');
    if (!stage || !well) return { render() { return false; } };
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const rule = well.querySelector('.sx-ba-rule');
    const tagSketch = well.querySelector('.sx-ba-tag.is-sketch');
    const tagFinal = well.querySelector('.sx-ba-tag.is-final');
    const countNode = textOf(stage.querySelector('.sx-ba-count b'));
    const ofNode = textOf(stage.querySelector('.sx-ba-of'));
    const nameEl = stage.querySelector('.sx-ba-name');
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

    /* pairs: { el (figure), link, img, work, crop, canvas, level ('', 'thumb', 'full'),
                x, y, w, h (the work's box in the well, local css px) } */
    let pairs = [];
    let n = 0;
    let live = false;
    let liveClass = false;
    let fullAsked = false;
    let current = -1;
    let nameShown = '';

    function adopt(withCatalogue) {
      /* an empty catalogue (the manifest failed) removes nothing: the links stay plain */
      const canPick = !!(withCatalogue && works && typeof works.pick === 'function'
        && typeof works.all === 'function' && works.all().length > 0);
      const found = [];
      Array.prototype.slice.call(well.querySelectorAll('figure.sx-ba-pair')).forEach((el) => {
        const link = el.querySelector('a.sx-ba-final[data-work]');
        const ref = link ? parseRef(link.getAttribute('data-work')) : null;
        const picked = canPick && ref ? works.pick([ref]) : null;
        const work = (picked && picked[0]) || null;
        if (canPick && ref && !work) { el.remove(); return; }
        found.push({
          el, link, img: link ? link.querySelector('img') : null, work,
          crop: parseCrop(el.getAttribute('data-crop')),
          canvas: null, level: '', x: 0, y: 0, w: 0, h: 0
        });
      });
      const pool = found.map((f) => f.work).filter(Boolean);
      found.forEach((f) => {
        if (f.work && f.link && f.img && typeof works.anchor === 'function') {
          const a = works.anchor(f.work, pool, pool.indexOf(f.work), f.img);
          if (a && a !== f.link) {
            f.link.classList.forEach((name) => a.classList.add(name));
            a.classList.add('paper-decor');
            a.setAttribute('draggable', 'false');
            f.link.replaceWith(a);
            f.link = a;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.className = 'sx-ba-sketch paper-decor';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.width = 1;
        canvas.height = 1;
        f.el.appendChild(canvas);
        f.canvas = canvas;
      });
      pairs = found;
      n = pairs.length;
      current = -1;
      nameShown = '';
      if (ofNode) ofNode.data = ' / ' + pad2(n);
      rest();
      live = n > 0;
      /* the studies from the thumbnails right away (small and quick), in idle time */
      pairs.forEach((f) => {
        const src = f.work && typeof works.thumb === 'function' ? works.thumb(f.work) : (f.img && f.img.getAttribute('src'));
        loadImage(src).then((im) => { if (im) study(f, im, 'thumb'); });
      });
      if (well.offsetWidth) boxes();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* draw a pair's study from a decoded picture, unless a sharper one is already there */
    const queue = [];
    let busy = false;
    let running = null;   /* { job, work }: the study being drawn, one idle period at a time */
    function study(f, pic, level) {
      if (f.level === 'full' || (f.level === 'thumb' && level === 'thumb')) return;
      queue.push({ f, pic, level });
      pump();
    }
    function pump() {
      if (busy || (!queue.length && !running)) return;
      busy = true;
      idle((deadline) => {
        busy = false;
        try {
          if (!running) {
            const job = queue.shift();
            if (job && job.f.canvas && job.f.level !== 'full') running = { job, work: pencilWork(job.pic, job.f.crop) };
          }
          if (running) {
            const data = running.work(deadline);
            if (data) {
              const job = running.job;
              running = null;
              const c = job.f.canvas;
              if (c.width !== data.width || c.height !== data.height) {
                c.width = data.width;
                c.height = data.height;
              }
              const g = c.getContext('2d');
              if (g) {
                g.putImageData(data, 0, 0);
                job.f.level = job.level;
                if (ctx && ctx.wake) ctx.wake();
              }
            }
          }
        } catch (error) {
          /* pixels refused: this pair keeps its finished work only */
          running = null;
        }
        pump();
      });
    }
    function loadFull() {
      if (fullAsked || !live) return;
      fullAsked = true;
      pairs.forEach((f) => {
        if (!f.work || typeof works.full !== 'function') return;
        loadImage(works.full(f.work)).then((im) => {
          if (!im) return;
          if (f.img && f.img.getAttribute('src') !== im.src) {
            f.img.removeAttribute('srcset');
            f.img.removeAttribute('sizes');
            f.img.decoding = 'sync';   /* already decoded: the swap never blinks */
            f.img.src = im.src;
          }
          study(f, im, 'full');
        });
      });
    }

    /* ---------- geometry ---------- */
    let rtl = false;
    let wellRect = null, wellScroll = 0, zoom = 1;
    let tagSW = 0, tagFW = 0;
    function boxes() {
      pairs.forEach((f) => {
        f.x = f.el.offsetLeft;
        f.y = f.el.offsetTop;
        f.w = f.el.offsetWidth;
        f.h = f.el.offsetHeight;
      });
      tagSW = tagSketch ? tagSketch.offsetWidth : 0;
      tagFW = tagFinal ? tagFinal.offsetWidth : 0;
      cacheRect();
      painted = '';
    }
    function cacheRect() {
      wellRect = well.getBoundingClientRect();
      wellScroll = window.scrollY;
      zoom = well.offsetWidth && wellRect.width ? wellRect.width / well.offsetWidth : 1;
    }
    function measure(geom) {
      rtl = !!(geom && geom.rtl);
      boxes();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- the drag (fine pointer only) ---------- */
    let drag = null;          /* { id, x, moved } while the hand is on the line */
    let held = null;          /* { r, p } the line where the hand left it */
    let handR = 0;
    let lastP = 0;
    let suppressClick = false;
    function handAt(event) {
      const f = pairs[current];
      if (!f || !f.w) return null;
      if (!wellRect || window.scrollY !== wellScroll) cacheRect();
      const lx = (event.clientX - wellRect.left) / zoom - f.x;
      const x = clamp(lx / f.w, 0, 1);
      return rtl ? x : 1 - x;
    }
    function onDown(event) {
      if (event.pointerType === 'touch' || event.button !== 0 || !(ctx && ctx.fine) || !live || !sceneActive) return;
      const f = pairs[current];
      if (!f || !f.el.contains(event.target)) return;
      const r = handAt(event);
      if (r === null) return;
      drag = { id: event.pointerId, x: event.clientX, moved: false };
      handR = r;
      suppressClick = false;
    }
    function onMove(event) {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.moved) {
        if (!event.buttons) { onUp(event); return; }   /* let go outside the well */
        if (Math.abs(event.clientX - drag.x) < 4) return;
        /* Only now: the click of a captured pointer goes to the well and never reaches the work's link. */
        try { well.setPointerCapture(event.pointerId); } catch (error) { /* capture is a nicety */ }
      }
      drag.moved = true;
      const r = handAt(event);
      if (r === null) return;
      handR = r;
      well.classList.add('is-dragging');
      if (ctx && ctx.wake) ctx.wake();
    }
    function onUp(event) {
      if (!drag || (event && event.pointerId !== undefined && event.pointerId !== drag.id)) return;
      if (drag.moved) {
        held = { r: handR, p: lastP };
        suppressClick = true;
      }
      drag = null;
      well.classList.remove('is-dragging');
      if (ctx && ctx.wake) ctx.wake();
    }
    /* a drag is not a click: the work stays closed */
    function onClick(event) {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }
    function onEnter() { cacheRect(); }
    function onDragStart(event) { if (drag) event.preventDefault(); }
    well.addEventListener('pointerenter', onEnter, { passive: true });
    well.addEventListener('pointerdown', onDown, { passive: true });
    well.addEventListener('pointermove', onMove, { passive: true });
    well.addEventListener('pointerup', onUp, { passive: true });
    well.addEventListener('pointercancel', onUp, { passive: true });
    well.addEventListener('lostpointercapture', onUp, { passive: true });
    well.addEventListener('click', onClick, true);
    well.addEventListener('dragstart', onDragStart);

    /* ---------- render ---------- */
    let sceneActive = false;
    let painted = '';
    let dragClass = null;
    /* While the keyboard stands on a work, the works beside it can be reached: they stay
       transparent and take no pointer until the page has come to their own point. */
    let keyed = false;
    function onKeyed() {
      const on = !!stage.querySelector('.sx-ba-final:focus-visible');
      if (on === keyed) return;
      keyed = on;
      painted = '';
      if (ctx && ctx.wake) ctx.wake();
    }
    stage.addEventListener('focusin', onKeyed);
    stage.addEventListener('focusout', onKeyed);
    function setCurrent(i) {
      if (i === current) return;
      if (current >= 0 && pairs[current]) pairs[current].el.classList.remove('is-current');
      if (pairs[i]) pairs[i].el.classList.add('is-current');
      current = i;
      if (countNode) countNode.data = pad2(i + 1);
      relabel();
    }
    /* at rest the last work stands in the well: its number and its name */
    function rest() {
      if (n && countNode) countNode.data = pad2(n);
      relabel();
    }
    function relabel() {
      const f = pairs[current < 0 ? n - 1 : current];
      const label = !f ? '' : f.work && works && typeof works.title === 'function' ? works.title(f.work, nameNode && nameNode.parentElement)
        : ((f.img && f.img.getAttribute('alt')) || '').split(' — ')[0];
      if (nameNode && label !== nameShown) {
        nameNode.data = label;
        nameShown = label;
      }
    }
    /* the line and the sketch side of pair f at reveal r (0 all sketch, 1 all finished) */
    function cut(f, r) {
      const x = (rtl ? r : 1 - r) * f.w;
      const side = rtl ? 'inset(0 0 0 ' + x.toFixed(2) + 'px)' : 'inset(0 ' + (f.w - x).toFixed(2) + 'px 0 0)';
      if (f.canvas) put(f.canvas, 'clipPath', r >= 1 ? 'inset(0 0 0 100%)' : r <= 0 ? 'none' : side);
      return x;
    }
    /* a label at a top corner of pair f: start corner (sketch) or end corner (final) */
    function placeTag(tag, f, start, width, alpha) {
      if (!tag) return;
      const left = (start !== rtl) ? f.x + TAG_GAP : f.x + f.w - TAG_GAP - width;
      put(tag, 'transform', 'translate3d(' + left.toFixed(2) + 'px,' + (f.y + TAG_GAP).toFixed(2) + 'px,0)');
      put(tag, 'opacity', alpha.toFixed(3));
    }

    function render(state) {
      const s = state || {};
      if (!live || !n) return false;
      if (!liveClass) {
        stage.classList.add('is-live');
        liveClass = true;
      }
      sceneActive = !!s.active;
      const fine = !!(ctx && ctx.fine);
      if (fine !== dragClass) {
        stage.classList.toggle('is-draggable', fine);
        dragClass = fine;
      }
      if (!fullAsked && (s.active || (Number(s.enter) || 0) > 0)) loadFull();
      if (!s.active && drag) onUp();
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      lastP = p;

      /* which work, how far it has faded in (c) and how far its line has gone (r) */
      const u = p * n;
      const k = Math.min(n - 1, Math.floor(u));
      const f01 = clamp(u - k, 0, 1);
      const c = k === 0 ? 1 : smooth01(f01 / XF);
      let r = smooth01((f01 - S0) / (S1 - S0));
      setCurrent(k);
      const f = pairs[k];

      /* the hand, then the glide back to the page */
      if (drag && drag.moved) {
        r = handR;
      } else if (held) {
        const away = Math.abs(p - held.p) / GLIDE;
        if (away >= 1) held = null;
        else r = held.r + (r - held.r) * smooth01(away);
      }

      const key = k + ' ' + c.toFixed(4) + ' ' + r.toFixed(4) + ' ' + (f && f.level) + ' ' + (f && f.w);
      if (key === painted) return false;
      painted = key;
      /* the pencil's shading is heard while the line passes, by the scroll or by the hand */
      if (r > 0 && r < 1) ctx.hold?.('shade', drag && drag.moved ? 0.7 : undefined);

      pairs.forEach((g, i) => {
        const o = i === k ? c : i === k - 1 ? 1 - c : 0;
        put(g.el, 'visibility', o > 0 || (keyed && Math.abs(i - k) === 1) ? 'visible' : 'hidden');
        put(g.el, 'opacity', o >= 1 ? '1' : o.toFixed(3));
        if (i < k) cut(g, 1);
        else if (i > k) cut(g, 0);
      });
      if (!f || !f.w) return false;
      const ready = !!f.level;
      const reveal = ready ? r : 1;
      const x = cut(f, reveal);

      /* the line: hidden at the edges and while the work fades in */
      const edge = smooth01(Math.min(x, f.w - x) / EDGE) * (ready ? 1 : 0) * smooth01((c - 0.5) / 0.5);
      put(rule, 'height', f.h.toFixed(2) + 'px');
      put(rule, 'transform', 'translate3d(' + (f.x + x).toFixed(2) + 'px,' + f.y.toFixed(2) + 'px,0)');
      put(rule, 'opacity', edge.toFixed(3));

      /* the labels: each shows while its side still covers its corner */
      const prev = pairs[k - 1];
      let sketchA = 0, finalA = 0;
      if (ready) {
        if (!rtl) {
          sketchA = clamp((x - (TAG_GAP + tagSW + 8)) / 24, 0, 1);
          finalA = clamp(((f.w - TAG_GAP - tagFW - 8) - x) / 24, 0, 1);
        } else {
          sketchA = clamp(((f.w - TAG_GAP - tagSW - 8) - x) / 24, 0, 1);
          finalA = clamp((x - (TAG_GAP + tagFW + 8)) / 24, 0, 1);
        }
      }
      placeTag(tagSketch, f, true, tagSW, sketchA * c);
      if (c < 1 && prev && prev.w) placeTag(tagFinal, prev, false, tagFW, 1 - c);
      else placeTag(tagFinal, f, false, tagFW, finalA * c);
      return false;
    }

    function reset() {
      if (drag) onUp();
      held = null;
      pairs.forEach((g) => {
        drop(g.el, 'visibility');
        drop(g.el, 'opacity');
        if (g.canvas) drop(g.canvas, 'clipPath');
        g.el.classList.remove('is-current');
      });
      [rule, tagSketch, tagFinal].forEach((el) => {
        drop(el, 'transform');
        drop(el, 'opacity');
        drop(el, 'height');
      });
      stage.classList.remove('is-live', 'is-draggable');
      liveClass = false;
      dragClass = null;
      current = -1;
      nameShown = '';
      painted = '';
      rest();
    }

    function focusProgress(el) {
      const i = pairs.findIndex((g) => g.el === el || g.el.contains(el));
      if (i < 0 || !n) return 1;
      return Math.min(1, (i + 0.92) / n);
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { nameShown = ''; relabel(); painted = ''; if (ctx.wake) ctx.wake(); });
    }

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
        stage.removeEventListener('focusin', onKeyed);
        stage.removeEventListener('focusout', onKeyed);
        well.removeEventListener('pointerenter', onEnter);
        well.removeEventListener('pointerdown', onDown);
        well.removeEventListener('pointermove', onMove);
        well.removeEventListener('pointerup', onUp);
        well.removeEventListener('pointercancel', onUp);
        well.removeEventListener('lostpointercapture', onUp);
        well.removeEventListener('click', onClick, true);
        well.removeEventListener('dragstart', onDragStart);
        reset();
      }
    };
  });
})();
