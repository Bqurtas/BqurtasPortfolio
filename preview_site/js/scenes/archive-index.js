/* Scene: archive-index (U + bars) — "The archive, by discipline." (#archiveChart), in the
   Design Room. The chart is rebuilt from the canonical catalogue (window.__bqWorks): one
   row per Design tab that has work, longest first. Each row is the discipline's own link
   (in the room it opens that filter and lands on the gallery). p 0 -> 1 (1.2 card
   heights): the rows fill their bars and roll their counts one after another, and the
   total under the chart rolls with them; from p .88 the chart stands complete.

   The active row shows a floating preview of its discipline (U): on a desktop pointer it
   is the row under the pointer, and the preview follows the pointer on a soft spring,
   leaning into its own speed, its pictures turning over while the row is held; on touch
   (and anywhere without a fine pointer) the active row is the one p is filling, and the
   preview rides beside the list. Keyboard focus on a row shows the preview beside it.

   One honest total: works.counts().all, the canonical works of the manifest (every
   byte-identical copy counted once, 663 at the time of writing): 633 images and 30 films. */
(function sceneArchiveIndex() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('archive-index')) return;

  /* the eleven Design tabs; 'general' (the catch-all, shown only under All) is no discipline */
  const TABS = ['official', 'book', 'image', 'other', 'logo', 'video', 'stationery', 'social', 'posters', 'events', 'certificate'];
  const WORDS = {
    logo: 'Logo', official: 'Official', book: 'Book', posters: 'Posters', social: 'Social', events: 'Events',
    stationery: 'Stationery', image: 'Image', video: 'Video', other: 'Other', certificate: 'Certificate'
  };
  const WIN0 = 0.04, WIN1 = 0.88; /* the stretch of p the rows share */
  const SHARE = 0.36;             /* each row fills over this share of it, starting in turn */
  const PICKS = 6;                /* pictures per discipline in the preview */
  /* the lowest row, as the eye sees it, that one column may have; below it the chart stands in
     two. A finger asks for more than a pointer; a phone held upright keeps its one column (the
     preview rides beside it) until its names touch their bars */
  const ROW_WIDE = 38, ROW_UPRIGHT = 27, ROW_POINTER = 19;
  const CYCLE = 980;              /* ms a picture stays while a row is held */
  /* the scroll walk changes rows every ~50 px on a phone: quick fades, so at most the picture
     going and the one coming are seen (340/260 left three or four see-through pictures riding
     beside the list, the Design Room study, 2026-12-01) */
  const IN = 620, OUT = 520, IN_FAST = 220, OUT_FAST = 160, OUT_DELAY = 80;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const outCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function make(tag, cls) {
    const node = document.createElement(tag);
    node.className = 'paper-decor' + (cls ? ' ' + cls : '');
    return node;
  }
  function textOf(el) {
    if (!el) return null;
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) return c;
    const node = document.createTextNode('');
    el.appendChild(node);
    return node;
  }
  function fill(template, values) {
    return String(template).replace(/\{(\w+)\}/g, (m, key) => (key in values ? String(values[key]) : m));
  }
  /* "662 works · 632 images · 30 films": a number never leaves its word, and a dot ends a line
     but never begins one */
  const bind = (text) => String(text).split(' · ').map((part) => part.replace(/ /g, '\u00a0')).join('\u00a0· ');

  S.define('archive-index', function archiveIndex(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || sheet.querySelector('[data-scene-stage]');
    const list = stage && stage.querySelector('.sx-ai-rows');
    if (!stage || !list) return { render() { return false; } };
    let float = stage.querySelector('.sx-ai-float');
    if (!float) {
      float = make('div', 'sx-ai-float');
      float.setAttribute('aria-hidden', 'true');
      stage.appendChild(float);
    }
    const sumNode = textOf(paper.querySelector('[data-film-sum]'));
    const totalEl = paper.querySelector('[data-film-total]');
    const works = (ctx && ctx.works) || window.__bqWorks || null;
    const t = (key, fallback) => (ctx && typeof ctx.t === 'function' ? ctx.t(key, fallback) : fallback);
    const fine = () => !!(ctx && ctx.fine);
    const reduced = () => !!(ctx && typeof ctx.reduced === 'function' && ctx.reduced());

    const memo = new WeakMap();
    function put(el, prop, value) {
      if (!el) return;
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      if (m[prop] === value) return;
      m[prop] = value;
      if (prop.charCodeAt(0) === 45) el.style.setProperty(prop, value);
      else el.style[prop] = value;
    }
    function drop(el, prop) {
      if (!el) return;
      const m = memo.get(el);
      if (m) delete m[prop];
      if (prop.charCodeAt(0) === 45) el.style.removeProperty(prop);
      else el.style[prop] = '';
    }

    let rows = [];
    let built = false;
    let total = 0, films = 0;
    let odo = null;          /* the shared odometer, rolling the total */
    let totalNode = null;    /* the total as text when the odometer is not there */

    /* ---------- the chart, from the catalogue ---------- */
    const labelOf = (tab) => (works && typeof works.label === 'function' ? works.label(tab) : t('tab.' + tab, WORDS[tab]));
    /* Sorani and Arabic count in their own digits. */
    const own = (text) => (/^(ku|ar)$/.test(ctx && typeof ctx.lang === 'function' ? ctx.lang() : '')
      ? String(text).replace(/[0-9]/g, (n) => '٠١٢٣٤٥٦٧٨٩'[n]) : text);
    function rowLabel(row) {
      return own(fill(t('sx.archive-index.row', '{name}, {n} works'), { name: labelOf(row.tab), n: row.n }));
    }
    function relabel() {
      rows.forEach((row) => {
        row.a.setAttribute('aria-label', rowLabel(row));
        if (row.countNode) row.countNode.data = own(String(Math.round(row.n * (row.e < 0 ? 1 : row.e))));
      });
      if (sumNode && built) {
        sumNode.data = bind(own(fill(t('sx.archive-index.sum', '{works} works · {images} images · {films} films'),
          { works: total, images: total - films, films })));
      }
    }

    function build() {
      const counts = works && typeof works.counts === 'function' ? works.counts() : null;
      if (!counts || !(counts.all > 0) || typeof works.tabLink !== 'function') return;
      total = counts.all | 0;
      films = counts.video | 0;
      const found = TABS.map((tab, order) => ({ tab, order, n: counts[tab] | 0 }))
        .filter((row) => row.n > 0)
        .sort((a, b) => (b.n - a.n) || (a.order - b.order));
      if (!found.length) return;
      const max = found[0].n;
      const span = WIN1 - WIN0;
      const len = found.length > 1 ? span * SHARE : span;
      const gap = found.length > 1 ? (span - len) / (found.length - 1) : 0;
      const frag = document.createDocumentFragment();
      found.forEach((row, i) => {
        const li = make('li', 'sx-ai-row');
        const line = make('span', 'sx-ai-line');
        const arrow = make('i', 'sx-ai-arrow fa-solid fa-arrow-right');
        arrow.setAttribute('aria-hidden', 'true');
        const name = make('span', 'sx-ai-name');
        name.setAttribute('data-i18n', 'tab.' + row.tab);
        name.textContent = labelOf(row.tab);
        const track = make('span', 'sx-ai-track');
        track.setAttribute('aria-hidden', 'true');
        const bar = make('span', 'sx-ai-fill');
        track.appendChild(bar);
        const count = make('span', 'sx-ai-count sx-mono');
        count.setAttribute('aria-hidden', 'true');
        count.textContent = own(String(row.n));
        line.append(arrow, name, track, count);
        const a = works.tabLink(row.tab, line);
        a.classList.add('paper-decor', 'sx-ai-link');
        li.appendChild(a);
        li.style.setProperty('--sx-ai-v', (row.n / max).toFixed(4));
        frag.appendChild(li);
        Object.assign(row, {
          li, a, name, bar, countNode: count.firstChild, from: WIN0 + gap * i, len,
          e: -1, picks: null, imgs: [], cy: 0, x0: 0, x1: 0, nameEdge: 0
        });
      });
      rows = found;
      list.textContent = '';
      list.appendChild(frag);
      list.style.setProperty('--sx-ai-half', String(Math.ceil(found.length / 2)));
      list.classList.add('is-live');
      built = true;

      /* the total: rolled by the shared odometer (the evidence card's wheels) when it is there */
      if (totalEl) {
        totalEl.classList.add('sx-latin');
        const odometer = S.get('odometer');
        if (typeof odometer === 'function' && totalEl.parentNode) {
          const holder = totalEl.parentNode;
          totalEl.setAttribute('data-odo-to', String(total));
          textOf(totalEl).data = String(total);
          try {
            odo = odometer(sheet, ctx, { root: holder, selector: '[data-film-total]', window: [WIN0, WIN1] });
          } catch (error) { odo = null; }
        }
        if (!odo) {
          totalNode = textOf(totalEl);
          totalNode.data = String(total);
        }
      }
      relabel();
      columns(frame);
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- geometry (stage px), read in measure and on pointerenter ---------- */
    let SW = 0, SH = 0, k = 1, sLeft = 0, sTop = 0, rtl = false, rectAt = NaN;
    let dockX = 0, dockOK = false, side = 200, dockSide = 110, dockRoom = 0, listTop = 0;
    let cols = false;
    /* one column or two: by the height the stage really has, with a little slack before it
       turns back, so a window being resized never flickers between them */
    function columns(geom) {
      if (!geom || !rows.length) return;
      const height = stage.getBoundingClientRect().height;
      if (!height) return;
      /* a nearly square sheet has the width for two, as a wide one has */
      const low = geom.wide || (geom.phone && geom.cardW > geom.cardH * 0.85)
        ? (fine() ? ROW_POINTER : ROW_WIDE)
        /* Kurdish and Arabic letters reach higher and lower: their rows need a little more */
        : geom.phone ? (fine() ? ROW_POINTER + (document.documentElement.dir === 'rtl' ? 5 : 0) : ROW_UPRIGHT) : 0;
      const two = height / rows.length < low + (cols ? 2 : 0);
      if (two === cols) return;
      cols = two;
      stage.classList.toggle('is-cols', cols);
    }
    function layout() {
      const srect = stage.getBoundingClientRect();
      const sw = stage.clientWidth, sh = stage.clientHeight;
      if (!sw || !sh || !srect.width) { SW = 0; return; }
      SW = sw; SH = sh; k = srect.width / sw; sLeft = srect.left; sTop = srect.top; rectAt = window.scrollY;
      rtl = !!(ctx && typeof ctx.rtl === 'function' ? ctx.rtl() : document.documentElement.dir === 'rtl');
      const lrect = list.getBoundingClientRect();
      const ls = (lrect.left - srect.left) / k, le = (lrect.right - srect.left) / k;
      listTop = (lrect.top - srect.top) / k;
      rows.forEach((row) => {
        const rr = row.li.getBoundingClientRect();
        const nr = row.name.getBoundingClientRect();
        row.cy = (rr.top + rr.height / 2 - srect.top) / k;
        row.x0 = (rr.left - srect.left) / k;
        row.x1 = (rr.right - srect.left) / k;
        row.nameEdge = ((rtl ? nr.left : nr.right) - srect.left) / k;
      });
      /* the free space at the list's end side carries the preview where there is no pointer */
      const free = rtl ? ls : SW - le;
      dockOK = free >= 84;
      dockX = rtl ? ls / 2 : le + free / 2;
      side = clamp(SW * 0.17, 132, 250);
      dockSide = clamp(free * 0.8, 72, 150);
      dockRoom = free - 10;
    }
    let frame = null;        /* the engine's last geometry, for the chart that arrives after it */
    function measure(geom) {
      if (geom) frame = geom;
      columns(frame);
      layout();
      if (ctx && ctx.wake) ctx.wake();
    }

    /* ---------- the floating preview: a damped spring that leans into its own speed ---------- */
    const P = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0, s: 0, vs: 0, ts: 0 };
    let shownRow = null;       /* the row whose pictures the preview shows */
    let current = null;        /* { img, row, k } on top */
    let fading = [];           /* pictures with a running fade: { img, from, to, t0, dur, scale } */
    let zTop = 0;
    let cycleTimer = 0, cycleDue = false;
    let hoverRow = null, focusRow = null, pointerOn = false;

    function picksOf(row) {
      if (row.picks) return row.picks;
      const list2 = works && typeof works.byTab === 'function' ? works.byTab(row.tab) : [];
      let out = [];
      const count = Math.min(PICKS, list2.length);
      for (let j = 0; j < count; j++) out.push(list2[Math.floor(j * list2.length / count)]);
      /* the book row's covers are this card's own for the visit (works.deal) */
      if (works && typeof works.deal === 'function') out = works.deal(sheet, out);
      row.picks = out;
      return out;
    }
    function imageOf(row, j) {
      let img = row.imgs[j];
      if (img) return img;
      const work = picksOf(row)[j];
      if (!work) return null;
      img = make('img', 'sx-ai-pic');
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.width = work.w;
      img.height = work.h;
      img.src = works.thumb(work);
      img.__w = work.w || 1;
      img.__h = work.h || 1;
      row.imgs[j] = img;
      float.appendChild(img);
      return img;
    }
    const loaded = (img) => !!img && img.complete && img.naturalWidth > 0;

    /* every picture gets the same weight: a constant area, whatever its shape. Beside the list
       a wide one keeps to the free space: it lay over the counts, the very thing being told */
    function fit(img, s) {
      const ratio = img.__w / img.__h || 0.75;
      const area = s * s * 1.12;
      const most = !fine() && dockOK ? Math.min(s * 1.5, dockRoom) : s * 1.5;
      let h = Math.sqrt(area / ratio), w = h * ratio;
      if (w > most) { w = most; h = w / ratio; }
      if (h > s * 1.5) { h = s * 1.5; w = h * ratio; }
      put(img, 'width', w.toFixed(1) + 'px');
      put(img, 'height', h.toFixed(1) + 'px');
      img.__half = h / 2;
      put(img, 'margin-left', (-w / 2).toFixed(1) + 'px');
      put(img, 'margin-top', (-h / 2).toFixed(1) + 'px');
    }

    function present(row, j, fast, size) {
      const img = imageOf(row, j);
      if (!img) return;
      if (!loaded(img)) {
        const go = () => { if (shownRow === row && loaded(img) && (!current || current.img !== img)) { present(row, j, fast, size); if (ctx && ctx.wake) ctx.wake(); } };
        if (typeof img.decode === 'function') img.decode().then(go, () => {});
        else img.addEventListener('load', go, { once: true });
        return;
      }
      if (current && current.img === img) return;
      fit(img, size);
      const t0 = now();
      const quick = reduced();
      const from = Number(img.__op) || 0;
      put(img, 'z-index', String(++zTop));
      fading = fading.filter((f) => f.img !== img);
      fading.push({ img, from, to: 1, t0, dur: quick ? 0 : fast ? IN_FAST : IN, scale: from > 0.5 ? 1 : 1.07 });
      if (current) {
        const prev = current.img;
        /* only the picture going and the one coming: any older one still fading goes at once */
        fading = fading.filter((f) => {
          if (f.to === 0 && f.img !== prev && f.img !== img) {
            f.img.__op = 0;
            put(f.img, 'opacity', '0');
            put(f.img, 'transform', 'none');
            return false;
          }
          return true;
        });
        fading = fading.filter((f) => f.img !== prev);
        fading.push({ img: prev, from: Number(prev.__op) || 0, to: 0, t0: t0 + (fast || quick ? 0 : OUT_DELAY), dur: quick ? 0 : fast ? OUT_FAST : OUT, scale: 1 });
      }
      current = { img, row, j };
    }
    function stepFades(t) {
      let moving = false;
      fading = fading.filter((f) => {
        const u = f.dur > 0 ? clamp((t - f.t0) / f.dur, 0, 1) : 1;
        if (t < f.t0) { moving = true; return true; }
        const e = f.to > f.from ? outCubic(u) : u;
        const op = f.from + (f.to - f.from) * e;
        f.img.__op = op;
        put(f.img, 'opacity', op.toFixed(3));
        const sc = f.scale !== 1 ? f.scale + (1 - f.scale) * outCubic(u) : 1;
        put(f.img, 'transform', sc === 1 ? 'none' : 'scale(' + sc.toFixed(4) + ')');
        if (u < 1) { moving = true; return true; }
        return false;
      });
      return moving;
    }
    function clearPictures() {
      rows.forEach((row) => row.imgs.forEach((img) => {
        if (!img) return;
        img.__op = 0;
        put(img, 'opacity', '0');
        put(img, 'transform', 'none');
      }));
      fading = [];
      current = null;
    }

    function schedule() {
      clearTimeout(cycleTimer);
      if (reduced()) return;
      cycleTimer = setTimeout(() => { cycleDue = true; if (ctx && ctx.wake) ctx.wake(); }, CYCLE);
    }

    /* ---------- pointer and keyboard (desktop) ---------- */
    const rowOf = (target) => {
      const li = target && target.closest ? target.closest('.sx-ai-row') : null;
      return li ? rows.find((row) => row.li === li) || null : null;
    };
    /* the stage's place on screen, read again only when the page has scrolled since (an event
       read, never one in render): a pointer resting on the list while the card arrives */
    function readRect() {
      const r = stage.getBoundingClientRect();
      if (r.width && SW) { k = r.width / SW; sLeft = r.left; sTop = r.top; }
      rectAt = window.scrollY;
    }
    function toLocal(e) {
      if (window.scrollY !== rectAt) readRect();
      return { x: (e.clientX - sLeft) / k, y: (e.clientY - sTop) / k };
    }
    function onEnter(e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      readRect();
    }
    function onMove(e) {
      if ((e.pointerType !== 'mouse' && e.pointerType !== 'pen') || !fine() || !built) return;
      const l = toLocal(e);
      P.tx = l.x; P.ty = l.y;
      hoverRow = rowOf(e.target);
      pointerOn = true;
      if (ctx && ctx.wake) ctx.wake();
    }
    function onLeave(e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      hoverRow = null;
      pointerOn = false;
      if (ctx && ctx.wake) ctx.wake();
    }
    function onFocusIn(e) {
      const row = rowOf(e.target);
      let keyboard = false;
      try { keyboard = !!row && e.target.matches(':focus-visible'); } catch (error) { keyboard = !!row; }
      focusRow = keyboard ? row : null;
      if (ctx && ctx.wake) ctx.wake();
    }
    function onFocusOut(e) {
      if (e.relatedTarget && list.contains(e.relatedTarget)) return;
      focusRow = null;
      if (ctx && ctx.wake) ctx.wake();
    }
    list.addEventListener('pointerenter', onEnter, { passive: true });
    list.addEventListener('pointermove', onMove, { passive: true });
    list.addEventListener('pointerleave', onLeave, { passive: true });
    list.addEventListener('focusin', onFocusIn);
    list.addEventListener('focusout', onFocusOut);

    /* ---------- render ---------- */
    let lastP = -1;
    let springAcc = 0;
    let primed = false;
    function render(state) {
      const s = state || {};
      if (!built) return false;
      const p = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const active = s.active !== false;
      const dt = clamp(Number(s.dt) || 16.7, 1, 64);
      const t0 = now();
      /* each row's first picture is fetched and decoded as the card comes up, so the preview
         never opens on an empty pale frame */
      if (!primed && (s.active || (Number(s.enter) || 0) > 0)) {
        primed = true;
        rows.forEach((r) => {
          const im = imageOf(r, 0);
          if (im && typeof im.decode === 'function') im.decode().catch(() => {});
        });
      }

      /* the rows fill and roll in turn; the total rolls with them */
      if (p !== lastP) {
        rows.forEach((row) => {
          const e = Math.round(smooth01((p - row.from) / row.len) * 1e4) / 1e4;
          if (e === row.e) return;
          row.e = e;
          put(row.bar, 'transform', 'scaleX(' + e.toFixed(4) + ')');
          put(row.li, '--sx-ai-in', e.toFixed(3));
          const v = own(String(Math.round(row.n * e)));
          if (row.countNode && row.countNode.data !== v) row.countNode.data = v;
        });
        if (odo) odo.render({ p, ps: p });
        else if (totalNode) {
          const v = String(Math.round(total * smooth01((p - WIN0) / (WIN1 - WIN0))));
          if (totalNode.data !== v) totalNode.data = v;
        }
        lastP = p;
      }

      /* which row is active, and where the preview goes */
      const hover = fine() && SW > 0;
      let row = null, tx = P.tx, ty = P.ty, size = side;
      if (active && SW) {
        if (hover) {
          if (pointerOn && hoverRow) row = hoverRow;
          else if (focusRow) { row = focusRow; tx = focusRow.nameEdge + (rtl ? -1 : 1) * side * 0.62; ty = focusRow.cy; }
        } else if (dockOK && p > WIN0 && p < WIN1) {
          /* the row in the middle of its fill */
          const gap = rows.length > 1 ? (rows[1].from - rows[0].from) : 1;
          const i = clamp(Math.round((p - WIN0 - rows[0].len / 2) / gap), 0, rows.length - 1);
          row = rows[i];
          /* beside the first rows it stands no higher than the list: it lay on the line of facts */
          const pic = current && current.row === row ? current.img : row.imgs[0];
          tx = dockX; ty = Math.max(row.cy, listTop + ((pic && pic.__half) || dockSide * 0.75)); size = dockSide;
        }
      }
      if (focusRow && !hover && active && SW) { row = focusRow; tx = dockOK ? dockX : focusRow.nameEdge; ty = focusRow.cy; size = dockSide; }
      list.classList.toggle('is-hover', !!(hover && row));
      rows.forEach((r) => r.li.classList.toggle('is-on', r === row));

      if (row) {
        if (P.s < 0.05) { P.x = tx; P.y = ty; P.vx = 0; P.vy = 0; P.r = 0; }
        P.tx = tx; P.ty = ty; P.ts = 1;
        if (!float.classList.contains('is-shown')) float.classList.add('is-shown');
        if (row !== shownRow) {
          shownRow = row;
          cycleDue = false;
          present(row, 0, !!current, size);
          if (hover) schedule(); else clearTimeout(cycleTimer);
        } else if (cycleDue && hover) {
          cycleDue = false;
          const picks = picksOf(row);
          const at = current && current.row === row ? current.j : 0;
          for (let step = 1; step < picks.length; step++) {
            const j = (at + step) % picks.length;
            const img = imageOf(row, j);
            if (loaded(img)) { present(row, j, false, size); break; }
          }
          schedule();
        }
      } else {
        P.ts = 0;
        if (shownRow) { shownRow = null; clearTimeout(cycleTimer); cycleDue = false; }
      }

      /* the spring, in 60 Hz steps: time is gathered, so a 120 Hz screen runs it at the same
         pace (one step per frame ran it twice as fast there) */
      springAcc = Math.min(springAcc + dt, 4 * 16.67);
      let steps = 0;
      while (springAcc >= 16.66 && steps < 4) { springAcc -= 16.67; steps += 1; }
      for (let n = 0; n < steps; n++) {
        P.vx = (P.vx + (P.tx - P.x) * 0.085) * 0.75;
        P.vy = (P.vy + (P.ty - P.y) * 0.085) * 0.75;
        P.x += P.vx;
        P.y += P.vy;
        P.vs = (P.vs + (P.ts - P.s) * 0.13) * 0.68;
        P.s += P.vs;
        P.r += (clamp(P.vx * 0.38, -9, 9) - P.r) * 0.16;
      }
      const sc = Math.max(0, P.s);
      put(float, 'transform', 'translate3d(' + P.x.toFixed(2) + 'px,' + P.y.toFixed(2) + 'px,0) rotate(' + P.r.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')');
      const moving = Math.abs(P.tx - P.x) + Math.abs(P.ty - P.y) > 0.15 || Math.abs(P.vx) + Math.abs(P.vy) > 0.03
        || Math.abs(P.r) > 0.03 || Math.abs(P.ts - P.s) > 0.002 || Math.abs(P.vs) > 0.002;
      const fadingNow = stepFades(t0);
      if (!moving && P.ts === 0) {
        P.s = 0;
        if (float.classList.contains('is-shown')) { float.classList.remove('is-shown'); clearPictures(); }
      }
      return active && (moving || fadingNow);
    }

    function reset() {
      clearTimeout(cycleTimer);
      cycleDue = false;
      hoverRow = null; focusRow = null; pointerOn = false; shownRow = null;
      P.s = 0; P.ts = 0; P.vs = 0;
      float.classList.remove('is-shown');
      drop(float, 'transform');
      clearPictures();
      list.classList.remove('is-hover');
      rows.forEach((row) => {
        row.li.classList.remove('is-on');
        drop(row.bar, 'transform');
        drop(row.li, '--sx-ai-in');
        row.e = -1;
        if (row.countNode) row.countNode.data = own(String(row.n));
      });
      if (odo && typeof odo.reset === 'function') odo.reset();
      if (totalNode) totalNode.data = String(total);
      lastP = -1;
    }

    let unLanguage = null;
    if (ctx && typeof ctx.onLanguage === 'function') {
      unLanguage = ctx.onLanguage(() => { relabel(); if (ctx.wake) ctx.wake(); });
    }

    if (works && typeof works.ready === 'function') works.ready().then(build, () => {});

    return {
      measure,
      render,
      reset,
      /* a focused row lands on the finished chart */
      focusProgress() { return 1; },
      destroy() {
        list.removeEventListener('pointerenter', onEnter);
        list.removeEventListener('pointermove', onMove);
        list.removeEventListener('pointerleave', onLeave);
        list.removeEventListener('focusin', onFocusIn);
        list.removeEventListener('focusout', onFocusOut);
        if (typeof unLanguage === 'function') unLanguage();
        if (odo && typeof odo.destroy === 'function') odo.destroy();
        reset();
        stage.classList.remove('is-cols');
      }
    };
  });
})();
