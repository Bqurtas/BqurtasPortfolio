/* Scene: odometer (L, shared; common chunk)
   Numbers that roll like the wheels of an old counter, one after another, with the
   card's scroll progress. Every [data-odo-to] inside the card takes part, in document
   order; each one rolls over its own stretch of the card's window of p and lands
   exactly on its figure, so p = 1 shows the final numbers.

   Card (as its own scene):  data-scene="odometer" data-scene-length="…"
     data-odo-window="a b"   the stretch of p the rolls share (default .08 .72)
     data-scene-items="…"    optional: the common "reveal" renderer also runs on the card
   Item:  <span data-odo-to="1000" data-odo-plus>1,000+</span>
     data-odo-to             the final whole number (required)
     data-odo-plus           a "+" that lands with the last wheel (a trailing "+" counts too)
     data-odo-sep            thousands separator; "" for none; default from 1,000 up: the one of
                             the page's language ("," or "." or a no-break space)
     data-odo-mode="text"    roll the digits as text (Text.data only) instead of drums
   The item's own text is its resting look and stays for screen readers. Put only the
   number in it (no data-i18n). Give it .sx-latin to keep Fraunces figures in ku/ar.

   Another renderer can drive its own numbers with it:
     const odo = S.get('odometer')(sheet, ctx, { root, selector, window: [a, b], mode });
     odo.render({ p }) …   (measure, reset and destroy as usual) */
(function sceneOdometer() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('odometer')) return;

  const DEFAULT_WINDOW = [0.08, 0.72];
  const FACE = Math.PI / 5;                    // ten figures round a drum, 36° apart
  const RADIUS = 0.5 / Math.tan(Math.PI / 10); // the drum's radius when every face is 1em tall
  const EYE = 4.6;                             // eye distance in em, for the drum's perspective
  const TURN = 0.86;                           // share of a wheel's run spent turning
  const SWING = 0.2;                           // how far past its figure a wheel swings as it lands

  /* each language's thousands separator (the same as the board's, figures.js) */
  const SEP = { en: ',', ku: ',', ar: ',', fr: '\u00a0', sv: '\u00a0', tr: '.', kmr: '.' };

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => t * t * (3 - 2 * t);

  function parseWindow(value, fallback) {
    const parts = String(value == null ? '' : value).trim().split(/[\s,]+/).map(Number);
    if (parts.length === 2 && parts.every(Number.isFinite)) {
      const a = clamp01(Math.min(parts[0], parts[1]));
      const b = clamp01(Math.max(parts[0], parts[1]));
      if (b - a >= 0.02) return [a, b];
    }
    return fallback.slice();
  }

  /* 7 -> "0,007" for a four-figure counter: the wheels that have not turned yet show 0 */
  function pad(value, digits, sep) {
    let s = String(Math.max(0, Math.floor(value)));
    while (s.length < digits) s = '0' + s;
    if (!sep) return s;
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += sep;
      out += s.charAt(i);
    }
    return out;
  }

  function make(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = 'paper-decor ' + cls;
    if (text != null) node.textContent = text;
    return node;
  }

  /* Where wheel k of n (0 = leftmost) stands at u: it starts a little later and turns a
     little longer the further right it sits, so the wheels land one after another from
     the left and the last one lands at u = 1, swinging just past its figure and back. */
  function wheelAt(u, k, n, travel) {
    const start = n > 1 ? k * 0.05 : 0;
    const end = n > 1 ? 0.6 + 0.4 * (k / (n - 1)) : 1;
    const t = clamp01((u - start) / (end - start));
    if (t <= 0) return 0;
    if (t < TURN) return travel * smooth(t / TURN);
    const s = (t - TURN) / (1 - TURN);
    return travel + SWING * Math.sin(Math.PI * s) * (1 - s);
  }

  /* One drum: each face sits on a ten-sided cylinder and is projected flat, so a figure
     shrinks and bends away as it rolls over the top (L). */
  function paintWheel(wheel, position) {
    const at = ((position % 10) + 10) % 10;
    for (let i = 0; i < 10; i++) {
      let a = i - at;
      if (a > 5) a -= 10;
      else if (a < -5) a += 10;
      const face = wheel.faces[i];
      const angle = a * FACE;
      const c = Math.cos(angle);
      if (c < 0.812) {   // the neighbours of a figure at rest (cos 36°) are not drawn: slices of them showed under it
        if (face.o !== '0') { face.el.style.opacity = '0'; face.o = '0'; }
        continue;
      }
      if (face.o !== '1') { face.el.style.opacity = '1'; face.o = '1'; }
      const s = EYE / (EYE + RADIUS * (1 - c));
      const y = RADIUS * Math.sin(angle) * s;
      const t = 'translate3d(0,' + y.toFixed(4) + 'em,0) scale(' + s.toFixed(4) + ',' + (s * c).toFixed(4) + ')';
      if (t !== face.t) { face.el.style.transform = t; face.t = t; }
    }
  }

  function prepare(el, mode) {
    const to = parseInt(el.getAttribute('data-odo-to'), 10);
    if (!(to >= 0)) return null;
    const resting = (el.textContent || '').trim();
    const plus = el.hasAttribute('data-odo-plus') || /\+$/.test(resting);
    const sepAttr = el.getAttribute('data-odo-sep');
    const sep = sepAttr !== null ? sepAttr : to >= 1000 ? ',' : '';
    const digits = String(to).split('').map(Number);
    const kind = (el.getAttribute('data-odo-mode') || mode) === 'text' ? 'text' : 'drum';
    const item = { el, to, digits, sep, plus, kind, own: sepAttr !== null, u: -1, from: 0, len: 1 };

    if (kind === 'text') {
      let node = null;
      for (let child = el.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3 && child.data.trim()) { node = child; break; }
      }
      if (!node) { node = document.createTextNode(''); el.appendChild(node); }
      item.node = node;
      item.resting = node.data;
      item.done = pad(to, digits.length, sep) + (plus ? '+' : '');
      return item;
    }

    const holder = make('span', 'sx-odo');
    holder.setAttribute('aria-hidden', 'true');
    holder.setAttribute('dir', 'ltr');
    item.wheels = [];
    digits.forEach((digit, k) => {
      if (k > 0 && sep && (digits.length - k) % 3 === 0) holder.appendChild(make('span', 'sx-odo-sep', sep));
      const wheel = make('span', 'sx-odo-wheel');
      wheel.appendChild(make('span', 'sx-odo-strut', String(digit)));
      const faces = [];
      for (let f = 0; f < 10; f++) {
        const face = make('span', 'sx-odo-face', String(f));
        wheel.appendChild(face);
        faces.push({ el: face, t: '', o: '' });
      }
      holder.appendChild(wheel);
      /* at most one extra turn: three whizzed past about 23 digits a wheel notch */
      item.wheels.push({ faces, k, travel: digit + 10 * Math.min(1, k), painted: NaN });
    });
    if (plus) {
      item.plusEl = make('span', 'sx-odo-plus', '+');
      item.po = '';
      holder.appendChild(item.plusEl);
    }
    /* the number as written stays for screen readers, out of sight */
    const reader = make('span', 'sx-odo-sr');
    while (el.firstChild) reader.appendChild(el.firstChild);
    el.appendChild(reader);
    el.appendChild(holder);
    el.classList.add('sx-odo-on');
    item.reader = reader;
    item.holder = holder;
    return item;
  }

  function paint(item, u) {
    if (item.kind === 'text') {
      const text = u >= 1 ? item.done : pad(item.to * smooth(u), item.digits.length, item.sep);
      if (item.node.data !== text) item.node.data = text;
      return;
    }
    const n = item.wheels.length;
    item.wheels.forEach((wheel) => {
      const position = u >= 1 ? wheel.travel : wheelAt(u, wheel.k, n, wheel.travel);
      if (position !== wheel.painted) { paintWheel(wheel, position); wheel.painted = position; }
    });
    if (item.plusEl) {
      const o = smooth(clamp01((u - 0.9) / 0.1)).toFixed(3);
      if (o !== item.po) { item.plusEl.style.opacity = o; item.po = o; }
    }
  }

  /* the page's language groups the thousands: on the drums, in the number read aloud and in the
     one that stays when the card leaves */
  function separate(item, sep) {
    if (item.own || item.to < 1000 || item.sep === sep) return;
    item.sep = sep;
    const said = pad(item.to, item.digits.length, sep);
    const like = (text) => said + (/\+\s*$/.test(text) ? '+' : '');
    if (item.kind === 'text') {
      item.done = said + (item.plus ? '+' : '');
      item.resting = like(item.resting);
      if (item.u >= 0) paint(item, item.u);
      return;
    }
    item.holder.querySelectorAll('.sx-odo-sep').forEach((el) => { el.textContent = sep; });
    for (let node = item.reader.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === 3 && node.data.trim()) { node.data = like(node.data); break; }
    }
  }

  function restore(item) {
    if (item.kind === 'text') {
      if (item.node.data !== item.resting) item.node.data = item.resting;
      return;
    }
    while (item.reader.firstChild) item.el.insertBefore(item.reader.firstChild, item.reader);
    item.reader.remove();
    item.holder.remove();
    item.el.classList.remove('sx-odo-on');
  }

  /* n items share the window: each rolls over a bit more than half of it, starting in turn */
  function schedule(items, win) {
    const n = items.length;
    const span = win[1] - win[0];
    const len = n > 1 ? span * 0.52 : span;
    const gap = n > 1 ? (span - len) / (n - 1) : 0;
    items.forEach((item, i) => { item.from = win[0] + gap * i; item.len = len; });
  }

  S.define('odometer', function odometer(sheet, ctx, opts) {
    const o = opts || {};
    const own = !o.root && !o.selector;
    const root = o.root || (ctx && ctx.paper) || sheet;
    const selector = o.selector || '[data-odo-to]';
    const mode = o.mode === 'text' ? 'text' : 'drum';
    const win = Array.isArray(o.window)
      ? parseWindow(o.window.join(' '), DEFAULT_WINDOW)
      : parseWindow(sheet.getAttribute('data-odo-window'), DEFAULT_WINDOW);

    const items = Array.prototype.map.call(root.querySelectorAll(selector), (el) => prepare(el, mode)).filter(Boolean);
    schedule(items, win);
    /* until the first frame the wheels already show the final numbers */
    items.forEach((item) => { paint(item, 1); item.u = 1; });

    const spoken = () => (ctx && typeof ctx.lang === 'function' ? ctx.lang() : document.documentElement.getAttribute('data-lang')) || 'en';
    const localize = (lang) => {
      const sep = Object.prototype.hasOwnProperty.call(SEP, lang) ? SEP[lang] : ',';
      items.forEach((item) => separate(item, sep));
    };
    localize(spoken());
    const unlisten = ctx && typeof ctx.onLanguage === 'function' ? ctx.onLanguage((next) => localize(next || spoken())) : null;

    /* as the card's own scene, "odometer + reveal" is one card */
    let reveal = null;
    if (own && sheet.hasAttribute('data-scene-items')) {
      const revealFactory = S.get('reveal');
      if (typeof revealFactory === 'function') {
        try { reveal = revealFactory(sheet, ctx) || null; } catch (error) { reveal = null; }
      }
    }
    const call = (method, arg) => (reveal && typeof reveal[method] === 'function' ? reveal[method](arg) : undefined);

    return {
      measure(geom) { call('measure', geom); },
      render(state) {
        const s = state || {};
        const p = clamp01(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0);
        items.forEach((item) => {
          const u = Math.round(clamp01((p - item.from) / item.len) * 1e4) / 1e4;
          if (u === item.u) return;
          item.u = u;
          paint(item, u);
        });
        return call('render', state) === true;
      },
      reset() {
        items.forEach((item) => { paint(item, 1); item.u = 1; });
        call('reset');
      },
      focusProgress(el) {
        const asked = Number(call('focusProgress', el));
        return Number.isFinite(asked) ? asked : 1;
      },
      destroy() {
        if (typeof unlisten === 'function') unlisten();
        items.forEach(restore);
        items.length = 0;
        call('destroy');
      },
    };
  });
})();
