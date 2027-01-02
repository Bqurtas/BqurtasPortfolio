/* =========================================================
   Barakat Qurtas — the share cover of a single work, of a Behance
   project and of a note written in the Studio.

   The covers are drawn by hand of scripts/generate-share-covers.mjs, and
   _share-cover-list.js says what each of them shows. A cover speaks for its
   page only as long as that is still so: a work that was added or changed
   in the Studio, a project with a new cover on Behance or a note with a new
   title is shared with its own picture until the script has run again.
   ========================================================= */
import { NOTE_COVERS, PROJECT_COVERS, WORK_COVERS } from './_share-cover-list.js';

const own = (list, key) => (Object.hasOwn(list, key) ? list[key] : '');
/* Which drawing of the covers this is. An app keeps a picture under its address, so when all of them are drawn
   again in a changed design this number is raised, and with it every address. */
const DRAWN = 3;

/* A text in eight letters (FNV-1a). */
function stamp(text) {
  let hash = 0x811c9dc5;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/* The picture of a work in eight letters: the hash of its bytes, or for a film, which has none,
   everything the manifest says about it (with the day of its cover, once it has one). */
export function pictureOf(item) {
  if (item.type !== 'video') return item.hash.slice(0, 8);
  return stamp([item.path, item.width, item.height, item.duration, item.date, item.poster].concat(item.covered || []).join('|'));
}
/* Behance's own stamp on the cover (…/cover.webp?v=<12 hex>). */
export const projectPictureOf = (project) => (/\?v=([0-9a-f]{12})$/.exec(project.cover ? project.cover.src : '') || [, ''])[1];

/* Each returns a path on this site, or '' when the page has no cover of its own. */
export function workCover(item, list = WORK_COVERS) {
  const picture = pictureOf(item);
  return picture && own(list, `${item.coll}/${item.index}`) === picture ? `/assets/covers/works/${item.coll}-${item.index}.jpg?v=${picture}.${DRAWN}` : '';
}
export function projectCover(project, list = PROJECT_COVERS) {
  const picture = projectPictureOf(project);
  return picture && own(list, project.id) === picture ? `/assets/covers/projects/${project.id}.jpg?v=${picture}.${DRAWN}` : '';
}
/* A note's poster says its title, so the title is part of the address: a corrected title is a new address,
   and no app goes on showing the old poster. */
export function noteCover(id, lang, title, list = NOTE_COVERS) {
  const titles = own(list, String(id));
  return titles && title && titles[lang] === title ? `/assets/covers/notes/${id}-${lang}.jpg?v=${stamp(title)}.${DRAWN}` : '';
}
