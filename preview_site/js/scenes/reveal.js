/* =========================================================
   Reveal — the shared "items arrive in order with p" renderer
   for text cards (tools, education, honours, connect, documents,
   subscribe, …). The card says data-scene="reveal" and names its
   items with data-scene-items="<selector>" (default
   [data-scene-item]).

   Each item rises 18px into place and fades in over a sliding
   window, one after another. The card's first third arrives
   while it rises into place, the rest with the scroll inside
   it; everything is in by p = 0.86 and the card holds still to
   the end. Only vertical motion, so it reads the same in RTL.

   The CSS rest state is untouched (every item visible). Inline
   styles exist only for items still on their way, and only
   while the card is in its time: they go at p = 1, when the
   card leaves its window below, and in reset().
   ========================================================= */
(function sceneReveal() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('reveal')) return;

  const RISE = 18;        // px an item travels
  const END = 0.86;       // progress by which every item is in
  const LEAD = 0.55;      // share of the arrival that happens while the card rises (most of it rides the rise)
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);

  S.define('reveal', function reveal(sheet) {
    let items = [];
    let held = new Map();   // item -> 'opacity|translate' last written
    let window0 = 0.5, stagger = 0;

    function collect() {
      const selector = (sheet.dataset.sceneItems || '').trim() || '[data-scene-item]';
      let found = [];
      try { found = Array.from(sheet.querySelectorAll(selector)); } catch (error) { found = []; }
      /* An item nested in another item travels with its parent. */
      found = found.filter((el) => !found.some((other) => other !== el && other.contains(el)));
      held.forEach((_, el) => { if (!found.includes(el)) release(el); });
      items = found;
      const n = items.length;
      window0 = n > 1 ? Math.min(0.5, (3 * END) / (n + 2)) : 0.5;
      stagger = n > 1 ? (END - window0) / (n - 1) : 0;
    }

    function release(el) {
      if (!held.has(el)) return;
      held.delete(el);
      el.style.removeProperty('opacity');
      el.style.removeProperty('translate');
      el.style.removeProperty('transition');
    }
    function releaseAll() {
      held.forEach((_, el) => {
        el.style.removeProperty('opacity');
        el.style.removeProperty('translate');
        el.style.removeProperty('transition');
      });
      held = new Map();
    }
    function hold(el, t) {
      const e = outCubic(t);
      const opacity = e.toFixed(3);
      const shift = '0 ' + (RISE * (1 - e)).toFixed(2) + 'px';
      const key = opacity + '|' + shift;
      const before = held.get(el);
      if (before === key) return;
      /* Exact to the scroll: no transition of the item's own may smooth these. */
      if (before === undefined) el.style.setProperty('transition', 'none');
      el.style.setProperty('opacity', opacity);
      el.style.setProperty('translate', shift);
      held.set(el, key);
    }

    collect();

    return {
      measure() {
        collect();
      },
      render(state) {
        const p = state.p;
        /* Out of its window below, or past its time: the resting card. */
        if (p >= 1 || (!state.active && state.enter <= 0 && p <= 0)) {
          if (held.size) releaseAll();
          return false;
        }
        const q = clamp01(LEAD * clamp01(state.enter) + (1 - LEAD) * clamp01(state.ps));
        for (let i = 0; i < items.length; i += 1) {
          const t = clamp01((q - i * stagger) / window0);
          if (t >= 1) release(items[i]);
          else hold(items[i], t);
        }
        return false;
      },
      reset() {
        releaseAll();
      },
      /* Keyboard focus on an item lands where that item has fully arrived. */
      focusProgress(el) {
        const i = items.findIndex((item) => item === el || item.contains(el));
        if (i < 0) return 1;
        const q = Math.min(END, i * stagger + window0);
        return clamp01((q - LEAD) / (1 - LEAD));
      },
      destroy() {
        releaseAll();
        items = [];
      }
    };
  });
})();
