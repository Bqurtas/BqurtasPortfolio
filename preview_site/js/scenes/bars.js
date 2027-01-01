/* =========================================================
   Scene: bars — the Designer room's languages card (bio chunk).
   Each language's proficiency bar (the card's own .lang-bar,
   its level as written in the markup) lies on the hairline under
   its row and fills with ink in turn as the card is scrolled:
   the first third while the card rises into place, the rest with
   the scroll inside it; all are full by p = 0.86 and the card
   holds still to the end.
   The renderer writes one custom property per bar (--sx-fill,
   0..1) and nothing else; css/scenes/bars.css turns it into a
   scaleX from the row's start edge (mirrored in RTL).
   Resting state (CSS, no renderer, and p = 1): every bar full.
   ========================================================= */
(function sceneBars() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('bars')) return;

  const END = 0.86;    // progress by which every bar is full
  const LEAD = 0.5;    // share of the filling that happens while the card rises
  const SPAN = 0.34;   // the stretch of progress one bar takes to fill
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);

  /* each language has its own note, rising from row to row (js/sound.js) */
  const NOTES = [1, 1.125, 1.25, 1.5, 1.667, 2];

  S.define('bars', function bars(sheet, ctx) {
    let fills = [];

    const clear = (f) => {
      f.el.style.removeProperty('--sx-fill');
      f.v = '';
    };
    const collect = () => {
      const found = Array.from(sheet.querySelectorAll('.lang-bar > span'));
      fills.forEach((f) => { if (found.indexOf(f.el) < 0) clear(f); });
      fills = found.map((el) => fills.find((f) => f.el === el) || { el, v: '' });
    };
    const clearAll = () => fills.forEach(clear);

    collect();

    return {
      measure() {
        collect();
      },
      render(state) {
        if (!state) return false;
        const p = clamp01(Number(state.p) || 0);
        /* past its time, or out of its window below: the resting card */
        if (p >= 1 || (!state.active && (Number(state.enter) || 0) <= 0 && p <= 0)) {
          clearAll();
          return false;
        }
        const ps = clamp01(Number(Number.isFinite(state.ps) ? state.ps : p) || 0);
        const q = clamp01(LEAD * clamp01(Number(state.enter) || 0) + (1 - LEAD) * ps);
        const n = fills.length;
        const stagger = n > 1 ? (END - SPAN) / (n - 1) : 0;
        fills.forEach((f, i) => {
          const begun = q > i * stagger;
          if (begun !== f.begun) {
            f.begun = begun;
            if (begun) ctx?.cue?.('kalimba', { early: true, tuned: true, rate: NOTES[i % NOTES.length], gap: 0.04 });
          }
          const v = outCubic(clamp01((q - i * stagger) / SPAN));
          const value = v >= 0.9995 ? '' : v.toFixed(4);
          if (value === f.v) return;
          f.v = value;
          if (value === '') f.el.style.removeProperty('--sx-fill');
          else f.el.style.setProperty('--sx-fill', value);
        });
        return false;
      },
      reset() {
        clearAll();
      },
      destroy() {
        clearAll();
        fills = [];
      }
    };
  });
})();
