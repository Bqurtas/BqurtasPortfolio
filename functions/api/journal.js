import { listPublishedPosts } from './_cms.js';
import { json } from './_session.js';
import { journalList } from '../_journal.js';

/* The Studio's notes and the journal's own articles, one list. The articles are part of the release,
   so an outage of the database hides only the notes. `since` and `limit` ask for the Studio's notes
   alone, as they always did: without the database there is no answer to that. */
export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const part = params.has('since') || params.has('limit');
  try {
    const notes = await listPublishedPosts(env.DB, { since: params.get('since'), limit: params.has('limit') ? params.get('limit') : undefined });
    return json(part ? notes : journalList(notes));
  } catch {
    if (part) return json({ ok: false, error: 'content-unavailable' }, 503);
    console.error('the Studio\'s notes are unavailable; the journal answers with its articles');
    return json(journalList([]));
  }
}
