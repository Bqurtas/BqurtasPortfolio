/* Gives works their own names.

   node scripts/set-work-names.mjs names.json [--day YYYY-MM-DD]

   names.json: { "book/7": ["<Sorani>", "<English>"], "logo/3": null }. A null takes the name
   away and the work reads "Logo 03" again; works that are not listed keep what they have.

   The names live in the gallery manifest, which is public, so only names the designer has
   confirmed may be written. Run `npm run build` afterwards. Studio's uploads and deletions and
   the manifest generator carry the names along; no other file holds them. */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogFromManifest, namesOf, workPath } from '../functions/_gallery-catalog.js';

const manifestFile = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'preview_site/assets/gallery-manifest.json');

export function withWorkNames(manifest, names, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Not a day: ${day}`);
  const { byColl } = catalogFromManifest(manifest);
  const given = new Map();
  for (const [key, value] of Object.entries(names)) {
    const [, coll, index] = /^([a-z]+)\/([1-9]\d*)$/.exec(key) || [];
    const item = byColl[coll]?.find((work) => work.index === Number(index));
    if (!item) throw new Error(`No such work: ${key}`);
    // A copy has no page of its own and reads its name from the first one.
    if (item.canonical) throw new Error(`${key} is a copy of ${workPath(item.canonical.coll, item.canonical.index)}`);
    // «و» (and) stays with the word before it: a line never starts with it.
    const name = value && value.map((part) => String(part).normalize('NFC').replace(/\s+/g, ' ').trim().replaceAll(' و ', '\u00a0و '));
    if (name && (!namesOf({ name }) || name.some((part) => /[<>\u0000-\u001f]/.test(part)))) throw new Error(`Not a name: ${key}`);
    given.set(item.path, name);
  }
  const apply = (record) => {
    if (!given.has(record.path)) return record;
    const { name: before, named, ...rest } = record;
    const name = given.get(record.path);
    if (!name) return rest;
    return { ...rest, name, named: JSON.stringify(before) === JSON.stringify(name) && named ? named : day };
  };
  return { ...manifest, images: manifest.images.map(apply), videos: manifest.videos.map(apply) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, flag, value] = process.argv.slice(2);
  if (!file || (flag && flag !== '--day')) throw new Error('Usage: node scripts/set-work-names.mjs names.json [--day YYYY-MM-DD]');
  const day = value || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format(new Date());
  const names = JSON.parse(await readFile(file, 'utf8'));
  const manifest = withWorkNames(JSON.parse(await readFile(manifestFile, 'utf8')), names, day);
  await writeFile(manifestFile, `${JSON.stringify(manifest)}\n`);
  console.log(`Work names: ${[...manifest.images, ...manifest.videos].filter((record) => record.name).length} works have one; ${Object.keys(names).length} read from ${path.basename(file)}.`);
}
