import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'terser';
import { minify as minifyCss } from 'csso';
import { generateGalleryManifest } from './generate-gallery-manifest.mjs';
import { generateMediaArchive } from './generate-media-archive.mjs';
import { generateMediaSitemaps } from './generate-image-sitemap.mjs';
import { generateJournal } from './generate-journal.mjs';
import { generateLocalizedCopy } from './generate-localized-copy.mjs';
import { generateAnswers } from './generate-answers.mjs';
import { generateSiteSchema } from './generate-site-schema.mjs';
import { generateFontAssets } from './fingerprint-font-assets.mjs';
import { generateIconStyles, useSubsetIconStyles } from './subset-icon-styles.mjs';
import { APPEARANCE_JS } from '../functions/_appearance.js';
import { catalogFromManifest, titleOf } from '../functions/_gallery-catalog.js';
import { videoPosterPath } from '../functions/_gallery-update.js';
import { buildI18nRuntime } from './build-i18n-runtime.mjs';
import { dateSitemap } from './route-dates.mjs';
import { pruneDeadCss, siteNames } from './css-prune.mjs';
import { bucketSelectors } from './css-selector-buckets.mjs';
import { correctContainerUnits } from './css-container-units.mjs';
import { closeBreakpoints } from './css-breakpoints.mjs';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const siteRoot = path.join(projectRoot, 'preview_site');

const jsBundles = [
  ['js/main.js', 'js/main.v420.min.js'],
  ['js/gallery.js', 'js/gallery.v420.min.js'],
  ['js/i18n-more.js', 'js/i18n-more.min.js'],
  ['js/i18n.js', 'js/i18n.v420.min.js'],
  ['js/enhance.js', 'js/enhance.v420.min.js'],
  ['js/latest-feed.js', 'js/latest-feed.min.js'],
  ['js/recent-work.js', 'js/recent-work.min.js'],
  ['js/hero-work-trail.js', 'js/hero-work-trail.min.js'],
  ['js/sound.js', 'js/sound.min.js'],
  ['js/motion.js', 'js/motion.min.js'],
  ['js/chat-kb.js', 'js/chat-kb.min.js'],
  ['js/lux.js', 'js/lux.min.js'],
  ['js/behance.js', 'js/behance.min.js'],
  ['js/film.js', 'js/film.min.js']
];

const cssBundles = [
  ['css/style.css', 'css/style.v417.min.css'],
  ['css/modern-framer.css', 'css/modern-framer.min.css'],
  ['css/experience.css', 'css/experience.min.css'],
  ['css/polish.css', 'css/polish.min.css'],
  ['css/recent-work.css', 'css/recent-work.min.css'],
  ['css/hero-work-trail.css', 'css/hero-work-trail.min.css'],
  ['css/film.css', 'css/film.min.css']
];

/* Scene cards (rooms in scroll): one common chunk, loaded first, and one chunk
   per room, each the concatenation of classic IIFE sources in this order.
   main.js loads them lazily from index.html's data-scene-common and
   data-scene-src attributes, which the fingerprint pass below versions like
   any other quoted script path. A source that is not written yet is skipped,
   and an empty chunk is still written, so those references always resolve. */
const sceneSources = (names) => names.map((name) => `js/scenes/${name}.js`);
export const sceneScriptBundles = [
  ['js/scene-common.min.js', ['js/works.js', ...sceneSources(['dock', 'loupe', 'reveal', 'living-type', 'odometer', 'tilt'])]],
  /* The home, in its cards' order: From pencil to Illustrator first. */
  ['js/scene-home.min.js', sceneSources([
    'ai-build', 'xray', 'statement-live', 'books-rows', 'flight', 'book-flip', 'orbit', 'sites', 'picture-list',
    'years', 'figures', 'clients-plate', 'halftone', 'ink-talk', 'signature'
  ])],
  ['js/scene-portfolio.min.js', sceneSources([
    'dots', 'zoom', 'archive-index', 'split', 'books-strip', 'posters-liquid', 'cinema', 'before-after', 'wall'
  ])],
  ['js/scene-bio.min.js', sceneSources(['timeline', 'bars', 'certificates'])],
  ['js/scene-contact.min.js', sceneSources(['ink-drops', 'hewler', 'sign'])],
  ['js/scene-rooms.min.js', sceneSources(['journal-rows'])]
];
/* All scene CSS ships in one sheet: the shared frame, the engine, then every
   scene's own file in alphabetical order. */
export const sceneStyleBundle = ['css/scenes', ['_base.css', '_engine.css'], 'css/scenes.min.css'];

/* Match only quoted, first-party script and stylesheet references. This covers
   HTML attributes as well as the few lazy-loader strings in index.html, without
   ever rewriting a path embedded in an external URL. */
const QUOTED_CODE_ASSET = /(["'])(\/?(?:css|js|vendor)\/[A-Za-z0-9_./-]+\.(?:css|js))(?:\?v=[A-Za-z0-9._-]+)?\1/g;
/* The first line of every script the build writes. A file's address comes from its bytes, so another
   number gives all of them new addresses once: the way out for copies an edge keeps wrongly for a
   year (functions/_asset-guard.js). */
const PREAMBLE = '/* bqurtas.com 2 */';
const QUOTED_VERSIONED_LOCAL_ASSET = /(["'])(\/?(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)\?v=[A-Za-z0-9._-]+\1/g;
/* A srcset holds several addresses between one pair of quotes, each followed by its width or density. */
const SRCSET_VERSIONED_LOCAL_ASSET = /(?<=["',]\s*)(\/?(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)\?v=([A-Za-z0-9._-]+)(?=\s+[\d.]+[wx]\s*["',])/g;

export function contentHash(value, length = 12) {
  return createHash('sha256').update(value).digest('hex').slice(0, length);
}

/* Every local "path?v=fingerprint" the release's pages and worker name, as a module the edge
   Function imports. Paths are root-relative; a path named with two fingerprints keeps none. */
export function assetVersionsModule(sources) {
  const found = new Map();
  const reference = /["'(](\/?(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)\?v=([A-Za-z0-9._-]+)["')]/g;
  for (const source of sources) {
    for (const match of [...String(source).matchAll(reference), ...String(source).matchAll(SRCSET_VERSIONED_LOCAL_ASSET)]) {
      const file = match[1].startsWith('/') ? match[1] : `/${match[1]}`;
      if (/^\/\//.test(file) || file === '/sw.js') continue;
      const seen = found.get(file);
      found.set(file, seen === undefined || seen === match[2] ? match[2] : null);
    }
  }
  const entries = [...found].filter(([, v]) => v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return '/* Generated by scripts/build-assets.mjs: the versioned files this release carries. */\n'
    + 'export const ASSET_VERSIONS = {\n'
    + entries.map(([file, v]) => `  ${JSON.stringify(file)}: ${JSON.stringify(v)},`).join('\n')
    + '\n};\n';
}

async function writeIfChanged(file, value) {
  let current = null;
  try { current = await readFile(file, 'utf8'); } catch (error) {
    if (error && error.code !== 'ENOENT') throw error;
  }
  if (current === value) return false;
  await writeFile(file, value);
  return true;
}

function localAssetFile(reference, root = siteRoot) {
  const relative = reference.replace(/^\//, '');
  const resolved = path.resolve(root, relative);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Asset reference escapes preview_site: ${reference}`);
  }
  return resolved;
}

export async function fingerprintQuotedAssets(source, root = siteRoot) {
  const fingerprints = new Map();
  for (const match of source.matchAll(QUOTED_CODE_ASSET)) {
    const reference = match[2];
    if (fingerprints.has(reference)) continue;
    const bytes = await readFile(localAssetFile(reference, root));
    fingerprints.set(reference, contentHash(bytes));
  }

  return source.replace(QUOTED_CODE_ASSET, (whole, quote, reference) => {
    const fingerprint = fingerprints.get(reference);
    return fingerprint ? `${quote}${reference}?v=${fingerprint}${quote}` : whole;
  });
}

export async function fingerprintVersionedLocalAssets(source, root = siteRoot) {
  const fingerprints = new Map();
  const references = [
    ...[...source.matchAll(QUOTED_VERSIONED_LOCAL_ASSET)].map((match) => match[2]),
    ...[...source.matchAll(SRCSET_VERSIONED_LOCAL_ASSET)].map((match) => match[1]),
  ];
  for (const reference of references) {
    if (reference === '/sw.js' || reference === 'sw.js' || fingerprints.has(reference)) continue;
    const bytes = await readFile(localAssetFile(reference, root));
    fingerprints.set(reference, contentHash(bytes));
  }
  return source.replace(QUOTED_VERSIONED_LOCAL_ASSET, (whole, quote, reference) => {
    const fingerprint = fingerprints.get(reference);
    return fingerprint ? `${quote}${reference}?v=${fingerprint}${quote}` : whole;
  }).replace(SRCSET_VERSIONED_LOCAL_ASSET, (whole, reference) => {
    const fingerprint = fingerprints.get(reference);
    return fingerprint ? `${reference}?v=${fingerprint}` : whole;
  });
}

/* The texts of the work pictures in index.html follow the manifest: the name its designer has
   confirmed, or the collection's title and the work's number. works.js writes the same in the
   page's language; this is what a crawler and a visitor without scripts read. Decorative
   pictures (an empty text) and every other picture stay as they are. */
export function nameWorkPictures(html, manifest) {
  // A film is known by its cover and by its own frame: the cinema of the design room shows the frames.
  const works = new Map([...catalogFromManifest(manifest).byPath.values()]
    .flatMap((work) => (work.type === 'video' ? [work.poster, videoPosterPath(work.path)] : [`/assets/thumbs/${work.path}`])
      .map((file) => [file.slice(1), work])));
  const escape = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const work = works.get(tag.match(/\ssrc="\/?([^"?]+)/)?.[1]);
    return work ? tag.replace(/(\salt=")[^"]+(?= — Barakat Qurtas")/, (_, open) => open + escape(titleOf(work))) : tag;
  });
}

export function serviceWorkerVersion(source, documentSource = '') {
  const normalized = source.replace(
    /const SW_VERSION = '[^']*';/,
    "const SW_VERSION = '__CONTENT_HASH__';"
  );
  const normalizedDocument = documentSource.replace(
    /\/sw\.js(?:\?v=[A-Za-z0-9._-]+)?/g,
    '/sw.js?v=__CONTENT_HASH__'
  );
  return contentHash(`${normalized}\n${normalizedDocument}`);
}

export function stripStaticBlogPosts(sitemap) {
  /* Published post IDs are injected at the edge from the live database. A
     checked-in numeric entry can outlive an unpublished/deleted post and turn
     the static fallback sitemap into a source of soft 404s. */
  return sitemap.replace(
    /\n?[ \t]*<url>\s*<loc>https:\/\/bqurtas\.com\/(?:(?:ku|kmr|ar|fr|tr|sv)\/)?blog\/\d+<\/loc>[\s\S]*?<\/url>/g,
    ''
  );
}

export function stripUnverifiedStaticDates(sitemap) {
  /* A fixed date in the file, or today's build clock, misstates how fresh a
     page is. Whatever is written there is dropped; the only dates that go
     back in are the days the pages' words changed (scripts/route-dates.mjs). */
  return sitemap.replace(/^[ \t]*<lastmod>[^<]*<\/lastmod>[ \t]*\r?\n/gm, '');
}

async function compileJavaScript() {
  const languages = await buildI18nRuntime(siteRoot);
  for (const [input, output] of jsBundles) {
    let source = input === 'js/i18n.js' ? languages.initial
      : input === 'js/i18n-more.js' ? languages.more
      : await readFile(path.join(siteRoot, input), 'utf8');
    // The owner inbox and film preparation ship only with the intent-loaded Studio bundle.
    if (input === 'js/enhance.js') {
      source = await readFile(path.join(siteRoot, 'js/studio-inbox.js'), 'utf8') + '\n'
        + await readFile(path.join(siteRoot, 'js/studio-video.js'), 'utf8') + '\n' + source;
    }
    // Version the shared publication model with its importing module. A new
    // entry bundle must never reuse a previous release's cached data rules.
    if (input === 'js/recent-work.js') {
      const model = await readFile(path.join(siteRoot, 'js/recent-publications.js'), 'utf8');
      source = source.replace("'./recent-publications.js'", `'./recent-publications.js?v=${contentHash(model)}'`);
    }
    // The CDN may retain a stable manifest URL across deployments. Tie the
    // shipped gallery loader to the exact catalogue used to build this release,
    // and the sound engine to the exact recordings.
    const versionedSource = ['js/gallery.js','js/i18n.js','js/sound.js'].includes(input)
      ? await fingerprintVersionedLocalAssets(source)
      : source;
    const result = await minify(versionedSource, {
      module: input === 'js/recent-work.js',
      ecma: 2020,
      compress: { passes: 2 },
      mangle: true,
      // The intent-loaded bundle runs its room set-ups as soon as it arrives.
      // Bracketed IIFEs are compiled with the streamed script, off the main
      // thread, instead of one by one when each is first called.
      format: { comments: false, preamble: PREAMBLE, wrap_iife: input === 'js/enhance.js' }
    });
    if (!result.code) throw new Error(`Terser produced no output for ${input}`);
    if (await writeIfChanged(path.join(siteRoot, output), `${result.code}\n`)) {
      console.log(`${input} -> ${output}`);
    }
  }
}

/* Every minified stylesheet passes through here on its way out. First the
   selectors that need a class or an id nothing on the site can carry are left
   out (scripts/css-prune.mjs; the names are read once per build, from the git
   checkout that holds `root`, after the scripts above have been generated).
   Then the rules Chrome could not file under an id, class, attribute or tag
   are split so that it can (scripts/css-selector-buckets.mjs). Last, lengths in
   container units are written so that Safari counts a card's zoom once
   (scripts/css-container-units.mjs), and the two sides of each breakpoint are
   closed up for windows of a fraction of a pixel (scripts/css-breakpoints.mjs).
   Each pass keeps the cascade exactly; the hand-written stylesheets, with their
   comments, are never changed. */
const stylesheetNames = new Map();
export function finishStylesheet(css, root = siteRoot) {
  if (!stylesheetNames.has(root)) stylesheetNames.set(root, siteNames(root));
  return closeBreakpoints(correctContainerUnits(bucketSelectors(pruneDeadCss(css, { names: stylesheetNames.get(root) }))));
}

async function compileStylesheets() {
  for (const [input, output] of cssBundles) {
    const source = await readFile(path.join(siteRoot, input), 'utf8');
    /* restructure:false is intentional: it keeps cascade/source order intact,
       so minification cannot subtly change the existing visual design. */
    const result = minifyCss(source, { restructure: false });
    if (!result.css) throw new Error(`csso produced no output for ${input}`);
    if (await writeIfChanged(path.join(siteRoot, output), `${finishStylesheet(result.css)}\n`)) {
      console.log(`${input} -> ${output}`);
    }
  }
}

async function readPresentSources(files, root) {
  const sources = [];
  for (const file of files) {
    try {
      sources.push({ file, code: await readFile(path.join(root, file), 'utf8') });
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
  return sources.filter(({ code }) => code.trim());
}

const sceneTerser = { module: false, ecma: 2020, compress: { passes: 2 }, mangle: true, format: { comments: false, preamble: PREAMBLE } };

/* One scene chunk: its present sources in order, minified as one classic script.
   A chunk with no source yet is the empty string. A source that does not parse
   fails the build under its own name rather than the joined chunk's. */
export async function bundleSceneScripts(files, root = siteRoot) {
  const sources = await readPresentSources(files, root);
  if (!sources.length) return '';
  try {
    // Each source ends its own statement, so a leading ( can never call the one before.
    return (await minify(sources.map(({ code }) => code).join('\n;\n'), sceneTerser)).code || '';
  } catch (error) {
    for (const { file, code } of sources) {
      try { await minify(code, sceneTerser); }
      catch (cause) { throw new Error(`${file}: ${cause.message}`, { cause }); }
    }
    throw error;
  }
}

/* The scene sheet: the leading files first, then the folder's other CSS files
   alphabetically, minified with the cascade order kept. */
export async function bundleSceneStyles(root = siteRoot) {
  const [folder, leading] = sceneStyleBundle;
  let names = [];
  try {
    names = (await readdir(path.join(root, folder))).filter((name) => name.endsWith('.css'));
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const ordered = [
    ...leading.filter((name) => names.includes(name)),
    ...names.filter((name) => !leading.includes(name)).sort()
  ];
  const sources = await readPresentSources(ordered.map((name) => `${folder}/${name}`), root);
  if (!sources.length) return '';
  return finishStylesheet(minifyCss(sources.map(({ code }) => code).join('\n'), { restructure: false }).css || '', root);
}

async function compileScenes() {
  for (const [output, files] of sceneScriptBundles) {
    if (await writeIfChanged(path.join(siteRoot, output), `${await bundleSceneScripts(files)}\n`)) {
      console.log(`scene sources -> ${output}`);
    }
  }
  const output = sceneStyleBundle[2];
  if (await writeIfChanged(path.join(siteRoot, output), `${await bundleSceneStyles()}\n`)) {
    console.log(`css/scenes/*.css -> ${output}`);
  }
}

export function useMinifiedStylesheets(source) {
  /* Keep authored files for editing, but never put comments/whitespace from
     the large overlays on the render-blocking production path. Only replace
     quoted local references, preserving query fingerprints and load order. */
  return source.replace(
    /(["'])(\/?css\/(?:modern-framer|experience|polish))(?:\.min)?\.css((?:\?v=[A-Za-z0-9._-]+)?)\1/g,
    (_whole, quote, file, version) => `${quote}${file}.min.css${version}${quote}`
  );
}

export async function buildAssets() {
  const fonts = await generateFontAssets(projectRoot);
  if (fonts.changed.length) console.log('font assets -> immutable content-addressed URLs');
  if ((await generateJournal(projectRoot)).changed) console.log('content/journal -> articles for the reader, the /blog pages and llms.txt');
  if (await generateLocalizedCopy()) console.log('functions/_localized-copy.js -> browser translations for edge rendering');
  if (await generateAnswers()) console.log('functions/_answers-data.js -> prices and answers for the /answers pages');
  await generateSiteSchema(projectRoot);
  await writeIfChanged(path.join(siteRoot, 'js/appearance.js'), APPEARANCE_JS);
  const manifest = await generateGalleryManifest();
  const archive = await generateMediaArchive({ manifest });
  await writeIfChanged(path.join(siteRoot, 'js/analytics.js'), archive.analyticsClient);
  await compileJavaScript();
  await compileStylesheets();
  // Before index.html: its scene chunk references must exist to be fingerprinted.
  await compileScenes();
  if ((await generateIconStyles(projectRoot)).changed) console.log('Font Awesome -> used icon styles');

  /* A previous response can remain cached under a query-only fingerprint
     while Pages propagates a deployment. Give motion a content-named path
     too: a new release can never reuse an older successful asset response.
     Keep older files available for clients still using the previous page. */
  const motion = await readFile(path.join(siteRoot, 'js/motion.min.js'), 'utf8');
  const motionReference = `js/motion.${contentHash(motion)}.min.js`;
  if (await writeIfChanged(path.join(siteRoot, motionReference), motion)) {
    console.log(`js/motion.min.js -> ${motionReference}`);
  }
  const motionPath = /js\/motion(?:\.[a-f0-9]{12})?\.min\.js/g;

  const htmlPath = path.join(siteRoot, 'index.html');
  let html = nameWorkPictures(await readFile(htmlPath, 'utf8'), manifest);

  /* The large authored stylesheets ship through deterministic,
     cascade-preserving minified files. Re-running the build is idempotent. */
  html = useSubsetIconStyles(useMinifiedStylesheets(html)).replace(motionPath, motionReference);
  html = await fingerprintQuotedAssets(html);
  html = await fingerprintVersionedLocalAssets(html);

  const notFoundPath = path.join(siteRoot, '404.html');
  let notFound = await fingerprintQuotedAssets(await readFile(notFoundPath, 'utf8'));
  notFound = await fingerprintVersionedLocalAssets(notFound);

  const swPath = path.join(siteRoot, 'sw.js');
  let sw = await readFile(swPath, 'utf8');
  sw = useSubsetIconStyles(useMinifiedStylesheets(sw)).replace(motionPath, motionReference);
  sw = await fingerprintQuotedAssets(sw);
  sw = await fingerprintVersionedLocalAssets(sw);
  const stamp = serviceWorkerVersion(sw, html);
  sw = sw.replace(/const SW_VERSION = '[^']*';/, `const SW_VERSION = '${stamp}';`);

  html = html.replace(/\/sw\.js(?:\?v=[A-Za-z0-9._-]+)?/g, `/sw.js?v=${stamp}`);

  if (await writeIfChanged(swPath, sw)) console.log(`sw.js -> ${stamp}`);
  if (await writeIfChanged(htmlPath, html)) console.log('index.html -> content fingerprints');
  if (await writeIfChanged(notFoundPath, notFound)) console.log('404.html -> content fingerprints');

  /* The release's own fingerprints, for the edge Function: a request for a version this
     release does not carry is served but never cached (functions/_asset-guard.js). */
  const versionsPath = path.join(projectRoot, 'functions', '_asset-versions.js');
  if (await writeIfChanged(versionsPath, assetVersionsModule([html, notFound, sw]))) {
    console.log('functions/_asset-versions.js -> release fingerprints');
  }

  const sitemapPath = path.join(siteRoot, 'sitemap.xml');
  const sitemap = await readFile(sitemapPath, 'utf8');
  const dated = await dateSitemap(stripUnverifiedStaticDates(stripStaticBlogPosts(sitemap)));
  if (dated.changed) console.log('scripts/route-dates.json -> the pages whose words changed');
  if (await writeIfChanged(sitemapPath, dated.xml)) console.log('sitemap.xml -> static pages with the day their words last changed');

  // Homepage image URLs include fingerprints, and its date is the one just stored: generate these two
  // last, when index.html carries the release's final values, so a single build is self-consistent.
  for (const name of (await generateMediaSitemaps()).changed) console.log(`${name} -> regenerated from the gallery manifest`);

  return { serviceWorkerVersion: stamp };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await buildAssets();
