/* Scene: tilt (common chunk). Example K for a grid of covers.
   A card with data-scene="tilt" names its items with data-tilt-items (a selector
   inside the card; default "[data-tilt-item]") and, optionally, the part of each item
   that tilts with data-tilt-face (a selector inside the item, for example the cover
   above a caption; default: the item itself). p deals the items in, one after another
   in document order (they rise, turn square and come to full ink); on a desktop pointer
   the item under it leans toward the pointer and lifts a little, with a soft white
   light crossing it (springs that settle). Items may arrive late (a grid filled from
   a fetch): they are found again at every measure. Rest: the grid as it is. */
(function sceneTilt() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('tilt')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const spring = () => ({ x: 0, v: 0, to: 0 });
  const step = (s, k, c, h) => { s.v += (k * (s.to - s.x) - c * s.v) * h; s.x += s.v * h; };
  const still = (s, e) => Math.abs(s.to - s.x) < e && Math.abs(s.v) < e * 6;
  const TILT = 8;          // degrees toward the pointer
  const LIFT = 0.025;      // and how much the item grows as it lifts
  const DEAL_END = 0.85;   // every item is in by this p
  const DEAL_SPAN = 0.35;  // the share of the deal one item's arrival takes

  S.define('tilt', function tilt(sheet, ctx) {
    const itemSel = sheet.getAttribute('data-tilt-items') || '[data-tilt-item]';
    const faceSel = sheet.getAttribute('data-tilt-face') || '';
    const host = ctx.stage || ctx.paper || sheet;
    const fine = () => { try { return Boolean(ctx.fine); } catch (e) { return false; } };
    const known = new WeakMap();
    let items = [], last = null, tPrev = 0;
    /* A grid that reads on the page track (data-scene-read: the Behance grid) deals each item
       from its own place, as it comes up from the paper's foot. Dealt by its order in the
       list over the whole reading, a phone's first covers stood half faded and tilted in the
       middle of the screen for 450-550 px of scroll (owner, 2026-12-01). */
    let readTops = null, readH = 0;
    let ptr = null, hov = null, hovRect = null, hovW = 0, hovH = 0;

    const record = (el) => {
      const old = known.get(el);
      if (old && old.face.isConnected && old.light.isConnected) return old;
      const face = (faceSel && el.querySelector(faceSel)) || el;
      el.classList.add('sx-tilt-item');
      face.classList.add('sx-tilt-face');
      let light = null;
      for (const child of face.children) if (child.classList.contains('sx-tilt-light')) light = child;
      if (!light) {
        light = document.createElement('i');
        light.className = 'sx-tilt-light paper-decor';
        light.setAttribute('aria-hidden', 'true');
        face.appendChild(light);
      }
      const r = { el, face, same: face === el, light, placed: false,
        rx: spring(), ry: spring(), lift: spring(), g: spring(), gx: 0, gy: 0, tgx: 0, tgy: 0,
        tf: '', ftf: '', op: '', z: '', lo: '', lt: '' };
      known.set(el, r);
      return r;
    };
    /* Find the items (again): reads first (the face's position), then writes. */
    const scan = () => {
      items = [...sheet.querySelectorAll(itemSel)].map(record);
      const statics = items.filter((r) => !r.placed).map((r) => getComputedStyle(r.face).position === 'static');
      items.filter((r) => !r.placed).forEach((r, i) => {
        if (statics[i]) r.face.classList.add('sx-tilt-pos');
        r.placed = true;
      });
    };

    const hoverOf = (target) => {
      const el = target && target.closest ? target.closest(itemSel) : null;
      return el && sheet.contains(el) ? known.get(el) || null : null;
    };
    const aim = (e) => {
      const r = hoverOf(e.target);
      if (r !== hov) {
        hov = r;
        if (r) {
          ctx.cue?.('flick', { gap: 0.12, gain: 0.7 });
          hovRect = r.face.getBoundingClientRect();
          const scale = hovRect.width / (r.face.offsetWidth || hovRect.width || 1) || 1;
          hovW = hovRect.width / scale;
          hovH = hovRect.height / scale;
        }
      }
      ptr = { x: e.clientX, y: e.clientY };
      ctx.wake();
    };
    const onMove = (e) => { if (e.pointerType !== 'mouse' || !fine()) return; aim(e); };
    const onLeave = () => { if (ptr || hov) { ptr = null; hov = null; ctx.wake(); } };
    host.addEventListener('pointerover', onMove, { passive: true });
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave, { passive: true });
    host.addEventListener('pointercancel', onLeave, { passive: true });

    let dealt = -1;           // cards on the table at the last frame
    const paint = (s) => {
      const n = items.length;
      if (!n) return false;
      const now = typeof s.now === 'number' ? s.now : performance.now();
      const dt = clamp((now - (tPrev || now)) / 1000, 0, 0.05);
      tPrev = now;
      const ps = clamp(typeof s.ps === 'number' ? s.ps : s.p || 0, 0, 1);
      const q = clamp(ps / DEAL_END, 0, 1);
      const readLen = readTops && readTops.length === n ? Number(sheet.__bqScene?.length) || 0 : 0;
      const readY = readLen > 0 ? ps * readLen : 0;
      const live = Boolean(ptr && hov && hovRect && s.active && fine());
      const steps = Math.max(1, Math.ceil(dt / 0.006)), h = dt / steps;
      const follow = 1 - Math.exp(-dt * 18);
      let busy = false;
      let onTable = 0;
      for (let i = 0; i < n; i += 1) {
        const r = items[i];
        // the deal
        const start = n > 1 ? (i / (n - 1)) * (1 - DEAL_SPAN) : 0;
        const t = readLen > 0
          ? clamp((readY + readH - readTops[i] - 0.1 * readH) / (0.3 * readH), 0, 1)
          : clamp((q - start) / DEAL_SPAN, 0, 1);
        if (t > 0) onTable += 1;
        const e = easeOut(t);
        const deal = t >= 1 ? '' : 'translate3d(0,' + ((1 - e) * 26).toFixed(1) + 'px,0) rotate(' + ((1 - e) * (i % 2 ? 1.6 : -1.6)).toFixed(2) + 'deg) scale(' + (0.95 + 0.05 * e).toFixed(4) + ')';
        const op = t >= 1 ? '' : smooth(clamp(t / 0.6, 0, 1)).toFixed(3);
        // the pointer
        const hot = live && r === hov;
        if (hot) {
          const nx = clamp(((ptr.x - hovRect.left) / (hovRect.width || 1)) * 2 - 1, -1, 1);
          const ny = clamp(((ptr.y - hovRect.top) / (hovRect.height || 1)) * 2 - 1, -1, 1);
          r.ry.to = nx * TILT; r.rx.to = -ny * TILT * 0.85; r.lift.to = 1; r.g.to = 1;
          r.tgx = nx * hovW / 2; r.tgy = ny * hovH / 2;
        } else {
          r.rx.to = 0; r.ry.to = 0; r.lift.to = 0; r.g.to = 0;
        }
        const moving = r.rx.x || r.ry.x || r.lift.x || r.g.x || r.rx.v || r.ry.v || r.lift.v || r.g.v || hot;
        if (moving) {
          for (let k = 0; k < steps; k += 1) {
            step(r.rx, hot ? 230 : 150, hot ? 26 : 17, h);
            step(r.ry, hot ? 230 : 150, hot ? 26 : 17, h);
            step(r.lift, 210, hot ? 26 : 19, h);
            step(r.g, 120, 22, h);
          }
          if (r.g.x < 0.04 && r.g.to > 0) { r.gx = r.tgx; r.gy = r.tgy; }
          r.gx += (r.tgx - r.gx) * follow;
          r.gy += (r.tgy - r.gy) * follow;
          if (still(r.rx, 0.01) && still(r.ry, 0.01) && still(r.lift, 0.004) && still(r.g, 0.003)
            && Math.abs(r.tgx - r.gx) + Math.abs(r.tgy - r.gy) < 0.5) {
            r.rx.x = r.rx.to; r.ry.x = r.ry.to; r.lift.x = r.lift.to; r.g.x = r.g.to;
            r.rx.v = r.ry.v = r.lift.v = r.g.v = 0;
          } else busy = true;
        }
        const lean = Math.abs(r.rx.x) + Math.abs(r.ry.x) > 0.01 || r.lift.x > 0.001;
        const tiltPart = lean ? 'perspective(900px) rotateX(' + r.rx.x.toFixed(2) + 'deg) rotateY(' + r.ry.x.toFixed(2) + 'deg) scale(' + (1 + r.lift.x * LIFT).toFixed(4) + ')' : '';
        const tf = r.same ? [deal, tiltPart].filter(Boolean).join(' ') : deal;
        if (tf !== r.tf) { r.tf = tf; r.el.style.transform = tf; }
        if (!r.same && tiltPart !== r.ftf) { r.ftf = tiltPart; r.face.style.transform = tiltPart; }
        if (op !== r.op) { r.op = op; r.el.style.opacity = op; }
        const z = r.lift.x > 0.05 ? '2' : '';
        if (z !== r.z) { r.z = z; r.el.style.zIndex = z; }
        const lo = r.g.x > 0.002 ? r.g.x.toFixed(3) : '';
        if (lo !== r.lo) { r.lo = lo; r.light.style.opacity = lo; }
        const lt = lo ? 'translate3d(' + r.gx.toFixed(1) + 'px,' + r.gy.toFixed(1) + 'px,0)' : '';
        if (lt !== r.lt) { r.lt = lt; r.light.style.transform = lt; }
      }
      /* a card is heard as it lands on the table */
      if (onTable > dealt && dealt >= 0) ctx.cue?.('flick', { gap: 0.1 });
      dealt = onTable;
      return busy;
    };

    return {
      measure() {
        scan();
        readTops = null;
        const paper = ctx.paper;
        if (paper && sheet.hasAttribute('data-scene-read') && items.length
          && paper.scrollHeight - paper.clientHeight > 2) {
          const top = paper.getBoundingClientRect().top;
          const scrolled = paper.scrollTop || 0;
          readH = paper.clientHeight || 1;
          readTops = items.map((r) => r.el.getBoundingClientRect().top - top + scrolled);
        }
        if (last) paint(last);
      },
      render(s) {
        if (!s) return false;
        if (!items.length) return false;
        if (!s.active && hov) { hov = null; ptr = null; }
        last = s;
        return paint(s);
      },
      reset() {
        ptr = null; hov = null; last = null; tPrev = 0;
        items.forEach((r) => {
          r.el.style.transform = ''; r.el.style.opacity = ''; r.el.style.zIndex = '';
          if (!r.same) r.face.style.transform = '';
          r.light.style.opacity = ''; r.light.style.transform = '';
          r.tf = ''; r.ftf = ''; r.op = ''; r.z = ''; r.lo = ''; r.lt = '';
          [r.rx, r.ry, r.lift, r.g].forEach((sp) => { sp.x = 0; sp.v = 0; sp.to = 0; });
        });
      },
      destroy() {
        host.removeEventListener('pointerover', onMove);
        host.removeEventListener('pointermove', onMove);
        host.removeEventListener('pointerleave', onLeave);
        host.removeEventListener('pointercancel', onLeave);
      },
    };
  });
})();
