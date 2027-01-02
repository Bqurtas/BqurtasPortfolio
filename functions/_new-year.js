/* The year in the footers, and the New Year greeting.

   The year. Every page prints the year of Hewlêr (UTC+3, the site's home): siteYear(). In the
   browser the script below keeps every [data-year] on the later of that year and the visitor's
   own, so the number turns over at the second of midnight on a page that is open, and never
   steps back.

   The greeting. From 1 January, 00:00 until the midnight that ends 3 January, by the visitor's
   own clock (the owner's wish, 30 December 2026: until twelve at night on the 3rd, and then it
   is over) a visitor is wished a happy new year in the page's language, on a sheet in the
   brand's cut: paper on the left, ink on the right, the year and the words crossing it and
   changing colour there, the border in a space between two words as on the covers. Fireworks
   open around it in every colour (the owner's wish, 2 January 2027: they alone), and paper, ink
   and white like the rest of the site, falls over the page. It plays once on a page: whole on
   the first page of a visit and on a page that is open at midnight, short on the pages after
   it. A click, a key or a scroll ends it; out of sight it waits; with reduced
   motion only the sheet appears. Where the site is heard (js/sound.js) a chime rises with the
   sheet, and every rocket and every burst is heard from its own side; in a page the browser still
   keeps silent, the press that wakes the sound brings a fresh volley instead of ending the show. "?newyear" plays it at once, to look at it before the day, and
   takes nothing from the day itself.

   The script is part of a page only in the week around the turn (newYearSeason): for the rest of
   the year no page carries a byte of it. Strict CSP: it is sent inline under the response's nonce
   and styles its few elements through CSSOM, with no style attribute and no stylesheet. */

export const ERBIL_OFFSET = 3 * 3600e3;   // Asia/Baghdad: UTC+3, no summer time

export const siteYear = (now = Date.now()) => new Date(now + ERBIL_OFFSET).getUTCFullYear();

/* From 28 December (a page left open over the turn) to the last hour on Earth in which
   3 January has not ended (UTC-12: 4 January, 12:00 UTC). */
export function newYearSeason(now = Date.now()) {
  const date = new Date(now), month = date.getUTCMonth(), day = date.getUTCDate();
  return (month === 11 && day >= 28) || (month === 0 && (day < 4 || (day === 4 && date.getUTCHours() < 12)));
}

export const NEW_YEAR_JS = String.raw`(() => {
  if (window.__bqNewYear) return;
  window.__bqNewYear = true;
  const d = document, root = d.documentElement, ERBIL = 108e5;
  const EAST = '٠١٢٣٤٥٦٧٨٩';
  const WORDS = { en: 'Happy New Year', ku: 'ساڵی نوێت لێ پیرۆز بێت', kmr: 'Sersala we pîroz be', ar: 'كل عام وأنتم بخير', fr: 'Bonne année', tr: 'Mutlu yıllar', sv: 'Gott nytt år' };
  const known = (key) => Object.prototype.hasOwnProperty.call(WORDS, key);
  const preview = /[?&]newyear(?:[=&]|$)/.test(location.search);
  const eastern = (text) => text.replace(/\d/g, (n) => EAST[n]);
  const yearAt = (t) => Math.max(new Date(t).getFullYear(), new Date(t + ERBIL).getUTCFullYear());
  const due = (t) => { const y = new Date(t).getFullYear(); return t >= new Date(y, 0, 1).getTime() && t < new Date(y, 0, 4).getTime(); };
  const turnAfter = (t) => Math.min(new Date(new Date(t).getFullYear() + 1, 0, 1).getTime(), Date.UTC(new Date(t + ERBIL).getUTCFullYear() + 1, 0, 1) - ERBIL);
  /* A page that was opened before the day began: nobody has been greeted on it yet. */
  const early = !due(Date.now());
  const paint = () => {
    const year = String(yearAt(Date.now()));
    d.querySelectorAll('[data-year]').forEach((el) => {
      const text = /[٠-٩]/.test(el.textContent) ? eastern(year) : year;
      if (el.textContent !== text) el.textContent = text;
    });
  };
  const speech = () => {
    const path = location.pathname.split('/')[1], named = root.getAttribute('data-lang');
    return path !== 'en' && known(path) ? path : known(named) ? named : 'en';
  };

  const show = () => {
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lang = speech(), rtl = lang === 'ku' || lang === 'ar';
    /* The year that is greeted: this one in its first half, the coming one before the turn (the preview). */
    const today = new Date(), number = String(today.getFullYear() + (today.getMonth() > 5 ? 1 : 0));
    /* Whole on a visitor's first page. Short on the pages after it: those this tab remembers, and those
       opened from another page of the site, in a new tab too. The preview leaves no mark. */
    let first = early || (d.referrer || '').indexOf(location.origin + '/') !== 0;
    if (due(today.getTime())) try { if (sessionStorage.getItem('bq_ny') === number) first = false; sessionStorage.setItem('bq_ny', number); } catch (e) {}
    const full = preview || first;
    const put = (el, o) => { for (const k in o) el.style.setProperty(k, o[k]); return el; };
    const make = (tag, o) => put(d.createElement(tag), o);
    const move = (el, frames, ms) => {
      if (el.animate) return el.animate(frames, { duration: ms, easing: 'cubic-bezier(.16,.84,.24,1)', fill: 'forwards' });
      put(el, { opacity: String(frames[frames.length - 1].opacity) });
      return null;
    };
    const cover = { position: 'fixed', top: '0', left: '0', width: '100%', height: '100%', 'pointer-events': 'none' };

    const wrap = make('div', Object.assign({ 'z-index': '2147483601', display: 'grid', 'place-items': 'center', padding: '20px', 'box-sizing': 'border-box' }, cover));
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    /* The hairline round the sheet changes colour with it: ink round the paper half, paper round the ink
       half. Whatever lies behind, each half has one clean edge: its line, or its own colour. */
    const INK = '#141414', PAPER = '#F4F3EF';
    /* The card takes the pointer: a touch on it ends the greeting and reaches nothing that lies under it. */
    const card = make('div', { isolation: 'isolate', 'box-sizing': 'border-box', 'max-width': '100%', padding: 'min(6.54vw,8.41vh,43px) min(8.5vw,70px) min(7.46vw,9.59vh,49px)', background: 'linear-gradient(90deg,' + PAPER + ' 50%,' + INK + ' 50%)', border: '1px solid ' + INK, 'border-image': 'linear-gradient(90deg,' + INK + ' 50%,' + PAPER + ' 50%) 1', 'text-align': 'center', opacity: '0', 'pointer-events': 'auto' });
    card.style.setProperty('cursor', 'default', 'important');
    const line = (parts, joint, o) => {
      const el = make('div', Object.assign({ position: 'relative', margin: '0', color: '#fff', 'mix-blend-mode': 'difference', 'white-space': 'nowrap', 'letter-spacing': '0' }, o));
      parts.forEach((text, i) => {
        if (i && joint) el.append(joint);
        const part = make('span', { display: 'inline-block' });
        part.textContent = text;
        el.append(part);
      });
      return el;
    };
    /* The cut never runs through a letter where a space can reach it: each line moves until the space
       nearest its middle (in the year, the seam between its two halves) stands on the border. */
    const seat = () => [...card.children].forEach((el) => {
      const parts = [...el.children].sort((a, b) => a.offsetLeft - b.offsetLeft), wide = el.offsetWidth, end = parts[parts.length - 1];
      let by = 0, far = 1 / 0;
      for (let i = 1; i < parts.length; i++) {
        const gap = wide / 2 - (parts[i - 1].offsetLeft + parts[i - 1].offsetWidth + parts[i].offsetLeft) / 2;
        if (Math.abs(gap) < far) { far = Math.abs(gap); by = gap; }
      }
      const room = Math.min(parts[0].offsetLeft, wide - end.offsetLeft - end.offsetWidth) + (card.offsetWidth - wide) / 4;
      put(el, { left: (far <= room ? by : 0) + 'px' });
    });
    wrap.append(card);
    d.body.append(wrap);
    const digits = rtl ? eastern(number) : number;
    card.append(
      line([digits.slice(0, 2), digits.slice(2)], '', { direction: 'ltr', 'font-size': 'min(24vw,34vh,176px)', 'font-weight': '700', 'line-height': rtl ? '.94' : '1.05' }),
      line(WORDS[lang].split(' '), ' ', { 'font-size': 'min(4.64vw,6.57vh,34px)', 'font-weight': '600', 'line-height': '1.7', 'margin-top': rtl ? '.55em' : '.25em' }));
    /* A first visit opens the privacy card too: the sheet stands in the room above it. */
    const note = d.getElementById('cookieCard'), box = note && !note.hidden && note.getBoundingClientRect();
    if (box && box.top > card.offsetHeight) put(wrap, { height: box.top + 'px' });
    /* No room above it on a phone held sideways: smaller, beside it. */
    else if (box && box.left > 150) { put(wrap, { width: box.left + 'px', padding: '0' }); put(card, { 'max-width': 'none', zoom: String(Math.min(1, (box.left - 24) / card.offsetWidth)) }); }
    seat();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(seat, () => {});
    move(card, calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(18px) scale(.94)' }, { opacity: 1, transform: 'none' }], calm ? 400 : 850);

    const began = Date.now();
    let closed = false, quiet = false, fading = false, sky = null, raf = 0, fit = null, left = full ? 6600 : 3800, since = began, hold = 0, woken = 0, volley = null;
    const sound = () => window.__bqSound;
    const heard = (name, o) => { if (!fading && sound() && sound().awake()) sound().cue(name, o); };
    if (sound()) sound().ready(['newyear', 'rocket', 'firework']);
    heard('newyear', { tuned: true, late: 900 });
    const listen = (on) => {
      ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((type) => {
        if (on) window.addEventListener(type, hush, { capture: true, passive: true });
        else window.removeEventListener(type, hush, true);
      });
      if (on) { d.addEventListener('visibilitychange', rest); window.addEventListener('resize', seat); }
      else { d.removeEventListener('visibilitychange', rest); window.removeEventListener('resize', seat); }
    };
    /* Out of sight the sheet waits, as the fireworks do: its time runs only while it can be seen. */
    const rest = () => {
      if (closed) return;
      clearTimeout(hold);
      if (d.hidden) left -= Date.now() - since;
      else { since = Date.now(); hold = setTimeout(close, Math.max(left, 1500)); }
    };
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(hold);
      const out = move(card, [{ opacity: 1 }, { opacity: 0 }], 500);
      const gone = () => { wrap.remove(); if (!sky) listen(false); };
      if (out) out.onfinish = gone; else gone();
    };
    const end = () => {
      cancelAnimationFrame(raf);
      if (fit) window.removeEventListener('resize', fit);
      if (sky) sky.forEach((layer) => layer.remove());
      sky = null;
      if (closed) listen(false);
    };
    const fade = () => {
      if (fading || !sky) return;
      fading = true;
      const out = sky.map((layer) => move(layer, [{ opacity: 1 }, { opacity: 0 }], 600))[0];
      if (out) out.onfinish = end; else end();
    };
    /* The first press in a page that is still silent lets it be heard. Unless it is on a control, the
       greeting goes on and is heard too; the next press ends it. */
    const wakes = (e) => e && e.type === 'pointerdown' && !woken && !closed && sound() && sound().asleep()
      && !(e.target && e.target.closest && e.target.closest('a,button,input,textarea,select,summary,[role="button"]'));
    const hush = (e) => {
      if (quiet || Date.now() - began < 900) return;
      if (wakes(e)) {
        woken = Date.now();
        sound().cue('newyear', { tuned: true, late: 1500 });
        left = Math.max(left - (woken - since), 4600);
        since = woken;
        clearTimeout(hold);
        hold = setTimeout(close, left);
        if (volley) volley();
        return;
      }
      /* a finger that trembles on that press is not a scroll */
      if (e && e.type === 'touchmove' && Date.now() - woken < 300) return;
      quiet = true;
      close();
      fade();
    };
    hold = setTimeout(close, left);
    listen(true);
    if (calm) return;

    /* Two canvases: the fireworks (f) keep their own colours, the falling paper (g) takes the opposite
       of what lies under it. */
    const layers = ['normal', 'difference'].map((blend) => make('canvas', Object.assign({ 'z-index': '2147483600', 'mix-blend-mode': blend }, cover)));
    const [f, g] = layers.map((layer) => layer.getContext && layer.getContext('2d'));
    if (!f || !g) return;
    layers.forEach((layer) => layer.setAttribute('aria-hidden', 'true'));
    d.body.append(...layers);
    sky = layers;
    /* Each colour twice: light for a burst over ink, deep for one over paper.
       Red, blue, gold, green, violet, orange, turquoise, pink; MATE is the second colour of a burst. */
    const HUES = ['#FF5A4F', '#E5261F', '#4FA8FF', '#1668E3', '#FFD04A', '#E39A00', '#42E08A', '#0BA34F', '#B98AFF', '#7D3BE8', '#FF9A3D', '#F26A00', '#35E0E6', '#0096A6', '#FF78BE', '#E0317F'];
    const MATE = [2, 6, 5, 2, 7, 2, 1, 4];
    const overInk = (x, y) => {
      for (const el of d.elementsFromPoint ? d.elementsFromPoint(x, y) : []) {
        const c = wrap.contains(el) ? [] : (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || []).map(Number);
        if (c.length > 2 && !(c[3] < .5)) return (c[0] + c[1] + c[2]) * (Math.max(c[0], c[1], c[2]) > 1 ? 1 : 255) < 384;
      }
      return root.getAttribute('data-theme') === 'dark';
    };
    let shot = Math.random() * 8 | 0;
    /* A soft spot of light in every colour: the glow round a spark, and the flash in which a burst opens. */
    const spots = make('canvas', {}), spot = spots.getContext('2d');
    spots.width = 1024; spots.height = 64;
    HUES.forEach((hue, i) => {
      const light = spot.createRadialGradient(i * 64 + 32, 32, 0, i * 64 + 32, 32, 32);
      ['cc', '59', '1a', '00'].forEach((fade, k) => light.addColorStop(k / 3, hue + fade));
      spot.fillStyle = light; spot.fillRect(i * 64, 0, 64, 64);
    });
    const shine = (c, x, y, r) => f.drawImage(spots, c * 64, 0, 64, 64, x - r, y - r, r * 2, r * 2);
    const rockets = [], sparks = [], rings = [], bits = [];
    let W = 0, H = 0, last = 0, t = 0, seen = 0, queue = [];
    fit = () => {
      const w = W, h = H;
      W = window.innerWidth; H = window.innerHeight;
      const k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(42e5 / Math.max(1, W * H)));
      [f, g].forEach((c, i) => {
        layers[i].width = Math.round(W * k); layers[i].height = Math.round(H * k);
        c.setTransform(k, 0, 0, k, 0, 0);
        c.lineCap = 'round';
        c.strokeStyle = c.fillStyle = '#fff';
      });
      /* A turned or resized window takes the show with it across its width. Only what has not arrived yet
         follows the height: a phone's address bar changes it on a scroll, and falling paper must not jump. */
      if (w && h && (w !== W || h !== H)) {
        const sx = W / w, sy = H / h;
        for (const q of queue) { q.x *= sx; q.y *= sy; }
        for (const r of rockets) { r.x *= sx; r.x1 *= sx; r.y1 *= sy; }
        for (const o of [...sparks, ...rings, ...bits]) o.x *= sx;
      }
    };
    fit();
    window.addEventListener('resize', fit);

    const rand = (a, b) => a + Math.random() * (b - a);
    const size = Math.max(.62, Math.min(1.2, Math.min(W, H) / 780)), tall = H > W * 1.15, pen = .9 + size * .45;
    const SPOTS = [[.2, .3], [.8, .26], [.5, .13], [.12, .46], [.88, .44], [.34, .19], [.66, .17], [.25, .37], [.75, .35], [.5, .11], [.17, .22], [.83, .2]];
    const TIMES = full ? [0, .45, .95, 1.6, 2.2, 2.8, 3.45, 4.05, 4.7, 4.82, 4.94, 5.06] : [0, .5, 1.1, 1.75];
    const aim = (at, i) => ({ at, x: (SPOTS[i][0] + rand(-.03, .03)) * W, y: (SPOTS[i][1] * (tall ? .74 : 1) + rand(-.02, .02)) * H, big: i > 8 ? 1.22 : rand(.82, 1.12) });
    queue = TIMES.map(aim);
    const count = Math.round(Math.max(36, Math.min(150, W / 10)) * (full ? 1 : .45));
    /* The paper leaves soon after the sheet: the short show lets it go sooner and faster. The show keeps
       real time down to ten frames a second; slower than that, it fades after limit in sight. */
    let limit = full ? 12500 : 7000;
    volley = () => {
      limit = Math.max(limit, seen + 8000);
      const from = Math.max(t + .5, queue.length ? queue[queue.length - 1].at + .5 : 0);
      if (queue.length < 5) queue.push(...[0, .45, .9, 1.4, 1.52].map((at, i) => aim(from + at, i < 3 ? i : i + 6)));
    };
    const side = (x) => (x / W - .5) * 1.3;
    for (let i = 0; i < count; i++) bits.push({ at: rand(.4, full ? 3.8 : 1.1), x: rand(0, W), y: -14, vy: full ? rand(.15, .25) : rand(.2, .3), sway: rand(10, 30), f: rand(1.2, 2.6), p: rand(0, 6.28), rot: rand(0, 6.28), vr: rand(-2.6, 2.6), flip: rand(2, 5), s: rand(5, 9.5), kind: i % 4 });
    const drop = (list, i) => { list[i] = list[list.length - 1]; list.pop(); };
    const rise = (r, u) => { const e = 1 - Math.pow(1 - Math.max(0, u), 3); return [r.x + (r.x1 - r.x) * e, H + 8 + (r.y1 - H - 8) * e]; };
    const burst = (x, y, big) => {
      const kind = Math.random(), willow = kind > .72, two = kind > .38, hue = shot++ % 8, deep = overInk(x, y) ? 0 : 1;
      const n = Math.round(rand(64, 90) * Math.max(.62, Math.min(1, W / 900)) * (willow ? .7 : 1)), v = rand(215, 285) * size * big;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + rand(-.04, .04);
        const s = willow ? v * rand(.55, 1) : two && i % 2 ? v * rand(.5, .58) : v * rand(.94, 1.04);
        sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: willow ? rand(1.7, 2.4) : rand(1.15, 1.7), g: willow ? 150 : 95, tail: willow ? .15 : .1, b: 5, c: ((two ? i % 2 : i % 4 < 1) ? MATE[hue] : hue) * 2 + deep });
      }
      rings.push({ x, y, age: 0, r: 34 * size * big, c: hue * 2 + deep });
    };
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const gap = last ? now - last : 16, dt = Math.min(.1, gap / 1000);
      last = now; t += dt;
      seen += Math.min(gap, 250);
      if (seen > limit) fade();
      while (queue.length && queue[0].at <= t) {
        const q = queue.shift(), T = rand(.62, .88);
        rockets.push({ x: q.x + rand(-46, 46) * size, x1: q.x, y1: q.y, t: 0, T, big: q.big });
        heard('rocket', { rate: .6 / T, pan: side(q.x), gap: 0, late: 200 });
      }
      f.clearRect(0, 0, W, H); g.clearRect(0, 0, W, H);

      f.strokeStyle = HUES[5]; f.globalAlpha = .9; f.lineWidth = pen + .5; f.beginPath();
      for (let i = rockets.length; i--;) {
        const r = rockets[i];
        r.t += dt;
        if (r.t >= r.T) { drop(rockets, i); burst(r.x1, r.y1, r.big); heard('firework', { rate: 1.32 - r.big * .3, gain: .3 + r.big * .55, pan: side(r.x1), gap: 0, late: 200 }); continue; }
        const from = rise(r, r.t / r.T - .05), to = rise(r, r.t / r.T);
        f.moveTo(from[0], from[1]); f.lineTo(to[0], to[1]);
      }
      f.stroke();

      const drag = Math.pow(.2, dt), sets = [];
      for (let i = sparks.length; i--;) {
        const p = sparks[i];
        p.age += dt;
        if (p.age >= p.life) { drop(sparks, i); continue; }
        p.vx *= drag; p.vy = p.vy * drag + p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const u = p.age / p.life;
        p.b = Math.min(5, (u < .68 ? 1 : (1 - u) / .32 * rand(.35, 1)) * 6 | 0);
        const set = p.c * 6 + p.b;
        (sets[set] || (sets[set] = [])).push(p);
      }
      /* Sparks of one colour and one strength are drawn together: the glow, a thin tail, a full head. */
      sets.forEach((set, k) => {
        const b = k % 6, c = (k - b) / 6, line = (part, wide, strong) => {
          f.beginPath();
          for (const p of set) { f.moveTo(p.x, p.y); f.lineTo(p.x - p.vx * p.tail * part - .01, p.y - p.vy * p.tail * part); }
          f.globalAlpha = (b + 1) / 6 * strong; f.lineWidth = wide; f.stroke();
        };
        f.strokeStyle = HUES[c];
        f.globalAlpha = (b + 1) / 6 * (c % 2 ? .45 : .75);
        for (const p of set) shine(c, p.x, p.y, pen * 7);
        line(1, pen + b * .08, .6);
        line(.45, pen + .3 + b * .2, 1);
      });

      for (let i = rings.length; i--;) {
        const o = rings[i];
        o.age += dt;
        const u = o.age / .34;
        if (u >= 1) { drop(rings, i); continue; }
        f.globalAlpha = 1 - u;
        shine(o.c, o.x, o.y, o.r * (1.4 + 1.6 * u));
      }

      g.globalAlpha = .92; g.lineWidth = pen - .1;
      for (let i = bits.length; i--;) {
        const b = bits[i];
        if (b.at > t) continue;
        b.y += b.vy * H * dt; b.rot += b.vr * dt;
        if (b.y > H + 16) { drop(bits, i); continue; }
        g.save();
        g.translate(b.x + Math.sin(t * b.f + b.p) * b.sway, b.y);
        g.rotate(b.rot);
        g.scale(1, Math.cos(t * b.flip + b.p));
        if (b.kind === 0) g.fillRect(-b.s * .5, -b.s * .8, b.s, b.s * 1.6);
        else if (b.kind === 1) g.strokeRect(-b.s * .5, -b.s * .8, b.s, b.s * 1.6);
        else if (b.kind === 2) g.fillRect(-b.s * 1.4, -.9, b.s * 2.8, 1.8);
        else { g.beginPath(); g.arc(0, 0, b.s * .55, 0, 6.2832); g.stroke(); }
        g.restore();
      }
      if (!queue.length && !rockets.length && !sparks.length && !rings.length && !bits.length) end();
    };
    raf = requestAnimationFrame(frame);
  };

  const gated = () => root.classList.contains('film-splashing') || root.classList.contains('bq-css-pending');
  const whenOpen = (fn) => {
    let looks = 0;
    const look = () => {
      if (gated() && looks++ < 45) setTimeout(look, 200);
      else setTimeout(fn, looks || d.readyState !== 'complete' ? 450 : 0);
    };
    look();
  };
  /* 1: the preview has played. 2: the greeting of the day has. */
  let timer = 0, shown = 0;
  const turn = () => {
    paint();
    const level = due(Date.now()) ? 2 : preview ? 1 : 0;
    if (shown < level && !d.hidden) {
      const was = shown;
      shown = level;
      /* Looked away while the page was opening: the greeting waits for the next look. */
      whenOpen(() => { if (d.hidden) shown = was; else show(); });
    }
    clearTimeout(timer);
    /* A look a minute: a machine that slept over midnight wakes to the right year. */
    timer = setTimeout(turn, Math.min(Math.max(turnAfter(Date.now()) - Date.now(), 0) + 60, 6e4));
  };
  d.addEventListener('visibilitychange', () => { if (!d.hidden) turn(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) turn(); });
  turn();
})();`;

/* The script element for a page, or nothing outside the season. */
export const newYearScript = (nonce, now = Date.now()) => (newYearSeason(now) ? `<script nonce="${nonce}">${NEW_YEAR_JS}</script>` : '');
