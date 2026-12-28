import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';
import { correctContainerUnits } from '../scripts/css-container-units.mjs';
import { closeBreakpoints } from '../scripts/css-breakpoints.mjs';

/* The site fits itself to every window (owner, 2026-12-28). These are the rules that decide how:
   which composition a window gets, how much the cards, the menu bar and the gallery grow on a
   large screen, how many columns the gallery takes, and the repair of Safari's container units. */

const main = await readFile(new URL('../preview_site/js/main.js', import.meta.url), 'utf8');
const scenes = new URL('../preview_site/css/scenes/', import.meta.url);

function moduleSource(name) {
  const start = main.indexOf(`(function ${name}() {`);
  const end = main.indexOf('\n})();', start);
  assert.ok(start >= 0 && end > start, `${name} is available in the actual application`);
  return main.slice(start, end + 6);
}

/* ---------- the three compositions ---------- */

const UPRIGHT = '(max-width: 820px) and (max-aspect-ratio: 13333/10000), (max-width: 439.98px), (min-aspect-ratio: 1/3) and (max-aspect-ratio: 5/6)';
const ORDINARY = '(min-width: 821px) and (min-aspect-ratio: 83334/100000), (min-width: 821px) and (max-aspect-ratio: 33333/100000), (min-width: 440px) and (min-aspect-ratio: 4/3)';
const WIDE = '(min-width: 440px) and (max-width: 820px) and (min-aspect-ratio: 4/3), (min-width: 440px) and (max-height: 560px) and (min-aspect-ratio: 4/3), (min-width: 440px) and (min-aspect-ratio: 7/3)';

function matches(query, width, height) {
  return query.split(',').some(part => [...part.matchAll(/\((min|max)-(width|height|aspect-ratio):\s*([\d/.]+)(?:px)?\)/g)]
    .every(([, side, feature, raw]) => {
      const limit = raw.includes('/') ? raw.split('/').map(Number).reduce((a, b) => a / b) : Number(raw);
      const value = { width, height, 'aspect-ratio': width / height }[feature];
      return side === 'min' ? value >= limit : value <= limit;
    }));
}

test('the cards and their stylesheets divide windows with the same words', async () => {
  assert.ok(main.includes(`phone: window.matchMedia('${UPRIGHT}')`), 'main.js: upright windows');
  assert.ok(main.includes(`wide: window.matchMedia('${WIDE}')`), 'main.js: wide windows');
  const own = new Set(['portfolio-tabs.css']); // the gallery's tabs follow the gallery's own width
  let upright = 0;
  for (const name of (await readdir(scenes)).filter(file => file.endsWith('.css') && !own.has(file))) {
    const css = (await readFile(new URL(name, scenes), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /@media\s*\((?:max-width:\s*820px|min-width:\s*821px)\)\s*\{/,
      `${name}: a phone held sideways is not an upright phone; use the window classes`);
    upright += css.split(`@media ${UPRIGHT}`).length - 1;
  }
  assert.ok(upright > 20, 'the upright composition is the same query in the scene stylesheets');
});

test('every window has exactly one of the upright and the ordinary composition', () => {
  // between 13333/10000 and 4/3, and between 5/6 and 83334/100000, there is no whole-pixel window
  const once = (width, height) => {
    if (matches(UPRIGHT, width, height) !== matches(ORDINARY, width, height)) return;
    assert.fail(`${width}x${height} has ${matches(UPRIGHT, width, height) ? 'both' : 'neither'}`);
  };
  for (let width = 240; width <= 8000; width += 7) {
    for (let height = 240; height <= 4400; height += 11) once(width, height);
    for (const edge of [width * 6 / 5, width * 3 / 4]) {   // the windows nearest to the two borders
      for (const height of [Math.floor(edge), Math.ceil(edge)]) once(width, height);
    }
  }
  const kind = (width, height) => [matches(UPRIGHT, width, height) && 'upright', matches(WIDE, width, height) && 'wide'].filter(Boolean).join() || 'ordinary';
  assert.deepEqual({
    phone: kind(390, 844), fold: kind(280, 653), phoneOnItsSide: kind(844, 390), smallPhoneOnItsSide: kind(568, 320),
    tablet: kind(768, 1024), tabletOnItsSide: kind(1024, 768), tabletPro: kind(1024, 1366), laptop: kind(1440, 900),
    lowWindow: kind(1440, 480), monitor: kind(2560, 1440), monitorOnItsSide: kind(1440, 2560), ultraWide: kind(3440, 1440),
    superWide: kind(5120, 1440), square: kind(1000, 1000),
    // search engines draw the page once more in a window as tall as the whole document
    searchEngine: kind(1024, 16000), searchEnginePhone: kind(412, 16000),
    // a laptop's page enlarged to 400 and to 300 %
    enlarged: kind(360, 200), enlargedLess: kind(480, 270),
  }, {
    phone: 'upright', fold: 'upright', phoneOnItsSide: 'wide', smallPhoneOnItsSide: 'wide',
    tablet: 'upright', tabletOnItsSide: 'ordinary', tabletPro: 'upright', laptop: 'ordinary',
    lowWindow: 'wide', monitor: 'ordinary', monitorOnItsSide: 'upright', ultraWide: 'wide',
    superWide: 'wide', square: 'ordinary',
    searchEngine: 'ordinary', searchEnginePhone: 'upright',
    enlarged: 'upright', enlargedLess: 'wide',
  });
});

test('a window of a fraction of a pixel is not left between two breakpoints', () => {
  assert.equal(closeBreakpoints('@media (min-width:821px) and (min-height:640px){.a{left:0}}'),
    '@media (min-width:820.02px) and (min-height:639.02px){.a{left:0}}');
  for (const untouched of ['@media (max-width:820px){.a{left:0}}', '.a{min-width:821px}', '@media (min-width:40rem){.a{left:0}}']) {
    assert.equal(closeBreakpoints(untouched), untouched);
  }
});

/* ---------- growth ---------- */

function measureWindow(innerWidth, innerHeight, browser = {}) {
  const written = new Map();
  const window = { innerWidth, innerHeight, addEventListener() {}, ...browser };
  const document = {
    createElement: () => ({ style: {}, setAttribute() {}, getBoundingClientRect: () => ({ height: innerHeight }) }),
    body: { appendChild() {} },
    documentElement: { style: { setProperty: (name, value) => written.set(name, Number(value)) } },
  };
  vm.runInNewContext(moduleSource('viewportContentScale'), { window, document, queueMicrotask: callback => callback() });
  return {
    window,
    cards: window.__bqViewportGrow,
    bar: written.get('--bq-dock-grow') ?? 1,
    floats: written.get('--bq-grow') ?? 1,
    scale: window.__bqViewportScale,
  };
}

test('phones and laptops keep their size, and everything grows together from there to 8K', () => {
  for (const [width, height] of [[280, 653], [320, 568], [390, 844], [430, 932], [1024, 768], [1280, 720], [1366, 768], [1440, 900]]) {
    const { cards, bar, floats } = measureWindow(width, height);
    if (width > 430) assert.equal(cards, 1, `${width}x${height}`);
    assert.ok(cards <= 1.2 && bar <= 1.1 && floats <= 1.1, `${width}x${height} is close to the size it was drawn at`);
  }
  const sizes = [[1440, 900], [1920, 1080], [2560, 1440], [3840, 2160], [5120, 2880], [7680, 4320]].map(size => measureWindow(...size));
  for (let index = 1; index < sizes.length; index++) {
    for (const part of ['cards', 'bar', 'floats']) {
      assert.ok(sizes[index][part] > sizes[index - 1][part], `${part} grow from one screen to the next`);
    }
    assert.ok(sizes[index].bar <= sizes[index].cards, 'the menu bar never grows more than the cards');
  }
  assert.ok(sizes.at(-1).cards >= 4.5, 'an 8K screen is not left with laptop-sized cards');
});

test('a low or narrow window decides the growth, not the long side', () => {
  assert.equal(measureWindow(5120, 1440).cards, measureWindow(2560, 1440).cards, 'an ultra-wide screen grows by its height');
  assert.equal(measureWindow(1440, 480).cards, 1);
  assert.equal(measureWindow(1440, 480).scale, .82, 'a low window stops at the reading floor');
  assert.ok(measureWindow(2160, 3840).cards >= 2, 'a monitor turned on its side grows as well');
  assert.ok(measureWindow(820, 1180).cards > 1.3, 'an upright tablet is not a stretched phone');
});

test('growth has no jump: a window dragged from phone to 5K changes a little at a time', () => {
  for (const shape of [9 / 16, 3 / 4, 1, 4 / 3, 16 / 10, 21 / 9]) {
    let before = null;
    for (let width = 1030; width <= 5120; width += 10) {
      const { cards } = measureWindow(width, Math.round(width / shape));
      if (before !== null) assert.ok(Math.abs(cards - before) <= .05, `${width}px at ${shape.toFixed(2)}: ${before} -> ${cards}`);
      before = cards;
    }
  }
});

test("the visitor's own browser zoom is never cancelled by the growth", () => {
  // A 2560x1440 screen at 200 %: the page sees 1280 px, the window is still 2560 px outside.
  const zoomed = measureWindow(1280, 680, { outerWidth: 2560, outerHeight: 1440 });
  const plain = measureWindow(2560, 1360, { outerWidth: 2560, outerHeight: 1440 });
  assert.ok(zoomed.cards * 2 > plain.cards, 'at 200 % the cards are larger on the screen than at 100 %');
});

test('room openings and the footer grow with a large screen like the sections do', () => {
  const start = main.indexOf('  const paperFitCeiling = ');
  const end = main.indexOf('  const paperFits = ', start);
  const ceiling = (window, ...classes) => vm.runInNewContext(`${main.slice(start, end)}\npaperFitCeiling(sheet)`, {
    window, PAPER_READING_MIN: .82, sheet: { classList: { contains: name => classes.includes(name) } },
  });
  const large = { innerHeight: 1440, __bqViewportScale: 1, __bqViewportGrow: 1.6 };
  assert.equal(ceiling(large, 'section'), 1.6);
  assert.equal(ceiling(large, 'room-hero'), 1.6);
  assert.equal(ceiling(large, 'footer'), 1.6);
  assert.equal(ceiling(large, 'hero'), 1, 'the first card of the site is sized by its own stylesheet');
  assert.equal(ceiling({ innerHeight: 390, __bqViewportScale: .82 }, 'section'), .82);
});

/* ---------- the gallery ---------- */

function gallery(innerWidth, innerHeight) {
  const { window } = measureWindow(innerWidth, innerHeight);
  const start = main.indexOf('  const galleryGrow = ');
  const end = main.indexOf('  let portfolioRevealObserver = ', start);
  assert.ok(start >= 0 && end > start, 'the gallery rules are available in the actual application');
  return vm.runInNewContext(`${main.slice(start, end)}\n({ columns: colCountForWidth(), grow: galleryGrow() })`, { window });
}

test('the gallery takes as many columns as the window calls for', () => {
  const columns = Object.fromEntries([
    [280, 653], [390, 844], [768, 1024], [1024, 1366], [1180, 820], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440],
    [3840, 2160], [568, 320], [844, 390], [1440, 480], [3440, 1440], [5120, 1440],
  ].map(size => [size.join('x'), gallery(...size).columns]));
  assert.deepEqual(columns, {
    '280x653': 2, '390x844': 2, '768x1024': 3, '1024x1366': 3, '1180x820': 4, '1366x768': 5, '1440x900': 5, '1920x1080': 6, '2560x1440': 6,
    '3840x2160': 6, '568x320': 3, '844x390': 4, '1440x480': 6, '3440x1440': 7, '5120x1440': 10,
  });
  for (let width = 600; width < 5200; width += 20) {
    assert.ok(gallery(width + 20, 1000).columns >= gallery(width, 1000).columns, `a wider window never loses a column (${width}px)`);
  }
});

test('the gallery grows beside its rail only, by no more than the window carries', () => {
  assert.equal(gallery(390, 844).grow, 1);
  assert.equal(gallery(820, 1180).grow, 1, 'an upright tablet has the tabs on top');
  assert.equal(gallery(1440, 900).grow, 1);
  assert.ok(gallery(2560, 1440).grow > 1.5);
  assert.ok(gallery(3840, 2160).grow > 2.2);
  const turned = gallery(1440, 2560);
  assert.ok(turned.grow <= 1440 / 1200 + .005, 'a monitor turned on its side is narrow');
});

/* ---------- Safari's container units ---------- */

test('container lengths carry the correction, transforms and conditions do not', () => {
  assert.equal(correctContainerUnits('.a{width:60cqw}'), '.a{width:calc(60cqw*var(--bq-cq,1))}');
  assert.equal(correctContainerUnits('.a{margin:0 -1.5cqh .5cqmin;color:red}'),
    '.a{margin:0 calc(-1.5cqh*var(--bq-cq,1)) calc(.5cqmin*var(--bq-cq,1));color:red}');
  assert.equal(correctContainerUnits('.a{--gap:clamp(8px,2cqi,20px)}'), '.a{--gap:clamp(8px,calc(2cqi*var(--bq-cq,1)),20px)}');
  // the minifier glues a negative length to the value before it
  assert.equal(correctContainerUnits('.a{margin:0-.52cqi}'), '.a{margin:0 calc(-.52cqi*var(--bq-cq,1))}');
  for (const untouched of [
    '.a{transform:translate(10cqw,5cqh)}', '.a{translate:10cqw}', '.a{-webkit-transform:translateX(10cqw)}',
    '.a{width:60vw;height:12px}', '@container (min-width:40rem){.a{width:1px}}', '.cqw{left:0}',
  ]) assert.equal(correctContainerUnits(untouched), untouched);
});

test('the correction is switched on by measuring, and Chromium is spared the reading', () => {
  const run = (navigator, inner) => {
    const toggled = [];
    let made = 0;
    const element = () => {
      const width = made++ ? inner : 20;
      return { style: {}, setAttribute() {}, appendChild() {}, remove() {}, getBoundingClientRect: () => ({ width }) };
    };
    const document = { createElement: element, body: { appendChild() {} }, documentElement: { toggleAttribute: (name, on) => toggled.push([name, on]) } };
    vm.runInNewContext(moduleSource('containerUnitsUnderZoom'), { navigator, document, queueMicrotask: callback => callback() });
    return { toggled, made };
  };
  assert.deepEqual(run({}, 40).toggled, [['data-cq-twice', true]], 'Safari: a 100cqw child is twice as wide as its container');
  assert.deepEqual(run({}, 20).toggled, [['data-cq-twice', false]], 'Firefox, or a Safari that has learned better');
  assert.equal(run({ userAgentData: {} }, 20).made, 0);
});

/* ---------- a room's opening: paper above, ink below ---------- */

test('the ink of a room opening is deep enough for its words and the menu bar', () => {
  const start = main.indexOf('  const INK_FIELD_SPARE = ');
  const end = main.indexOf('  const fitPaper = ', start);
  assert.ok(start > 0 && end > start);
  const written = {};
  let sets = 0;
  const title = { offsetHeight: 90 };
  let rows = '300px 14px 40px 44px 0px 92px';
  const inner = { querySelector: () => title };
  const sheet = {
    querySelector: () => inner,
    style: { getPropertyValue: name => written[name] || '', setProperty(name, value) { written[name] = value; sets += 1; } },
  };
  const deepen = vm.runInNewContext(`${main.slice(start, end)}\ndeepenInkField;`, {
    getComputedStyle: el => (el === title ? { marginBottom: '20px' } : { gridTemplateRows: rows, rowGap: '10px' }),
  });
  deepen(sheet, 1);
  // three rows of words, their three gaps, the bar's row, less the air the bar's row has over
  assert.equal(written['--room-ink-need'], `${14 + 40 + 44 + 30 + 92 - 6}px`);
  assert.equal(written['--room-cut-least'], `${90 + 20 + 8}px`);
  assert.equal(sets, 2);
  deepen(sheet, 1);
  assert.equal(sets, 2, 'the same opening writes nothing again');
  deepen(sheet, .5);
  assert.equal(written['--room-ink-need'], `${Math.ceil((14 + 40 + 44 + 30 + 92) * .5 - 6)}px`, 'a scaled paper needs a scaled ink');
  rows = 'none';
  const before = { ...written };
  deepen(sheet, 1);
  assert.deepEqual(written, before, 'an opening without its rows is left to the stylesheet');
});
