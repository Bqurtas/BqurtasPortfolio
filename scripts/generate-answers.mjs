import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { SEARCH_COPY } from '../functions/_search-copy.js';
import { LANGUAGES, loadDictionaries } from './generate-localized-copy.mjs';
import { COPY, GROUPS, KB_INDEX, UPDATED } from './answers-copy.mjs';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export async function loadAssistantAnswers(root = projectRoot) {
  const context = vm.createContext({ window: {} });
  const source = await readFile(path.join(root, 'preview_site/js/chat-kb.js'), 'utf8');
  vm.runInContext(source, context, { filename: 'chat-kb.js', timeout: 1_000 });
  return JSON.parse(JSON.stringify(context.window.CHAT_I18N));
}

const escapeText = (value) => value.replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* Sorani typography: a standalone «و» stays with the word before it, so no line
   can begin with it. */
const keepWaw = (value, lang) => (lang === 'ku' ? value.replace(/ و (?=\S)/g, '\u00a0و ') : value);

/* The chat writes a straight apostrophe, the authored half a curly one: the page has one kind.
   French keeps the space before : ; ? ! » and after « on the line of its word. */
const typeset = (value, lang) => {
  const text = keepWaw(value, lang).replace(/(?<=[\p{L}\p{N}$%])'/gu, '’');
  return lang === 'fr' ? text.replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0') : text;
};

/* A chat answer is one string of <b>, <i>, <br> and <a>. The page needs
   paragraphs and real lists, and nothing it did not expect: any other tag stops
   the build, and a link keeps only an https, mailto or site address. */
export function answerHTML(source, lang) {
  // The assistant's Arabic counts in 1, 2, 3; the site's Arabic pages count in ١، ٢، ٣.
  const digits = (value) => (lang === 'ar' && !value.includes('+964')
    ? value.replace(/\d+(?![\dA-Za-z])/g, (number) => number.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]))
    : value);
  const inline = (value) => value.split(/(<[^>]*>)/).map((part) => {
    if (!part.startsWith('<')) return escapeText(typeset(digits(part), lang));
    if (/^<\/?(?:b|i)>$/.test(part)) return part;
    if (part === '</a>') return part;
    const href = /^<a\s[^>]*href=(['"])([^'"]+)\1[^>]*>$/.exec(part)?.[2];
    if (href && /^(?:https:\/\/|mailto:|\/(?!\/))/.test(href)) {
      return `<a href="${href.replace(/&(?!amp;)/g, '&amp;')}"${href.startsWith('https://') && !href.startsWith('https://bqurtas.com/') ? ' rel="noopener"' : ''}>`;
    }
    throw new Error(`Unexpected markup in an answer: ${part}`);
  }).join('');
  let text = String(source)
    // Emoji are the chat's voice, not the page's.
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    // "$15 → $150" is a range; the arrow points the wrong way in Sorani and Arabic.
    .replace(/(<\/?b>)?\s*[→←]\s*/g, (match, tag) => (tag || '') + '–')
    .replace(/([٠-٩])ەوە/g, '$1ـەوە');
  // Before the tags are split off: «و» also stands between two bold words.
  text = keepWaw(text, lang);
  const blocks = [];
  let list = null;
  for (const raw of text.split(/<br\s*\/?>/)) {
    const line = raw.replace(/[ \t]+/g, ' ').trim();
    if (!line) continue;
    if (line.startsWith('•')) {
      if (!list) { list = []; blocks.push(list); }
      list.push(inline(line.slice(1).trim()));
    } else {
      list = null;
      blocks.push(inline(line));
    }
  }
  return blocks.map((block) => (Array.isArray(block)
    ? '<ul>' + block.map((item) => `<li>${item}</li>`).join('') + '</ul>'
    : `<p>${block}</p>`)).join('');
}

const PREFIX = (lang) => (lang === 'en' ? '' : '/' + lang);
const LINK_PATH = { design: '/design', contact: '/contact', bio: '/bio' };

function linkFor(key, lang, copy) {
  // The archive is one English site; every other room has a page in this language.
  if (key === 'archive') return { href: '/archive/', label: copy.archive };
  const page = LINK_PATH[key] || '/design/' + key;
  return { href: PREFIX(lang) + page, label: SEARCH_COPY[lang][key].t.split(' | ')[0] };
}

export async function answersSource(root = projectRoot) {
  const [{ dictionaries }, assistant] = await Promise.all([loadDictionaries(root), loadAssistantAnswers(root)]);
  const pages = {};
  for (const lang of LANGUAGES) {
    const copy = COPY[lang];
    const dict = dictionaries[lang];
    const answerOf = (topic) => {
      if (copy.answers && copy.answers[topic.id]) return copy.answers[topic.id];
      if (Number.isInteger(topic.kb)) {
        const index = KB_INDEX[lang](topic.kb);
        const entry = index === null ? null : assistant[lang].kb[index];
        if (entry) return entry.a;
      }
      return (topic.copy && copy[topic.copy]) || (topic.dict && dict[topic.dict]) || null;
    };
    const groups = GROUPS.map((group) => ({
      id: group.id,
      title: copy.groups[group.id] && typeset(copy.groups[group.id], lang),
      items: group.topics.map((topic) => {
        const answer = answerOf(topic);
        // A language's assistant may not cover a topic yet; the page then leaves it out.
        if (!answer) return null;
        const question = copy.ask[topic.id] || dict[topic.ask];
        if (!question) throw new Error(`Missing question: ${lang} ${topic.id}`);
        return { id: topic.id, q: typeset(question, lang), html: answerHTML(answer, lang), ...(topic.link ? { link: linkFor(topic.link, lang, copy) } : {}) };
      }).filter(Boolean)
    })).filter((group) => group.items.length);
    for (const group of groups) if (!group.title) throw new Error(`Missing group title: ${lang} ${group.id}`);
    pages[lang] = {
      title: copy.title, description: copy.description, h1: typeset(copy.h1, lang), lede: typeset(copy.lede, lang), updated: copy.updated,
      labels: {
        name: dict['name.full'], role: dict['profile.role'], place: dict['f.loc'].split(' — ')[0],
        skip: copy.skip, toc: copy.toc, languages: copy.languages, home: copy.home,
        work: lang === 'en' ? 'Work' : dict['nav.design'], about: lang === 'en' ? 'About' : dict['nav.bio'],
        contact: lang === 'en' ? 'Contact' : dict['nav.contact'], start: dict['local.contact'],
        // English uses the control every English page of the site has (Dark mode / Light mode).
        theme: copy.theme || 'Dark mode', themeLabel: dict['a11y.theme'], top: dict['footer.backtop']
      },
      groups
    };
    for (const [name, value] of Object.entries(pages[lang].labels)) if (typeof value !== 'string' || !value) throw new Error(`Missing label: ${lang} ${name}`);
  }
  return '// Generated by scripts/generate-answers.mjs from preview_site/js/chat-kb.js, the\n'
    + '// browser dictionaries and scripts/answers-copy.mjs; edit those, then npm run build.\n'
    + `export const ANSWERS_UPDATED = ${JSON.stringify(UPDATED)};\n`
    + 'export const ANSWERS = ' + JSON.stringify(pages, null, 2) + ';\n';
}

export async function generateAnswers(root = projectRoot) {
  const output = path.join(root, 'functions/_answers-data.js');
  const source = await answersSource(root);
  let previous;
  try { previous = await readFile(output, 'utf8'); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (source === previous) return false;
  await writeFile(output, source);
  return true;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await generateAnswers();
