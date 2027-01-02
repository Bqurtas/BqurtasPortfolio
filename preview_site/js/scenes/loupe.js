/* =========================================================
   Loupe — a print loupe over the lightbox image (catalogue X).
   Not a card scene: it starts as soon as the common scene chunk
   loads and lives inside #lbWrap, the site's own lightbox.

   On a desktop with a fine pointer, a clean round view follows
   the pointer over the open image and shows it magnified: no
   ring, no glass edge, one 1px hairline at 12% ink. The view
   reads the file the lightbox already shows (the /media original
   for gallery works); a thumbnail-sized image is replaced by its
   original on first hover. A small hint names the gesture until
   the loupe is first used. Touch never sees any of it.

   The lightbox is found by its id, watched with a
   MutationObserver on #lbOverlay's attributes only; the image is
   the one whose load event reaches #lbWrap. Geometry is read
   once per image (and after a resize), in a frame; one rAF that
   stops as soon as the loupe has settled.
   ========================================================= */
(function sceneLoupe() {
  'use strict';
  const doc = document;
  if (!doc.getElementById || doc.querySelector('.sx-loupe')) return;

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  /* sx.loupe.hint, the same words as _attic/scenes-src/loupe/i18n.json; the site
     dictionary wins once the integrator has merged them. */
  const HINT = {
    en: 'Inspect the print',
    ku: 'لە چاپەکە ورد ببەرەوە',
    kmr: 'Li çapê ji nêz ve binêre',
    ar: 'تفحّص الطباعة عن قرب',
    fr: 'Examiner l’impression',
    tr: 'Baskıyı yakından incele',
    sv: 'Granska trycket'
  };
  const lang = () => (doc.documentElement && doc.documentElement.dataset.lang) || 'en';
  const hintText = () => (window.BQ_DICT || {})['sx.loupe.hint'] || HINT[lang()] || HINT.en;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const THUMB = /^\/assets\/thumbs\/([A-Za-z0-9]+)\/([^/]+\.(?:webp|png|jpe?g|avif|gif))$/i;

  let overlay = null, wrap = null, loupe = null, canvas = null, g = null, hint = null, hintWords = null;
  let isOpen = false, used = false;
  let img = null;        // the lightbox image under the loupe
  let source = null;     // what the loupe draws: that image, or its original once loaded
  let probed = null;     // the image whose address was checked for a thumbnail
  let geo = null;        // geometry of the current image, read in a frame
  let dirty = true, drawn = '', fill = 'rgb(20, 20, 20)';
  let frame = 0, last = 0, px = 0, py = 0, sample = false;
  let paintedT = '', paintedO = '', paintedD = '';
  const L = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };

  const loaded = (el) => !!el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0;

  /* ---- geometry (reads only) ---------------------------------------- */
  function zoom() {
    if (!geo) return;
    /* The detail the file really holds: about one and a half times its pixels
       per screen pixel, never under 2x and never past 3.2x. */
    const natural = (loaded(source) ? source : img).naturalWidth || geo.cw;
    geo.m = clamp(1.5 * natural / geo.cw, 2, 3.2);
    drawn = '';
  }
  /* Stays dirty until the geometry is really read (an image still decoding is tried again). */
  function measure() {
    geo = null;
    if (!img || !img.isConnected || !loaded(img)) return;
    const box = img.getBoundingClientRect();
    const host = wrap.getBoundingClientRect();
    if (!box.width || !box.height) return;
    /* object-fit: contain — the picture inside the element's box */
    const k = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const cw = img.naturalWidth * k, ch = img.naturalHeight * k;
    const cx = (box.width - cw) / 2, cy = (box.height - ch) / 2;
    const D = Math.round(clamp(Math.min(cw * 0.4, ch * 0.34), 132, 240));
    const inner = D - 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = Math.max(1, Math.round(inner * dpr));
    geo = {
      left: box.left + cx, top: box.top + cy, cw, ch,
      ox: box.left - host.left - wrap.clientLeft + cx,
      oy: box.top - host.top - wrap.clientTop + cy,
      D, inner, c, m: 2
    };
    if (canvas.width !== c) { canvas.width = c; canvas.height = c; }
    dirty = false;
    zoom();
  }

  /* ---- paint (writes only) ------------------------------------------ */
  function write() {
    if (!geo) {
      if (paintedO !== '0') { loupe.style.opacity = '0'; paintedO = '0'; }
      return;
    }
    const size = geo.D + 'px';
    if (size !== paintedD) { loupe.style.width = size; loupe.style.height = size; paintedD = size; }
    const t = 'translate3d(' + (geo.ox + L.x - geo.D / 2).toFixed(2) + 'px,' + (geo.oy + L.y - geo.D / 2).toFixed(2)
      + 'px,0) scale(' + (0.86 + 0.14 * L.a).toFixed(4) + ')';
    if (t !== paintedT) { loupe.style.transform = t; paintedT = t; }
    const o = L.a < 0.003 ? '0' : L.a > 0.997 ? '1' : L.a.toFixed(3);
    if (o !== paintedO) { loupe.style.opacity = o; paintedO = o; }
  }
  function draw() {
    const src = loaded(source) ? source : img;
    if (!geo || !loaded(src)) return;
    const key = L.x.toFixed(1) + ' ' + L.y.toFixed(1) + ' ' + geo.m.toFixed(3) + ' ' + geo.c + ' ' + (src === img ? 0 : 1);
    if (key === drawn) return;
    drawn = key;
    const c = geo.c;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = fill;
    g.fillRect(0, 0, c, c);
    /* The square of the print under the pointer, read straight from the file. */
    const half = geo.inner / (2 * geo.m);
    const x0 = L.x - half, y0 = L.y - half;
    const ax = Math.max(0, x0), ay = Math.max(0, y0);
    const bx = Math.min(geo.cw, L.x + half), by = Math.min(geo.ch, L.y + half);
    if (bx <= ax || by <= ay) return;
    const kx = src.naturalWidth / geo.cw, ky = src.naturalHeight / geo.ch;
    const s = c / (2 * half);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    try {
      g.drawImage(src, ax * kx, ay * ky, (bx - ax) * kx, (by - ay) * ky, (ax - x0) * s, (ay - y0) * s, (bx - ax) * s, (by - ay) * s);
    } catch (error) { /* a file that cannot be drawn leaves the plain view */ }
  }

  function step(now) {
    frame = 0;
    if (dirty) measure();
    if (!geo) { L.a = 0; L.ta = 0; last = 0; write(); return; }
    if (sample) {
      sample = false;
      L.tx = clamp(px - geo.left, 0, geo.cw);
      L.ty = clamp(py - geo.top, 0, geo.ch);
      if (L.a < 0.04) { L.x = L.tx; L.y = L.ty; }
    }
    const dt = last ? clamp((now - last) / 1000, 1 / 240, 1 / 20) : 1 / 60;
    last = now;
    const ease = (r) => 1 - Math.pow(1 - r, dt * 60);
    L.x += (L.tx - L.x) * ease(0.34);
    L.y += (L.ty - L.y) * ease(0.34);
    L.a += (L.ta - L.a) * ease(L.ta > L.a ? 0.22 : 0.3);
    const busy = Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > 0.1 || Math.abs(L.ta - L.a) > 0.003;
    if (!busy) { L.x = L.tx; L.y = L.ty; L.a = L.ta; }
    write();
    if (L.a > 0.003) draw();
    if (busy) frame = requestAnimationFrame(step);
    else last = 0;
  }
  const kick = () => { if (!frame && loupe) frame = requestAnimationFrame(step); };
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    L.a = 0;
    L.ta = 0;
    sample = false;
    write();
  }

  /* ---- state -------------------------------------------------------- */
  function showHint(on) {
    if (hint) hint.classList.toggle('is-on', !!on);
  }
  function refreshHint() {
    showHint(isOpen && !used && fine.matches && loaded(img));
  }
  /* A new picture: the loupe leaves at once (its place belonged to the last one)
     and comes back with the next pointer move. */
  function setImage(el) {
    if (el === img) return;
    img = el;
    source = el;
    geo = null;
    dirty = true;
    drawn = '';
    L.a = 0;
    L.ta = 0;
    sample = false;
    write();
  }
  /* A thumbnail in the lightbox: the loupe reads its /media original instead. */
  function upgradeSource() {
    if (!img || probed === img) return;
    probed = img;
    let path = '';
    try { path = new URL(img.currentSrc || img.src || '', window.location.href).pathname; } catch (error) { return; }
    const m = THUMB.exec(path);
    if (!m) return;
    const owner = img;
    const original = new Image();
    original.decoding = 'async';
    original.onload = () => {
      if (img !== owner) return;
      source = original;
      zoom();
      kick();
    };
    original.src = '/media/' + m[1] + '/' + m[2];
  }
  function want(on) {
    if (on) {
      if (!used) { used = true; showHint(false); }
      upgradeSource();
    }
    const target = on ? 1 : 0;
    if (L.ta === target && !sample) return;
    L.ta = target;
    kick();
  }
  function sync() {
    const now = overlay.classList.contains('is-open');
    if (now === isOpen) return;
    isOpen = now;
    if (isOpen) {
      used = false;
      const media = wrap.querySelector(':scope > img, :scope > video');
      setImage(media && media.tagName === 'IMG' ? media : null);
      refreshHint();
    } else {
      setImage(null);
      showHint(false);
      stop();
    }
  }

  /* ---- events ------------------------------------------------------- */
  function onPointer(event) {
    if (!isOpen) return;
    if (event.pointerType === 'touch' || !fine.matches) { want(false); return; }
    if (!img || event.target !== img || !loaded(img)) { want(false); return; }
    px = event.clientX;
    py = event.clientY;
    sample = true;
    want(true);
  }
  /* Every new picture the lightbox shows loads inside #lbWrap. */
  function onMedia(event) {
    const media = event.target;
    if (!media || media.parentNode !== wrap) return;
    if (media.tagName === 'IMG') { setImage(media); dirty = true; }
    else if (media.tagName === 'VIDEO') setImage(null);
    refreshHint();
  }

  function attach(el) {
    if (overlay || !el) return;
    const host = doc.getElementById('lbWrap') || el.querySelector('.lb-img-wrap');
    if (!host) return;
    const surface = doc.createElement('canvas');
    const context = surface.getContext && surface.getContext('2d');
    if (!context) return;
    overlay = el;
    wrap = host;
    canvas = surface;
    g = context;
    loupe = doc.createElement('div');
    loupe.className = 'sx-loupe';
    loupe.setAttribute('aria-hidden', 'true');
    loupe.appendChild(canvas);
    hint = doc.createElement('span');
    hint.className = 'sx-loupe-hint';
    hint.setAttribute('aria-hidden', 'true');
    hintWords = doc.createTextNode(hintText());
    hint.appendChild(hintWords);
    wrap.appendChild(loupe);
    wrap.appendChild(hint);
    /* Transparent prints sit on the lightbox's own backdrop, inside the loupe too. */
    const tone = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(getComputedStyle(overlay).backgroundColor || '');
    if (tone) fill = 'rgb(' + tone[1] + ', ' + tone[2] + ', ' + tone[3] + ')';

    wrap.addEventListener('pointermove', onPointer, { passive: true });
    wrap.addEventListener('pointerover', onPointer, { passive: true });
    wrap.addEventListener('pointerleave', () => want(false), { passive: true });
    wrap.addEventListener('pointerdown', (event) => { if (event.pointerType === 'touch') want(false); }, { passive: true });
    wrap.addEventListener('load', onMedia, true);
    wrap.addEventListener('loadeddata', onMedia, true);
    if (typeof MutationObserver === 'function') {
      new MutationObserver(sync).observe(overlay, { attributes: true, attributeFilter: ['class'] });
    }
    sync();
  }

  doc.addEventListener('bq:language', () => { if (hintWords) hintWords.data = hintText(); });
  window.addEventListener('resize', () => { dirty = true; if (L.a > 0) kick(); }, { passive: true });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && loupe) stop(); });
  window.addEventListener('blur', () => { if (loupe) stop(); });
  if (fine.addEventListener) fine.addEventListener('change', () => { if (loupe) { stop(); refreshHint(); } });

  /* The lightbox is built once, after the gallery's manifest; if it is not there
     yet, its first opening brings it (the event fires before it shows). */
  const ready = doc.getElementById('lbOverlay');
  if (ready) attach(ready);
  else {
    const first = () => {
      const el = doc.getElementById('lbOverlay');
      if (!el) return;
      doc.removeEventListener('bq:lightbox-open', first);
      attach(el);
    };
    doc.addEventListener('bq:lightbox-open', first);
  }
})();
