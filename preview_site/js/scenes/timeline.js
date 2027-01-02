/* =========================================================
   Scene: timeline (example T) — the Designer room's experience
   card (bio chunk). A ruler of years runs under a fixed needle,
   2014 → 2026, with the scroll: the years swell as they near the
   needle (a lens), and one canvas draws the months, the practice
   since 2014, every role to scale and the four milestones
   (2014 practice, 2019 Protocol Media, 2021 Media Affairs, 2026
   the medal — the same marks as the home evidence rule). Posts
   held side by side (Media Affairs, Kosan Holding, Sun of Erbil)
   have a row each, one under the other: the first one's name
   stands under its bar, the others' at the end of theirs. The
   entry of that year in the list above comes to full ink and its
   rule fills; the others wait at a third of their ink. From
   p .88 the whole record comes back to full ink: the resting card.
   Markup (patch): .sx-tl[data-scene-stage] holding the years
   (.sx-tl-yr) and the role labels (.sx-tl-role); each role label
   and each li.tl-item carries data-tl-from and data-tl-to
   ('YYYY-MM' or 'now'). Never data-year: main.js and the server
   write the current year into every [data-year].
   Resting state (CSS, no renderer): a quiet ruler 2014 — 2026
   under the list (beside it in a wide window), every entry in
   full ink.
   ========================================================= */
(function sceneTimeline() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('timeline')) return;

  const FIRST = 2014;
  const MILES = [0, 5, 7, 12];   // years after 2014 that carry a milestone
  const RUN = 0.88;              // p at which the needle reaches the last year
  const DIM = 0.66;              // the share of ink an entry gives up while its year is elsewhere
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);

  /* 'YYYY-MM' (or 'YYYY') -> years after 2014 at the start, or the end, of that month */
  function yearsOf(value, end, now) {
    const s = String(value || '').trim().toLowerCase();
    if (s === 'now' || s === 'present') return now;
    const m = /^(\d{4})(?:-(\d{1,2}))?$/.exec(s);
    if (!m) return NaN;
    const month = m[2] ? clamp(parseInt(m[2], 10), 1, 12) : (end ? 12 : 1);
    return (parseInt(m[1], 10) - FIRST) + (month - (end ? 0 : 1)) / 12;
  }

  /* computed colours arrive as rgb(), rgba() or color(srgb r g b) */
  function channels(value) {
    const s = String(value || '');
    const nums = (s.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (/^color\(srgb/i.test(s) && nums.length >= 3) return nums.slice(0, 3).map((n) => Math.round(clamp(n, 0, 1) * 255));
    if (nums.length >= 3) return nums.slice(0, 3).map((n) => Math.round(clamp(n, 0, 255)));
    return [15, 15, 15];
  }

  S.define('timeline', function timeline(sheet, ctx) {
    const rail = ctx.stage || sheet.querySelector('.sx-tl');
    const row = rail ? rail.querySelector('.sx-tl-years') : null;
    const ruler = rail ? rail.querySelector('.sx-tl-ruler') : null;
    if (!rail || !row || !ruler) return null;

    const today = new Date();
    const NOW = clamp((today.getFullYear() - FIRST) + today.getMonth() / 12, 12, 60);
    const LAST = Math.max(12, Math.floor(NOW));   // the rail ends at 2026, or at this year

    /* the years: the markup's own, then any year the calendar has added since */
    const made = [];
    const spans = Array.from(row.querySelectorAll('.sx-tl-yr'));
    const years = [];
    for (let i = 0; i <= LAST; i += 1) {
      let el = spans[i];
      if (!el) {
        el = document.createElement('span');
        el.className = 'sx-tl-yr sx-latin paper-decor' + (MILES.indexOf(i) >= 0 ? ' is-mile' : '');
        el.textContent = String(FIRST + i);
        row.appendChild(el);
        made.push(el);
      }
      years.push({ el, i });
    }

    const roles = Array.from(ruler.querySelectorAll('.sx-tl-role')).map((el) => ({
      el,
      a: yearsOf(el.getAttribute('data-tl-from'), false, NOW),
      b: yearsOf(el.getAttribute('data-tl-to'), true, NOW),
      w: 0,
      h: 0,
      top: 0,
      x: 0,
      o: 1,
      row: 0
    })).filter((r) => Number.isFinite(r.a) && Number.isFinite(r.b) && r.b > r.a);
    /* a role that begins while another still runs stands on the first row that is free */
    roles.forEach((r, i) => {
      const taken = roles.slice(0, i).filter((q) => q.b > r.a && q.a < r.b).map((q) => q.row);
      while (taken.indexOf(r.row) >= 0) r.row += 1;
    });
    const lastRow = roles.reduce((n, r) => Math.max(n, r.row), 0);

    /* the entries of the list, each with an ink rule of its own over its hairline */
    const entries = Array.from(sheet.querySelectorAll('.tl-item')).map((li) => {
      const from = li.getAttribute('data-tl-from') || li.getAttribute('data-year');
      const a = yearsOf(from, false, NOW);
      const b = yearsOf(li.getAttribute('data-tl-to') || li.getAttribute('data-year-end') || from, true, NOW);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
      const mark = document.createElement('span');
      mark.className = 'sx-tl-mark paper-decor';
      mark.setAttribute('aria-hidden', 'true');
      li.appendChild(mark);
      made.push(mark);
      return { li, card: li.querySelector('.tl-card') || li, mark, a, b: Math.max(a, b) };
    }).filter(Boolean);

    const canvas = document.createElement('canvas');
    canvas.className = 'sx-tl-canvas paper-decor';
    canvas.setAttribute('aria-hidden', 'true');
    ruler.insertBefore(canvas, ruler.firstChild);
    made.push(canvas);
    const pen = canvas.getContext ? canvas.getContext('2d') : null;

    /* change-detected writes on our own actors and the entries' cards */
    const memo = new Map();
    const box = (el) => {
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      return m;
    };
    const put = (el, prop, value) => {
      const m = box(el);
      if (m[prop] === value) return;
      m[prop] = value;
      if (value === '') el.style.removeProperty(prop);
      else el.style.setProperty(prop, value);
    };
    const flag = (el, cls, on) => {
      const m = box(el);
      const v = on ? 1 : 0;
      if (m['.' + cls] === v) return;
      m['.' + cls] = v;
      el.classList.toggle(cls, on);
    };

    let geo = null;
    let live = false;
    let lastPos = NaN;

    function measure(g) {
      geo = null;
      memo.clear();
      lastPos = NaN;
      const W = rail.clientWidth;
      const H = ruler.clientHeight;
      if (!(W > 0 && H > 0)) return;
      const phone = Boolean(g && g.phone);
      const narrow = phone || Boolean(g && g.wide);   // beside the list the rail is a phone's width again
      // the card is drawn larger on a large window (its fit), and a phone has three pixels to one:
      // the hairlines need those pixels too
      const dpr = clamp((Number(window.devicePixelRatio) || Number(g && g.dpr) || 1) * (Number(g && g.fit) || 1), 1, 4);
      const k = phone ? 0.8 : 1;
      const rgb = channels(getComputedStyle(rail).color);
      geo = {
        W,
        H,
        dpr,
        k,
        S: clamp(W * (narrow ? 0.3 : 0.2), 96, 300),
        barY: phone ? 27 : 34,
        needle: Math.round(28 * k),
        /* the rows under the first are counted from the foot of the ruler */
        rowY: (r) => (r.row ? H - 9.5 - (lastRow - r.row) * 16 : geo.barY),
        /* a page read from the right: the button back to the top stands where the ruler begins */
        fromEnd: getComputedStyle(sheet).direction === 'rtl',
        ink: (a) => 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'
      };
      const cw = Math.round(W * dpr);
      const ch = Math.round(H * dpr);
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      /* a name's own width: at rest its box also holds the way to where its role begins */
      rail.classList.add('is-live');
      roles.forEach((r) => {
        r.w = r.el.offsetWidth || 0;
        r.h = r.el.offsetHeight || 0;
        r.top = r.el.offsetTop || 0;
      });
      rail.classList.toggle('is-live', live);
      /* the button back to the top stands over the ruler's end on a phone read from the left */
      geo.end = W - 6 - (phone && !geo.fromEnd ? 56 / (Number(g && g.fit) || 1) : 0);
      /* where the second row stands beside the first one's name, that name ends before it */
      const one = roles.find((r) => r.row === 0), two = roles.find((r) => r.row === 1);
      geo.wall = one && two && geo.rowY(two) + 1.5 - two.h / 2 < one.top + one.h - 4 ? two.a : NaN;
    }

    function drawRuler(pos) {
      if (!pen) return;
      const { W, H, dpr, S: step, k } = geo;
      const cx = W / 2;
      const base = 6;
      const X = (t) => cx + (t - pos) * step;
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      pen.clearRect(0, 0, W, H);
      /* the practice, from 2014 to now */
      const xa = Math.max(-2, X(0));
      const xb = Math.min(W + 2, X(NOW));
      if (xb > xa) {
        pen.fillStyle = geo.ink(0.22);
        pen.fillRect(xa, base, xb - xa, 1);
      }
      /* months, quarters and years, taller near the needle */
      const wd = Math.max(1, Math.round(dpr));
      const m0 = Math.max(0, Math.floor((pos - cx / step) * 12) - 1);
      const m1 = Math.min(Math.round(NOW * 12), Math.ceil((pos + cx / step) * 12) + 1);
      for (let m = m0; m <= m1; m += 1) {
        const t = m / 12;
        const mo = m % 12;
        const near = Math.exp(-Math.pow((t - pos) / 0.4, 2));
        pen.fillStyle = mo === 0 ? geo.ink(1) : geo.ink((0.22 + 0.5 * near).toFixed(3));
        const h = (mo === 0 ? 14 : mo % 3 === 0 ? 8 : 4) * k * (1 + 1.2 * near);
        pen.fillRect(Math.round(X(t) * dpr - wd / 2) / dpr, base, wd / dpr, h);
      }
      /* each role to scale; on the rows under the first a bar leaves room for its own name */
      roles.forEach((r) => {
        const ra = X(r.a);
        const rb = X(r.b);
        if (rb < -40 || ra > W + 40 || !(r.o > 0)) return;
        const y = geo.rowY(r);
        const cut = r.row && r.x - 6 < rb ? r.x - 6 : rb;
        pen.fillStyle = geo.ink(r.o);
        pen.fillRect(ra, y, cut - ra, 3);
        if (cut < rb && rb > r.x + r.w + 6) pen.fillRect(r.x + r.w + 6, y, rb - r.x - r.w - 6, 3);
      });
      pen.fillStyle = geo.ink(1);
      /* the milestones, a little larger as the needle reaches them */
      MILES.forEach((i) => {
        const x = X(i);
        if (x < -12 || x > W + 12) return;
        const near = Math.exp(-Math.pow((i - pos) / 0.35, 2));
        pen.beginPath();
        pen.arc(x, base + 0.5, (3.5 + 2.5 * near) * k, 0, Math.PI * 2);
        pen.fill();
      });
      /* the needle */
      pen.fillRect(Math.round(cx) - 1, 0, 2, geo.needle);
    }

    function place(pos) {
      const cx = geo.W / 2;
      years.forEach(({ el, i }) => {
        const d = i - pos;
        const x = cx + d * geo.S;
        if (x < -geo.S * 1.6 || x > geo.W + geo.S * 1.6) {
          put(el, 'visibility', 'hidden');
          return;
        }
        const g = Math.exp(-Math.pow(d / 0.42, 2));
        put(el, 'visibility', 'visible');
        put(el, 'transform', 'translate3d(' + x.toFixed(1) + 'px,0,0) translateX(-50%) scale(' + (0.24 + 0.76 * g).toFixed(4) + ')');
        /* the far years fade only once the deck is near this card (main.js .is-deck-near);
           before, the ruler rests at full ink */
        const near = !sheet.classList || sheet.classList.contains('is-deck-near');
        put(el, 'opacity', near ? (0.3 + 0.7 * Math.sqrt(g)).toFixed(3) : '1');
      });
      roles.forEach((r) => {
        const ra = cx + (r.a - pos) * geo.S;
        const rb = cx + (r.b - pos) * geo.S;
        const off = rb < -40 || ra > geo.W + 40;
        flag(r.el, 'is-on', pos >= r.a - 0.02 && pos <= r.b + 0.02);
        if (r.row) {
          /* on its bar's own row, after the bar's end, or on the bar while that end is off the
             rail; the two come in together, once the bar has a length to be seen */
          r.x = Math.min(rb + 8, geo.end - r.w);
          r.o = off ? 0 : clamp((r.x - ra - 4) / 24, 0, 1);
          put(r.el, 'opacity', r.o >= 1 ? '1' : r.o.toFixed(3));
          if (r.o > 0) put(r.el, 'transform', 'translate(' + r.x.toFixed(1) + 'px,' + (geo.rowY(r) + 1.5 - r.h / 2 - r.top).toFixed(1) + 'px)');
          return;
        }
        put(r.el, 'opacity', off ? '0' : '1');
        if (off) return;
        /* the name rides along its bar and stays readable while the bar's start (or its end)
           is off the rail */
        const wall = geo.fromEnd && r.b > geo.wall ? cx + (geo.wall - pos) * geo.S - 10 : geo.W;
        let tx = geo.fromEnd ? Math.min(rb, geo.W - 6, wall) - r.w : Math.max(ra, 6);
        if (geo.fromEnd ? tx < ra : tx + r.w > rb) tx = Math[geo.fromEnd ? 'min' : 'max'](ra, rb - r.w);
        put(r.el, 'transform', 'translateX(' + tx.toFixed(1) + 'px)');
      });
      drawRuler(pos);
    }

    function light(pos, dim) {
      entries.forEach((e) => {
        let lit = 1;
        if (pos < e.a || pos > e.b) {
          const d = pos < e.a ? e.a - pos : pos - e.b;
          lit = Math.exp(-Math.pow(d / 0.35, 2));
        }
        const o = 1 - DIM * dim * (1 - lit);
        put(e.card, 'opacity', o > 0.999 ? '' : o.toFixed(3));
        put(e.mark, 'transform', 'scaleX(' + (lit * dim).toFixed(3) + ')');
      });
    }

    function goLive(on) {
      if (live === on) return;
      live = on;
      rail.classList.toggle('is-live', on);
    }

    function reset() {
      goLive(false);
      memo.clear();
      lastPos = NaN;
      years.forEach(({ el }) => ['transform', 'opacity', 'visibility'].forEach((prop) => el.style.removeProperty(prop)));
      roles.forEach((r) => {
        r.el.style.removeProperty('transform');
        r.el.style.removeProperty('opacity');
        r.el.classList.remove('is-on');
      });
      entries.forEach((e) => {
        e.card.style.removeProperty('opacity');
        e.mark.style.removeProperty('transform');
      });
    }

    return {
      measure,
      render(state) {
        if (!geo || !state) return false;
        const p = clamp(Number(Number.isFinite(state.ps) ? state.ps : state.p) || 0, 0, 1);
        const pos = clamp(p / RUN, 0, 1) * LAST;
        /* the record comes back together at the end; while the card rises, nothing dims yet */
        const whole = smooth(clamp((p - RUN) / (1 - RUN), 0, 1));
        /* the card rises in full ink; the years dim only once it is pinned */
        const dim = (state.active ? clamp((Number(state.p) || 0) / 0.08, 0, 1) : 0) * (1 - whole);
        goLive(true);
        if (pos !== lastPos) {
          /* the watch ticks twice a year */
          if (Math.floor(pos * 2) !== Math.floor(lastPos * 2)) ctx.cue?.('watch', { gap: 0.07 });
          lastPos = pos;
          place(pos);
        }
        light(pos, dim);
        return false;
      },
      reset,
      /* keyboard focus inside an entry lands where the needle stands in that role */
      focusProgress(el) {
        for (let i = 0; i < entries.length; i += 1) {
          const e = entries[i];
          if (e.li === el || e.li.contains(el)) {
            const mid = (e.a + Math.min(e.b, LAST)) / 2;
            return clamp((mid / LAST) * RUN, 0, 1);
          }
        }
        return 1;
      },
      destroy() {
        reset();
        made.forEach((el) => { if (el.parentNode) el.parentNode.removeChild(el); });
      }
    };
  });
})();
