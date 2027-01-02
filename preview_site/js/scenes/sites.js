/* Scene: sites (the existing card #sites "The practice now makes websites, too."; home chunk)
   p steps through the three live sites, a third each. Inside the browser window the
   site's screenshot scrolls slowly from its top while its step lasts; at the hand-over the
   next site rises over it from the bottom of the window, the way the deck's own papers
   rise, and the phone follows a beat behind. Rows, notes, the window's address, the
   counter and the decorative screen link change with it, exactly as the stage walk
   selects them (main.js indexStages); the row's thin line now shows the scroll through
   that site instead of a timer (the 6 s walk holds while the card is pinned).
   Every row stays an ordinary link. Pointing at a row (or focusing it, or a first tap on
   touch) still selects it: the window glides to that site and back to the scroll's site
   when the pointer leaves.
   Resting state (CSS without the renderer): the first site at the top of its page, its
   row and note selected, as the markup has it. */
(function sceneSites() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('sites')) return;

  const RISE = 0.1;                 // the hand-over from one site to the next, in p
  const LAG = 0.025;                // the phone follows the window this much later
  const HOLD = 0.3;                 // each page rests at its top for this part of its own time
  const DIM = 0.4;                  // a row that is not the current site (film.css)
  const GLIDE_MS = 150;             // a pointed-at site eases in and back out
  /* The window shows 780 of each 900 px tall screenshot (css/scenes/sites.css), the phone
     780 of 844: the rest is the slow scroll. Percentages of the screenshot's own height. */
  const WIN = { below: (780 / 900) * 100, travel: (1 - 780 / 900) * 100 };
  const PHONE = { below: (780 / 844) * 100, travel: (1 - 780 / 844) * 100 };

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const pad2 = (n) => (n < 10 ? '0' : '') + n;

  S.define('sites', function sites(sheet, ctx) {
    const paper = ctx.paper || sheet;
    const stage = paper.querySelector('[data-sites]');
    const items = stage ? Array.prototype.slice.call(stage.querySelectorAll('.site-item[data-site]')) : [];
    const n = items.length;
    if (!stage || n < 2) return { render() { return false; } };

    const keys = items.map((item) => item.dataset.site);
    const byKey = (selector, key) => stage.querySelector(selector + '[data-site="' + key + '"]');
    const rows = items.map((item) => item.querySelector('.site-row'));
    const lines = items.map((item) => item.querySelector('.site-progress'));
    const notes = keys.map((key) => byKey('.site-note', key));
    const wins = keys.map((key) => byKey('.site-window .site-shot', key));
    const phones = keys.map((key) => byKey('.site-phone .site-shot', key));
    const screen = stage.querySelector('[data-sites-screen]');
    const hostLabel = stage.querySelector('[data-sites-host]');
    const counter = paper.querySelector('[data-sites-current]');
    const parts = Array.prototype.slice.call(stage.querySelectorAll('.site-note[data-site], .site-shot[data-site]'));

    /* time per site: n drifts and n - 1 hand-overs share p */
    const drift = (1 - (n - 1) * RISE) / n;
    const step = drift + RISE;
    const riseOf = (k, q) => (k <= 0 ? 1 : k >= n ? 0 : smooth(clamp01((q - (k * step - RISE)) / RISE)));
    const driftOf = (k, q) => clamp01((q - k * step) / drift);
    /* the page inside the screens rests at its top first (the first thing seen of a
       site is its head), then scrolls slowly for the rest of the site's time */
    const pageDriftOf = (k, q) => clamp01((q - k * step - HOLD * drift) / (drift * (1 - HOLD)));
    const indexOf = (q) => {
      let index = 0;
      for (let k = 1; k < n; k++) if (q >= k * step - RISE / 2) index = k;
      return index;
    };

    /* ---- what was written last (change-detected writes) ----------------- */
    const memo = new Map();
    const put = (el, prop, value) => {
      if (!el) return;
      let slot = memo.get(el);
      if (!slot) memo.set(el, (slot = {}));
      if (slot[prop] === value) return;
      slot[prop] = value;
      if (prop.charAt(0) === '-') el.style.setProperty(prop, value);
      else el.style[prop] = value;
    };
    const text = (el, value) => {
      if (!el) return;
      let node = el.firstChild;
      if (node && node.nodeType === 3 && !node.nextSibling) {
        if (node.data !== value) node.data = value;
      } else if (el.textContent !== value) {
        el.textContent = value;
      }
    };

    /* the stage walk's own selection, applied the same way (main.js indexStages) */
    let selected = -1;
    const select = (index) => {
      const active = items[index];
      /* the class is read too: the walk or a hover may have moved the selection itself */
      if (index === selected && active.classList.contains('is-active')) return;
      selected = index;
      ctx.cue?.('swipe', { gap: 0.1 });
      const key = keys[index];
      items.forEach((item) => item.classList.toggle('is-active', item === active));
      parts.forEach((part) => part.classList.toggle('is-active', part.dataset.site === key));
      const row = rows[index];
      if (screen && row && screen.getAttribute('href') !== row.getAttribute('href')) screen.setAttribute('href', row.getAttribute('href'));
      const host = active.querySelector('.site-host');
      text(hostLabel, host ? host.textContent : '');
      text(counter, pad2(index + 1));
    };

    /* ---- a site chosen by hand ------------------------------------------- */
    /* Pointing holds a site until the pointer leaves the index. Focus and a first tap
       hold it until the scroll reaches another site (keyboard focus scrolls there itself,
       so the hold ends where it began; a link opened in a new tab never freezes it). */
    let manual = -1;
    let held = false;       // focus or tap: released by the scroll, not by the pointer
    let heldStep = -1;
    let lastPs = 0;
    let q = 0;              // the site position actually shown (0..1, like p)
    let gliding = false;
    const choose = (index, hold) => {
      if (manual === index && held === hold) return;
      manual = index;
      held = hold;
      heldStep = indexOf(lastPs);
      gliding = true;
      ctx.wake();
    };
    const release = () => {
      if (manual < 0) return;
      manual = -1;
      held = false;
      gliding = true;
      ctx.wake();
    };
    const listeners = [];
    const on = (el, type, fn) => {
      if (!el) return;
      el.addEventListener(type, fn, { passive: true });
      listeners.push([el, type, fn]);
    };
    rows.forEach((row, index) => {
      /* only real movement over a row chooses it: when the page scrolls under a resting
         cursor the browser re-enters rows by itself, and that must not stop the walk */
      on(row, 'pointermove', (event) => {
        if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) choose(index, false);
      });
      /* keyboard focus holds the site; the focus a mouse click leaves behaves like pointing */
      on(row, 'focus', () => {
        let visible = true;
        try { visible = row.matches(':focus-visible'); } catch (error) { visible = true; }
        choose(index, visible);
      });
      /* indexStages turns a first tap on a row into a selection (it cancels the click);
         this listener runs after it and follows that choice */
      on(row, 'click', (event) => { if (event.defaultPrevented) choose(index, true); });
    });
    const index = stage.querySelector('.sites-index');
    on(index, 'pointerleave', (event) => { if (event.pointerType === 'mouse' && !held) release(); });

    const place = (shots, k, at, sizes) => {
      const shot = shots[k];
      if (!shot) return;
      const y = (1 - riseOf(k, at)) * sizes.below - pageDriftOf(k, at) * sizes.travel;
      put(shot, 'opacity', '1');
      put(shot, 'transform', 'translate3d(0, ' + y.toFixed(3) + '%, 0)');
    };

    const renderer = {
      render(state) {
        const s = state || {};
        const ps = clamp01(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0);
        const dt = Number.isFinite(s.dt) && s.dt > 0 ? Math.min(s.dt, 64) : 16.7;
        lastPs = ps;
        if (manual >= 0 && indexOf(ps) !== heldStep) {
          manual = -1;
          held = false;
          gliding = true;
        }

        /* the shown position follows the scroll, or glides to a chosen site and back */
        const target = manual >= 0 ? manual * step : ps;
        if (gliding && Math.abs(target - q) > step) q = target - Math.sign(target - q) * RISE;
        if (gliding) {
          q += (target - q) * (1 - Math.exp(-dt / GLIDE_MS));
          if (Math.abs(target - q) < 0.0008) {
            q = target;
            gliding = false;
          }
        } else {
          q = target;
        }

        select(manual >= 0 ? manual : indexOf(q));

        for (let k = 0; k < n; k++) {
          place(wins, k, q, WIN);
          place(phones, k, manual >= 0 ? q : Math.max(0, q - LAG), PHONE);
          /* a row is as present as its site is in the window; a chosen site at once */
          const weight = manual >= 0 ? (k === manual ? 1 : 0) : riseOf(k, q) * (1 - riseOf(k + 1, q));
          put(rows[k], '--sx-site-o', (DIM + (1 - DIM) * weight).toFixed(3));
          /* the notes hand over without overlapping: one leaves, then the next comes */
          const note = clamp01(weight * 2 - 1);
          put(notes[k], 'opacity', note.toFixed(3));
          put(notes[k], 'visibility', note > 0 ? 'visible' : 'hidden');
          /* the line under the current site's row: how far the scroll is through it */
          const line = manual < 0 && k === indexOf(q) ? driftOf(k, q) : 0;
          put(lines[k], 'transform', 'scaleX(' + line.toFixed(4) + ')');
        }

        return gliding;
      },

      /* a row's keyboard focus lands at the top of its own site */
      focusProgress(el) {
        const item = el && el.closest ? el.closest('.site-item[data-site]') : null;
        const k = item ? items.indexOf(item) : -1;
        return k < 0 ? 1 : clamp01(k * step + drift * 0.12);
      },

      reset() {
        memo.forEach((slot, el) => {
          Object.keys(slot).forEach((prop) => {
            if (prop.charAt(0) === '-') el.style.removeProperty(prop);
            else el.style[prop] = '';
          });
        });
        memo.clear();
        manual = -1;
        held = false;
        gliding = false;
      },

      destroy() {
        renderer.reset();
        listeners.forEach(([el, type, fn]) => el.removeEventListener(type, fn));
        listeners.length = 0;
      }
    };
    return renderer;
  });
})();
