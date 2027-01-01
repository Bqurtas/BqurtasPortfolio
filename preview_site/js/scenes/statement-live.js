/* Scene: statement-live (catalogue A, LIVING TYPE, with its books) — the home's #statement card
   (home chunk). The site's sentence, "From Erbil I shape identities, books and images that stay
   in the mind long after the page is closed.", alone and very large (sx.statement.line, seven
   languages). The heading keeps the words for screen readers and for the rest state; the scene
   sets the same sentence again as letters (Latin) or whole words (Sorani and Arabic, so their
   letters stay joined) in an aria-hidden copy, and sets real book covers between its words in
   three places, as the old home statement did (main 5f775a3): one after the city, one just
   before the word for books, one by "the page".

   p 0 -> 1 (one p for the type and the books):
   - One wave of weight crosses the sentence in reading order, from its first letter to its last:
     light ahead of it (Fraunces 300 / Kufi 400), heavy at its crest (700), light again behind it.
     At p = 0 and at p = 1 (the card's rest and its hold) the whole sentence rests light.
   - Each book opens in the line as the wave reaches it: the words part by the width of a cover
     and the cover swings open on its spine (on the side the line reads from) until it lies flat.
     At p = 0 every book is closed (the plain sentence); from the crest's passing on it is open.
   - Once open, a book turns to another cover now and then as the scroll goes on: the cover
     swings away on its spine and the next one lies under it (the last stretch of p turns
     nothing, so p = 1 always rests on whole covers). Scrolling back turns them back.
   - While the page rests on the card (active, no Reduce Motion), the open books take turns to
     turn a cover by themselves, one every few seconds; this time-based extra lands and stops as
     soon as the card is not active.
   The covers are the gallery's book covers, a new order on each visit, cropped to the cover alone,
   flat, decorative (aria-hidden, alt=""): the owner's own choice when the stage names one
   (data-sl-covers="coll/index …", the works' own page numbers), otherwise every book cover
   (window.__bqWorks byTab('book')).
   Fine pointer (desktop): the letters near the pointer gain weight on a slightly under-damped
   spring (it breathes, then rests); the frames stop once every spring has settled.
   Measured once per size, language and font load: the type is fitted to the stage (only ever
   made smaller than the CSS size), the resting line breaks are locked with every book open (a
   one-letter word, "I", "û", "i", "و", or a short article or preposition, "the", "in", "لە",
   "في", never ends a line: it is glued to the word after it, as a book is glued to its word;
   the Sorani "و" never starts one either; and of the settings with the fewest lines, one that
   leaves a word alone on a line, or a line half empty, costs more), and the centre of every
   letter is read for the pointer. Where two covers come to stand over one another in
   neighbouring lines they are cut lower (.is-close) and keep a word space between them. In a low, wide window the sentence is
   the whole picture: there the scene looks for the number of lines at which the type grows
   largest, so it fills the sheet's height or its width. render() writes CSSOM only (letter
   weights, each book's opening, its leaves' swing), change-detected, and reads no layout. */
(function sceneStatementLive() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('statement-live')) return;

  const JOINED = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
  const LATIN = { lo: 300, hi: 700 };   // Fraunces, the site's files
  const KUFI = { lo: 400, hi: 700 };    // Noto Kufi Arabic, the site's files
  const WAVE_FROM = 0.03;               // p where the crest meets the first letter...
  const WAVE_TO = 0.95;                 // ...and where it has left the last one
  const K = 140;                        // the pointer's spring
  const C = 17;
  const FIT_H = 0.9;                    // the sentence's share of the stage's height, at most
  const FIT_W = 0.9;                    // ...and of its width, where it fills the sheet (the wave's heavier letters widen a line)

  /* The sentence with its places, as the old home statement set it (recent-work.js LINES at main
     5f775a3; without the {} each line is sx.statement.line). Three of the four places hold a book:
     in every language the second one comes just before the word for books, the last by the page. */
  const LINES = {
    en: 'From Erbil {} I shape identities, {} books and images {} that stay in the mind long after the page {} is closed.',
    ku: 'لە هەولێرەوە {} ناسنامە، {} کتێب و وێنە دروست دەکەم {} کە دوای داخستنی لاپەڕەکەش {} لە بیردا دەمێننەوە.',
    kmr: 'Ji Hewlêrê {} ez nasname, {} pirtûk û wêneyan çêdikim {} ku piştî girtina rûpelê jî {} di bîrê de dimînin.',
    ar: 'من أربيل {} أصمّم هويات، {} كتبًا وصورًا {} تبقى في الذاكرة طويلًا بعد أن {} تُطوى الصفحة.',
    fr: 'Depuis Erbil, {} je façonne des identités, {} des livres et des images {} qui restent en mémoire bien après que la page {} s’est refermée.',
    tr: 'Erbil’den {} kimlikler, {} kitaplar ve görseller tasarlıyorum; {} sayfa kapandıktan çok sonra da {} akılda kalanlar.',
    sv: 'Från Erbil {} formar jag identiteter, {} böcker och bilder {} som stannar i minnet långt efter att sidan {} har stängts.',
  };
  const BOOK_GAPS = [0, 1, 3];

  const OPEN_LEAD = 1;       // a book starts to open as the front of the wave reaches it...
  const OPEN_SPAN = 1.6;     // ...and lies open once the crest is just past it (in half-widths of the wave)
  const TURN_EVERY = 0.16;   // p, at least, between two turns of an open book
  const TURN_SHARE = 0.4;    // the share of that stretch the turn itself takes (it ends the stretch)
  const TURN_REST = 0.04;    // the end of p turns nothing: p = 1 rests on whole covers
  const PERSPECTIVE = 0.36;  // a cover's width over the distance it is seen from, as it swings
  const IDLE_START = 1400;   // ms of rest before the first cover turns by itself
  const IDLE_EVERY = 2600;   // ms from one resting turn to the next (one book at a time)
  const IDLE_TURN = 900;     // ms a resting turn takes
  const RING = 4;            // pictures per book: the cover before, the cover, the next two
  const COVER_RATIO = 320 / 500;  // the mock-up files (617 x 964) whose cover the CSS crops out

  const LONE = 0.25;         // a line holding one word costs as much as one left half empty...
  const SHORT = 0.42;        // ...and so does a line of small words no longer than one
  const NEAR = 0.3;          // em: covers of neighbouring lines closer than this, side to side, read as one picture
  const UNEVEN = 0.7;        // the shortest line over the longest: under this a setting looks ragged
  /* a low, wide window: how far the type may give way (of the largest it could be) for a better
     setting, and what covers that touch and uneven lines cost in that trade */
  const GIVE = 0.84;
  const TOUCH = 0.1;
  const RAGGED = 0.14;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  /* a one-letter word ("I", "û", "i", "و"): it never ends a line */
  const lone = (word) => Array.from(word.replace(/[.,;:!?،؛…’'"«»]/g, '')).length === 1;
  /* the short articles and prepositions of each language: like a one-letter word, they never
     end a line ("in the / mind", not "in the mind" parted after "the"; Sorani "لە / بیردا") */
  const STICK = {
    en: ['the', 'a', 'an', 'in', 'of', 'to'],
    fr: ['la', 'le', 'les', 'de', 'des', 'du', 'en'],
    sv: ['att'],
    kmr: ['di', 'ji'],
    tr: [],
    ku: ['لە', 'بە'],
    ar: ['في', 'من', 'أن'],
  };
  const easeTurn = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

  /* every language's plain sentence and the word each book stands before */
  const PLANS = {};
  Object.keys(LINES).forEach((lang) => {
    const words = [];
    const gaps = [];
    LINES[lang].split('{}').forEach((part, i, parts) => {
      part.trim().split(/\s+/).filter(Boolean).forEach((word) => words.push(word));
      if (i < parts.length - 1) gaps.push(words.length);
    });
    PLANS[lang] = { text: words.join(' '), at: BOOK_GAPS.map((g) => gaps[g]) };
  });
  /* a wording the table does not know keeps the books at the same share of its words */
  const placesFor = (lang, text, count) => {
    const plan = PLANS[lang];
    if (plan && plan.text === text) return plan.at.slice();
    const base = PLANS.en;
    const total = base.text.split(' ').length;
    const at = [];
    base.at.forEach((word) => {
      const k = clamp(Math.round((word / total) * count), 1, count - 1);
      if (count > 1 && (!at.length || k > at[at.length - 1])) at.push(k);
    });
    return at;
  };

  /* The angle a cover swings to on its spine so that, seen in perspective, it is exactly f of its
     width wide: cos a = f (1 + r sin a), r = width / distance. */
  const swing = (f) => {
    if (f >= 0.9999) return 0;
    if (f <= 0) return 90;
    const a = f * PERSPECTIVE;
    const R = Math.sqrt(1 + a * a);
    return ((Math.acos(clamp(f / R, -1, 1)) - Math.atan(a)) * 180) / Math.PI;
  };

  S.define('statement-live', function statementLive(sheet, ctx) {
    const doc = document;
    const paper = (ctx && ctx.paper) || sheet;
    const stage = (ctx && ctx.stage) || paper.querySelector('.sx-sl-stage');
    const line = stage ? stage.querySelector('.sx-sl-line') : null;
    if (!stage || !line) return { render() { return false; } };

    const copy = doc.createElement('p');
    copy.className = 'sx-sl-type paper-decor';
    copy.setAttribute('aria-hidden', 'true');
    line.insertAdjacentElement('afterend', copy);

    /* The books, built once and moved into the sentence on every build. A book is a slot in the
       line (its width opens with p) holding a ring of leaves, one cover each. */
    const books = BOOK_GAPS.map((gap, k) => {
      const el = doc.createElement('span');
      el.className = 'sx-sl-book paper-decor';
      el.setAttribute('aria-hidden', 'true');
      const slots = [];
      for (let r = 0; r < RING; r += 1) {
        const leaf = doc.createElement('span');
        leaf.className = 'sx-sl-leaf';
        const img = doc.createElement('img');
        img.className = 'sx-sl-cover';
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        leaf.appendChild(img);
        el.appendChild(leaf);
        slots.push({ leaf, img, m: -1, ready: false });
      }
      /* b: the letter (unit) the book stands before; pFull: p where it lies open;
         turns/every: its turns with the scroll; idle: the turns it took at rest; n: its cover */
      return { k, el, slots, b: -1, pFull: 2, turns: 0, every: 1, idle: 0, n: -1, o: 0, ok: false };
    });

    let text = '';
    let rtl = false;
    let units = [];
    let items = [];            // what the lines are made of: words, and a book with its word
    let half = 6;              // half the wave's width, in units
    let reach = 200;           // the pointer's reach, in the stage's layout pixels
    let locked = false;
    let phone = false;         // the window's class (measure): upright, or low and wide
    let wide = false;
    let cut = '';              // the letters' optical size, as a font setting
    let zoom = 1;              // the paper's scale (--bq-paper-fit): how much larger they are seen
    let origin = null;         // the stage on screen: left, top, k (screen px per layout px), at
    let ptr = null;
    let springs = false;       // a spring is still moving
    let lifted = false;        // a letter still carries the pointer's weight
    let last = null;
    let lastPs = -1;
    let tPrev = 0;
    let relockFrame = 0;
    let depth = 300;           // the distance a cover is seen from as it swings, px

    let covers = [];           // the book covers' thumbnails, in this visit's order
    let primed = false;        // the card is near: its covers may load
    let loadQueued = false;
    let dirty = false;         // a cover arrived, or a resting turn landed: paint the books
    let rest = null;           // the resting turn under way: { k, from, t }
    let restNext = 0;          // the book that turns next at rest
    let restAt = 0;            // the earliest time the next resting turn may start
    let restTimer = 0;
    let wasActive = false;

    const memo = new WeakMap();
    const put = (el, prop, value) => {
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      if (m[prop] === value) return;
      m[prop] = value;
      if (prop.charCodeAt(0) === 45) {
        if (value === '') el.style.removeProperty(prop);
        else el.style.setProperty(prop, value);
      } else {
        el.style[prop] = value;
      }
    };

    const wake = () => { if (ctx && ctx.wake) ctx.wake(); };
    const isRtl = () => {
      try { return Boolean(ctx && typeof ctx.rtl === 'function' ? ctx.rtl() : doc.documentElement.dir === 'rtl'); } catch (error) { return false; }
    };
    const langOf = () => {
      try { return (ctx && typeof ctx.lang === 'function' ? ctx.lang() : doc.documentElement.dataset.lang) || 'en'; } catch (error) { return 'en'; }
    };
    const reduced = () => {
      try { return Boolean(ctx && typeof ctx.reduced === 'function' && ctx.reduced()); } catch (error) { return false; }
    };
    const unit = (el, range) => ({ el, lo: range.lo, hi: range.hi, x: 0, y: 0, w: -1, s: 0, v: 0 });

    /* ---- the covers: the owner's choice (data-sl-covers on the stage: "coll/index …", the
       works' own page numbers) or every book cover of the gallery; a new order on each visit ---- */
    const fill = () => {
      const works = (ctx && ctx.works) || window.__bqWorks;
      if (!works || typeof works.ready !== 'function') return;
      works.ready().then(() => {
        const chosen = (stage.getAttribute('data-sl-covers') || '').trim();
        let list = chosen && typeof works.pick === 'function' ? works.pick(chosen.split(/\s+/)) : [];
        if (!list.length && typeof works.byTab === 'function') list = works.byTab('book');
        const urls = [];
        list.forEach((work) => {
          if (!work || work.type !== 'image' || !(work.w > 0 && work.h > 0)) return;
          /* the mock-up files only: the CSS crops their cover out */
          if (Math.abs(work.w / work.h - COVER_RATIO) > 0.006) return;
          const url = typeof works.thumb === 'function' ? works.thumb(work) : '';
          if (url) urls.push(url);
        });
        for (let i = urls.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          const t = urls[i];
          urls[i] = urls[j];
          urls[j] = t;
        }
        if (!urls.length) return;
        covers = urls;
        dirty = true;
        queueLoad();
        wake();
      }, () => {});
    };
    const coverAt = (k, m) => {
      const n = covers.length;
      return n ? covers[(((k + BOOK_GAPS.length * m) % n) + n) % n] : '';
    };
    /* Each book keeps the cover before its own and the next two decoded, so a turn either way
       never shows a blank leaf. Runs outside render (a microtask after it). */
    const load = () => {
      loadQueued = false;
      if (!primed || !covers.length) return;
      books.forEach((book) => {
        const n = Math.max(0, book.n);
        for (let m = Math.max(0, n - 1); m <= n + 2; m += 1) {
          const slot = book.slots[m % RING];
          if (slot.m === m) continue;
          slot.m = m;
          slot.ready = false;
          const img = slot.img;
          const done = () => {
            if (slot.m !== m) return;
            slot.ready = true;
            dirty = true;
            wake();
          };
          img.src = coverAt(book.k, m);
          if (typeof img.decode === 'function') img.decode().then(done, done);
          else if (img.complete) done();
          else {
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          }
        }
      });
    };
    const queueLoad = () => {
      if (loadQueued) return;
      loadQueued = true;
      Promise.resolve().then(load);
    };

    /* ---- the copy, from the heading's text (the language writes the heading) ---- */
    const schedule = () => {
      const n = units.length;
      const span = Math.max(1, n - 1 + 2 * half);
      books.forEach((book) => {
        if (book.b < 0) {
          book.pFull = 2;
          book.turns = 0;
          return;
        }
        const crest = book.b - 0.5 + (OPEN_SPAN - OPEN_LEAD) * half;
        book.pFull = WAVE_FROM + clamp((crest + half) / span, 0, 1) * (WAVE_TO - WAVE_FROM);
        const room = 1 - TURN_REST - book.pFull;
        book.turns = room > 0 ? Math.floor(room / TURN_EVERY) : 0;
        book.every = book.turns ? room / book.turns : 1;
      });
    };

    const build = () => {
      const next = (line.textContent || '').replace(/\s+/g, ' ').trim();
      const dir = isRtl();
      if (next === text && dir === rtl && units.length) return false;
      text = next;
      rtl = dir;
      books.forEach((book) => { if (book.el.parentNode) book.el.parentNode.removeChild(book.el); book.b = -1; });
      copy.textContent = '';
      units = [];
      items = [];
      locked = false;
      lastPs = -1;
      if (!text) return true;
      const list = text.split(' ');
      const lang = langOf();
      const at = placesFor(lang, text, list.length);
      const stick = STICK[lang] || [];
      const sticky = (word) => lone(word) || stick.includes(word.toLowerCase());
      const frag = doc.createDocumentFragment();
      let joined = 0;
      /* a group still open: its last word has one letter, or is a short article or
         preposition, and takes the next word with it */
      let hold = null;
      list.forEach((word, k) => {
        const w = doc.createElement('span');
        w.className = 'sx-sl-w';
        const first = units.length;
        if (JOINED.test(word)) {
          w.classList.add('sx-sl-u');
          w.textContent = word;
          units.push(unit(w, KUFI));
          joined += 1;
        } else {
          const range = rtl ? KUFI : LATIN;
          Array.from(word).forEach((ch) => {
            const u = doc.createElement('span');
            u.className = 'sx-sl-u';
            u.textContent = ch;
            w.appendChild(u);
            units.push(unit(u, range));
          });
        }
        const j = at.indexOf(k);
        const book = j >= 0 ? books[j] : null;
        /* the book and the word it stands before never part at a line's end, nor a one-letter
           word and the word after it: they share one unbreakable group */
        let g = hold;
        if (!g && word === 'و' && items.length) {
          /* the lone «و» never starts a line: it stays with the word before it as well */
          const before = items[items.length - 1];
          g = before;
          if (!before.classList.contains('sx-sl-g')) {
            g = doc.createElement('span');
            g.className = 'sx-sl-g';
            before.replaceWith(g);
            g.appendChild(before);
            items[items.length - 1] = g;
          }
        }
        if (g) {
          g.appendChild(doc.createTextNode(' '));
        } else {
          if (k) frag.appendChild(doc.createTextNode(' '));
          if (book || sticky(word)) {
            g = doc.createElement('span');
            g.className = 'sx-sl-g';
            items.push(g);
            frag.appendChild(g);
          }
        }
        if (book) {
          g.appendChild(book.el);
          book.b = first;
        }
        if (g) {
          g.appendChild(w);
        } else {
          items.push(w);
          frag.appendChild(w);
        }
        hold = sticky(word) ? g : null;
      });
      copy.appendChild(frag);
      const n = units.length;
      half = joined > n / 2 ? clamp(n * 0.12, 1.4, 3) : clamp(n * 0.1, 5, 12);
      schedule();
      return true;
    };

    /* Fraunces draws its letters finer and narrower the larger they are seen. On a zoomed paper a
       browser reckons that size now with the zoom and now without it, and keeps what it found:
       a tablet turned on its side had its sentence a sixth wider, and in five lines where a new
       visit set four. So the size they are seen at is said outright (px is the size set). */
    const trim = (px) => {
      cut = rtl ? '' : '"opsz" ' + clamp(px * zoom, 9, 144).toFixed(2);
      copy.style.fontVariationSettings = cut;
    };

    /* What the lines are made of at the size the type has now, in em: each item's width, the
       covers inside it (from its start side), and the space between two items. Measure time only. */
    const read = (spaceEm) => {
      const sr = stage.getBoundingClientRect();
      const k = sr.width / (stage.offsetWidth || sr.width || 1) || 1;
      let fontPx = 60;
      let pitch = 1.08;
      try {
        const cs = getComputedStyle(copy);
        fontPx = parseFloat(cs.fontSize) || 60;
        pitch = (parseFloat(cs.lineHeight) || fontPx * 1.08) / fontPx;
      } catch (error) { /* keep */ }
      const em = k * fontPx;
      let tall = 0;
      const spots = items.map(() => []);
      const widths = items.map((el, i) => {
        const r = el.getBoundingClientRect();
        el.querySelectorAll('.sx-sl-book').forEach((book) => {
          const b = book.getBoundingClientRect();
          const a = (rtl ? r.right - b.right : b.left - r.left) / em;
          spots[i].push([a, a + b.width / em]);
          tall = Math.max(tall, b.height / em);
        });
        return r.width / em;
      });
      /* tight: a cover fills its line, so covers of two neighbouring lines touch */
      return { widths, spots, space: spaceEm, fontPx, pitch, tight: tall > pitch - 0.1 };
    };

    /* The items in n lines no wider than room: the most even setting, the least sum of the
       squared room each line leaves, where a line holding a single word (or a single book with
       its word) costs more; with apart, so do two covers that would touch in neighbouring lines.
       CSS balance would do the first part up to six lines; a phone sets seven or eight.
       -> { starts, cost, even, touching }, or null where no such setting exists. */
    const setIn = (n, m, room, apart) => {
      const M = m.widths.length;
      const pre = [0];
      for (let i = 0; i < M; i += 1) pre.push(pre[i] + m.widths[i]);
      const span = (i, j) => pre[j + 1] - pre[i] + (j - i) * m.space;
      const price = (w, i, j) => (room - w) * (room - w) + ((i === j && M > 1) || w < SHORT * room ? LONE * room * room : 0);
      /* the covers of the line i..j, from the middle every line is centred on */
      const placed = (i, j) => {
        const out = [];
        const from = -span(i, j) / 2;
        for (let x = i; x <= j; x += 1) {
          m.spots[x].forEach(([a, b]) => {
            const at = from + pre[x] - pre[i] + (x - i) * m.space;
            out.push([at + a, at + b]);
          });
        }
        return out;
      };
      const touches = (s, i, j) => {
        if (!m.tight) return 0;
        const under = placed(i, j);
        let hits = 0;
        if (under.length) placed(s.i, s.j).forEach((p) => under.forEach((q) => { if (Math.max(p[0], q[0]) - Math.min(p[1], q[1]) < NEAR) hits += 1; }));
        return hits;
      };
      const slack = room + 0.5 / m.fontPx;
      let layer = [];
      for (let j = 0; j < M; j += 1) {
        const w = span(0, j);
        if (w > slack) break;
        layer.push({ i: 0, j, w, cost: price(w, 0, j), hits: 0, from: null });
      }
      for (let l = 1; l < n; l += 1) {
        const best = new Map();
        layer.forEach((s) => {
          const i = s.j + 1;
          for (let j = i; j < M; j += 1) {
            const w = span(i, j);
            if (w > slack) break;
            const hits = touches(s, i, j);
            const cost = s.cost + price(w, i, j) + (apart ? hits * room * room : 0);
            const old = best.get(i * M + j);
            if (!old || cost < old.cost) best.set(i * M + j, { i, j, w, cost, hits: s.hits + hits, from: s });
          }
        });
        layer = Array.from(best.values());
      }
      const end = layer.reduce((a, s) => (s.j === M - 1 && (!a || s.cost < a.cost) ? s : a), null);
      if (!end) return null;
      const starts = [];
      let most = 0;
      let least = Infinity;
      for (let s = end; s; s = s.from) {
        if (s.from) starts.unshift(items[s.i]);
        most = Math.max(most, s.w);
        least = Math.min(least, s.w);
      }
      return { starts, cost: end.cost, even: least / most, touching: end.hits };
    };

    /* the fewest lines no wider than room */
    const fewest = (m, room) => {
      let count = 1;
      let run = 0;
      m.widths.forEach((w) => {
        if (run > 0 && run + m.space + w > room + 0.5 / m.fontPx) {
          count += 1;
          run = w;
        } else {
          run += (run > 0 ? m.space : 0) + w;
        }
      });
      return count;
    };
    /* how narrow the widest of n lines can be */
    const narrowest = (m, n) => {
      let lo = Math.max.apply(null, m.widths);
      let hi = m.widths.reduce((sum, w) => sum + w + m.space, 0);
      for (let i = 0; i < 24; i += 1) {
        const mid = (lo + hi) / 2;
        if (fewest(m, mid) <= n) hi = mid;
        else lo = mid;
      }
      return hi;
    };

    /* A low, wide window: the size, and the number of lines, at which the sentence fills W x H
       (layout px) best. The largest type wins, unless a slightly smaller one sets clearly better
       lines or keeps two covers apart. */
    const largest = (m, W, H) => {
      const tops = m.widths.map((w, i) => Math.min(W / narrowest(m, i + 1), H / ((i + 1) * m.pitch)));
      const top = Math.max.apply(null, tops);
      let pick = null;
      tops.forEach((max, i) => {
        for (let size = max; size >= top * GIVE; size *= 0.98) {
          const set = setIn(i + 1, m, W / size, true);
          if (!set) continue;
          const score = size / top - (set.touching ? TOUCH : 0) - RAGGED * (1 - set.even);
          if (!pick || score > pick.score) pick = { score, size, n: i + 1, set };
        }
      });
      return pick;
    };

    /* Fit, set the resting lines (every book open), read every centre. Measure time only. */
    const lock = () => {
      if (!units.length) { locked = false; return; }
      copy.classList.add('sx-measuring');
      copy.classList.remove('sx-set', 'is-close');
      units.forEach((u) => {
        if (u.w !== -1 && u.w !== u.lo) u.el.style.fontVariationSettings = '';
        u.w = -1;
      });
      stage.style.removeProperty('--sx-sl-k');
      let sr = stage.getBoundingClientRect();
      let k = sr.width / (stage.offsetWidth || sr.width || 1) || 1;
      let fontPx = 60;
      try { fontPx = parseFloat(getComputedStyle(copy).fontSize) || 60; } catch (error) { fontPx = 60; }
      trim(fontPx);

      /* a book keeps a word space on either side: the space this face sets between two words */
      let spaceEm = rtl ? 0.3 : 0.16;
      for (let i = 0; i + 1 < items.length; i += 1) {
        const a = items[i];
        const b = items[i + 1];
        if (a.classList.contains('sx-sl-g') || b.classList.contains('sx-sl-g')) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (!ra.width || !rb.width || Math.abs(ra.top - rb.top) > ra.height * 0.3) continue;
        const gap = Math.max(rb.left - ra.right, ra.left - rb.right) / k;
        if (gap > 0 && gap < fontPx) {
          spaceEm = gap / fontPx;
          put(copy, '--sx-sl-bg', spaceEm.toFixed(4) + 'em');
        }
        break;
      }

      let set = null;
      if (wide && stage.offsetWidth > 0 && stage.offsetHeight > 0) {
        /* as large as the sheet allows; the face is drawn finer the larger it is (its optical
           size), so its widths are read again at the size found */
        const base = fontPx;
        const W = stage.offsetWidth * FIT_W;
        const H = stage.offsetHeight * FIT_H;
        for (let i = 0; i < 4; i += 1) {
          const m = read(spaceEm);
          const pick = largest(m, W, H);
          if (!pick) break;
          set = pick.set;
          fontPx = m.fontPx;
          if (Math.abs(pick.size / m.fontPx - 1) < 0.004) break;
          fontPx = pick.size;
          stage.style.setProperty('--sx-sl-k', (pick.size / base).toFixed(4));
          trim(fontPx);
        }
      } else {
        /* the CSS size, made smaller only when this language would not fit the stage */
        let fit = 1;
        for (let i = 0; i < 4 && sr.width > 0 && sr.height > 0; i += 1) {
          const cr = copy.getBoundingClientRect();
          if (!cr.height) break;
          /* too tall for the stage, or a single word wider than the measure */
          const over = Math.max(
            cr.height / (sr.height * FIT_H),
            copy.scrollWidth / Math.max(1, copy.clientWidth)
          );
          if (over <= 1.002) break;
          fit *= 0.985 / over;
          stage.style.setProperty('--sx-sl-k', fit.toFixed(4));
          trim(fontPx * fit);
        }

        /* The resting lines: as few as the measure allows, and of those the most even. */
        const m = read(spaceEm);
        fontPx = m.fontPx;
        const room = (copy.clientWidth || 1) / fontPx;
        const n = fewest(m, room);
        set = setIn(n, m, room, false);
        if (set && phone && set.even < UNEVEN) {
          /* covers cut lower are narrower as well: where that saves a line and evens the rest
             (a tall sheet, whose measure just misses the tall covers), they are cut lower */
          copy.classList.add('is-close');
          const low = read(spaceEm);
          const fewer = fewest(low, room);
          const other = fewer < n ? setIn(fewer, low, room, false) : null;
          if (other && other.even > UNEVEN) set = other;
          else copy.classList.remove('is-close');
        }
      }
      const starts = set ? set.starts : [];
      /* two covers over one another in neighbouring lines: cut lower, they keep a word space
         (an ordinary sheet's covers are as low as its lines already) */
      if (set && set.touching && (phone || wide)) copy.classList.add('is-close');

      /* the resting line breaks, written only when they really move */
      const breaks = Array.from(copy.querySelectorAll('br.sx-sl-br'));
      const same = breaks.length === starts.length && breaks.every((br, i) => br.nextElementSibling === starts[i]);
      if (!same) {
        breaks.forEach((br) => br.remove());
        starts.forEach((w) => {
          const br = doc.createElement('br');
          br.className = 'sx-sl-br';
          copy.insertBefore(br, w);
        });
      }

      /* every unit's centre in the stage's layout pixels, read on the resting lines with the
         books open: the way the sentence rests */
      copy.classList.add('sx-set');
      sr = stage.getBoundingClientRect();
      k = sr.width / (stage.offsetWidth || sr.width || 1) || 1;
      origin = { left: sr.left, top: sr.top, k, at: window.scrollY };
      reach = fontPx * 2.8;
      units.forEach((u) => {
        const r = u.el.getBoundingClientRect();
        u.x = (r.left + r.width / 2 - sr.left) / k;
        u.y = (r.top + r.height / 2 - sr.top) / k;
      });
      const leaf = books[0].slots[0].leaf;
      depth = Math.max(40, (leaf.offsetWidth || fontPx * 0.63) / PERSPECTIVE);

      copy.classList.remove('sx-measuring');
      locked = true;
      lastPs = -1;
    };

    /* ---- the resting turns: time-based, only while the card is active ---- */
    const restStop = () => {
      if (restTimer) clearTimeout(restTimer);
      restTimer = 0;
    };
    const restArm = (now) => {
      if (restTimer) return;
      restTimer = setTimeout(() => { restTimer = 0; wake(); }, Math.max(16, restAt - now) + 8);
    };
    /* the turn under way lands where it was going */
    const restLand = () => {
      if (!rest) return;
      books[rest.k].idle += 1;
      rest = null;
      dirty = true;
    };
    /* one step of the resting turns; true while one is under way */
    const resting = (s, ps, now) => {
      const can = Boolean(s.active) && covers.length > 0 && !reduced() && !doc.hidden;
      if (s.active && !wasActive) restAt = now + IDLE_START;
      wasActive = Boolean(s.active);
      if (!can) {
        restLand();
        restStop();
        return false;
      }
      /* the scroll moved: the books keep still a while */
      if (lastPs >= 0 && Math.abs(ps - lastPs) > 1e-5) restAt = Math.max(restAt, now + IDLE_START);
      if (rest) {
        rest.t = clamp((now - rest.from) / IDLE_TURN, 0, 1);
        if (rest.t >= 1) {
          /* the next book turns one beat after this one began */
          restAt = Math.max(restAt, rest.from + IDLE_EVERY);
          restLand();
        }
      }
      if (!rest && now >= restAt) {
        for (let i = 0; i < books.length; i += 1) {
          const k = (restNext + i) % books.length;
          const book = books[k];
          if (book.b >= 0 && book.o >= 1 && book.ok) {
            rest = { k, from: now, t: 0 };
            restNext = k + 1;
            break;
          }
        }
        if (!rest) restAt = now + IDLE_START;
      }
      if (rest) {
        restStop();
        return true;
      }
      restArm(now);
      return false;
    };

    /* the turns the scroll has made on one open book: whole turns, and the one under way */
    const scrollTurns = (book, ps) => {
      if (!book.turns) return 0;
      const u = (ps - book.pFull) / book.every;
      if (u <= 0) return 0;
      if (u >= book.turns) return book.turns;
      const whole = Math.floor(u);
      return whole + smooth(clamp((u - whole - (1 - TURN_SHARE)) / TURN_SHARE, 0, 1));
    };

    const showLeaf = (slot, f, z, pic) => {
      const on = f > 0.002;
      put(slot.leaf, 'visibility', on ? 'visible' : 'hidden');
      if (!on) return;
      const deg = swing(f) * (rtl ? -1 : 1);
      put(slot.leaf, 'transform', Math.abs(deg) < 0.05 ? 'none'
        : 'perspective(' + depth.toFixed(1) + 'px) rotateY(' + deg.toFixed(2) + 'deg)');
      put(slot.leaf, 'opacity', f >= 0.16 ? '' : (f / 0.16).toFixed(3));
      put(slot.leaf, 'zIndex', z);
      put(slot.img, 'opacity', pic ? '1' : '');
    };

    /* the books at this p: open as the crest passes, turned by the scroll and by the rest */
    const paintBooks = (crest, ps) => {
      books.forEach((book) => {
        if (book.b < 0) return;
        const raw = clamp((crest - (book.b - 0.5) + OPEN_LEAD * half) / (OPEN_SPAN * half), 0, 1);
        const o = covers.length ? smooth(raw) : 0;
        let at = scrollTurns(book, ps) + book.idle;
        if (rest && rest.k === book.k) at += easeTurn(rest.t);
        const n = Math.floor(at + 1e-6);
        let turn = clamp(at - n, 0, 1);
        if (turn < 1e-4) turn = 0;
        const front = book.slots[n % RING];
        const next = book.slots[(n + 1) % RING];
        const frontOk = front.m === n && front.ready;
        const nextOk = next.m === n + 1 && next.ready;
        if (!nextOk) turn = 0;
        if (o > 0.35 && !(book.o > 0.35)) ctx.cue?.('open', { gap: 0.25, gain: 0.85 });
        book.o = o;
        book.ok = nextOk;
        if (n !== book.n) {
          book.n = n;
          queueLoad();
        }
        /* to the hundredth: each change re-lays the line, so it changes only when it shows */
        put(book.el, '--sx-sl-o', o > 0 ? o.toFixed(2) : '');
        book.slots.forEach((slot) => {
          if (slot === front) showLeaf(slot, o * (1 - turn), '2', frontOk);
          else if (slot === next && turn > 0) showLeaf(slot, o, '1', nextOk);
          else put(slot.leaf, 'visibility', 'hidden');
        });
      });
    };

    /* one frame of the reading: the wave, the books, the pointer's springs */
    const paint = (s, force) => {
      if (!locked || !units.length) return false;
      const now = typeof s.now === 'number' ? s.now : performance.now();
      const dt = clamp((now - (tPrev || now)) / 1000, 0, 0.05);
      tPrev = now;
      const ps = clamp(Number(Number.isFinite(s.ps) ? s.ps : s.p) || 0, 0, 1);
      const v = clamp((ps - WAVE_FROM) / (WAVE_TO - WAVE_FROM), 0, 1);
      const usePtr = Boolean(ptr && s.active);
      const turning = resting(s, ps, now);
      /* nothing to do: no wave step, no pointer, no cover, and every spring at rest */
      if (!force && !usePtr && !springs && !lifted && !turning && !dirty && Math.abs(ps - lastPs) < 1e-5) return false;
      dirty = false;
      const n = units.length;
      const crest = -half + v * (n - 1 + 2 * half);
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;
      let moving = false;
      let raised = false;
      for (let i = 0; i < n; i += 1) {
        const u = units[i];
        const d = (i - crest) / half;
        const bump = d > -1 && d < 1 ? (1 - d * d) * (1 - d * d) : 0;
        const ww = u.lo + (u.hi - u.lo) * bump;
        let target = 0;
        if (usePtr) {
          const dist = Math.hypot(ptr.x - u.x, ptr.y - u.y);
          if (dist < reach) target = Math.pow(1 - dist / reach, 1.6);
        }
        if (target !== u.s || u.v !== 0) {
          for (let j = 0; j < steps; j += 1) {
            u.v += (K * (target - u.s) - C * u.v) * h;
            u.s += u.v * h;
          }
          if (Math.abs(target - u.s) < 0.0015 && Math.abs(u.v) < 0.01) {
            u.s = target;
            u.v = 0;
          } else {
            moving = true;
          }
        }
        if (u.s !== 0) raised = true;
        /* in steps of 25: every letter re-shaped each frame made the card stutter on phones */
        const w = clamp(Math.round((ww + (u.hi - ww) * clamp(u.s, 0, 1)) / 25) * 25, Math.min(u.lo, u.hi), Math.max(u.lo, u.hi));
        if (w !== u.w) {
          u.w = w;
          u.el.style.fontVariationSettings = w === u.lo ? '' : (cut ? cut + ', ' : '') + '"wght" ' + w;
        }
      }
      paintBooks(crest, ps);
      springs = moving;
      /* letters the pointer left heavy still have to come back down once it has gone */
      lifted = raised;
      lastPs = ps;
      return moving || (raised && !usePtr) || turning;
    };

    const relock = () => {
      if (relockFrame) return;
      relockFrame = requestAnimationFrame(() => {
        relockFrame = 0;
        if (!sheet.isConnected || !stage.classList.contains('is-live')) return;
        lock();
        if (last) paint(last, true);
        wake();
      });
    };

    /* Pointer (desktop, fine pointer): store the sample, compute in render. */
    const fine = () => { try { return Boolean(ctx && ctx.fine); } catch (error) { return false; } };
    const point = (event) => {
      if (!origin || origin.at !== window.scrollY) {
        const r = stage.getBoundingClientRect();
        origin = { left: r.left, top: r.top, k: origin ? origin.k : 1, at: window.scrollY };
      }
      ptr = { x: (event.clientX - origin.left) / origin.k, y: (event.clientY - origin.top) / origin.k };
    };
    const onMove = (event) => {
      if (event.pointerType !== 'mouse' || !fine() || !locked) return;
      point(event);
      wake();
    };
    const onLeave = () => {
      if (!ptr) return;
      ptr = null;
      wake();
    };
    paper.addEventListener('pointerenter', onMove, { passive: true });
    paper.addEventListener('pointermove', onMove, { passive: true });
    paper.addEventListener('pointerleave', onLeave, { passive: true });
    paper.addEventListener('pointercancel', onLeave, { passive: true });

    /* the page comes back into view: the resting turns may go on */
    const onVisible = () => { if (!doc.hidden && last && last.active) wake(); };
    doc.addEventListener('visibilitychange', onVisible);

    const offLanguage = ctx && typeof ctx.onLanguage === 'function'
      ? ctx.onLanguage(() => {
        if (!build()) return;
        /* no words to set: the heading shows again until there are */
        if (!units.length) stage.classList.remove('is-live');
        relock();
      })
      : null;
    const fonts = doc.fonts;
    const onFonts = () => { if (units.length) relock(); };
    if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', onFonts);

    fill();

    const renderer = {
      measure(geom) {
        phone = Boolean(geom && geom.phone);
        wide = Boolean(geom && geom.wide);
        zoom = geom && geom.fit > 0 ? geom.fit : 1;
        build();
        if (!units.length) {
          stage.classList.remove('is-live');
          locked = false;
          return;
        }
        stage.classList.add('is-live');
        lock();
        if (last) paint(last, true);
      },

      render(s) {
        if (!s) return false;
        /* the card is near: its covers may load (a card height before it pins) */
        if (!primed && (s.active || s.enter > 0 || s.p > 0)) {
          primed = true;
          queueLoad();
        }
        /* the card may have moved while it rose: read its place again on the next sample */
        if (s.active && !(last && last.active) && origin) origin.at = NaN;
        if (!s.active) ptr = null;
        last = s;
        return paint(s, false);
      },

      reset() {
        ptr = null;
        springs = false;
        lifted = false;
        last = null;
        lastPs = -1;
        tPrev = 0;
        restLand();
        restStop();
        wasActive = false;
        units.forEach((u) => {
          u.el.style.fontVariationSettings = '';
          u.w = -1;
          u.s = 0;
          u.v = 0;
        });
        books.forEach((book) => {
          put(book.el, '--sx-sl-o', '');
          book.o = 0;
          book.slots.forEach((slot) => put(slot.leaf, 'visibility', 'hidden'));
        });
        stage.classList.remove('is-live');
        locked = false;
      },

      destroy() {
        if (relockFrame) cancelAnimationFrame(relockFrame);
        relockFrame = 0;
        restStop();
        rest = null;
        paper.removeEventListener('pointerenter', onMove);
        paper.removeEventListener('pointermove', onMove);
        paper.removeEventListener('pointerleave', onLeave);
        paper.removeEventListener('pointercancel', onLeave);
        doc.removeEventListener('visibilitychange', onVisible);
        if (typeof offLanguage === 'function') offLanguage();
        if (fonts && fonts.removeEventListener) fonts.removeEventListener('loadingdone', onFonts);
        stage.classList.remove('is-live');
        stage.style.removeProperty('--sx-sl-k');
        copy.remove();
        units = [];
        items = [];
      },
    };
    return renderer;
  });
})();
