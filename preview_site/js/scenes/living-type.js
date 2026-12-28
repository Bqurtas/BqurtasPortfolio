/* Scene: living-type (common chunk). Example A for any heading or quote.
   A card with data-scene="living-type" names its text with data-living-target
   (a selector inside the card; default ".sx-title, h2"). p sends one wave of weight
   across the text (light ahead of it, heavy at its crest, regular behind it); on a
   desktop pointer the letters near the pointer gain weight on a spring that settles.
   Latin text is set letter by letter; Sorani and Arabic keep each word whole, so
   their letters stay joined. A visually hidden copy carries the words for screen
   readers. Rest: the text as written, at its own weight. */
(function sceneLivingType() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('living-type')) return;

  const JOINED = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const K = 140, C = 17;

  /* Weight range a unit can travel, from its own face (the site's files:
     Fraunces 300-700, italic 400-600; Noto Kufi Arabic 400-700; Manrope 300-700). */
  const rangeOf = (style, joined) => {
    const fam = style.fontFamily.toLowerCase();
    const rest = parseFloat(style.fontWeight) || 400;
    if (joined || fam.indexOf('kufi') > -1) return { lo: 400, hi: 700, rest: clamp(rest, 400, 700) };
    if (fam.indexOf('fraunces') > -1) {
      return style.fontStyle === 'italic'
        ? { lo: 400, hi: 600, rest: clamp(rest, 400, 600) }
        : { lo: 300, hi: 700, rest: clamp(rest, 300, 700) };
    }
    if (fam.indexOf('manrope') > -1) return { lo: 300, hi: 700, rest: clamp(rest, 300, 700) };
    return { lo: rest, hi: rest, rest };
  };

  S.define('living-type', function livingType(sheet, ctx) {
    const selector = sheet.getAttribute('data-living-target') || '.sx-title, h2';
    const host = ctx.paper || sheet;
    let targets = [];
    let last = null, lastV = -1, springs = false, relockFrame = 0, tPrev = 0;
    let ptr = null, needBox = true;

    /* Undo a split, keeping whatever text the element holds now (a change of
       language may have rewritten part of it). */
    const unsplit = (el) => {
      const wrap = el.querySelector(':scope > .sx-lt');
      const sr = el.querySelector(':scope > .sx-sr');
      if (wrap) {
        wrap.querySelectorAll('br.sx-br').forEach((br) => br.remove());
        wrap.querySelectorAll('.sx-w').forEach((w) => w.replaceWith(document.createTextNode(w.textContent)));
        while (wrap.firstChild) el.insertBefore(wrap.firstChild, wrap);
        wrap.remove();
        el.normalize();
      }
      if (sr) sr.remove();
      el.classList.remove('sx-set', 'sx-measuring');
      el.style.removeProperty('--sx-lt-w');
    };

    const splitText = (node, units) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const parts = child.data.split(/([^\S\u00a0]+)/);   // a fixed space holds its two words together
          if (parts.length === 1 && !parts[0]) return;
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span');
            w.className = 'sx-w';
            if (JOINED.test(part)) {
              w.classList.add('sx-u');
              w.textContent = part;
              units.push({ el: w, word: w, joined: true });
            } else {
              Array.from(part).forEach((ch) => {
                const u = document.createElement('span');
                u.className = 'sx-u';
                u.textContent = ch;
                w.appendChild(u);
                units.push({ el: u, word: w, joined: false });
              });
            }
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR' && !child.classList.contains('sx-sr')) {
          splitText(child, units);
        }
      });
    };

    const split = (el) => {
      unsplit(el);
      const text = el.textContent.replace(/\s+/g, ' ').trim();
      if (!text) return null;
      // Its own changes never refit the deck (the deck's observer passes over .paper-decor).
      el.classList.add('paper-decor');
      const sr = document.createElement('span');
      sr.className = 'sx-sr';
      sr.textContent = text;
      const wrap = document.createElement('span');
      wrap.className = 'sx-lt';
      wrap.setAttribute('aria-hidden', 'true');
      while (el.firstChild) wrap.appendChild(el.firstChild);
      el.append(sr, wrap);
      const units = [];
      splitText(wrap, units);
      units.forEach((u, i) => Object.assign(u, { i, x: 0, y: 0, w: -1, s: 0, v: 0, lo: 400, hi: 400, rest: 400 }));
      return { el, wrap, units, words: [...wrap.querySelectorAll('.sx-w')], box: null, scale: 1, reach: 120, locked: false };
    };

    const scan = () => {
      targets.forEach((t) => unsplit(t.el));
      targets = [...sheet.querySelectorAll(selector)].map(split).filter(Boolean);
      lastV = -1;
    };

    /* Lock the resting line breaks (a heavier letter widens its line instead of
       re-wrapping the text) and the element's width, then read every unit's centre.
       The resting setting is read with the locked breaks hidden (.sx-measuring), and
       the breaks are rewritten only when they really move, so measuring again never
       changes the text's children and the deck has nothing to refit. */
    const lockOne = (t) => {
      const el = t.el;
      el.classList.add('sx-measuring');
      el.classList.remove('sx-set');
      el.style.removeProperty('--sx-lt-w');
      t.units.forEach((u) => { u.el.style.fontVariationSettings = ''; u.w = -1; });
      const cs = getComputedStyle(el);
      const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
        + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
      const width = cs.boxSizing === 'border-box' ? el.offsetWidth : Math.max(0, el.offsetWidth - pad);
      const lineH = t.words[0] ? t.words[0].offsetHeight : 20;
      const starts = [];
      let lastTop = -Infinity;
      t.words.forEach((w, k) => {
        const top = w.offsetTop;
        if (k && top > lastTop + lineH * 0.5) starts.push(w);
        if (k === 0 || top > lastTop + lineH * 0.5) lastTop = top;
      });
      const ranges = new Map();
      t.words.forEach((w) => {
        const unit = w.classList.contains('sx-u') ? w : w.firstElementChild;
        if (unit) ranges.set(w, rangeOf(getComputedStyle(unit), w.classList.contains('sx-u')));
      });
      const breaks = [...t.wrap.querySelectorAll('br.sx-br')];
      const same = breaks.length === starts.length && breaks.every((br, i) => br.nextElementSibling === starts[i]);
      if (!same) {
        breaks.forEach((br) => br.remove());
        starts.forEach((w) => {
          const br = document.createElement('br');
          br.className = 'sx-br';
          w.parentNode.insertBefore(br, w);
        });
      }
      // the locked width is a custom property: the card's CSS applies it only while the
      // deck is not fitting the paper, so the paper's scale comes from the text at rest
      el.style.setProperty('--sx-lt-w', width + 'px');
      el.classList.remove('sx-measuring');
      el.classList.add('sx-set');
      const r0 = el.getBoundingClientRect();
      t.scale = r0.width / (el.offsetWidth || r0.width || 1) || 1;
      t.box = r0;
      t.reach = (parseFloat(cs.fontSize) || 40) * 3;
      t.units.forEach((u) => {
        const r = u.el.getBoundingClientRect();
        u.x = (r.left + r.width / 2 - r0.left) / t.scale;
        u.y = (r.top + r.height / 2 - r0.top) / t.scale;
        const range = ranges.get(u.word) || { lo: 400, hi: 400, rest: 400 };
        u.lo = range.lo; u.hi = range.hi; u.rest = range.rest;
      });
      t.locked = true;
    };
    const lock = () => {
      targets = targets.filter((t) => t.el.isConnected && t.wrap.isConnected);
      targets.forEach(lockOne);
      needBox = true;
      lastV = -1;
    };
    const relock = () => {
      if (relockFrame) return;
      relockFrame = requestAnimationFrame(() => {
        relockFrame = 0;
        if (!sheet.isConnected) return;
        lock();
        if (last) paint(last, true);
        ctx.wake();
      });
    };

    const fine = () => { try { return Boolean(ctx.fine); } catch (e) { return false; } };
    const readBoxes = () => {
      targets.forEach((t) => {
        t.box = t.el.getBoundingClientRect();
        t.scale = t.box.width / (t.el.offsetWidth || t.box.width || 1) || 1;
      });
      needBox = false;
    };
    const onEnter = (e) => {
      if (e.pointerType !== 'mouse' || !fine()) return;
      readBoxes();
      ptr = { x: e.clientX, y: e.clientY };
      ctx.wake();
    };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fine()) return;
      if (needBox) readBoxes();
      ptr = { x: e.clientX, y: e.clientY };
      ctx.wake();
    };
    const onLeave = () => { if (ptr) { ptr = null; ctx.wake(); } };
    host.addEventListener('pointerenter', onEnter, { passive: true });
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave, { passive: true });
    host.addEventListener('pointercancel', onLeave, { passive: true });
    const offLanguage = typeof ctx.onLanguage === 'function'
      ? ctx.onLanguage(() => { scan(); relock(); })
      : null;
    const fonts = document.fonts;
    const onFonts = () => { if (targets.length) relock(); };
    if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', onFonts);

    const paint = (s, force) => {
      if (!targets.length) return false;
      const now = typeof s.now === 'number' ? s.now : performance.now();
      const dt = clamp((now - (tPrev || now)) / 1000, 0, 0.05);
      tPrev = now;
      const v = clamp(typeof s.ps === 'number' ? s.ps : s.p || 0, 0, 1);
      const usePtr = Boolean(ptr && s.active);
      if (!force && !usePtr && !springs && Math.abs(v - lastV) < 1e-5) return false;
      const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps;
      let moving = false;
      targets.forEach((t) => {
        const n = t.units.length;
        const half = clamp(n * 0.12, 4, 14);
        const crest = -half + v * (n - 1 + 2 * half);
        const px = usePtr && t.box ? (ptr.x - t.box.left) / t.scale : 0;
        const py = usePtr && t.box ? (ptr.y - t.box.top) / t.scale : 0;
        for (let i = 0; i < n; i += 1) {
          const u = t.units[i];
          if (u.hi === u.lo) continue;
          const d = (i - crest) / half;
          const ahead = Math.max(u.lo, u.rest - 100);
          let ww;
          if (d >= 1) ww = ahead;
          else if (d <= -1) ww = u.rest;
          else {
            const base = u.rest + (ahead - u.rest) * smooth((d + 1) / 2);
            const bump = (1 - d * d) * (1 - d * d);
            ww = base + (u.hi - base) * bump;
          }
          let target = 0;
          if (usePtr && t.locked) {
            const dist = Math.hypot(px - u.x, py - u.y);
            if (dist < t.reach) target = Math.pow(1 - dist / t.reach, 1.6);
          }
          if (target !== u.s || u.v !== 0) {
            for (let k = 0; k < steps; k += 1) {
              u.v += (K * (target - u.s) - C * u.v) * h;
              u.s += u.v * h;
            }
            if (Math.abs(target - u.s) < 0.0015 && Math.abs(u.v) < 0.01) { u.s = target; u.v = 0; }
            else moving = true;
          }
          const w = Math.round(ww + (u.hi - ww) * clamp(u.s, 0, 1));
          if (w !== u.w) {
            u.w = w;
            u.el.style.fontVariationSettings = w === u.rest ? '' : '"wght" ' + w;
          }
        }
      });
      springs = moving;
      lastV = v;
      return moving;
    };

    scan();

    return {
      measure() {
        if (!targets.length || targets.some((t) => !t.wrap.isConnected || !t.el.contains(t.wrap))) scan();
        lock();
        if (last) paint(last, true);
      },
      render(s) {
        if (!s) return false;
        if (s.active && last && !last.active) needBox = true;
        last = s;
        return paint(s, false);
      },
      reset() {
        ptr = null; springs = false; last = null; lastV = -1;
        targets.forEach((t) => t.units.forEach((u) => { u.el.style.fontVariationSettings = ''; u.w = -1; u.s = 0; u.v = 0; }));
      },
      destroy() {
        if (relockFrame) cancelAnimationFrame(relockFrame);
        host.removeEventListener('pointerenter', onEnter);
        host.removeEventListener('pointermove', onMove);
        host.removeEventListener('pointerleave', onLeave);
        host.removeEventListener('pointercancel', onLeave);
        if (typeof offLanguage === 'function') offLanguage();
        if (fonts && fonts.removeEventListener) fonts.removeEventListener('loadingdone', onFonts);
        targets.forEach((t) => unsplit(t.el));
        targets = [];
      },
    };
  });
})();
