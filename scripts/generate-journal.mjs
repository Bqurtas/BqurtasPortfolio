/* The journal's own articles, from content/journal into what the site serves:

   preview_site/journal/<slug>.<lang>.json   one article in one language: its words as HTML, read by
                                             the page the server sends and by the reader in the browser
   functions/_journal-index.js               the list of them: names, summaries, reading times, no bodies
   preview_site/llms.txt                     a line for each under "The Journal"

   content/journal/index.json keeps the order of the list. An article is one folder with one file per
   language (scripts/journal-format.mjs says what it may hold); its cover is
   preview_site/assets/journal/<slug>.webp, with a smaller one (-800.webp) and a JPEG (.jpg) for the
   readers that take no WebP. What a sent link shows is <slug>-<lang>.jpg, the same drawing with the
   title under it: scripts/generate-share-covers.mjs draws those, and must run again when a title
   changes. Its number belongs to its likes and comments, far above the numbers the Studio gives,
   and is never given again.

   An article may be read aloud by a recording of its own: preview_site/assets/journal/voice/
   <slug>.<lang>.mp3, with voice.<lang>.json in the article's folder saying how long it is and the
   second each passage begins at, in the order the reader gathers them (gather, js/enhance.js). */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { typeset } from '../functions/_typeset.js';
import { figure } from './journal-figures.mjs';
import { LANGS, SLUG, countWords, minutes, render, validate } from './journal-format.mjs';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const TAGS = ['Typography', 'Colour', 'Print', 'Design', 'Motion', 'AI', 'Photography', 'Political photography'];
export const FIRST_ID = 100001;
const SITE = 'https://bqurtas.com';

/* The numbers in a drawing and the list under it are the same numbers. */
const drawn = (name) => new Set([...figure(name, 'en').matchAll(/<g class="f-n">.*?<text[^>]*>(\d+)<\/text><\/g>/g)].map(([, value]) => value)).size;
const drawings = (article) => article.body.filter((block) => block.fig).flatMap(({ fig, legend = [] }) => {
  try { return drawn(fig) === legend.length ? [] : [`the drawing ${fig} has ${drawn(fig)} numbers and its list ${legend.length}`]; }
  catch (error) { return [error.message]; }
});

export async function loadJournal(root = projectRoot) {
  const folder = path.join(root, 'content/journal');
  const order = JSON.parse(await readFile(path.join(folder, 'index.json'), 'utf8'));
  const problems = [], seen = new Set();
  const articles = await Promise.all(order.map(async (entry) => {
    const { slug, id, tag, date, updated } = entry;
    if (!SLUG.test(slug || '') || seen.has(slug)) problems.push(`index.json: ${slug} is no address, or stands there twice`);
    if (!Number.isInteger(id) || id < FIRST_ID || seen.has(id)) problems.push(`index.json: ${slug} needs a number of its own from ${FIRST_ID}`);
    if (!TAGS.includes(tag)) problems.push(`index.json: ${slug} has an unknown subject ${tag}`);
    for (const day of [date, ...(updated ? [updated] : [])]) if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) problems.push(`index.json: ${slug} needs a date`);
    seen.add(slug).add(id);
    const words = {}, voices = {};
    for (const lang of ['en', ...LANGS.filter((code) => code !== 'en')]) {
      try { words[lang] = JSON.parse(await readFile(path.join(folder, slug, `${lang}.json`), 'utf8')); }
      catch (error) { problems.push(`${slug}/${lang}.json: ${error.code === 'ENOENT' ? 'missing' : error.message}`); continue; }
      problems.push(...validate(words[lang], lang, words.en || null).wrong.map((line) => `${slug}/${lang}.json: ${line}`));
      if (lang === 'en') problems.push(...drawings(words.en).map((line) => `${slug}/en.json: ${line}`));
      const said = path.join(folder, slug, `voice.${lang}.json`), name = `assets/journal/voice/${slug}.${lang}.mp3`;
      if (!existsSync(said)) continue;
      try {
        const { seconds, marks } = JSON.parse(await readFile(said, 'utf8'));
        const hash = createHash('sha256').update(await readFile(path.join(root, 'preview_site', name))).digest('hex').slice(0, 12);
        if (!(seconds > 0) || !Array.isArray(marks) || !marks.length || marks.some((mark, i) => !(mark >= (marks[i - 1] ?? 0) && mark < seconds))) throw new Error('its seconds do not run in order');
        voices[lang] = { src: `/${name}?v=${hash}`, seconds, marks };
      } catch (error) { problems.push(`${slug}/voice.${lang}.json: ${error.message}`); }
    }
    return { slug, id, tag, date, updated, words, voices };
  }));
  if (problems.length) throw new Error(`The journal is not ready:\n  ${problems.join('\n  ')}`);
  return articles;
}

/* The words around an article, set as its page sets them. */
const line = (value, lang) => typeset(value, lang).replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

export function articleFile({ words, voices }, lang) {
  const article = words[lang], sources = words.en.sources;
  return {
    title: line(article.title, lang), subtitle: line(article.subtitle, lang),
    minutes: minutes(article), words: countWords(article),
    faq: article.faq.map((item) => ({ q: line(item.q, lang), a: line(item.a, lang) })),
    sources: sources.map(({ t, by, url }) => ({ '@type': 'CreativeWork', name: t, creditText: by, url })),
    ...(voices?.[lang] ? { audio: voices[lang] } : {}),
    html: render(article, lang, { sources, figure })
  };
}

const day = (value) => `${value}T00:00:00.000Z`;
export function indexModule(articles) {
  const list = articles.map(({ slug, id, tag, date, updated, words, voices }) => ({
    id, slug, tag, created_at: day(date), ...(updated ? { updated_at: day(updated) } : {}),
    ...(voices && Object.keys(voices).length ? { voice: Object.keys(voices) } : {}),
    i18n: Object.fromEntries(LANGS.map((lang) => [lang, {
      title: line(words[lang].title, lang), subtitle: line(words[lang].subtitle, lang), read_minutes: minutes(words[lang])
    }]))
  }));
  const asked = articles.map(({ slug, words }) => [slug, Object.fromEntries(LANGS.map((lang) => [lang, words[lang].faq.map(({ q }) => line(q, lang)).join(' ')]))]);
  return '/* Generated by scripts/generate-journal.mjs from content/journal: the list, without the articles. */\n'
    + `export const JOURNAL = [\n${list.map((entry) => `  ${JSON.stringify(entry)}`).join(',\n')}\n];\n`
    + `/* What each article is asked: the site's own assistant finds it by these too. The public list does not carry them. */\nexport const QUESTIONS = {\n${asked.map(([slug, said]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(said)}`).join(',\n')}\n};\n`;
}

/* The articles' lines stand under the journal's own line and are written anew each time. */
export function llmsText(text, articles) {
  const own = /^ {2}- \[[^\n]*\]\(https:\/\/bqurtas\.com\/blog\/[^\n]*\n/gm;
  const lines = articles.map(({ slug, words }) => `  - [${line(words.en.title, 'en')}](${SITE}/blog/${slug}) — ${line(words.en.subtitle, 'en')}\n`).join('');
  const plain = text.replace(own, '');
  if (!/^- \[The Journal\][^\n]*\n/m.test(plain)) throw new Error('llms.txt has no line for the journal');
  return plain.replace(/^- \[The Journal\][^\n]*\n/m, (found) => found + lines);
}

const writeIfChanged = async (file, value) => {
  if (existsSync(file) && await readFile(file, 'utf8') === value) return 0;
  await writeFile(file, value);
  return 1;
};

export async function generateJournal(root = projectRoot) {
  const articles = await loadJournal(root);
  const folder = path.join(root, 'preview_site/journal');
  await mkdir(folder, { recursive: true });
  const files = new Map(articles.flatMap((article) => LANGS.map((lang) => [`${article.slug}.${lang}.json`, `${JSON.stringify(articleFile(article, lang))}\n`])));
  const stale = (await readdir(folder)).filter((name) => !files.has(name));
  const llms = path.join(root, 'preview_site/llms.txt');
  const changed = await Promise.all([
    ...[...files].map(([name, value]) => writeIfChanged(path.join(folder, name), value)),
    ...stale.map((name) => rm(path.join(folder, name)).then(() => 1)),
    writeIfChanged(path.join(root, 'functions/_journal-index.js'), indexModule(articles)),
    writeIfChanged(llms, llmsText(await readFile(llms, 'utf8'), articles))
  ]);
  return { articles: articles.length, files: files.size, changed: changed.reduce((sum, one) => sum + one, 0) };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(await generateJournal());
