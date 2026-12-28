/* The small typographic rules every authored page follows, used by the build
   (scripts/generate-answers.mjs) and by the pages written in functions/. */

/* Sorani typography: a standalone «و» stays with the word before it, so no line
   can begin with it. */
export const keepWaw = (value, lang) => (lang === 'ku' ? value.replace(/ و (?=\S)/g, '\u00a0و ') : value);

/* The chat writes a straight apostrophe, the authored half a curly one: the page has one kind.
   French keeps the space before : ; ? ! » and after « on the line of its word. */
export const typeset = (value, lang) => {
  const text = keepWaw(value, lang).replace(/(?<=[\p{L}\p{N}$%])'/gu, '’');
  return lang === 'fr' ? text.replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0') : text;
};

/* Every string of an authored page, at any depth. */
export const typesetAll = (value, lang) => {
  if (typeof value === 'string') return typeset(value, lang);
  if (Array.isArray(value)) return value.map((item) => typesetAll(item, lang));
  return value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typesetAll(item, lang)])) : value;
};
