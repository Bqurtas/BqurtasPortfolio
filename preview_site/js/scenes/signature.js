/* Scene: signature (V, the new sign-off card #signoff, last before the footer; home chunk)
   p .06 → .90  his name writes itself stroke by stroke, in the brand clip's own order and
                pace, from assets/film/logo-draw.bin (the opening's second writer, decoded once
                by film's loadDrawMap); scrolling back unwrites it, stroke by stroke;
                under it the year rail runs 2014 → 2026 with the same progress: the line fills,
                the year rides its head, and each milestone (2014, 2019, 2023, 2026) lights as
                the line reaches it. The four marks stand under their four labels, a third of
                the line apart (desktop: a row; phones: a column beside the labels), and the
                year runs 2014 → 2019 → 2023 → 2026 over those thirds, so it reads each
                milestone's year as it lights.
   p .90 → 1    the name rests whole.
   Ink on paper: --ink on the card's paper, so both turn over with the theme.
   The painter is this card's own: film's namePainter only goes forward, this one repaints
   just the pixels whose ink changed, in either direction, from the same time-sorted arrays.
   Rest state (no renderer, no film, or the map not loaded yet): the written name as a still
   (assets/signature/written-by-hand-still.webp, an exact crop of the map) masked in --ink,
   a full rail at 2026, every milestone lit. */
(function sceneSignature() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('signature')) return;

  /* the still is the map's 900 × 200 frame cropped to its ink: x 41, y 26, 831 × 150 */
  const CROP_X = 41;
  const CROP_Y = 26;
  const CROP_W = 831;
  const CROP_H = 150;
  const Q = 1023;              // the map's time steps (10 bits over the 3 s write)
  const SOFT = 0.012;          // the wet front, as film's namePainter has it
  const WRITE_FROM = 0.06;     // the card settles a beat before the pen starts
  const WRITE_TO = 0.9;        // and the name rests whole for the last tenth
  const YEAR_FROM = 2014;
  const YEAR_TO = 2026;
  /* 2014, 2019, 2023, 2026: one under each of the four labels (signature.css), a third apart */
  const YEARS = [2014, 2019, 2023, 2026];
  const MILESTONES = [0, 1 / 3, 2 / 3, 1];
  /* the year at u (0..1 of the line): straight between two milestones */
  const yearAt = (u) => {
    const last = MILESTONES.length - 1;
    let i = 0;
    while (i < last - 1 && u >= MILESTONES[i + 1]) i += 1;
    const t = (u - MILESTONES[i]) / (MILESTONES[i + 1] - MILESTONES[i]);
    const y = YEARS[i] + Math.floor(Math.max(0, t) * (YEARS[i + 1] - YEARS[i]) + 1e-6);
    return Math.min(YEAR_TO, Math.max(YEAR_FROM, y));
  };

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /* A painter over the map's time-sorted ink (idx: pixel, tq: time, al: alpha). The buffer
     holds the written state for one moment w (0..1 of the write); moving to another moment
     touches only the pixels whose time lies between the two (plus the soft front), forward
     or back, and reports the box that changed. */
  function scrubPainter(data) {
    const { W, H, n, idx, tq, al } = data;
    const image = new ImageData(W, H);
    const o = image.data;
    for (let k = 0; k < n; k++) {
      const m = idx[k] << 2;
      o[m] = 255;
      o[m + 1] = 255;
      o[m + 2] = 255;
    }
    const first = (t) => {
      const q = t * Q;
      let lo = 0;
      let hi = n;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (tq[mid] < q) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    let shown = 0;               // the empty buffer is the moment before the first stroke
    return {
      image,
      start: n ? tq[0] / Q : 0,
      end: n ? tq[n - 1] / Q : 1,
      set(w) {
        if (w === shown) return null;
        const lo = first(Math.min(w, shown) - SOFT);
        const hi = first(Math.max(w, shown));
        shown = w;
        let x0 = W;
        let y0 = H;
        let x1 = -1;
        let y1 = -1;
        for (let k = lo; k < hi; k++) {
          const dt = w - tq[k] / Q;
          const a = dt <= 0 ? 0 : dt >= SOFT ? 1 : dt / SOFT;
          const i = idx[k];
          o[(i << 2) + 3] = al[k] * a;
          const x = i % W;
          const y = (i / W) | 0;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
        return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      },
    };
  }

  S.define('signature', function signature(sheet, ctx) {
    const doc = document;
    const root = doc.documentElement;
    const paperEl = ctx.paper || sheet;
    const sign = paperEl.querySelector('.sg-sign');
    const canvas = sign ? sign.querySelector('.sg-ink') : null;
    const g = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    const rail = paperEl.querySelector('.sg-rail');
    const nowEl = rail ? rail.querySelector('.sg-now') : null;
    const ticks = rail ? Array.prototype.slice.call(rail.querySelectorAll('.sg-tick')) : [];
    const steps = Array.prototype.slice.call(paperEl.querySelectorAll('.sg-step'));

    /* the year riding the rail: one text node, written only when the year changes */
    let nowText = null;
    if (nowEl) {
      nowText = nowEl.firstChild && nowEl.firstChild.nodeType === 3 ? nowEl.firstChild : null;
      if (!nowText) {
        nowEl.textContent = String(YEAR_TO);
        nowText = nowEl.firstChild;
      }
    }
    let railU = '';
    let year = -1;
    const ahead = MILESTONES.map(() => null);
    const setRail = (u) => {
      const value = u.toFixed(4);
      if (rail && value !== railU) {
        railU = value;
        rail.style.setProperty('--sg-u', value);
      }
      const y = yearAt(u);
      if (y !== year) {
        year = y;
        if (nowText) nowText.data = String(y);
      }
      for (let i = 0; i < MILESTONES.length; i++) {
        const later = u < MILESTONES[i] - 1e-6;
        if (later === ahead[i]) continue;
        ahead[i] = later;
        if (ticks[i]) ticks[i].classList.toggle('is-ahead', later);
        if (steps[i]) steps[i].classList.toggle('is-ahead', later);
      }
    };

    /* the written name */
    let painter = null;
    let off = null;
    let oc = null;
    let cw = 0;
    let ch = 0;
    let ink = '';
    let composed = '';
    let live = false;
    let written = -1;

    const readInk = () => {
      if (!canvas) return;
      const value = getComputedStyle(canvas).color;
      if (value && value !== ink) {
        ink = value;
        composed = '';
      }
    };

    const url = sign ? sign.getAttribute('data-sg-draw') : '';
    const film = ctx.film;
    if (g && url && film && typeof film.loadDrawMap === 'function') {
      Promise.resolve(film.loadDrawMap(url)).then((data) => {
        if (!data || !(data.n > 0) || !(data.W >= CROP_X + CROP_W) || !(data.H >= CROP_Y + CROP_H)) return;
        const buffer = doc.createElement('canvas');
        buffer.width = data.W;
        buffer.height = data.H;
        const bc = buffer.getContext('2d');
        if (!bc) return;
        painter = scrubPainter(data);
        off = buffer;
        oc = bc;
        written = -1;
        composed = '';
        ctx.wake();
      }, () => { /* the still stays: the name is shown whole */ });
    }

    let watch = null;
    if (typeof MutationObserver === 'function') {
      watch = new MutationObserver(() => {
        readInk();
        ctx.wake();
      });
      watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }

    const clearInk = () => {
      if (!g) return;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, canvas.width, canvas.height);
    };

    return {
      measure(geom) {
        readInk();
        if (!canvas) return;
        const r = canvas.getBoundingClientRect();
        const dpr = geom && geom.dpr > 0 ? geom.dpr : 1;
        const w = Math.min(2048, Math.round(r.width * dpr));
        const h = Math.min(512, Math.round(r.height * dpr));
        if (w > 1 && h > 1 && (w !== cw || h !== ch)) {
          cw = w;
          ch = h;
          canvas.width = w;
          canvas.height = h;
          composed = '';
        }
      },

      render(state) {
        const u = clamp01((state.ps - WRITE_FROM) / (WRITE_TO - WRITE_FROM));
        setRail(u);
        if (!painter || !g || cw < 2) return false;
        const from = painter.start - 0.002;
        const to = painter.end + SOFT + 0.002;
        const w = from + (to - from) * u;
        if (w !== written) {
          written = w;
          const box = painter.set(w);
          if (box) {
            oc.putImageData(painter.image, 0, 0, box.x, box.y, box.w, box.h);
            composed = '';
          }
        }
        const key = `${cw}x${ch} ${ink}`;
        if (composed === key) return false;
        composed = key;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, cw, ch);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(off, CROP_X, CROP_Y, CROP_W, CROP_H, 0, 0, cw, ch);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = ink || '#141414';
        g.fillRect(0, 0, cw, ch);
        g.globalCompositeOperation = 'source-over';
        if (!live) {
          live = true;
          sign.classList.add('is-live');
        }
        return false;
      },

      reset() {
        clearInk();
        composed = '';
        if (live) {
          live = false;
          sign.classList.remove('is-live');
        }
        if (rail) rail.style.removeProperty('--sg-u');
        railU = '';
        year = -1;
        if (nowText) nowText.data = String(YEAR_TO);
        for (let i = 0; i < MILESTONES.length; i++) {
          ahead[i] = null;
          if (ticks[i]) ticks[i].classList.remove('is-ahead');
          if (steps[i]) steps[i].classList.remove('is-ahead');
        }
      },

      destroy() {
        if (watch) watch.disconnect();
      },
    };
  });
})();
