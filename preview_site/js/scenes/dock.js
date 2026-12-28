/* =========================================================
   Dock — the living interface (catalogue D), as an additive
   layer on the real dock and menu. Not a card scene: it starts
   as soon as the common scene chunk loads.

   - Dock: a short ink pill glides under the dock control the
     pointer is on (or the one keyboard focus shows), settles on
     a spring and fades when the pointer leaves the dock.
   - Menu: in the open menu a small dot follows the room link
     the pointer is on, hanging in the margin before it.

   Two new absolutely positioned nodes; nothing existing moves
   or changes style. Desktop fine pointer only. Layout is read
   only in the first frame after the target changes (and after
   resize, route, language or a dock control appearing), never
   per frame; each mark runs one rAF that stops once settled.
   ========================================================= */
(function sceneDock() {
  'use strict';
  const doc = document;
  if (!doc.querySelector || doc.querySelector('.sx-dock-pill, .sx-menu-dot')) return;
  const rail = doc.querySelector('.rail');
  const menu = doc.getElementById('mobileMenu');
  const panel = menu && menu.querySelector('.mm-left');
  if (!rail && !panel) return;

  const gate = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024.02px)');
  const allowed = (event) => gate.matches && (!event || !event.pointerType || event.pointerType === 'mouse' || event.pointerType === 'pen');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const focusVisible = (el) => {
    try { return el.matches(':focus-visible'); } catch (error) { return false; }
  };

  /* One mark on a spring. Its position is its centre in its container's
     coordinates; the stretch follows its speed along one axis, so a fast
     glide reads as a soft drop of ink and a stop reads as the mark itself. */
  function glider(node, axis) {
    let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, a = 0, ta = 0;
    let frame = 0, last = 0, placed = false, aim = null;
    let paintedT = '', paintedO = '';
    const K = 520, C = 38;   // stiffness and damping: settles in about 0.2 s, a hair of overshoot

    function write() {
      const speed = axis === 'x' ? Math.abs(vx) : Math.abs(vy);
      const stretch = 1 + Math.min(speed / (axis === 'x' ? 1400 : 1600), axis === 'x' ? 0.9 : 0.8);
      const grow = 0.55 + 0.45 * a;
      const sx = (axis === 'x' ? stretch : 1) * grow;
      const sy = (axis === 'y' ? stretch : 1) * grow;
      const t = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
      if (t !== paintedT) { node.style.transform = t; paintedT = t; }
      const o = a < 0.004 ? '0' : a > 0.996 ? '1' : a.toFixed(3);
      if (o !== paintedO) { node.style.opacity = o; paintedO = o; }
    }

    function step(now) {
      frame = 0;
      if (aim) {
        /* Reads first: the target's place, measured once per change. */
        const measure = aim;
        aim = null;
        const spot = measure();
        if (spot) {
          tx = spot.x;
          ty = spot.y;
          if (!placed || a < 0.02) { x = tx; y = ty; vx = 0; vy = 0; placed = true; }
        } else {
          ta = 0;
        }
      }
      const dt = last ? clamp((now - last) / 1000, 1 / 240, 1 / 30) : 1 / 60;
      last = now;
      vx += (K * (tx - x) - C * vx) * dt;
      x += vx * dt;
      vy += (K * (ty - y) - C * vy) * dt;
      y += vy * dt;
      a += (ta - a) * (1 - Math.exp(-dt * (ta > a ? 22 : 16)));
      const settled = Math.abs(tx - x) < 0.05 && Math.abs(ty - y) < 0.05
        && Math.abs(vx) < 1 && Math.abs(vy) < 1 && Math.abs(ta - a) < 0.004;
      if (settled) { x = tx; y = ty; vx = 0; vy = 0; a = ta; }
      write();
      if (settled) last = 0;
      else frame = requestAnimationFrame(step);
    }
    const kick = () => { if (!frame) frame = requestAnimationFrame(step); };

    return {
      /* measure() runs in the next frame and returns {x, y} or null (hide) */
      to(measure) { aim = measure; ta = 1; kick(); },
      hide() { aim = null; ta = 0; kick(); },
      /* at once, no fade: the page moved on (blur, hidden tab, menu closing) */
      drop() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0; last = 0; aim = null;
        a = 0; ta = 0; vx = 0; vy = 0; placed = false;
        write();
      }
    };
  }

  /* ---- the dock pill ------------------------------------------------ */
  if (rail) {
    const DOCK = '.rail-link, #railLatest, #railChat, .lang-hover, .social-hover, #themeToggle, #railMenu, #designCta';
    const pill = doc.createElement('span');
    pill.className = 'sx-dock-pill';
    pill.setAttribute('aria-hidden', 'true');
    rail.appendChild(pill);
    const mark = glider(pill, 'x');
    let current = null, inside = false;

    /* The language and share wrappers hold a flyout; the pill sits under their button. */
    const anchorOf = (el) => (el.matches('.lang-hover, .social-hover') ? el.querySelector('button') || el : el);
    const spotFor = (el) => () => {
      const target = anchorOf(el);
      if (!target.isConnected || !target.offsetWidth || !target.offsetHeight) return null;
      if (getComputedStyle(target).visibility === 'hidden') return null;
      /* The dock is scaled about its foot (viewport scale, scroll compaction):
         rect offsets divided by that scale are its own, unscaled pixels. */
      const box = rail.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      const scale = rail.offsetWidth ? box.width / rail.offsetWidth : 1;
      if (!(scale > 0)) return null;
      const height = rail.clientHeight;
      const bottom = (r.bottom - box.top) / scale - rail.clientTop;
      /* Two pixels clear of the control, two above the dock's edge; if a dock
         ever had no room below its controls, just under the glass instead. */
      const y = height - bottom >= 5 ? height - 3 : height + 4;
      return { x: (r.left + r.width / 2 - box.left) / scale - rail.clientLeft, y };
    };
    const aimAt = (el) => {
      current = el;
      mark.to(spotFor(el));
    };
    const release = () => { current = null; mark.hide(); };
    const drop = () => { current = null; inside = false; mark.drop(); };

    rail.addEventListener('pointerover', (event) => {
      if (!allowed(event)) return;
      inside = true;
      const el = event.target && event.target.closest ? event.target.closest(DOCK) : null;
      /* Between controls the pill stays where it is; it leaves with the pointer. */
      if (!el || !rail.contains(el) || el === current) return;
      aimAt(el);
    }, { passive: true });
    rail.addEventListener('pointerleave', (event) => {
      inside = false;
      if (event.pointerType === 'touch') return;
      const focused = doc.activeElement;
      const keep = focused && rail.contains(focused) && focusVisible(focused) && focused.closest(DOCK);
      if (keep) aimAt(keep);
      else release();
    }, { passive: true });
    rail.addEventListener('focusin', (event) => {
      if (!gate.matches || inside) return;
      const el = event.target && event.target.closest ? event.target.closest(DOCK) : null;
      if (el && focusVisible(event.target)) aimAt(el);
    });
    rail.addEventListener('focusout', (event) => {
      if (inside || (event.relatedTarget && rail.contains(event.relatedTarget))) return;
      release();
    });

    /* The dock can reflow under a resting pointer: re-measure the current target. */
    const remeasure = () => { if (current) aimAt(current); };
    window.addEventListener('resize', remeasure, { passive: true });
    doc.addEventListener('bq:language', remeasure);
    doc.addEventListener('bq:route', remeasure);
    const cta = doc.getElementById('designCta');
    if (cta && typeof MutationObserver === 'function') {
      new MutationObserver(remeasure).observe(cta, { attributes: true, attributeFilter: ['class', 'hidden'] });
    }
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) drop(); });
    window.addEventListener('blur', drop);
    if (gate.addEventListener) gate.addEventListener('change', drop);
  }

  /* ---- the menu dot ------------------------------------------------- */
  if (panel) {
    const dot = doc.createElement('span');
    dot.className = 'sx-menu-dot';
    dot.setAttribute('aria-hidden', 'true');
    panel.appendChild(dot);
    const mark = glider(dot, 'y');
    const nav = menu.querySelector('.mm-nav') || panel;
    let current = null, inside = false;

    const open = () => menu.classList.contains('is-ready') && !menu.classList.contains('is-closing')
      && !(doc.body && doc.body.classList.contains('menu-closing'));
    const GAP = 16;   // the dot hangs this far before the link, in the panel's margin
    const spotFor = (link) => () => {
      if (!link.isConnected || !open()) return null;
      const box = panel.getBoundingClientRect();
      /* a large screen draws the panel larger: divided by that, distances are its own pixels */
      const k = panel.offsetWidth ? box.width / panel.offsetWidth : 1;
      if (!(k > 0)) return null;
      const r = link.getBoundingClientRect();
      if (!r.height) return null;
      const text = link.querySelector('.mm-link-text') || link;
      const t = text.getBoundingClientRect();
      const style = getComputedStyle(text);
      let line = parseFloat(style.lineHeight);
      if (!(line > 0)) line = (parseFloat(style.fontSize) || 16) * 1.2;
      const rtl = doc.documentElement.dir === 'rtl';
      line *= k;
      const x = clamp(rtl ? r.right + GAP * k : r.left - GAP * k, box.left + 6 * k, box.right - 6 * k);
      /* the middle of the name's first line */
      const y = t.top + Math.min(line, t.height || line) / 2;
      return {
        x: (x - box.left) / k - panel.clientLeft + panel.scrollLeft,
        y: (y - box.top) / k - panel.clientTop + panel.scrollTop
      };
    };
    const aimAt = (link) => {
      current = link;
      mark.to(spotFor(link));
    };
    const release = () => { current = null; mark.hide(); };
    const drop = () => { current = null; inside = false; mark.drop(); };

    menu.addEventListener('pointerover', (event) => {
      if (!allowed(event)) return;
      const link = event.target && event.target.closest ? event.target.closest('.mm-link') : null;
      if (!link || !nav.contains(link)) return;
      inside = true;
      if (link !== current) aimAt(link);
    }, { passive: true });
    nav.addEventListener('pointerleave', (event) => {
      inside = false;
      if (event.pointerType === 'touch') return;
      release();
    }, { passive: true });
    nav.addEventListener('focusin', (event) => {
      if (!gate.matches || inside) return;
      const link = event.target && event.target.closest ? event.target.closest('.mm-link') : null;
      if (link && focusVisible(link)) aimAt(link);
    });
    nav.addEventListener('focusout', (event) => {
      if (inside || (event.relatedTarget && nav.contains(event.relatedTarget))) return;
      release();
    });

    /* The menu closes on a link, the backdrop, Escape or its idle timer: the dot
       goes at once with the first class of the closing gesture. */
    if (typeof MutationObserver === 'function') {
      new MutationObserver(() => {
        if (!menu.classList.contains('is-open') || menu.classList.contains('is-closing')) drop();
      }).observe(menu, { attributes: true, attributeFilter: ['class'] });
    }
    doc.addEventListener('bq:menu-closed', drop);
    window.addEventListener('resize', () => { if (current) aimAt(current); }, { passive: true });
    doc.addEventListener('bq:language', () => { if (current) aimAt(current); });
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) drop(); });
    window.addEventListener('blur', drop);
    if (gate.addEventListener) gate.addEventListener('change', drop);
  }
})();
