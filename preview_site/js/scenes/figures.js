/* Scene: figures (catalogue L at full card) — home card 10, #figures.
   One board in hairlines, as the catalogue drew it: 1,000+ designs beside 25+ clients in the
   top row, 20+ logos, 100+ books and 2014 (established) under them, every number on rolling
   drums. The drums are the shared odometer of the common chunk (js/scenes/odometer.js), one
   instance per figure; the board's lines and words stand still, as in the catalogue.
   The scroll sets each figure off in turn and drives it; the drums run like a governed motor:
   - Their pace is counted in faces of the fastest wheel, so no wheel ever passes more than
     PEAK faces a second (under half a face a frame at 60 Hz, the catalogue's own pace): the
     figures read as rolling numbers at any scroll speed, never as a flicker.
   - Once a figure has set off it never slows down by itself before it lands: a pause in the
     scroll continues the roll at the speed it had, and a soft brake lands it exactly. A scroll
     faster than the drums pushes them up to PEAK; a slow one never holds them back.
   - Going back, a figure still on its way turns back with the scroll (as far as the scroll
     goes, no further); a landed figure stays landed until the scroll leaves its stretch of p
     backwards, and only then rolls home to zero, timed like a landing.
   On a fine pointer a landed figure rolls again under the mouse (the catalogue's hover): down
   to zero, a breath, and up to its number, at the same pace.
   Rest state (no renderer, p = 1, reset()): the final numbers. Links (designs → /design, logos
   and books → their shelf) are plain markup; the router and window.__bqWorks keep their
   language prefix. */
(function sceneFigures() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('figures')) return;

  /* The stretch of p each figure is set off over, in the board's order: they overlap, so one
     is still turning while the next sets off; the last stretch ends at p = .58, so every drum
     has landed by p ~ .85 at a brisk wheel and the finished board rests whole through the
     card's end, its hold and the next card's rise (2026-12-01: at .74 the last drums were
     still turning, half digits, under the rising Clients card). */
  const WINDOWS = [[0.02, 0.3], [0.09, 0.37], [0.16, 0.44], [0.23, 0.51], [0.3, 0.58]];

  /* The governor, in faces of a figure's fastest wheel. */
  /* quick enough that every figure has landed before the next card covers the board at a
     normal pace (at 28 faces a second the wheels were still spinning, digits cut in half) */
  const PEAK = 44;      // faces a second at most (0.73 a frame at 60 Hz)
  const CREEP = 24;     // the least a figure on its way turns (forward) until it brakes to land
  const ACCEL = 140;    // faces a second², speeding up or turning round
  const BRAKE = 70;     // faces a second², the soft stop on a number (or on zero)
  const CATCH = 6;      // a second: how hard a figure catches up with a scroll ahead of it
  const PAUSE = 0.12;   // seconds at zero in a hover roll (the catalogue's breath)
  const FLOOR = 10;     // faces counted for a whole run of progress at least, so the start, the
                        // landing swing and the "+" never flash past where the wheels are slow
  const STEPS = 400;    // the faces table's resolution

  /* the odometer's own wheel timing (js/scenes/odometer.js, wheelAt): each wheel turns over
     its own stretch of the roll, later and longer the further right it sits, its figure plus
     one to three full turns, then swings just past its figure and back */
  const TURN = 0.86;
  const SWING = 0.2;

  /* As in the catalogue, a wheel opens to the widest figure while it spins and closes to
     its own figure as it lands, so a wide face never runs into its neighbour. Advance
     widths of Fraunces 300 figures in em (the site's own font file, large optical size);
     the wheel's own figure (its strut) takes over exactly once the number has landed. */
  const ADV = [0.5665, 0.335, 0.503, 0.467, 0.514, 0.49, 0.523, 0.434, 0.4955, 0.5255];
  const WIDE = 0.5665;

  /* each language's thousands separator (Fraunces has no narrow space: a no-break space) */
  const SEP = { en: ',', ku: ',', ar: ',', fr: '\u00a0', sv: '\u00a0', tr: '.', kmr: '.' };

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const local = (p, a, b) => (p - a) / (b - a);
  const group = (n, sep) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

  function wheelAt(u, wheel) {
    const t = clamp01((u - wheel.start) / (wheel.end - wheel.start));
    if (t <= 0) return 0;
    if (t < TURN) return wheel.travel * smooth(t / TURN);
    const q = (t - TURN) / (1 - TURN);
    return wheel.travel + SWING * Math.sin(Math.PI * q) * (1 - q);
  }

  /* the wheels the odometer built inside a number, with the stretch of the roll each turns
     over and how far */
  function wheelsOf(num) {
    const digits = String(Math.max(0, parseInt(num.getAttribute('data-odo-to'), 10) || 0)).split('').map(Number);
    const els = Array.prototype.slice.call(num.querySelectorAll('.sx-odo-wheel'));
    if (els.length !== digits.length) return [];
    const n = els.length;
    return els.map((el, k) => ({
      el,
      adv: ADV[digits[k]],
      start: n > 1 ? k * 0.05 : 0,
      end: n > 1 ? 0.6 + 0.4 * (k / (n - 1)) : 1,
      travel: digits[k] + 10 * Math.min(1, k),
      w: '',
    }));
  }

  /* A figure's faces table: faces[i] is how many faces its fastest wheel has passed by the
     progress i / STEPS (at every step the wheel that moves most counts). Moving along it at
     a speed in faces a second keeps every wheel of the figure at or under that speed. */
  function tableOf(wheels) {
    const faces = new Float64Array(STEPS + 1);
    let was = wheels.map(() => 0);
    for (let i = 1; i <= STEPS; i++) {
      const u = i / STEPS;
      const now = wheels.map((wheel) => wheelAt(u, wheel));
      let most = FLOOR / STEPS;
      now.forEach((at, k) => { most = Math.max(most, Math.abs(at - was[k])); });
      faces[i] = faces[i - 1] + most;
      was = now;
    }
    return faces;
  }
  function facesAt(table, u) {
    if (!(u > 0)) return 0;
    if (u >= 1) return table[STEPS];
    const x = u * STEPS;
    const i = Math.floor(x);
    return table[i] + (table[i + 1] - table[i]) * (x - i);
  }
  function progressAt(table, f) {
    if (!(f > 0)) return 0;
    if (f >= table[STEPS]) return 1;
    let lo = 0;
    let hi = STEPS;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (table[mid] <= f) lo = mid;
      else hi = mid;
    }
    const span = table[hi] - table[lo];
    return (lo + (span > 0 ? (f - table[lo]) / span : 0)) / STEPS;
  }
  /* faces per unit of progress around u */
  function slopeAt(table, u) {
    const i = Math.min(STEPS - 1, Math.max(0, Math.floor(u * STEPS)));
    return (table[i + 1] - table[i]) * STEPS;
  }

  function openWheels(wheels, u) {
    wheels.forEach((wheel) => {
      let open = 0;
      if (u < 1) {
        const t = clamp01((u - wheel.start) / (wheel.end - wheel.start));
        open = t < TURN ? 1 : 1 - smooth((t - TURN) / (1 - TURN));
      }
      /* the strut carries the number's tracking (-.01em, figures.css .fg-num), so the open
         width does too: without it each wheel hopped 1-2 px as it closed on its figure */
      const width = open > 0.0005 && wheel.adv < WIDE ? (wheel.adv - 0.01 + (WIDE - wheel.adv) * open).toFixed(4) + 'em' : '';
      if (width === wheel.w) return;
      if (width) wheel.el.style.setProperty('width', width);
      else wheel.el.style.removeProperty('width');
      wheel.w = width;
    });
  }

  /* One step of a figure's drums toward `to` (faces): the speed eases toward `want` (signed,
     faces a second) at most ACCEL a second², never past PEAK, and never faster toward `to`
     than lets it stop there softly (BRAKE). It stops exactly on `to`. */
  function drive(fig, to, want, dt) {
    const gap = to - fig.f;
    if (gap === 0 && fig.v === 0) return;
    const room = Math.sqrt(2 * BRAKE * Math.abs(gap));
    let goal = gap > 0 ? Math.min(want, room) : gap < 0 ? Math.max(want, -room) : 0;
    goal = Math.max(-PEAK, Math.min(PEAK, goal));
    const step = ACCEL * dt;
    fig.v += Math.max(-step, Math.min(step, goal - fig.v));
    const f = fig.f + fig.v * dt;
    if ((gap >= 0 && f >= to) || (gap <= 0 && f <= to)) {
      fig.f = to;
      fig.v = 0;
    } else {
      fig.f = f;
    }
  }

  S.define('figures', function figures(sheet, ctx) {
    const root = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]') || sheet;
    const board = root.querySelector('.fg-board');
    if (!board) return { render() { return false; } };

    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const odometer = S.get('odometer');

    const figs = Array.prototype.map.call(board.querySelectorAll('.fg-item'), (li, i) => {
      const num = li.querySelector('[data-odo-to]');
      let odo = null;
      if (typeof odometer === 'function' && num) {
        /* each figure's drums run over the whole of their own roll: the renderer hands them
           the figure's progress as p */
        try { odo = odometer(sheet, ctx, { root: li, selector: '[data-odo-to]', window: [0, 1] }) || null; } catch (error) { odo = null; }
      }
      const wheels = odo ? wheelsOf(num) : [];
      const table = wheels.length ? tableOf(wheels) : null;
      return {
        li,
        num,
        odo,
        wheels,
        table,
        end: table ? table[STEPS] : 1,   // faces from zero to the number
        cell: li.querySelector('.fg-cell'),
        win: WINDOWS[Math.min(i, WINDOWS.length - 1)],
        year: !!num && num.getAttribute('data-odo-sep') === '',
        f: -1,         // where the drums stand, in faces (-1: not rendered yet)
        v: 0,          // their speed, faces a second (signed)
        hover: 0,      // the hover roll: 0 none, 1 asked for, 2 down, 3 at zero, 4 up
        held: 0,       // when the hover reached zero (ms)
        u: NaN,
      };
    });

    /* discipline links through the works helper (the same URL the router writes) */
    if (works && typeof works.tabHref === 'function') {
      board.querySelectorAll('a[data-route="portfolio"][data-route-tab]').forEach((a) => {
        const href = works.tabHref(a.getAttribute('data-route-tab'));
        if (href && a.getAttribute('href') !== href) a.setAttribute('href', href);
      });
    }

    /* Without the drums (the common chunk missing) the board keeps its resting look. */
    const staged = figs.length > 0 && figs.every((fig) => fig.odo && fig.table);

    /* the thousands separator of the language, on the drums and in the number read aloud
       (a year has none) */
    function localize(lang) {
      const sep = Object.prototype.hasOwnProperty.call(SEP, lang) ? SEP[lang] : ',';
      figs.forEach((fig) => {
        if (!fig.odo || !fig.num || fig.year) return;
        fig.num.querySelectorAll('.sx-odo-sep').forEach((el) => {
          const text = el.firstChild;
          if (text && text.nodeType === 3 && text.data !== sep) text.data = sep;
        });
        const to = parseInt(fig.num.getAttribute('data-odo-to'), 10);
        const reader = fig.num.querySelector('.sx-odo-sr');
        const text = reader && reader.firstChild;
        if (to >= 1000 && text && text.nodeType === 3) {
          const said = group(to, sep);
          if (text.data !== said) text.data = said;
        }
      });
    }
    const lang = () => (ctx && typeof ctx.lang === 'function' ? ctx.lang() : document.documentElement.getAttribute('data-lang')) || 'en';
    localize(lang());
    const unlisten = ctx && typeof ctx.onLanguage === 'function' ? ctx.onLanguage((next) => localize(next || lang())) : null;

    /* the catalogue's hover: a landed figure rolls again (fine pointer only; the work is
       done in render) */
    function onEnter(event) {
      if (!ctx || !ctx.fine || (event.pointerType && event.pointerType !== 'mouse')) return;
      /* a scroll slides the board under a still pointer: that is not a hover (the gallery's
         covers ignore it the same way), or 1,000+ rolled down to zero by itself mid-scroll */
      if (document.documentElement.classList.contains('bq-scrolling')) return;
      const fig = figs.find((f) => f.cell === event.currentTarget);
      if (!fig || fig.hover !== 0 || fig.f < 0 || fig.f !== fig.end) return;
      fig.hover = 1;
      if (typeof ctx.wake === 'function') ctx.wake();
    }
    if (staged) figs.forEach((fig) => { if (fig.cell) fig.cell.addEventListener('pointerenter', onEnter, { passive: true }); });

    /* where a figure's drums go this frame: u is the scroll's progress through its stretch
       of p, rate how fast that progress moves (a second) */
    function advance(fig, u, rate, dt, now) {
      if (fig.f < 0) {
        /* the first frame: the state it rests in, no roll */
        fig.f = u > 0 ? fig.end : 0;
        fig.v = 0;
        fig.hover = 0;
        return;
      }
      if (u <= 0) {
        /* the scroll left its stretch backwards: home to zero, timed like a landing */
        fig.hover = 0;
        drive(fig, 0, -PEAK, dt);
        return;
      }
      if (fig.hover !== 0) {
        if (fig.hover === 1) fig.hover = 2;
        if (fig.hover === 2) {
          drive(fig, 0, -PEAK, dt);
          if (fig.f === 0) { fig.hover = 3; fig.held = now; }
        } else if (fig.hover === 3) {
          if (now - fig.held >= PAUSE * 1000) fig.hover = 4;
        } else {
          drive(fig, fig.end, PEAK, dt);
          if (fig.f === fig.end) fig.hover = 0;
        }
        return;
      }
      if (fig.f >= fig.end) return;   // landed: it stays landed while the scroll is inside
      const at = progressAt(fig.table, fig.f);
      const scroll = facesAt(fig.table, u);
      const pace = u < 1 ? rate * slopeAt(fig.table, at) : 0;
      if (pace < 0 && fig.f >= scroll) {
        /* on its way and the scroll goes back: back with it, as far as the scroll goes */
        drive(fig, scroll, pace, dt);
        return;
      }
      /* on its way: on to the number, pushed by a scroll that is ahead of it, never slower
         than it already turns (a pause continues the roll) and never slower than CREEP */
      const push = Math.max(0, pace) + CATCH * Math.max(0, scroll - fig.f);
      drive(fig, fig.end, Math.max(CREEP, fig.v, push), dt);
    }

    function paint(fig) {
      const u = Math.round(progressAt(fig.table, fig.f) * 1e4) / 1e4;
      if (u === fig.u) return;
      fig.u = u;
      fig.odo.render({ p: u, ps: u });
      openWheels(fig.wheels, u);
    }

    function reset() {
      figs.forEach((fig) => {
        fig.f = -1;
        fig.v = 0;
        fig.hover = 0;
        fig.u = NaN;
        openWheels(fig.wheels, 1);
        if (fig.odo && typeof fig.odo.reset === 'function') fig.odo.reset();
      });
    }

    return {
      measure(geom) {
        figs.forEach((fig) => { if (fig.odo && typeof fig.odo.measure === 'function') fig.odo.measure(geom); });
      },
      render(state) {
        if (!staged) return false;
        const s = state || {};
        const now = Number.isFinite(s.now) ? s.now : performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (Number(s.dt) || 16.7) / 1000));
        const p = clamp01(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0);
        const v = Number.isFinite(s.v) ? s.v : 0;
        /* the engine's last frame before the card is out of sight (fully covered, or gone
           below the window): every figure rests where the scroll has it, so the board never
           waits half turned and comes back still rolling */
        const hidden = s.active === false && (Number(s.exit) >= 0.999 || !(Number(s.enter) > 0));
        let busy = false;
        figs.forEach((fig) => {
          const u = local(p, fig.win[0], fig.win[1]);
          const was = fig.f;
          if (hidden && fig.f >= 0) {
            fig.f = u > 0 ? fig.end : 0;
            fig.v = 0;
            fig.hover = 0;
          } else {
            advance(fig, u, v / (fig.win[1] - fig.win[0]), dt, now);
          }
          paint(fig);
          /* the drums are heard turning, and each number as it locks */
          if (fig.v !== 0) ctx?.hold?.('counter', 0.3 + 0.7 * Math.abs(fig.v) / PEAK);
          else if (fig.f === fig.end && was >= 0 && was !== fig.end) ctx?.cue?.('lock', { gap: 0.09 });
          if (fig.v !== 0 || fig.hover !== 0 || fig.f !== (u > 0 ? fig.end : 0)) busy = true;
        });
        return busy;
      },
      reset,
      /* keyboard focus on a figure lands on the finished board */
      focusProgress() { return 1; },
      destroy() {
        reset();
        if (typeof unlisten === 'function') unlisten();
        figs.forEach((fig) => {
          if (fig.cell) fig.cell.removeEventListener('pointerenter', onEnter);
          if (fig.odo && typeof fig.odo.destroy === 'function') fig.odo.destroy();
        });
      },
    };
  });
})();
