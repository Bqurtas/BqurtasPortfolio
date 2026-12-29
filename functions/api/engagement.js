import { ensureCms, getPublishedPost, validCmsId } from './_cms.js';
import { hasSession, json, returnRateUnit, takeDailyBudget } from './_session.js';
import { publicMutation, spendPublicDaily } from './_public-cms.js';
import { isJournalId } from '../_journal.js';
/* The journal's own articles are part of the release; the Studio's notes are rows. */
const published = async (DB, id) => isJournalId(id) ? (await ensureCms(DB), true) : Boolean(await getPublishedPost(DB, id));
const validToken = token => typeof token === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(token);

/* New likes one post may gain in a day. Like tokens are chosen by the browser,
   so without it one post's count, and the rows every view of it counts, could
   grow without end. Far above what real readers give. */
export const POST_LIKES_DAILY = 100;

/* Characters that reorder or hide text: bidi embeddings, overrides and
   isolates (they can flip a name, or the date shown beside it), zero-width
   space, word joiner and invisible operators, the byte order mark, the Hangul
   fillers that make a name look blank, and control characters. ZWNJ (U+200C)
   stays, because Sorani and Persian are spelled with it; so do ZWJ (U+200D)
   for emoji, and LRM, RLM and ALM (U+200E, U+200F, U+061C) for numbers inside
   right-to-left text. */
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u115F\u1160\u180E\u200B\u202A-\u202E\u2060-\u2064\u2066-\u2069\u3164\uFEFF\uFFA0]/g;
/* A carriage return or next-line character is a line break, not a hidden
   character: it becomes a newline first, so the words on either side stay
   apart instead of running together. */
const clean = (value, oneLine) => {
  const text = typeof value === 'string' ? value.replace(/\r\n?|\u0085/g, '\n').replace(HIDDEN, '') : '';
  return (oneLine ? text.replace(/[\t\n\u2028\u2029]+/g, ' ') : text).trim();
};
/* A name or comment made only of the marks that stay (ZWNJ, ZWJ, LRM, RLM,
   ALM), other invisible format characters, combining marks, characters drawn
   as nothing (default ignorable, such as the unassigned U+2065) or the blank
   braille cell still looks empty, so it is refused like an empty one. */
const visible = text => /[^\s\p{M}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/u.test(text);

/* Letters from other alphabets, small capitals and digits that read as
   Latin letters: Cyrillic, Greek and Armenian look-alikes, Turkish dotless i,
   the small capitals "fancy text" generators use, and leet digits. */
const LOOKALIKE = {
  'а': 'a', 'в': 'b', 'г': 'r', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'п': 'n', 'р': 'p',
  'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ь': 'b', 'ѕ': 's', 'і': 'i', 'ј': 'j', 'һ': 'h', 'ԛ': 'q',
  'ԝ': 'w', 'ӏ': 'l',
  'α': 'a', 'β': 'b', 'γ': 'y', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p',
  'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w',
  'ս': 'u', 'օ': 'o', 'ո': 'n',
  'ı': 'i', 'ɑ': 'a', 'ɡ': 'g',
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j',
  'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p', 'ꞯ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't',
  'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b'
};
/* Letters drawn in squares or circles and the flag letters have no
   decomposition of their own: each block runs A to Z from its first code. */
const SYMBOL_LETTERS = [0x1F130, 0x1F150, 0x1F170, 0x1F1E6];
const lookalike = character => {
  const point = character.codePointAt(0);
  const first = SYMBOL_LETTERS.find(block => point >= block && point < block + 26);
  return first === undefined ? (LOOKALIKE[character] || character) : String.fromCharCode(97 + point - first);
};
/* Greek capital Mu and Nu look like M and N, but lowercasing would turn them
   into small mu and nu, which look like u and v: they are read before it. */
const GREEK_CAPITALS = { '\u039C': 'm', '\u039D': 'n' };
/* Consonants written alike across the site's scripts, so that Barakat Qurtas,
   Berekat Kurtas, بەرەکات قورتاس and بركات قرطاس all read "brktkrts". Vowels
   go, and a doubled letter counts once (Barrakat). */
const VOWELS = /[aeiouاأإآٱەهھوۆیيىێئء]/g;
const SKELETON = {
  q: 'k', c: 'k', ب: 'b', پ: 'p', ر: 'r', ڕ: 'r', ک: 'k', ك: 'k', ق: 'k', ت: 't', ط: 't', س: 's', ص: 's',
  ن: 'n', م: 'm', ج: 'j'
};
const consonants = word => word.replace(VOWELS, '').replace(/./gu, character => SKELETON[character] || character).replace(/(.)\1+/gu, '$1');
/* The owner's name either way round, and the studio name as Sorani writes it
   (پەنجەمۆر). Latin "pencemor" is matched as a word instead, below: its
   consonants also run through names such as Spence Morris. */
const OWNER_SKELETONS = ['brktkrts', 'krtsbrkt', 'pnjmr'];
const OWNER_WORDS = ['bqurtas', 'pencemor'];

/* True when the words, run together, hold `word`, unless it only begins
   inside one word and runs on into the next: there two real names meet, as
   Zeynab or Habib Qurtas read "...bqurtas", Spence Morris "...pencemor" and
   Mubarak Tikriti "...brktkrt...". In one word, or spelled from the start of a
   word ("B. Qurtas", "Pence Mor"), it counts. `split` is where his two
   names meet inside `word` (4 in brktkrts): a match whose only word break is
   that one counts even with something glued in front ("MrBarakat Qurtas"),
   while real names that merely run through his letters break somewhere else
   (Mubarak Tikriti). */
function written(words, word, split = 0) {
  const letters = words.join('');
  const starts = new Set();
  let at = 0;
  for (const part of words) { starts.add(at); at += part.length; }
  for (let i = letters.indexOf(word); i >= 0; i = letters.indexOf(word, i + 1)) {
    const inside = [];
    for (let j = i + 1; j < i + word.length; j++) if (starts.has(j)) inside.push(j);
    if (starts.has(i) || !inside.length) return true;
    if (split && inside.length === 1 && inside[0] === i + split) return true;
  }
  return false;
}

/* True when a comment name is the owner's own name, handle or studio, in any
   script, case, width, accent or look-alike spelling. Tatweel only stretches
   an Arabic word, and invisible characters join words rather than part them. */
export function ownerName(name) {
  const words = String(name).normalize('NFKD').replace(/[\u039C\u039D]/gu, (capital) => GREEK_CAPITALS[capital]).toLowerCase()
    .replace(/[\p{M}\p{Cf}\p{Default_Ignorable_Code_Point}\u0640]/gu, '')
    .replace(/./gu, lookalike)
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map(word => word.replace(/(.)\1+/gu, '$1'));
  const skeletons = words.map(consonants);
  return OWNER_SKELETONS.some(skeleton => written(skeletons, skeleton, skeleton === 'pnjmr' ? 0 : 4))
    || OWNER_WORDS.some(word => written(words, word));
}

async function engagement(DB, id, token) {
  const count = await DB.prepare('SELECT COUNT(*) AS n FROM cms_likes WHERE post_id=?').bind(id).first();
  const own = validToken(token) ? await DB.prepare('SELECT 1 AS liked FROM cms_likes WHERE post_id=? AND token=?').bind(id, token).first() : null;
  const comments = (await DB.prepare('SELECT name,body,created_at FROM cms_comments WHERE post_id=? ORDER BY created_at DESC,id DESC LIMIT 200').bind(id).all()).results || [];
  /* Comments stored before the hidden characters were removed are shown without them too. */
  return { likes: Number(count?.n || 0), liked: !!own, comments: comments.map(comment => ({ ...comment, name: clean(comment.name, true), body: clean(comment.body, false) })) };
}
export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const postId = params.get('post_id');
  if (!validCmsId(postId)) return json({ ok: false, error: 'invalid-post' }, 400);
  const id = Number(postId);
  try {
    if (!(await published(env.DB, id))) return json({ ok: false, error: 'post-not-found' }, 404);
    return json(await engagement(env.DB, id, params.get('token')));
  } catch { return json({ ok: false, error: 'content-unavailable' }, 503); }
}
export async function onRequestPost({ request, env }) {
  const { body, response } = await publicMutation(request, env, 'engagement-write', 30);
  if (response) return response;
  if (!validCmsId(body.post_id) || !['like','unlike','comment'].includes(body.action)) return json({ ok: false, error: 'invalid-engagement' }, 400);
  const id = Number(body.post_id);
  try {
    await ensureCms(env.DB);
    if (!(await published(env.DB, id))) return json({ ok: false, error: 'post-not-found' }, 404);
    if (body.action === 'comment') {
      const name = clean(body.name, true);
      const content = clean(body.body, false);
      if (!visible(name) || name.length > 80 || !visible(content) || content.length > 4000) return json({ ok: false, error: 'invalid-comment' }, 400);
      /* His name is his: a visitor may not post as the owner; he may while signed in to Studio. */
      if (ownerName(name) && !(await hasSession(request, env))) return json({ ok: false, error: 'reserved-name' }, 400);
      const limited = await spendPublicDaily(request, env, 'engagement-write');
      if (limited) return limited;
      await env.DB.prepare('INSERT INTO cms_comments(post_id,name,body,created_at) VALUES(?,?,?,?)').bind(id, name, content, new Date().toISOString()).run();
    } else {
      if (!validToken(body.token)) return json({ ok: false, error: 'invalid-token' }, 400);
      /* A new like takes its slot of the post's day before the daily writes, so
         a like the full post refuses spends none of the visitor's or the site's
         writes. A token that already liked takes no slot. When the daily writes
         refuse, the slot goes back: the like was never stored. */
      let slot = '';
      if (body.action === 'like' && !(await env.DB.prepare('SELECT 1 AS liked FROM cms_likes WHERE post_id=? AND token=?').bind(id, body.token).first())) {
        const day = await takeDailyBudget(env, `post-likes:${id}`, POST_LIKES_DAILY);
        if (day.unavailable) return json({ ok: false, error: 'rate-limit-unavailable' }, 503);
        if (!day.ok) return json({ ok: false, error: 'rate-limited' }, 429, { 'Retry-After': String(day.retryAfter) });
        slot = `budget:post-likes:${id}`; // the key takeDailyBudget counts it under
      }
      const limited = await spendPublicDaily(request, env, 'engagement-write');
      if (limited) {
        if (slot) await returnRateUnit(env, slot);
        return limited;
      }
      if (body.action === 'like') await env.DB.prepare('INSERT OR IGNORE INTO cms_likes(post_id,token) VALUES(?,?)').bind(id, body.token).run();
      else await env.DB.prepare('DELETE FROM cms_likes WHERE post_id=? AND token=?').bind(id, body.token).run();
    }
    return json({ ok: true, ...await engagement(env.DB, id, body.token) });
  } catch { return json({ ok: false, error: 'content-unavailable' }, 503); }
}
