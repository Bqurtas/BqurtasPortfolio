/* =========================================================
   Scene: years (catalogue T at full card) — the home card
   #years, "Twelve years, one line." (home chunk).
   A ruler of years runs under a fixed needle with the scroll,
   2014 → 2026: the year at the needle stands huge and its
   neighbours small (a lens over the ruler), and one canvas
   draws the months from one edge of the card to the other
   (faint and fading before 2014 and after this month), the
   practice since 2014, the Protocol Media role to scale and
   the milestones: 2014 practice established, 2019 Protocol
   Media, 2020 a cover published in London, 2021 the
   Presidency, 2023 a memoir on Amazon, and three in 2026:
   Kosan Holding, Sun of Erbil and Selected Works on Behance
   (its card carries the project's cover and opens it).
   The scroll brings the years to the needle one by one, like
   T's spring that always lands on a whole year: each eases in
   and then stands at full size for a while. It rests on each
   milestone; while a milestone's year is the largest on the
   ruler its card rises under it, hanging from the ruler, and
   between them a line names the next milestone ("Next · 2019 ·
   Designer at Protocol Media", from that card's own title).
   The practice's line ends at this month with an ink cap and
   the word "Now"; the role's name and its bar leave together
   before the card's edge could cut them. The quiet index of
   the six milestone years under the deck marks the one the
   needle has reached. A milestone flown past at speed keeps
   its card shut (T), except the last, the resting card.

   p    0 → .05  2014 (the card arrives showing it)
       .05 → .18 on to 2019, year by year
       .18 → .27 rest on 2019
       .27 → .31 on to 2020
       .31 → .40 rest on 2020
       .40 → .44 on to 2021
       .44 → .53 rest on 2021
       .53 → .59 on to 2023, year by year
       .59 → .68 rest on 2023
       .68 → .76 on to 2026, year by year
       .76 → 1   rest on 2026, whose three cards take turns
                 (at .845 and .925): the last is the resting card
   The ruler and the lens follow p; when the scroll is still
   between two years, the needle lands on the nearer one on its
   own short easing (T's spring), and leaves it again as soon
   as the scroll moves, without a jump. The cards fade and rise
   on this renderer's own short easing when the milestone
   changes. Nothing here is a CSS transition: everything is a
   CSSOM value written here, so Reduce Motion keeps it.
   Resting state (CSS, no renderer): 2026 at the needle with
   its card, the p = 1 look.
   ========================================================= */
(function sceneYears() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('years')) return;

  const FIRST = 2014;
  const N = 12;                    /* 2014 .. 2026 */
  const MILES = [0, 5, 6, 7, 9, 12, 12, 12];  /* years after 2014 that carry a milestone, one per card */
  const MARKS = MILES.filter((y, k) => MILES.indexOf(y) === k);  /* each of these years once: the dots, the index */
  const TURNS = [0.845, 0.925];    /* p at which the next card of the last year takes its turn */
  /* p -> years after 2014 at the needle: a rest on every milestone, a glide between */
  const KEYS = [[0, 0], [0.05, 0], [0.18, 5], [0.27, 5], [0.31, 6], [0.4, 6], [0.44, 7], [0.53, 7], [0.59, 9], [0.68, 9], [0.76, 12], [1, 12]];
  const NEAR = 0.5;                /* a milestone's card shows while its year is the largest on the ruler */
  const FLY = 1.2;                 /* p per second above which a milestone passed on the way stays shut */
  const IN_MS = 160;               /* a card coming in */
  const OUT_MS = 100;              /* a card going */
  const WAIT = 0.2;                /* the next card starts once the last is down to this */
  const RISE = 14;                 /* px a card rises as it comes in (T) */
  const RISE_IDLE = 8;
  const STILL = 0.03;              /* p per second under which the scroll counts as still */
  const LAND_MS = 150;             /* time constant of the landing on a whole year */
  const LEAVE_MS = 110;            /* time constant of the way back to p once the scroll moves */
  const RULE = 86;                 /* the catalogue's ruler height: the drawing's own unit */
  const BASE = 8;                  /* the practice's hairline, from the ruler's top */
  const LABEL = 17;                /* the role's name: its line box ends 2px above the ruler's foot */
  const CAP = 22;                  /* the cap at this month: as tall as a year's tick … */
  const CAP_UP = 4;                /* … and crossing the line by 4px, where no tick goes */
  const EDGE = 4;                  /* a riding name is gone before it comes this close to the edge */
  const FADE_PX = 24;              /* … over this distance */
  const IDLE = MILES.length;
  const LAST = MILES.length - 1;
  const URL_LANGS = ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
  const LANG_PREFIX = /^\/(?:ku|kmr|ar|fr|tr|sv)(?=\/)/;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const outQuint = (t) => 1 - Math.pow(1 - t, 5);

  /* One glide, year by year: each year eases into the needle over the middle 60% of its
     stretch and stands at full size for the rest, so the year at the needle is always
     the huge one and a reader who stops anywhere sees one year, never two half ones. */
  function stairs(y0, y1, t) {
    const span = y1 - y0;
    const s = clamp(t, 0, 1) * span;
    const n = Math.min(span - 1, Math.floor(s));
    const f = s - n;
    return y0 + n + smooth(clamp((f - 0.2) / 0.6, 0, 1));
  }

  /* the needle for a p: rests and glides */
  function needle(p) {
    for (let i = 1; i < KEYS.length; i += 1) {
      const p1 = KEYS[i][0];
      if (p > p1 && i < KEYS.length - 1) continue;
      const p0 = KEYS[i - 1][0];
      const y0 = KEYS[i - 1][1];
      const y1 = KEYS[i][1];
      if (y1 <= y0 || p1 <= p0) return y0;
      return stairs(y0, y1, (p - p0) / (p1 - p0));
    }
    return N;
  }

  /* 'YYYY-MM' (or 'now') -> years after 2014 at the start, or the end, of that month */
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

  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }

  S.define('years', function years(sheet, ctx) {
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const paper = (ctx && ctx.paper) || (stage && stage.parentElement);
    const view = stage && stage.querySelector('.sx-yr-view');
    const row = view && view.querySelector('.sx-yr-years');
    const rule = view && view.querySelector('.sx-yr-rule');
    if (!stage || !paper || !view || !row || !rule) return null;

    const today = new Date();
    /* the practice runs to this month */
    const NOW = Math.max(N, (today.getFullYear() - FIRST) + today.getMonth() / 12);

    const spans = Array.prototype.slice.call(row.querySelectorAll('.sx-yr-y'), 0, N + 1);
    if (spans.length !== N + 1) return null;
    /* the markup's years, then any year the calendar has added since (as in timeline.js) */
    const made = [];
    for (let i = N + 1; i <= Math.floor(NOW); i += 1) {
      const el = document.createElement('span');
      el.className = 'sx-yr-y';
      el.textContent = String(FIRST + i);
      row.appendChild(el);
      made.push(el);
      spans.push(el);
    }
    const years = spans.map((el, i) => ({ el, i }));

    const roles = Array.prototype.slice.call(rule.querySelectorAll('.sx-yr-role')).map((el) => ({
      el,
      a: yearsOf(el.getAttribute('data-yr-from'), false, NOW),
      b: yearsOf(el.getAttribute('data-yr-to'), true, NOW),
      w: 0,
      o: 1
    })).filter((r) => Number.isFinite(r.a) && Number.isFinite(r.b) && r.b > r.a);
    /* "Now": the word under the cap that ends the practice's line */
    const nowEl = rule.querySelector('.sx-yr-now');
    let nowW = 0;
    let nowO = 1;

    /* the deck: a card per milestone, then the idle line, each with its own fade */
    const cards = Array.prototype.slice.call(stage.querySelectorAll('.sx-yr-card'), 0, MILES.length);
    const idleEl = stage.querySelector('.sx-yr-idle');
    if (cards.length !== MILES.length || !idleEl) return null;
    const items = cards.map((el, k) => ({ el, o: k === LAST ? 1 : 0, rise: RISE, card: true }));
    items.push({ el: idleEl, o: 0, rise: RISE_IDLE, card: false });
    /* the idle line names the next milestone: its year and its card's own title */
    const yearText = textOf(idleEl.querySelector('.sx-yr-idle-y'));
    const titleText = textOf(idleEl.querySelector('.sx-yr-idle-t'));
    const heads = cards.map((el) => el.querySelector('.sx-yr-t'));
    let titles = [];
    let nextShown = -1;
    const readTitles = () => {
      titles = heads.map((h) => (h ? h.textContent || '' : '').replace(/\s+/g, ' ').trim());
      nextShown = -1;
    };
    readTitles();
    /* the row of milestone years under the deck */
    const hud = Array.prototype.slice.call(stage.querySelectorAll('.sx-yr-hy'), 0, MARKS.length);

    const canvas = document.createElement('canvas');
    canvas.className = 'sx-yr-canvas paper-decor';
    canvas.setAttribute('aria-hidden', 'true');
    rule.insertBefore(canvas, rule.firstChild);
    const pen = canvas.getContext ? canvas.getContext('2d') : null;

    /* change-detected writes on our own actors */
    const memo = new Map();
    const put = (el, prop, value) => {
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      if (m[prop] === value) return;
      m[prop] = value;
      if (value === '') el.style.removeProperty(prop);
      else el.style.setProperty(prop, value);
    };
    const flag = (el, cls, on) => {
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      const v = on ? 1 : 0;
      if (m['.' + cls] === v) return;
      m['.' + cls] = v;
      el.classList.toggle(cls, on);
    };

    let geo = null;
    let lastGeom = null;
    let live = false;
    let lastPos = NaN;
    let shownYear = -1;
    let rung = IDLE;                 /* the milestone last rung for */
    let off = 0;                     /* the needle's offset from p's place while it lands on a year */

    function goLive(on) {
      if (live === on) return;
      live = on;
      stage.classList.toggle('is-live', on);
    }

    /* ---- the 2026 card's cover opens the project ------------------------------------ */
    const shot = stage.querySelector('.sx-yr-shot');
    const shotPath = shot ? (shot.getAttribute('href') || '').replace(LANG_PREFIX, '') : '';
    const shotId = (/^\/behance\/([1-9]\d{5,11})(?:-|$)/.exec(shotPath) || [])[1] || '';
    /* the address follows the visitor's language, like the router's own links */
    const relink = () => {
      if (!shot || !shotPath) return;
      const lang = window.__bqDesiredLang || (ctx && typeof ctx.lang === 'function' ? ctx.lang() : '') || 'en';
      const next = (URL_LANGS.indexOf(lang) >= 0 ? '/' + lang : '') + shotPath;
      if (shot.getAttribute('href') !== next) shot.setAttribute('href', next);
    };
    relink();
    /* a new language: the cover's address, and the titles the idle line borrows */
    const onLanguage = () => {
      relink();
      readTitles();
      if (ctx && typeof ctx.wake === 'function') ctx.wake();
    };
    const unLanguage = ctx && typeof ctx.onLanguage === 'function' ? ctx.onLanguage(onLanguage) : null;
    /* the Behance room's own script comes in on the way to the cover */
    let warmed = false;
    const warm = () => {
      if (warmed) return;
      warmed = true;
      if (typeof window.__bqLoadBehance === 'function') window.__bqLoadBehance();
    };
    /* A plain click opens the project inside the site, in the Behance room, once that
       room's script and its projects are in; otherwise the link loads the project's page. */
    const onShot = (event) => {
      if (!shotId || event.defaultPrevented || event.button !== 0
        || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const go = window.__bqGoRoom;
      const openProject = window.__bqOpenBehance;
      const room = document.getElementById('behance');
      if (typeof go !== 'function' || typeof openProject !== 'function' || !room || !room.dataset.behanceCount) return;
      event.preventDefault();
      let timer = 0;
      const onRoute = (route) => {
        if (!route || !route.detail || route.detail.room !== 'behance') return;
        document.removeEventListener('bq:route', onRoute);
        window.clearTimeout(timer);
        /* after the router has written the room's own address */
        window.setTimeout(() => openProject(shotId), 0);
      };
      document.addEventListener('bq:route', onRoute);
      timer = window.setTimeout(() => document.removeEventListener('bq:route', onRoute), 4000);
      go('behance', true);
    };
    if (shot) {
      shot.addEventListener('pointerover', warm, { passive: true });
      shot.addEventListener('touchstart', warm, { passive: true });
      shot.addEventListener('focus', warm);
      shot.addEventListener('click', onShot);
    }

    function measure(g) {
      geo = null;
      memo.clear();
      lastPos = NaN;
      shownYear = -1;
      if (g) lastGeom = g;
      if (!pen) return;
      const fit = clamp(Number(g && g.fit) || 1, 0.25, 4);
      /* the view spans the paper edge to edge: its own padding, in the stage's (zoomed) px.
         Beside the words (a wide window) it runs out on its own side only, and fades toward
         them: the ruler reads left to right in every language, so the words' side is the left
         one, or the right one in Sorani and Arabic */
      const words = g && g.wide && !g.phone ? (g.rtl ? 1 : -1) : 0;
      const pcs = getComputedStyle(paper);
      const bl = words < 0 ? 0 : (parseFloat(pcs.paddingLeft) || 0) / fit;
      const br = words > 0 ? 0 : (parseFloat(pcs.paddingRight) || 0) / fit;
      view.style.setProperty('--sx-yr-bl', bl.toFixed(2) + 'px');
      view.style.setProperty('--sx-yr-br', br.toFixed(2) + 'px');
      const W = view.clientWidth;
      const H = rule.clientHeight;
      if (!(W > 0 && H > 0)) return;
      /* the widest year at full size: neighbours keep clear of it at every step of the lens */
      let yearW = 0;
      years.forEach(({ el }) => { yearW = Math.max(yearW, el.offsetWidth || 0); });
      const k = clamp(H / RULE, 0.6, 1.2);
      /* the ruler's hairlines at the screen's own sharpness: the deck's dpr stops at 2, so on a
         3x phone (or a tablet's grown card) every tick was drawn soft, half again too small */
      const scale = clamp((Number(window.devicePixelRatio) || Number(g && g.dpr) || 1) * fit, 1, 3);
      const rgb = channels(getComputedStyle(stage).color);
      const tint = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',';
      /* the needle stands over the middle of the deck */
      const cx = W / 2 + (bl - br) / 2;
      /* beside the words, where the ruler is shorter, and on the narrowest phones the next year
         stands closer to the large one: at every stop it is whole, clear of the paper's edge */
      const free = (words > 0 ? cx : W - cx) - yearW * 0.742;
      const step = Math.max(W * 0.22, yearW * 0.62 + clamp(words ? free * 0.4 : free - 8, 10, 24));
      const barH = Math.max(2, Math.round(3 * k));
      const barY = H - LABEL - 4 - barH;
      const veil = words ? clamp(W * 0.09, 24, 120) : 0;
      const inset = Math.max(6, Math.min(bl || br, br || bl, W * 0.08));
      geo = {
        W,
        H,
        k,
        cx,
        words,
        veil,
        /* the room a year keeps to the paper's edge at a stop: over it, it comes and goes */
        rim: clamp(free + yearW * 0.62 - step, 8, 56),
        yearW,
        scale,
        step,
        barY,
        barH,
        needleH: Math.max(12, barY - 4),
        tickMax: Math.max(10, barY - 4 - BASE),
        /* outside the practice the ruler fades out by the card's edge */
        fade: Math.max(1.5, Math.max(cx, W - cx) / step + 0.25),
        insetL: words < 0 ? veil * 0.7 : inset,
        insetR: words > 0 ? veil * 0.7 : inset,
        ink: (a) => tint + (a >= 1 ? '1' : a <= 0 ? '0' : a.toFixed(3)) + ')'
      };
      /* a riding name fades over the room between the card's margin and the edge (at most
         24px), so it is whole at the margin and gone before the edge could cut it */
      geo.fadeL = clamp(geo.insetL - EDGE, 6, FADE_PX);
      geo.fadeR = clamp(geo.insetR - EDGE, 6, FADE_PX);
      const cw = Math.max(1, Math.round(W * scale));
      const ch = Math.max(1, Math.round(H * scale));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      roles.forEach((r) => { r.w = r.el.offsetWidth || 0; });
      nowW = nowEl ? nowEl.offsetWidth || 0 : 0;
      readTitles();
    }

    /* The ruler (T): months from edge to edge, a line for the practice since 2014 that
       ends at this month with a cap, the role to scale, the milestones and the needle.
       Before 2014 and after this month the ticks and the line go on faintly: they hold for
       the first half of their tail and only then fade, so the instrument reads across the
       whole card in every frame, also at 2014 and at 2026. Ticks are whole device pixels. */
    function draw(pos) {
      const { W, H, k, cx, words, veil, scale, step, barY, barH, needleH, tickMax, fade, ink } = geo;
      const X = (t) => cx + (t - pos) * step;
      const px = Math.max(1, Math.round(scale)) / scale;
      const line = (x) => Math.round(x * scale - px * scale / 2) / scale;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, W, H);
      const xa = X(0);
      const xb = X(NOW);
      const tail = fade * step;
      const ia = Math.max(-2, xa);
      const ib = Math.min(W + 2, xb);
      if (ib > ia) {
        pen.fillStyle = ink(0.22);
        pen.fillRect(ia, BASE, ib - ia, 1);
      }
      if (xa > 0) {
        const g = pen.createLinearGradient(xa - tail, 0, xa, 0);
        g.addColorStop(0, ink(0));
        g.addColorStop(0.5, ink(0.1));
        g.addColorStop(1, ink(0.1));
        pen.fillStyle = g;
        const from = Math.max(-2, xa - tail);
        pen.fillRect(from, BASE, Math.min(xa, W + 2) - from, 1);
      }
      if (xb < W) {
        const g = pen.createLinearGradient(xb, 0, xb + tail, 0);
        g.addColorStop(0, ink(0.1));
        g.addColorStop(0.5, ink(0.1));
        g.addColorStop(1, ink(0));
        pen.fillStyle = g;
        const from = Math.max(-2, xb);
        pen.fillRect(from, BASE, Math.min(W + 2, xb + tail) - from, 1);
      }
      const end = Math.round(NOW * 12);
      const m0 = Math.floor((pos - cx / step) * 12) - 1;
      const m1 = Math.ceil((pos + (W - cx) / step) * 12) + 1;
      for (let m = m0; m <= m1; m += 1) {
        const t = m / 12;
        const x = X(t);
        /* the needle keeps a little clearance: a tick passing it fades out over its last
           few pixels, so it never stands beside the needle as a second line */
        const gap = Math.abs(x - cx);
        if (gap < 2) continue;
        const clear = gap < 9 ? (gap - 2) / 7 : 1;
        const mo = ((m % 12) + 12) % 12;
        const near = Math.exp(-Math.pow((t - pos) / 0.4, 2));
        let a = (mo === 0 ? 1 : 0.24 + 0.5 * near) * clear;
        const out = m < 0 ? -t : m > end ? t - NOW : 0;
        if (out > 0) {
          const half = fade * 0.5;
          a = Math.min(a, 0.12) * (out <= half ? 1 : 1 - smooth(clamp((out - half) / half, 0, 1)));
          if (a < 0.006) continue;
        }
        pen.fillStyle = ink(a);
        const h = Math.min(tickMax, (mo === 0 ? 22 : mo % 3 === 0 ? 12 : 6) * k * (1 + 1.3 * near));
        pen.fillRect(line(x), BASE, px, h);
      }
      /* a role's bar leaves with its name: never an unlabelled dash at the card's edge */
      roles.forEach((r) => {
        if (!(r.o > 0)) return;
        const ra = X(r.a);
        const rb = X(r.b);
        if (rb < -40 || ra > W + 40) return;
        pen.fillStyle = ink(r.o);
        pen.fillRect(ra, barY, rb - ra, barH);
      });
      /* the cap at this month: it crosses the line, where no tick goes, over the word "Now" */
      if (nowO > 0 && xb > -2 && xb < W + 2) {
        pen.fillStyle = ink(nowO);
        pen.fillRect(line(xb), BASE - CAP_UP, px, CAP_UP + CAP * k);
      }
      pen.fillStyle = ink(1);
      MARKS.forEach((i) => {
        const x = X(i);
        if (x < -12 || x > W + 12) return;
        const near = Math.exp(-Math.pow((i - pos) / 0.35, 2));
        pen.beginPath();
        pen.arc(x, BASE + 0.5, (3.5 + 2.5 * near) * k, 0, Math.PI * 2);
        pen.fill();
      });
      pen.fillRect(Math.round(cx * scale) / scale - 1, 0, 2, Math.min(H, needleH));
      /* beside the words the whole ruler fades out before it reaches them */
      if (veil) {
        const from = words < 0 ? 0 : W;
        const g = pen.createLinearGradient(from, 0, from - words * veil, 0);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        pen.globalCompositeOperation = 'destination-out';
        pen.fillStyle = g;
        pen.fillRect(words < 0 ? 0 : W - veil, 0, veil, H);
        pen.globalCompositeOperation = 'source-over';
      }
    }

    /* how much of a riding name may show at x (its left edge) with width w: whole while it
       holds at the card's margin, gone before the card's edge could cut it */
    function edgeRoom(x, w) {
      const { W, insetL, fadeL, fadeR } = geo;
      const left = Math.min((x - EDGE) / fadeL, 1 - (insetL - x) / FADE_PX);
      const right = (W - EDGE - (x + w)) / fadeR;
      return clamp(Math.min(left, right), 0, 1);
    }

    const opacity = (o) => (o >= 1 ? '1' : o <= 0 ? '0' : o.toFixed(3));

    /* Years grow as they near the needle, like a lens over the ruler (T). */
    function place(pos) {
      const { W, cx, words, veil, rim, yearW, step, insetL } = geo;
      years.forEach(({ el, i }) => {
        const d = i - pos;
        const x = cx + d * step;
        if (x < -step * 1.6 || x > W + step * 1.6) {
          put(el, 'visibility', 'hidden');
          return;
        }
        const g = Math.exp(-Math.pow(d / 0.42, 2));
        const s = 0.24 + 0.76 * g;
        /* beside the words: a year is gone before the view's edge could cut it, on its way to
           the words as on its way out of the paper */
        const half = yearW * s / 2;
        const near = words < 0 ? x : W - x;
        const room = veil ? clamp(Math.min((near - half) / veil, (W - near - half) / rim), 0, 1) : 1;
        put(el, 'visibility', 'visible');
        put(el, 'transform', 'translate3d(' + x.toFixed(1) + 'px,0,0) translateX(-50%) scale(' + s.toFixed(4) + ')');
        put(el, 'opacity', ((0.48 + 0.52 * Math.sqrt(g)) * room).toFixed(3));
      });
      /* each role's name rides along its bar (T) and stays readable while the bar's start is
         off the ruler, held at the card's own margin, in line with the title. Once the bar's
         end pushes it past that margin it fades, and it is gone before the card's edge could
         cut it; the bar goes with it (draw). It is in full ink for the whole of the role's
         own year (a role that starts in February still names 2019) and goes quiet on the
         first of January after it ends. */
      roles.forEach((r) => {
        const ra = cx + (r.a - pos) * step;
        const rb = cx + (r.b - pos) * step;
        flag(r.el, 'is-on', pos >= Math.floor(r.a) - 0.02 && pos < r.b - 0.02);
        let tx = Math.max(ra, insetL);
        if (tx + r.w > rb) tx = Math.max(ra, rb - r.w);
        const o = edgeRoom(tx, r.w);
        r.o = o;
        put(r.el, 'opacity', opacity(o));
        if (o <= 0) return;
        put(r.el, 'transform', 'translate3d(' + tx.toFixed(1) + 'px,0,0)');
      });
      /* "Now" ends where the cap stands: under the line, its last letter at the cap */
      if (nowEl) {
        const tx = cx + (NOW - pos) * step + 1 - nowW;
        nowO = edgeRoom(tx, nowW);
        put(nowEl, 'opacity', opacity(nowO));
        if (nowO > 0) put(nowEl, 'transform', 'translate3d(' + tx.toFixed(1) + 'px,0,0)');
      } else {
        nowO = 1;
      }
    }

    /* the row under the deck: the milestone at the needle, or the last one it passed */
    function markRow(at) {
      let cur = 0;
      MARKS.forEach((y, k) => { if (y <= at) cur = k; });
      hud.forEach((el, k) => flag(el, 'is-on', k === cur));
    }

    /* a card that is not the one shown takes no pointer: its cover link never catches a
       click through the card in front of it */
    function paint(it, on) {
      const o = it.o;
      put(it.el, 'opacity', o >= 1 ? '1' : o <= 0 ? '0' : smooth(o).toFixed(3));
      put(it.el, 'transform', o >= 1 ? 'none' : 'translate3d(0,' + ((1 - outQuint(o)) * it.rise).toFixed(2) + 'px,0)');
      if (it.card) put(it.el, 'pointer-events', on && o >= 0.5 ? 'auto' : 'none');
    }

    /* the milestone of the needle's year, or the quiet line; the one going leaves first */
    function fade(want, state) {
      const snap = !state.active;
      const dt = clamp(Number(state.dt) || 16.7, 1, 64);
      let others = 0;
      items.forEach((it, k) => {
        if (k === want) return;
        it.o = snap ? 0 : Math.max(0, it.o - dt / OUT_MS);
        if (it.o > others) others = it.o;
      });
      const it = items[want];
      if (snap) it.o = 1;
      else if (others <= WAIT) it.o = Math.min(1, it.o + dt / IN_MS);
      let moving = false;
      items.forEach((x, k) => {
        paint(x, k === want);
        if (x.o !== (k === want ? 1 : 0)) moving = true;
      });
      return moving;
    }

    function shownItem() {
      for (let k = 0; k < items.length; k += 1) if (items[k].o >= 1) return k;
      return -1;
    }

    /* the idle line: the first milestone after the year at the needle, its year and its
       card's title (written only while the line is the one wanted, so a line on its way
       out keeps its words) */
    function writeNext(at) {
      let k = LAST;
      for (let j = 0; j < MILES.length; j += 1) {
        if (MILES[j] > at) { k = j; break; }
      }
      if (k === nextShown) return;
      nextShown = k;
      if (yearText) yearText.data = String(FIRST + MILES[k]);
      if (titleText) titleText.data = titles[k] || '';
    }

    function reset() {
      goLive(false);
      memo.clear();
      geo = null;
      lastPos = NaN;
      shownYear = -1;
      nextShown = -1;
      off = 0;
      years.forEach(({ el }) => ['transform', 'opacity', 'visibility'].forEach((prop) => el.style.removeProperty(prop)));
      roles.forEach((r) => {
        r.el.style.removeProperty('transform');
        r.el.style.removeProperty('opacity');
        r.el.classList.remove('is-on');
        r.o = 1;
      });
      if (nowEl) {
        nowEl.style.removeProperty('transform');
        nowEl.style.removeProperty('opacity');
      }
      nowO = 1;
      items.forEach((it, k) => {
        ['opacity', 'transform', 'pointer-events'].forEach((prop) => it.el.style.removeProperty(prop));
        it.o = k === LAST ? 1 : 0;
      });
      hud.forEach((el, k) => el.classList.toggle('is-on', k === hud.length - 1));
      view.style.removeProperty('--sx-yr-bl');
      view.style.removeProperty('--sx-yr-br');
      if (pen) {
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    /* a face arriving late changes the years' widths: measure them again */
    const fonts = document.fonts;
    const onFonts = () => {
      if (!geo || !lastGeom) return;
      measure(lastGeom);
      if (ctx && typeof ctx.wake === 'function') ctx.wake();
    };
    if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', onFonts);

    return {
      measure,
      render(state) {
        if (!geo || !state) return false;
        const raw = Number.isFinite(state.ps) ? state.ps : state.p;
        const p = clamp(Number(raw) || 0, 0, 1);
        const base = needle(p);
        /* T's spring always lands on a whole year: while the scroll is still, the needle
           eases onto the nearer year; once it moves, it eases back onto p's own place */
        const still = state.active && Math.abs(Number(state.v) || 0) < STILL
          && Math.abs(clamp(Number(state.p) || 0, 0, 1) - p) < 0.002;
        const aim = still ? Math.round(base) - base : 0;
        if (!state.active) off = 0;
        else if (off !== aim) {
          const dt = clamp(Number(state.dt) || 16.7, 1, 64);
          off += (aim - off) * (1 - Math.exp(-dt / (still ? LAND_MS : LEAVE_MS)));
          if (Math.abs(aim - off) < 0.0005) off = aim;
        }
        const landing = off !== aim;
        const pos = clamp(base + off, 0, N);
        goLive(true);
        if (pos !== lastPos) {
          lastPos = pos;
          place(pos);
          draw(pos);
        }
        const at = clamp(Math.round(pos), 0, N);
        if (at !== shownYear) {
          shownYear = at;
          markRow(at);
          ctx?.cue?.('dial', { gap: 0.08 });
        }
        const first = MILES.indexOf(at);
        const m = at === N ? first + TURNS.filter((t) => p >= t).length : first;
        let want = m >= 0 && Math.abs(pos - at) <= NEAR ? m : IDLE;
        /* flying past a milestone on the way somewhere else: its card stays shut (T); the
           last one is the resting card and always shows */
        if (want !== IDLE && want !== LAST && want !== shownItem() && state.active
          && Math.abs(Number(state.v) || 0) > FLY) want = IDLE;
        if (want === IDLE) writeNext(at);
        if (want !== rung) {
          rung = want;
          if (want !== IDLE) ctx?.cue?.('bell', { gap: 1, gain: 0.7 });
        }
        return fade(want, state) || landing;
      },
      reset,
      /* the only focusable thing is the 2026 card's cover: focus lands on that rest */
      focusProgress() {
        return 1;
      },
      destroy() {
        if (fonts && fonts.removeEventListener) fonts.removeEventListener('loadingdone', onFonts);
        if (typeof unLanguage === 'function') unLanguage();
        if (shot) {
          shot.removeEventListener('pointerover', warm);
          shot.removeEventListener('touchstart', warm);
          shot.removeEventListener('focus', warm);
          shot.removeEventListener('click', onShot);
        }
        reset();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        made.forEach((el) => el.remove());
      }
    };
  });
})();
