/* =========================================================
   Share covers — the 1200×630 poster a link shows when it is
   sent or posted (og:image / twitter:image): one for every page,
   one for every article of the journal and for the notes of the
   Studio named below, in every language, and one for every
   single work and every Behance project.

   They are one design. The sheet is half paper, half ink. The
   drawing, the page's name and the handwritten signature lie
   across the border and turn over on it: black on paper, white
   on ink. A name of several words has the border in a space
   between two of them, a single word between two letters. The
   portrait is the exception: his face is not turned over, a
   white figure carries its lines across the ink.

   Names come from the edge function's OG table, the interface
   strings and the articles themselves, so a cover can never
   disagree with the page it stands for. The drawings are masks
   in content/share-covers (the alpha is the ink); drawings.json
   holds their size, where the border crosses them and, if a
   drawing runs off the sheet, the part of it that is set.

   A work or a project stands on the same sheet as it is: whole,
   in its own colours, with nothing written on it, so one file
   serves all languages. A fine line runs round it and turns over
   on the border like everything else.

   The signature stands at the foot of every cover, at one place,
   so links that are sent one after another read as one series.
   The name keeps its place over it, and the drawing has the room
   between the head of the sheet and the name.
   functions/_share-cover-list.js says which picture each of these
   covers shows. A work that is newer than its cover is shared with
   its own picture until this has run again (--works). A film with the cover of
   his brand brings its share picture with it: it is listed here, never drawn.

   Browsers and apps keep a picture under its address. After a redraw
   raise the number behind it (?v=) where the covers are named:
   functions/[[route]].js, _answers-page.js, _website-page.js and
   _page-schema.js, scripts/generate-media-archive.mjs,
   preview_site/index.html, DRAWN in functions/_share-covers.js
   (works, projects and notes), and the tests that say it.

   Run by hand when a name, an article or the identity changes:
     node scripts/generate-share-covers.mjs
     node scripts/generate-share-covers.mjs --lang ku,ar --key home,three-millimetres
     node scripts/generate-share-covers.mjs --out /tmp/covers   (preview only)
     node scripts/generate-share-covers.mjs --works             (works and projects whose picture is new)
     node scripts/generate-share-covers.mjs --works all         (all of them again)
     node scripts/generate-share-covers.mjs --works --work book/7,logo/1 --out /tmp/covers   (a few works, to look at)

   It needs Google Chrome on this machine (it renders through
   the DevTools protocol); it is not part of `npm run build`.
   ========================================================= */
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LOCALIZED_COPY } from '../functions/_localized-copy.js';
import { WEBSITES } from '../functions/_website-copy.js';
import { LINKS } from '../functions/_links-copy.js';
import { ANSWERS } from '../functions/_answers-data.js';
import { REVIEWED } from '../functions/api/_journal-translations.js';
import { catalogFromManifest } from '../functions/_gallery-catalog.js';
import { behanceCatalogue } from '../functions/_behance-catalog.js';
import { pictureOf, projectPictureOf } from '../functions/_share-covers.js';
import { articleFile, loadJournal } from './generate-journal.mjs';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const siteRoot = path.join(projectRoot, 'preview_site');
const drawingRoot = path.join(projectRoot, 'content/share-covers');
const WIDTH = 1200;
const HEIGHT = 630;
const BORDER = WIDTH / 2;
/* The signature stands at the same place on every cover: this wide, its lower edge this far above the sheet's.
   What a cover shows is set between the head of the sheet and the signature. */
const FOOT = { width: 264, under: 50 };
/* No line of a name comes nearer to a side of the sheet than this. */
const CLEAR = 72;
const RTL = new Set(['ku', 'ar']);
const LANGS = ['en', 'ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];
/* Every key a page can ask for (functions/[[route]].js: home, design, the
   portfolio tabs and the four rooms; _website-page.js; _answers-page.js; _links-page.js). */
const PAGES = [
  'home', 'design', 'blog', 'bio', 'contact', 'behance', 'websites', 'answers', 'links',
  'logo', 'official', 'book', 'posters', 'social', 'events',
  'stationery', 'image', 'video', 'other', 'certificate'
];
const DRAWINGS = JSON.parse(readFileSync(path.join(drawingRoot, 'drawings.json'), 'utf8'));
/* Notes written in the Studio whose words are kept here in every language (functions/api/_journal-translations.js):
   the drawing, by the note's number. */
const NOTES = { 27: 'world-cup-2026' };
/* The front of a Kurdish or Arabic book is on its left. */
const TURNED = new Set(['book']);
const articles = await loadJournal();

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : null;
};
const only = (name, all) => {
  const value = option(name);
  if (!value) return all;
  const wanted = value.split(',').map((item) => item.trim()).filter(Boolean);
  const unknown = wanted.filter((item) => !all.includes(item));
  if (unknown.length) throw new Error(`Unknown --${name}: ${unknown.join(', ')}`);
  return wanted;
};
const langs = only('lang', LANGS);
const keys = only('key', [...PAGES, ...articles.map(({ slug }) => slug), ...Object.values(NOTES)]);
const preview = option('out') && path.resolve(option('out'));
const works = args.includes('--works') && (option('works') === 'all' ? 'all' : 'new');
/* --work book/7,logo/1 : only these, to look at them (with --works and --out). */
const someWorks = option('work') && option('work').split(',');

/* ---------- names: read from the sources the site itself uses ---------- */
function shareCopy() {
  const source = readFileSync(path.join(projectRoot, 'functions/[[route]].js'), 'utf8');
  const og = source.match(/^const OG = (\{.*\});$/m);
  if (!og) throw new Error('OG table not found in functions/[[route]].js');
  const table = JSON.parse(og[1]);
  const certificates = source.match(/const CERTIFICATE_SEO = (\{[\s\S]*?\n\});/);
  if (!certificates) throw new Error('CERTIFICATE_SEO not found in functions/[[route]].js');
  // A plain object literal of strings, authored in this repository.
  const certificateCopy = new Function(`return ${certificates[1]};`)();
  for (const lang of LANGS) {
    table[lang].certificate = certificateCopy[lang];
    table[lang].websites = { t: WEBSITES[lang].h1 };
    table[lang].answers = { t: ANSWERS[lang].h1 };
    table[lang].links = { t: LINKS[lang].h1 };
  }
  return table;
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

/* The page's name is the part of its share title before the dash. Like the
   room heroes ("The <em>Journal</em>"), the last word of a Latin name is set
   in italic; Arabic-script names are not italicised. */
function pageName(title, rtl) {
  const words = escapeHtml(String(title || '').split(/\s+[—|]\s+/)[0].trim()).split(/\s+/);
  if (rtl || words.length < 2) return words.join(' ');
  return `${words.slice(0, -1).join(' ')} <em>${words.at(-1)}</em>`;
}

const noteTitle = (id, lang) => REVIEWED[id].i18n[lang].title;

function poster(table, lang, key) {
  const article = articles.find(({ slug }) => slug === key);
  if (article) return { name: escapeHtml(articleFile(article, lang).title), drawing: key, file: `journal/${key}-${lang}.jpg` };
  const note = Object.keys(NOTES).find((id) => NOTES[id] === key);
  if (note) return { name: escapeHtml(noteTitle(note, lang)), drawing: key, file: `covers/notes/${note}-${lang}.jpg` };
  const rtl = RTL.has(lang), meta = table[lang][key], file = `covers/${lang}-${key}.jpg`;
  if (key === 'home') {
    /* His name and the four disciplines. In Latin script the signature is the name. */
    const [name, disciplines] = meta.t.split(' | ');
    return { name: rtl ? escapeHtml(name) : '', disciplines: disciplines.split(' • ').map(escapeHtml), drawing: 'portrait', file };
  }
  const room = LOCALIZED_COPY[lang][`rh.${key}.title`];
  // Only the site's existing emphasis tag is allowed through into a name.
  const name = room ? escapeHtml(room).replace(/&lt;(\/?)em&gt;/g, '<$1em>') : pageName(meta.t, rtl);
  return { name, drawing: key === 'bio' || key === 'links' ? 'portrait' : key, file };
}

/* ---------- the poster ---------- */
const fileUrl = (relative) => pathToFileURL(path.join(siteRoot, relative)).href;
const drawingUrl = (name) => pathToFileURL(path.join(drawingRoot, `${name}.png`)).href;
/* The site's own font rules, with their unicode ranges: without those, "À" is put together in the wrong file. */
const FONTS = [...readFileSync(path.join(siteRoot, 'css/fonts.css'), 'utf8').matchAll(/@font-face\s*\{[^}]*\}/g)].map(([rule]) => rule)
  .filter((rule) => /'Noto Kufi Arabic'/.test(rule))
  .map((rule) => rule.replace(/url\(\/(font-assets\/[^)]+)\)/, (_, file) => `url('${fileUrl(file)}')`)).join('\n');

/* The signature's still picture has air round it: the writing itself is 807 × 126, from (12, 12),
   and the space between his two names lies at .5105 of its width. */
const SIGNATURE = { url: fileUrl('assets/signature/written-by-hand-still.webp'), sheet: 836, x: 12, y: 12, w: 807, h: 126, border: .5105 };

function posterHtml({ name, disciplines, drawing, key }, lang) {
  const rtl = RTL.has(lang), page = PAGES.includes(key), art = DRAWINGS[drawing], turned = rtl && TURNED.has(drawing);
  if (!art) throw new Error(`No drawing for ${drawing}`);
  const mask = (file) => `-webkit-mask-image:url('${drawingUrl(file)}')`;
  const picture = art.colours ? `<img class="art" src="${drawingUrl(drawing)}" alt="">`
    : `${art.figure ? `<i class="art figure" style="${mask(`${drawing}-figure`)}"></i>` : ''}<i class="art lines${art.figure ? ' upright' : ''}" style="${mask(drawing)}"></i>`;
  // Words, with the emphasis kept on each of them.
  const words = [];
  for (const [, tag, text] of name.matchAll(/(<\/?em>)|([^<]+)/g)) {
    if (tag) { words.em = tag === '<em>'; continue; }
    for (const [i, piece] of text.split(/(\s+)/).entries()) {
      if (/^\s+$/.test(piece)) { words.open = false; continue; }
      if (!piece) continue;
      const html = words.em ? `<em>${piece}</em>` : piece;
      if (words.open && !i) words[words.length - 1] += html; else words.push(html);
      words.open = true;
    }
  }
  const side = `${picture}<div class="name"></div>${disciplines ? `<div class="fields">${disciplines.map((field) => `<span>${field}</span>`).join('<b></b>')}</div>` : ''}<i class="signature"></i>`;
  const setting = {
    border: BORDER, height: HEIGHT, clear: CLEAR, rtl, words: [...words],
    leaning: LEANING[lang].split(' '), clinging: (CLINGING[lang] || '').split(' '), sense: BREAKS[`${lang} ${key}`] || '', side: SIDES[`${lang} ${key}`] || '',
    art: { ...art, border: turned ? 1 - art.border : art.border, turned },
    // On one line as large as it fits, otherwise on two. A page's name is short, so it may be a little smaller:
    // some apps cut a square out of the middle, and the name stands whole in it where the type stays large enough.
    // An article's title is set on two lines like its sisters, unless it is short enough for one line at full size.
    size: rtl ? { one: key === 'home' ? 76 : 82, least: page ? 54 : 82, two: 54, square: page && 66 } : { one: 96, least: page ? 62 : 96, two: 62, square: page && 72 },
    signature: { ...SIGNATURE, width: name ? FOOT.width : 575 }, foot: name ? FOOT.under : 0
  };
  const direction = rtl ? 'rtl' : 'ltr';
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<style>
${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;-webkit-font-smoothing:antialiased}
.side{position:absolute;inset:0;overflow:hidden}
.paper{background:#F4F3EF;color:#141414;clip-path:inset(0 ${WIDTH - BORDER}px 0 0)}
.ink{background:#141414;color:#F4F3EF;clip-path:inset(0 0 0 ${BORDER}px)}
.art{position:absolute;display:block;-webkit-mask-size:100% 100%}
.lines{background:currentColor}
.paper .figure{display:none}
.ink .figure{background:#F4F3EF}
.ink .upright{background:#141414}
.name,.fields{position:absolute;left:0;width:${WIDTH}px;text-align:center;white-space:nowrap}
.name{font-family:'Noto Kufi Arabic',sans-serif;font-weight:500;line-height:1.08;letter-spacing:-.028em}
.name em{font-weight:400;font-style:normal}
.line{display:block}
.fields{display:flex;align-items:center;justify-content:center;gap:20px;height:48px;font:500 36px/48px 'Noto Kufi Arabic',sans-serif;letter-spacing:-.01em}
.fields b{width:8px;height:8px;border-radius:50%;background:currentColor}
.signature{position:absolute;display:block;background:currentColor;-webkit-mask-repeat:no-repeat;-webkit-mask-image:url('${SIGNATURE.url}')}
[dir="rtl"] .name{font-family:'Noto Kufi Arabic',sans-serif;font-weight:600;line-height:1.5;letter-spacing:0}
[dir="rtl"] .name em{font-style:normal;font-weight:600}
[dir="rtl"] .fields{font-family:'Noto Kufi Arabic',sans-serif;letter-spacing:0}
</style>
</head>
<body>
<div class="side paper" dir="${direction}">${side}</div>
<div class="side ink" dir="${direction}">${side}</div>
<script>
const S = ${JSON.stringify(setting).replace(/</g, '\\u003c')};
(${fitPoster})();
</script>
</body>
</html>`;
}

/* ---------- a work on the sheet ---------- */
/* As large as the room over the signature lets it stand, but hardly larger than it was made. The line round it
   is ink on paper and paper on ink, so a white work has its edge on the paper and a black one on the ink. */
function plateHtml({ picture, width, height }) {
  const sign = FOOT.width, scale = sign / SIGNATURE.w, tall = SIGNATURE.h * scale, foot = HEIGHT - FOOT.under - tall;
  const top = 44, gap = 28, room = foot - gap - top, line = 2;
  const k = Math.min(room / height, 1000 / width, 1.12), w = Math.round(width * k), h = Math.round(height * k);
  const x = Math.round(BORDER - w / 2), y = Math.round(top + (room - h) / 2);
  const signature = `<i class="signature"></i>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden}
.side{position:absolute;inset:0}
.paper{background:#F4F3EF;color:#141414;clip-path:inset(0 ${WIDTH - BORDER}px 0 0)}
.ink{background:#141414;color:#F4F3EF;clip-path:inset(0 0 0 ${BORDER}px)}
.edge{position:absolute;left:${x - line}px;top:${y - line}px;width:${w + 2 * line}px;height:${h + 2 * line}px;background:currentColor}
.work{position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#F4F3EF}
.signature{position:absolute;left:${BORDER - sign * SIGNATURE.border}px;top:${foot}px;width:${sign}px;height:${tall}px;background:currentColor;
  -webkit-mask:url('${SIGNATURE.url}') ${-SIGNATURE.x * scale}px ${-SIGNATURE.y * scale}px / ${SIGNATURE.sheet * scale}px auto no-repeat}
</style>
</head>
<body>
<div class="side paper"><i class="edge"></i>${signature}</div>
<div class="side ink"><i class="edge"></i>${signature}</div>
<canvas class="work" width="${w}" height="${h}"></canvas>
<script>
window.fitted = (${setWork})(${JSON.stringify(pathToFileURL(picture).href).replace(/</g, '\\u003c')}, ${w}, ${h});
</script>
</body>
</html>`;
}

/* Runs inside the page. The browser's own way of making a picture smaller softens the small letters
   of a poster, so every pixel is weighed here (Lanczos, three lobes), first across, then down. */
async function setWork(address, w, h) {
  // Not decode(): in a tab that is not in front it may wait for ever.
  const picture = await new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = address; });
  const { naturalWidth: wide, naturalHeight: high } = picture;
  const source = new OffscreenCanvas(wide, high).getContext('2d', { willReadFrequently: true });
  source.fillStyle = '#F4F3EF';
  source.fillRect(0, 0, wide, high);
  source.drawImage(picture, 0, 0);
  const weights = (from, to) => Array.from({ length: to }, (_, i) => {
    const step = from / to, reach = Math.max(1, step), middle = (i + .5) * step - .5;
    const first = Math.max(0, Math.ceil(middle - 3 * reach)), last = Math.min(from - 1, Math.floor(middle + 3 * reach));
    const value = Array.from({ length: last - first + 1 }, (__, at) => {
      const x = Math.PI * (first + at - middle) / reach;
      return x ? 3 * Math.sin(x) * Math.sin(x / 3) / (x * x) : 1;
    }), sum = value.reduce((all, one) => all + one, 0);
    return { first, value: value.map((one) => one / sum) };
  });
  const pass = (data, across, lines, to, stride, jump) => {
    const out = new Float32Array(to * lines * 3), sums = weights(across, to);
    for (let line = 0; line < lines; line += 1) for (let i = 0; i < to; i += 1) {
      const { first, value } = sums[i];
      let red = 0, green = 0, blue = 0;
      for (let k = 0; k < value.length; k += 1) {
        const at = (line * jump + (first + k) * stride), much = value[k];
        red += data[at] * much; green += data[at + 1] * much; blue += data[at + 2] * much;
      }
      const at = (i * lines + line) * 3; // turned over, so the second pass reads along the rows again
      out[at] = red; out[at + 1] = green; out[at + 2] = blue;
    }
    return out;
  };
  const across = pass(source.getImageData(0, 0, wide, high).data, wide, high, w, 4, wide * 4);
  const down = pass(across, high, w, h, 3, high * 3);
  const pen = document.querySelector('.work').getContext('2d'), set = pen.createImageData(w, h);
  for (let i = 0; i < w * h; i += 1) { set.data[i * 4] = down[i * 3]; set.data[i * 4 + 1] = down[i * 3 + 1]; set.data[i * 4 + 2] = down[i * 3 + 2]; set.data[i * 4 + 3] = 255; }
  pen.putImageData(set, 0, 0);
  return [wide, high, w, h].join(' ');
}

/* Every work that has a page of its own and every project, with the picture its cover shows. */
function plates() {
  const read = (file) => JSON.parse(readFileSync(path.join(siteRoot, 'assets', file), 'utf8'));
  const { byColl } = catalogFromManifest(read('gallery-manifest.json'));
  return [
    ...Object.values(byColl).flat().filter((item) => !item.canonical && pictureOf(item) && (item.type === 'image' || item.poster)).map((item) => ({
      list: 'WORK_COVERS', key: `${item.coll}/${item.index}`, seen: pictureOf(item), width: item.width, height: item.height,
      picture: item.type === 'video' ? path.join(siteRoot, item.poster) : path.join(projectRoot, item.path), file: `covers/works/${item.coll}-${item.index}.jpg`,
      given: Boolean(item.covered)
    })),
    ...behanceCatalogue(read('behance/projects.json')).projects.filter((project) => project.cover && projectPictureOf(project)).map((project) => ({
      list: 'PROJECT_COVERS', key: project.id, seen: projectPictureOf(project), width: project.cover.w, height: project.cover.h,
      picture: path.join(siteRoot, project.cover.src.split('?')[0]), file: `covers/projects/${project.id}.jpg`
    }))
  ];
}

const LIST = path.join(projectRoot, 'functions/_share-cover-list.js');
async function coverList() {
  try { return await import(pathToFileURL(LIST).href); } catch { return {}; }
}
function writeList(lists) {
  const line = ([name, value]) => `export const ${name} = ${JSON.stringify(value)};`;
  writeFileSync(LIST, `/* Generated by scripts/generate-share-covers.mjs. Do not edit.
   What each of these covers was drawn from: the picture of a work or of a Behance project, and the title of a note. */
${Object.entries(lists).map(line).join('\n')}
`);
}

/* Words that belong to the word after them, so a line does not end with one. */
const LEANING = {
  en: 'a an the to of in on by for and or with is are as at if its your my from into not must one two three five seven',
  ku: 'لە بە بۆ وەک نەک تا کە هەر ئەم ئەو یەک دوو سێ چوار پێنج حەوت بێ هەموو پاڵ',
  kmr: 'bi di li ji û ku her ev ew yek du sê çar pênc heft bo wek ne na bê çi ya yê yên ser divê',
  ar: 'في من على إلى عن أن لا ما كل أو ثم بين هل لم لن قبل بعد غير هذه هذا مع كم أي ثلاث ثلاثة خمس سبع سبعة بلا',
  fr: 'à a de la le les un une des du et en sur dans pour avec sans par au aux son sa ses votre vos que qui ne pas ou est deux trois cinq sept si se ces c’est',
  tr: 'bir ve her bu o şu en ne iki üç beş yedi ya hangi neden',
  sv: 'en ett och på av i för med som att till från din ditt den det de om är ska vid utan eller två tre fem sju inte före innan'
};
/* And words that belong to the word before them: no line begins with one. */
const CLINGING = { ku: 'و', kmr: 'e ye in', tr: 'mi mı mu mü da de için' };
/* Where the sense breaks a title better than its length does: the last word of the first line. */
const BREAKS = {
  'ar does-time-run-left': 'الزمن', 'ar kurdish-and-latin-on-one-page': 'الإنجليزي:', 'ar letter-height-and-distance': 'ملصق؟',
  'ar sound-of-a-silent-video': 'صوت', 'ar the-handshake-photo': 'رسمية',
  'en does-time-run-left': 'run', 'en loom-before-the-pixel': 'kilim', 'en sound-of-a-silent-video': 'mute', 'en world-cup-2026': 'intelligence',
  'fr ask-ai-for-the-picture': 'kurde,', 'fr loom-before-the-pixel': 'kurde',
  'kmr black-is-not-one-colour': 'derdikeve', 'kmr contrast-is-a-number': 'e', 'kmr first-kurdish-newspaper': 'yekem', 'kmr kurdish-and-latin-on-one-page': 'îngilîzî',
  'kmr loom-before-the-pixel': 'kurdî', 'kmr sound-of-a-silent-video': 'diaxive',
  'ku ask-ai-for-the-picture': 'کوردی', 'ku kurdish-and-latin-on-one-page': 'ئینگلیزیدا', 'ku loom-before-the-pixel': 'کوردی',
  'ku the-handshake-photo': 'چرکەیی', 'ku what-you-may-not-move': 'هەواڵ:', 'sv first-kurdish-newspaper': 'tidningen',
  'sv is-this-photo-real': 'äkta?', 'sv loom-before-the-pixel': 'kelim', 'sv moving-kurdish-letters': 'text',
  'tr letter-height-and-distance': 'olmalı?', 'tr seven-ways-to-break-a-logo': 'önce', 'tr spine-of-a-kurdish-book': 'kitapta'
};
/* The word after which the border stands, where the sense wants it there: "٤ to read, | 4 to dial". */
const SIDES = { 'fr which-numerals-for-kurdish': 'lire,', 'sv which-numerals-for-kurdish': 'läsaren,' };

/* Runs inside the page: sets the lines, moves each of them until the border lies in a gap, and gives the drawing the room that is left. */
function fitPoster() {
  const all = (selector) => [...document.querySelectorAll(selector)];
  const box = (element) => element.getBoundingClientRect();
  const lineOf = (words) => '<span class="line">' + words.map((word) => '<span class="word">' + word + '</span>').join(' ') + '</span>';
  const span = (line) => { const words = [...line.querySelectorAll('.word')].map(box); return [Math.min(...words.map((r) => r.left)), Math.max(...words.map((r) => r.right))]; };
  const sheet = Object.assign(document.createElement('canvas'), { width: 2 * S.border, height: 300 }), pen = sheet.getContext('2d', { willReadFrequently: true });
  const written = (piece) => { const texts = document.createTreeWalker(piece, NodeFilter.SHOW_TEXT), nodes = []; while (texts.nextNode()) if (texts.currentNode.data.trim()) nodes.push(texts.currentNode); return nodes; };
  const penFor = (node) => {
    const style = getComputedStyle(node.parentElement);
    pen.font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    pen.letterSpacing = style.letterSpacing;
    pen.direction = style.direction;
    pen.textAlign = 'left';
  };

  function measure(name, size) {
    name.style.fontSize = size + 'px';
    name.innerHTML = lineOf(S.words);
    const [left, right] = span(name);
    return right - left;
  }

  /* One line, or two that are about as long as each other. A line ends best after a mark and badly
     after a word that leans on the next one ("the", "بە", a number, a Kurdish izafe). No line begins
     with a word that clings to the one before it («و», "mu"). */
  function setLines(name) {
    const { one, least, two } = S.size, whole = measure(name, one), wide = 940, size = Math.min(one, Math.floor(one * 870 / whole));
    if (size >= least || S.words.length < 2) {
      /* A little smaller when that lets a space reach the border. The type has optical sizes, so its width is measured each time. */
      for (let smaller = size; smaller > size * .86; smaller -= 1) {
        const half = measure(name, smaller) / 2, words = [...name.querySelectorAll('.word')].map(box).sort((a, b) => a.left - b.left);
        if (words.slice(1).some((word, i) => { const by = Math.abs(S.border - (words[i].right + word.left) / 2); return by < 190 && half + by < S.border - 41; })) return smaller;
      }
      measure(name, size);
      return size;
    }
    measure(name, two);
    const widths = [...name.querySelectorAll('.word')].map((word) => box(word)), plain = S.words.map((word) => word.replace(/<[^>]+>/g, ''));
    const reach = (from, to) => { const some = widths.slice(from, to); return Math.max(...some.map((r) => r.right)) - Math.min(...some.map((r) => r.left)); };
    let best = null;
    for (let end = 1; end < plain.length; end += 1) {
      if (S.clinging.includes(plain[end].replace(/\p{P}+$/u, ''))) continue;
      const lines = [reach(0, end), reach(end)], last = plain[end - 1];
      const cost = last === S.sense ? -1e4 : Math.abs(lines[0] - lines[1]) + (/[:;؛؟?!]$/.test(last) ? -300 : /[,،]$/.test(last) ? -170
        : S.leaning.includes(last.toLowerCase()) || /^[\d٠-٩]+$/.test(last) ? 320 : S.rtl && /ی$/.test(last) ? 70 : 0);
      if (!best || cost < best.cost) best = { cost, end, longest: Math.max(...lines) };
    }
    const fitting = Math.min(two, Math.floor(two * wide / best.longest));
    name.style.fontSize = fitting + 'px';
    name.innerHTML = lineOf(S.words.slice(0, best.end)) + lineOf(S.words.slice(best.end));
    return fitting;
  }

  /* The ink of a piece of the name in every column of a strip of the sheet: written once more on a canvas, each
     word where it stands. */
  function columns(piece, from, to) {
    pen.clearRect(0, 0, sheet.width, sheet.height);
    const range = document.createRange();
    for (const node of written(piece)) { range.selectNodeContents(node); penFor(node); pen.fillText(node.data, range.getBoundingClientRect().left, 180); }
    const start = Math.max(0, Math.floor(from)), wide = Math.min(sheet.width, Math.ceil(to)) - start;
    const { data } = pen.getImageData(start, 0, wide, sheet.height), ink = new Array(wide).fill(0);
    for (let i = 3; i < data.length; i += 4) ink[((i - 3) / 4) % wide] += data[i] / 255;
    return { ink, start };
  }

  /* Where the ink of a word begins and ends: an italic letter reaches out of its box. */
  function inked(word) {
    const { left, right } = box(word), { ink, start } = columns(word, left - 40, right + 40);
    const first = ink.findIndex((much) => much > .5), last = ink.findLastIndex((much) => much > .5);
    return first < 0 ? [left, right] : [start + first, start + last + 1];
  }

  /* Where the ink of some lines begins and ends under the top of their box. */
  function inkOf(element) {
    const probe = document.createElement('i');
    probe.style.cssText = 'display:inline-block;width:0;height:0';
    let top = Infinity, bottom = -Infinity;
    for (const node of written(element)) {
      // An empty box stands on the line the letters stand on.
      node.parentElement.insertBefore(probe, node);
      const line = box(probe).bottom;
      probe.remove();
      penFor(node);
      const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = pen.measureText(node.data);
      top = Math.min(top, line - up);
      bottom = Math.max(bottom, line + down);
    }
    return { top: top - box(element).top, bottom: bottom - box(element).top };
  }

  /* Where one letter ends and the next begins. */
  function letterEdges(line) {
    const range = document.createRange(), edges = [];
    for (const node of written(line)) for (let i = 1; i < node.data.length; i += 1) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      edges.push(range.getBoundingClientRect()[S.rtl ? 'right' : 'left']);
    }
    return edges;
  }

  /* A word that has no space to offer is crossed where least of it stands on the border: between two letters, or
     in a gap that Arabic script leaves inside a word. */
  function cut(line) {
    const reach = 130, { ink } = columns(line, S.border - reach, S.border + reach), size = parseFloat(getComputedStyle(line).fontSize);
    const slack = S.rtl ? 4 : line.querySelector('em') ? 10 : 5, seams = letterEdges(line).map((x) => x - S.border + reach);
    const best = (joined) => {
      const runs = [];
      for (let x = 2; x < ink.length - 2; x += 1) {
        const least = ink[x - 1] + ink[x] + ink[x + 1], last = runs.at(-1);
        // Latin letters stand apart, so only the seams between them are asked: the waist of an "o" is thin too.
        if ((joined ? least > .5 : !S.rtl) && !seams.some((seam) => Math.abs(seam - x) <= slack)) continue;
        if (last && last.end === x - 1 && Math.abs(last.ink - least) < 1.5) last.end = x; else runs.push({ start: x, end: x, ink: least });
      }
      const cost = ({ start, end, ink: least }) => (joined ? least / size * 60 : least * 6) + Math.abs((start + end) / 2 - reach) + (end - start < 2 ? 30 : 0);
      // A gap at the end of the measured strip may go on outside it, so its middle is not known.
      const [run] = runs.filter(({ start, end }) => end >= 20 && start < 2 * reach - 20).sort((a, b) => cost(a) - cost(b));
      return run && reach - (run.start + run.end + 1) / 2;
    };
    /* The gap an Arabic-script word leaves may lie far from its middle: then hardly a quarter of the word would
       cross the border, one letter alone («الملصقا|ت»). Such a word is crossed on the stroke that joins two of its
       letters instead, where one letter ends and the next begins, never inside a letter. */
    const by = best(false), [left, right] = span(line);
    return S.rtl && Math.abs(by) > .23 * (right - left) ? best(true) ?? by : by;
  }

  /* The border in a line: in a space between two words. The space where the italic begins comes first ("Every
     project, | in full") and one that the sense asks for, then the one nearest to the middle. */
  function moveToGap(line) {
    line.style.transform = '';
    const said = [...line.querySelectorAll('.word')], [left, right] = span(line);
    for (const word of said) word.style.marginLeft = '';
    const words = said.map((word, at) => ({ word, at, left: box(word).left, right: box(word).right })).sort((a, b) => a.left - b.left);
    const italic = S.rtl ? -1 : said.findIndex((word, i) => i && word.querySelector('em')) - 1;
    const spaces = words.slice(1).map((after, i) => {
      // The two words as they are read: in Arabic script the earlier one stands on the right.
      const before = words[i], [first, second] = before.at < after.at ? [before, after] : [after, before];
      const asked = second.at - first.at === 1 && (first.at === italic || (S.side && first.word.textContent === S.side));
      return { by: S.border - (before.right + after.left) / 2, pair: [before.word, after.word], far: asked ? 0 : 1 };
    }).filter(({ by }) => Math.abs(by) < 190 && left + by > 40 && right + by < 2 * S.border - 40).sort((a, b) => a.far - b.far || Math.abs(a.by) - Math.abs(b.by));
    let { by, pair } = spaces[0] || { by: cut(line) };
    if (pair) {
      /* What is seen of the space is the blank between the ink of the two words, not between their boxes: an
         italic capital begins well inside its box, and the tail of an italic y or J reaches back out of it. The
         border stands in the middle of that blank, and where a tail leaves hardly any, the space is made as much
         wider as the blank needs. */
      const least = 8, blank = () => [inked(pair[0])[1], inked(pair[1])[0]];
      let [end, start] = blank();
      if (start - end < least) { pair[1].style.marginLeft = (least - (start - end)).toFixed(2) + 'px'; [end, start] = blank(); }
      by = S.border - (end + start) / 2;
    }
    line.style.transform = 'translateX(' + by.toFixed(2) + 'px)';
  }
  const setBorder = (name) => [...name.children].forEach(moveToGap);

  window.fitted = (async () => {
    const [name] = all('.name');
    // Every file of every family first: a letter whose file comes later would be measured in another font.
    await Promise.all([...document.fonts].map((face) => face.load()));
    let size = 0, used = 0;
    if (S.words.length) {
      size = setLines(name);
      setBorder(name);
      const whole = () => { const [left, right] = span(name.firstElementChild); return left >= S.border - 300 && right <= S.border + 300; };
      if (S.size.square && name.children.length === 1 && !whole()) {
        let smaller = size;
        do { smaller -= 1; measure(name, smaller); setBorder(name); } while (smaller > S.size.square && !whole());
        if (whole()) size = smaller; else { measure(name, size); setBorder(name); }
      }
      /* A name keeps clear of the sheet's sides. Where a line must stand to one side for the border to lie in a
         space, the type is set a little smaller: a space is never given up for it, and no word is cut. */
      const clear = () => Math.min(...[...name.children].map(span).map(([left, right]) => Math.min(left, 2 * S.border - right)));
      for (let smaller = size - 1; clear() < S.clear && smaller >= size * .84; smaller -= 1) {
        name.style.fontSize = smaller + 'px';
        setBorder(name);
        if (clear() >= S.clear || smaller - 1 < size * .84) { size = smaller; break; }
      }
      used = name.offsetHeight;
    }

    const fields = all('.fields'), arts = all('.art'), signatures = all('.signature');
    const { width } = S.signature, scale = width / S.signature.w, tall = S.signature.h * scale;
    /* Arabic type carries its air inside the line. */
    const air = S.rtl && S.words.length ? size * .2 : 0;
    /* The signature stands at the foot of the sheet, at the same place on every cover. Where it is the name itself
       (the first page in Latin script) it stands with the drawing. */
    const foot = S.foot ? S.height - S.foot - tall : 0, head = 54, row = fields.length ? fields[0].offsetHeight : 0;
    const parts = [
      S.words.length ? { of: all('.name'), height: used, before: 32 - air } : null,
      fields.length && S.rtl ? { of: fields, height: row, before: 2 } : null,
      foot ? null : { of: signatures, height: tall, before: 26 },
      fields.length && !S.rtl ? { of: fields, height: row, before: 20 } : null
    ].filter(Boolean);
    const taken = parts.reduce((sum, { height, before }) => sum + height + before, 0);
    /* The drawing's room: from the head of the sheet down to what stands under it. The signature keeps its air over it. */
    const space = (foot ? foot - (fields.length ? 24 : 34) : S.height - head) - head - taken;
    // The part of a drawing that is set on the sheet; what lies outside it (two sleeves) runs off the sides.
    const [, above, wide, high] = S.art.core || [0, 0, S.art.w, S.art.h];
    const k = Math.min((S.art.most || 780) / wide, Math.min(345, space) / high), w = S.art.w * k, h = high * k;
    /* A drawing that cannot fill its room stands in the middle of it. The name does not follow it: on every cover
       it keeps its place over the signature. */
    const top = Math.round(head + (space - h) / 2);
    let y = top;
    for (const art of arts) Object.assign(art.style, { left: S.border - w * S.art.border + 'px', top: y - above * k + 'px', width: w + 'px', height: S.art.h * k + 'px', transform: S.art.turned ? 'scaleX(-1)' : '' });
    y = Math.round(head + space);
    const under = y;
    for (const { of, height, before } of parts) { y += before; for (const element of of) element.style.top = y + 'px'; y += height; }
    if (foot) for (const signature of signatures) signature.style.top = foot + 'px';
    /* How much of that air an Arabic-script name has over it and under it differs from name to name: tails, marks,
       tall letters. So these names are set by their ink, with the same air between the drawing, the name, the
       disciplines and the signature. */
    if (S.rtl && S.words.length && foot) {
      const stack = [all('.name'), fields].filter((of) => of.length), inks = stack.map(([first]) => inkOf(first));
      const between = (foot - under - inks.reduce((sum, ink) => sum + ink.bottom - ink.top, 0)) / (stack.length + 1);
      let at = under;
      stack.forEach((of, i) => { at += between; for (const element of of) element.style.top = Math.round(at - inks[i].top) + 'px'; at += inks[i].bottom - inks[i].top; });
    }
    for (const signature of signatures) Object.assign(signature.style, {
      left: S.border - width * S.signature.border + 'px', width: width + 'px', height: tall + 'px',
      webkitMaskSize: S.signature.sheet * scale + 'px auto', webkitMaskPosition: -S.signature.x * scale + 'px ' + -S.signature.y * scale + 'px'
    });
    /* One of the dots between the four disciplines lies on the border: the one that leaves the row nearest to the middle. */
    for (const line of fields) {
      const ends = [box(line.firstElementChild), box(line.lastElementChild)].flatMap((r) => [r.left, r.right]), middle = (Math.min(...ends) + Math.max(...ends)) / 2;
      const [by] = [...line.querySelectorAll('b')].map(box).map((dot) => S.border - (dot.left + dot.right) / 2).sort((a, b) => Math.abs(middle + a - S.border) - Math.abs(middle + b - S.border));
      line.style.transform = 'translateX(' + by + 'px)';
    }
    all('.name').slice(1).forEach((other) => { other.innerHTML = name.innerHTML; other.style.fontSize = name.style.fontSize; });
    const reach = [...all('.line').map(span), ...fields.map((line) => [box(line.firstElementChild), box(line.lastElementChild)].flatMap((r) => [r.left, r.right])).map((x) => [Math.min(...x), Math.max(...x)])];
    if (reach.some(([left, right]) => left < 30 || right > 2 * S.border - 30) || y > (foot ? foot - 8 : S.height - head + 1)) throw new Error('The poster does not fit');
    // What is read in lines.txt: the size of the type, each line with where it begins and ends, and how tall the drawing stands.
    return [size, ...[...name.children].map((line) => line.textContent + ' [' + span(line).map(Math.round).join('..') + ']'), 'drawing ' + Math.round(h) + ' [' + top + '..' + Math.round(top + h) + ']'].join(' / ');
  })();
}

/* A drawing that a machine made says so in the file (IPTC digital source type), as on the article covers. */
const MADE = Buffer.from('http://ns.adobe.com/xap/1.0/\0<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="r"?>', 'utf8');
function marked(jpeg) {
  if (jpeg.readUInt32BE(0) !== 0xffd8ffe0) throw new Error('Unexpected JPEG');
  const at = 4 + jpeg.readUInt16BE(4), head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(MADE.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, at), head, MADE, jpeg.subarray(at)]);
}

/* ---------- Chrome through the DevTools protocol ---------- */
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openBrowser() {
  if (!existsSync(CHROME)) throw new Error(`Google Chrome not found at ${CHROME} (set CHROME_PATH)`);
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = mkdtempSync(path.join(tmpdir(), 'bq-covers-'));
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-extensions',
    // The poster, its fonts and its drawings are local files of this repository.
    '--allow-file-access-from-files', `--window-size=${WIDTH},${HEIGHT}`, 'about:blank'
  ], { stdio: 'ignore' });
  let endpoint = null;
  for (let attempt = 0; attempt < 80 && !endpoint; attempt += 1) {
    try {
      const info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      endpoint = info.webSocketDebuggerUrl;
    } catch { await sleep(250); }
  }
  if (!endpoint) { chrome.kill('SIGKILL'); throw new Error('Chrome did not start'); }
  const socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('DevTools socket failed')), { once: true });
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject, method } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(`${method}: ${data.error.message}`));
      else resolve(data.result);
    } else listeners.forEach((listener) => listener(data));
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, { resolve, reject, method });
    socket.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });
  return {
    send,
    on(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    close() { socket.close(); chrome.kill('SIGKILL'); rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); }
  };
}

async function openTab(browser) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  return async (page, label, quality = 90) => {
    const loaded = new Promise((resolve) => {
      const off = browser.on((data) => {
        if (data.sessionId === sessionId && data.method === 'Page.loadEventFired') { off(); resolve(); }
      });
      setTimeout(() => { off(); resolve(); }, 15000);
    });
    await send('Page.navigate', { url: pathToFileURL(page).href });
    await loaded;
    const fitted = await Promise.race([send('Runtime.evaluate', { expression: 'window.fitted', awaitPromise: true }), sleep(60000)]);
    if (!fitted) throw new Error(`${label}: the page did not answer`);
    if (fitted.exceptionDetails) throw new Error(`${label}: ${fitted.exceptionDetails.exception?.description || fitted.exceptionDetails.text}`);
    await sleep(60);
    const shot = await Promise.race([send('Page.captureScreenshot', {
      format: 'jpeg', quality, captureBeyondViewport: false,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
    }), sleep(60000)]);
    if (!shot) throw new Error(`${label}: Chrome gave no picture`);
    return { jpeg: Buffer.from(shot.data, 'base64'), lines: fitted.result.value };
  };
}

async function main() {
  const now = await coverList(), lists = { WORK_COVERS: {}, PROJECT_COVERS: {}, NOTE_COVERS: now.NOTE_COVERS || {} };
  const jobs = [];
  if (works) {
    for (const plate of plates()) {
      lists[plate.list][plate.key] = plate.seen;
      const drawn = now[plate.list]?.[plate.key] === plate.seen && existsSync(path.join(siteRoot, 'assets', plate.file));
      if (plate.given) continue;
      if (someWorks ? someWorks.includes(String(plate.key)) : works === 'all' || !drawn) jobs.push({ ...plate, label: plate.key, html: () => plateHtml(plate), quality: 84 });
    }
  } else {
    const table = shareCopy();
    Object.assign(lists, { WORK_COVERS: now.WORK_COVERS || {}, PROJECT_COVERS: now.PROJECT_COVERS || {} });
    for (const lang of langs) for (const key of keys) {
      const job = { lang, key, ...poster(table, lang, key) }, note = Object.keys(NOTES).find((id) => NOTES[id] === key);
      jobs.push({ ...job, label: `${lang}/${key}`, html: () => posterHtml(job, lang), ai: DRAWINGS[job.drawing].ai });
      if (note) lists.NOTE_COVERS = { ...lists.NOTE_COVERS, [note]: { ...lists.NOTE_COVERS[note], [lang]: noteTitle(note, lang) } };
    }
  }
  const total = jobs.length, set = [];
  if (total) {
    const work = mkdtempSync(path.join(tmpdir(), 'bq-cover-pages-'));
    const browser = await openBrowser();
    try {
      await Promise.all(Array.from({ length: Math.min(works ? 6 : 3, total) }, async (_, tab) => {
        const shoot = await openTab(browser);
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          const page = path.join(work, `${tab}.html`);
          writeFileSync(page, job.html());
          const { jpeg, lines } = await shoot(page, job.label, job.quality);
          set.push(`${job.label}: ${lines}`);
          const file = preview ? path.join(preview, path.basename(job.file)) : path.join(siteRoot, 'assets', job.file);
          mkdirSync(path.dirname(file), { recursive: true });
          writeFileSync(file, job.ai ? marked(jpeg) : jpeg);
        }
      }));
    } finally {
      browser.close();
      rmSync(work, { recursive: true, force: true });
    }
  }
  if (preview) writeFileSync(path.join(preview, 'lines.txt'), set.sort().join('\n') + '\n'); // where each title is broken, to read
  else {
    writeList(lists);
    // The cover of a work that is gone goes with it.
    if (works) for (const [folder, list, name] of [['works', lists.WORK_COVERS, (key) => key.replace('/', '-')], ['projects', lists.PROJECT_COVERS, (key) => key]]) {
      const kept = new Set(Object.keys(list).map((key) => `${name(key)}.jpg`)), at = path.join(siteRoot, 'assets/covers', folder);
      for (const file of readdirSync(at)) if (!kept.has(file)) rmSync(path.join(at, file));
    }
  }
  console.log(`Wrote ${total} share cover${total === 1 ? '' : 's'}${preview ? ` to ${preview}` : ''}`);
}

await main();
