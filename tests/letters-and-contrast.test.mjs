import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';

/* What the eye sees (review of 2026-12-30): no letter is cut, Kurdish and Arabic titles stand upright and
   joined, small words can be read on the ground behind them, the enlarged view turns with the page, and a
   name says which language it is in. */

const read = (path) => readFile(new URL(`../preview_site/${path}`, import.meta.url), 'utf8');
/* every rule of a stylesheet as [selector, declarations], those inside a media query too */
const rulesOf = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selector, body]) => [selector.trim(), body]);

test('a name on one line is clipped across only: no letter loses its foot, its dots or its marks', async () => {
  const names = {
    'css/film.css': '.site-name',
    'css/scenes/archive-index.css': '.sx-ai-name',
    'css/scenes/ai-build.css': '.sx-ai-step',
    'css/scenes/before-after.css': '.sx-ba-name',
    'css/scenes/posters-liquid.css': '.sx-pl-name',
    'css/scenes/wall.css': '.sx-wall-name',
    'css/scenes/zoom.css': '.sx-zoom-kind',
  };
  for (const [file, name] of Object.entries(names)) {
    const cut = rulesOf(await read(file)).filter(([selector, body]) => selector.endsWith(name) && body.includes('ellipsis'));
    assert.ok(cut.length > 0, `${file}: ${name}`);
    for (const [, body] of cut) {
      assert.match(body, /overflow: hidden !important;\s*overflow: clip visible !important;/, `${file}: ${name}`);
    }
  }
  // under the sketch the name is the last line of the stage, which clips too
  const stage = rulesOf(await read('css/scenes/before-after.css')).find(([selector]) => selector.endsWith('#process .sx-ba-stage'));
  assert.match(stage[1], /overflow: clip visible !important/, 'the stage of the sketch');
});

test('Kurdish and Arabic titles stand upright and joined, in one solid colour, with room between their lines', async () => {
  const film = rulesOf(await read('css/film.css')).filter(([selector]) => selector.startsWith(':root[data-film][dir="rtl"]')
    && selector.includes('#footerCtaTitle'));
  const rule = (end) => film.filter(([selector]) => selector.endsWith(end)).map(([, body]) => body).join('\n');
  const lines = Number(rule('#footerCtaTitle)').match(/line-height: ([\d.]+)/)[1]);
  assert.ok(lines >= 1.3, 'the marks over and under the letters need 1.3');
  assert.match(rule('#footerCtaTitle)'), /letter-spacing: 0 !important/);
  assert.match(rule(':is(em, em *)'), /font-style: normal !important/);
  // what the taller lines add over the 1.04 of the Latin title is taken back above and below it
  const back = ((1.04 - lines) / 2).toFixed(2).replace('0.', '.');
  assert.ok(rule('::before').includes(`margin-block-end: ${back}em`), back);
  assert.ok(rule('::after').includes(`margin-block-start: ${back}em`), back);
  const tones = rule('#footerCtaTitle em').match(/color: [^;]+/g);
  assert.equal(tones.length, 2, 'one tone for each theme');
  for (const tone of tones) assert.match(tone, /^color: #[0-9a-f]{6} !important$/, 'a translucent colour shows the joins');

  for (const name of (await readdir(new URL('../preview_site/css/scenes/', import.meta.url))).filter((file) => file.endsWith('.css'))) {
    for (const [selector, body] of rulesOf(await read(`css/scenes/${name}`))) {
      if (!selector.includes('[dir="rtl"]') || !/-title em$/.test(selector)) continue;
      assert.doesNotMatch(body, /font-style: italic|color:[^;]*transparent/, `${name}: ${selector}`);
    }
  }
});

test('the enlarged view: its buttons stand where the reading direction puts them, in every window', async () => {
  let placed = 0;
  for (const file of ['css/style.css', 'css/polish.css']) {
    for (const [selector, body] of rulesOf(await read(file))) {
      if (!/\.lb-(?:prev|next)\b/.test(selector)) continue;
      assert.doesNotMatch(body, /(?:^|[\s;])(?:left|right):/, `${file}: ${selector}`);
      placed += /inset-inline-(?:start|end):/.test(body);
    }
  }
  assert.ok(placed >= 6, 'the large, the narrow and the low window');
  assert.match(await read('css/style.css'), /\[dir="rtl"\] :is\(\.lb-prev, \.lb-next\) i \{ transform: scaleX\(-1\); \}/);
});

test('small words reach 4.5:1 on the ground that is really behind them', async () => {
  const hex = (value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
  const over = (top, share, ground) => top.map((v, i) => v * share + ground[i] * (1 - share));
  const light = (colour) => colour.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const enough = (a, b, what) => assert.ok(contrast(a, b) >= 4.5, `${what}: ${contrast(a, b).toFixed(2)}:1`);

  const polish = await read('css/polish.css');
  const paper = hex('#f4f3ef'), black = hex('#0a0a0a');
  const small = Number(polish.match(/\.footer-bottom span\) \{\s*color: rgba\(20, 20, 20, ([\d.]+)\)/)[1]);
  enough(over([20, 20, 20], small, paper), paper, 'the small lines of the dark theme’s footer');

  const framer = await read('css/modern-framer.css');
  const muted = hex(framer.match(/--ink-soft: #4a4a4a;\s*--ink-muted: (#[0-9a-f]{6});/)[1]);
  enough(muted, hex('#e8e9eb'), 'an article’s labels');
  const glass = Number(polish.match(/html:not\(\[data-theme="dark"\]\) body :is\(#chat[^{]*#latestPanel[^{]*#cookieCard[^{]*\) \{\s*background-color: color-mix\(in srgb, #f4f3ef (\d+)%/)[1]) / 100;
  enough(muted, over(paper, glass, black), 'the light panels over the black footer');

  // the words waiting in a field
  for (const field of ['chatText', 'blogGoInput', 'subEmail', 'rdCommentName', 'rdCommentText']) {
    assert.match(polish, new RegExp(`#${field}[^{]*::placeholder \\{ color: var\\(--ink-muted\\); opacity: 1; \\}`), field);
  }
  const [, soft, quiet] = framer.match(/--ink-soft: (#c4c4bf);\s*--ink-muted: (#[0-9a-f]{6});/);
  const thinned = Number(framer.match(/:root\[data-theme="dark"\] ::placeholder \{\s*color: var\(--ink-muted\) !important;\s*opacity: ([\d.]+);/)[1]);
  const sheet = hex('#1b1b1b'), pane = hex('#474747');
  enough(over(hex(quiet), thinned, sheet), sheet, 'waiting words on the dark theme’s sheets');
  enough(hex(soft), pane, 'waiting words on the dark theme’s glass');
  assert.match(polish, /html\[data-theme="dark"\] body :is\(#chatText, #rdCommentName, #rdCommentText\)::placeholder \{ color: var\(--ink-soft\) !important; \}/);
});

test('a work’s own English name says so where it is printed, or Turkish capitals misspell it', async () => {
  const source = await read('js/works.js');
  const manifest = await read('assets/gallery-manifest.json');
  for (const [lang, own] of [['tr', 'en'], ['kmr', 'en'], ['ku', undefined], ['ar', undefined]]) {
    const document = {
      readyState: 'complete', documentElement: { dataset: { lang } },
      createElement: () => ({}), getElementById: () => null, querySelectorAll: () => [], addEventListener() {},
    };
    const context = { document, GAL_I18N: {}, BQ_DICT: {}, setTimeout, fetch: async () => ({ ok: true, json: async () => JSON.parse(manifest) }) };
    context.window = context;
    vm.runInContext(source, vm.createContext(context), { filename: 'works.js' });
    const works = await context.__bqWorks.ready();
    const attributes = new Map();
    const element = { setAttribute: (key, value) => attributes.set(key, value), removeAttribute: (key) => attributes.delete(key) };
    const named = works.all().find((work) => work.name), numbered = works.all().find((work) => !work.name);
    assert.equal(works.title(named, element), named.title);
    assert.equal(attributes.get('lang'), own, `${lang}: ${named.key}`);
    assert.equal(works.title(numbered, element), numbered.title);
    assert.equal(attributes.get('lang'), undefined, `${lang}: ${numbered.key} is a number in the page’s language`);
  }
  for (const scene of ['before-after', 'cinema', 'picture-list', 'posters-liquid', 'wall']) {
    assert.doesNotMatch(await read(`js/scenes/${scene}.js`), /works\.title\([^(),]*\)/, `${scene}.js prints a name without its language`);
  }
  for (const [, attributes, name] of (await read('index.html')).matchAll(/<span class="bio-social-handle mono"([^>]*)>([^<]*)</g)) {
    if (name.includes('i') && !attributes.includes('data-i18n')) assert.match(attributes, /lang="en"/, name);
  }

  // the server's page about websites: the address in the button, in one piece with the word round it
  const { onRequest } = await import('../functions/[[route]].js');
  const projects = await read('assets/behance/projects.json');
  const page = await onRequest({
    request: new Request('https://bqurtas.com/tr/website-design', { headers: { Accept: 'text/html' } }),
    env: { ASSETS: { fetch: async () => new Response(projects) } }, next: () => new Response(null, { status: 204 }),
  });
  assert.ok((await page.text()).includes('><span><span lang="en">sunoferbil.com</span>’u açın</span></a>'));
});

test('the scene of films: a name with a word wider than its place is set smaller, in every window', async () => {
  const sizes = rulesOf(await read('css/scenes/cinema.css'))
    .filter(([selector, body]) => selector.endsWith('.sx-cine-title') && body.includes('font-size:'));
  assert.ok(sizes.length >= 4);
  for (const [selector, body] of sizes) assert.match(body, /font-size: calc\(var\(--sx-cine-k, 1\) \* /, selector);

  const code = await read('js/scenes/cinema.js');
  const fitNames = code.slice(code.indexOf('    function fitNames() {'), code.indexOf('    function caption(i) {'));
  const widths = { short: 284, long: 338 };
  const nameNode = { data: 'short' };
  const titleEl = { clientWidth: 284, get scrollWidth() { return widths[nameNode.data]; } };
  const shares = new Function('scenes', 'titleEl', 'nameNode', `let captionFor = 0; const n = scenes.length, liveClass = true;
    const nameOf = (f) => f.name, drop = () => {}, caption = () => {}, rest = () => {};
    ${fitNames} fitNames(); return scenes.map((f) => f.k);`)([{ name: 'short' }, { name: 'long' }], titleEl, nameNode);
  assert.equal(shares[0], '', 'a name that fits keeps its size');
  assert.ok(shares[1] * 338 <= 284 && shares[1] > 0.8, `the long word fits at ${shares[1]}`);
  assert.equal(nameNode.data, 'short', 'the name on the page is the one that stood there');
});
