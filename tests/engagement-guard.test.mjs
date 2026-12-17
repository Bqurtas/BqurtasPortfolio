import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handleCmsAdmin } from '../functions/api/_cms.js';
import { onRequestGet as engagement, onRequestPost as engage, ownerName, POST_LIKES_DAILY } from '../functions/api/engagement.js';
import { PUBLIC_DAILY, PUBLIC_DAILY_PER_NETWORK } from '../functions/api/_public-cms.js';
import { issueSession, networkRateKey, rateKey, revokeSession, takeDailyBudget } from '../functions/api/_session.js';

const ORIGIN = 'https://bqurtas.com';

/* The real prepared SQL against SQLite, which also underlies D1. While
   outage.when(sql, bindings) holds, that statement fails as an unreachable
   D1 would. */
function database(t, outage = {}) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const reach = (sql, bindings) => { if (outage.when?.(sql, bindings)) throw new Error('D1_ERROR: storage unavailable'); };
  const DB = {
    prepare(sql) {
      let bindings = [];
      return {
        bind(...values) { bindings = values; return this; },
        async first() { reach(sql, bindings); return sqlite.prepare(sql).get(...bindings) || null; },
        async all() { reach(sql, bindings); return { results: sqlite.prepare(sql).all(...bindings) }; },
        async run() {
          reach(sql, bindings);
          const result = sqlite.prepare(sql).run(...bindings);
          return { meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
        }
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }
  };
  return { DB, SESSION_SECRET: 'test-only-engagement-session-secret-over-thirty-two-bytes' };
}

async function publish(env, title = 'Public note') {
  const response = await handleCmsAdmin('blog-admin', { action: 'upsert', post: { title, published: true } }, env);
  assert.equal(response.status, 200);
  return (await response.json()).id;
}

function post(env, body, { ip = '192.0.2.10', cookie = '' } = {}) {
  const headers = { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (cookie) headers.Cookie = cookie;
  return engage({ env, request: new Request(`${ORIGIN}/api/engagement`, { method: 'POST', headers, body: JSON.stringify(body) }) });
}
const comment = (env, id, name, body = 'A kind word about the work.', options) => post(env, { action: 'comment', post_id: id, name, body }, options);
async function read(env, id, token = '') {
  const response = await engagement({ env, request: new Request(`${ORIGIN}/api/engagement?post_id=${id}${token ? `&token=${token}` : ''}`) });
  assert.equal(response.status, 200);
  return response.json();
}
const stored = async (env) => (await env.DB.prepare('SELECT name, body FROM cms_comments ORDER BY id').all()).results.map((row) => ({ ...row }));
/* The units D1 holds against a rate key, 0 when it holds none. */
const units = async (env, key) => Number((await env.DB.prepare('SELECT n FROM api_rate WHERE k=?').bind(key).first())?.n ?? 0);
/* The same, but null when no unit was ever taken under the key: 0 then means
   a unit was taken and given back. */
const taken = async (env, key) => (await env.DB.prepare('SELECT n FROM api_rate WHERE k=?').bind(key).first())?.n ?? null;
const from = (ip) => new Request(ORIGIN, { headers: { 'CF-Connecting-IP': ip } });
const addressKey = (env, ip, scope) => rateKey(from(ip), env, scope);
const networkKey = (env, ip) => networkRateKey(from(ip), env, 'engagement-write-day', { v6: 48, v4: 0 });
/* Assertion labels with invisible and non-Latin characters written out. */
const shown = (text) => text.replace(/[^\x20-\x7E]/gu, (character) => `\\u{${character.codePointAt(0).toString(16)}}`);

/* The owner's name, handle and studio, written as an impersonator might. */
const OWNER_NAMES = {
  latin: 'Barakat Qurtas',
  capitals: 'BARAKAT QURTAS',
  sorani: '\u0628\u06D5\u0631\u06D5\u06A9\u0627\u062A \u0642\u0648\u0631\u062A\u0627\u0633',
  arabic: '\u0628\u0631\u0643\u0627\u062A \u0642\u0631\u0637\u0627\u0633',
  fullwidth: '\uFF22\uFF41\uFF52\uFF41\uFF4B\uFF41\uFF54 \uFF31\uFF55\uFF52\uFF54\uFF41\uFF53',
  // Cyrillic Ve, a, ka, te and dze in place of the Latin letters.
  cyrillic: '\u0412\u0430r\u0430\u043A\u0430\u0442 Qurt\u0430\u0455',
  zwnjInside: 'Bara\u200Ckat Qurtas',
  zwspInside: 'Barakat Qur\u200Btas',
  soraniZwnjInside: '\u0628\u06D5\u0631\u06D5\u200C\u06A9\u0627\u062A \u0642\u0648\u0631\u062A\u0627\u0633',
  // Arabic and Sorani stretched with tatweel, which only lengthens the joins.
  arabicTatweel: '\u0628\u0640\u0631\u0643\u0640\u0627\u062A \u0642\u0640\u0631\u0637\u0640\u0627\u0633',
  soraniTatweel: '\u0628\u06D5\u0631\u06D5\u06A9\u0640\u0627\u062A \u0642\u0648\u0631\u062A\u0640\u0627\u0633',
  handle: 'bqurtas',
  studio: 'Pencemor Studio'
};
/* The symbol-letter blocks, each running A to Z from its first code point:
   squared, negative circled and negative squared letters, and the regional
   indicator letters that pair into flags. */
const SYMBOL_BLOCKS = { squared: 0x1F130, negativeCircled: 0x1F150, negativeSquared: 0x1F170, flag: 0x1F1E6 };
/* The text with each Latin letter drawn from the block that starts at `first`. */
const drawn = (first, text) => text.replace(/[a-z]/giu, (letter) => String.fromCodePoint(first + letter.toUpperCase().charCodeAt(0) - 65));

test('hidden characters are removed from comment names and bodies', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // A right-to-left override, zero-width space, byte order mark, isolates and control characters.
  const name = '\u202EReader\u200B \uFEFFName\u2066\u0007\u009B';
  const body = '\u202EGreat\u0000 work\u200B\u2069\nSecond\u001B line\tends\uFEFF\u0085';
  const saved = await comment(env, id, name, body);
  assert.equal(saved.status, 200);
  assert.deepEqual(await stored(env), [{ name: 'Reader Name', body: 'Great work\nSecond line\tends' }]);
  const [shownComment] = (await saved.json()).comments;
  assert.equal(shownComment.name, 'Reader Name');
  assert.equal(shownComment.body, 'Great work\nSecond line\tends');
});

test('ZWNJ, ZWJ emoji, variation selectors, LRM, RLM and ALM stay in comments', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // A woman-technologist emoji joined with ZWJ in the name; Sorani spelled with ZWNJ,
  // a ZWJ family emoji and numbers held in place by LRM, RLM and ALM in the body;
  // then a red heart and a keycap with variation selectors, a thumbs-up with a skin
  // tone, the Scottish flag spelled with tag characters and the rainbow flag.
  const name = '\u0634\u0646\u06C6 \u{1F469}\u200D\u{1F4BB}';
  const body = '\u0633\u0648\u067E\u0627\u0633\u200C\u06AF\u0648\u0632\u0627\u0631\u0645 \u{1F468}\u200D\u{1F469}\u200D\u{1F467}\n'
    + '\u200E2026\u200E \u200F\u06F2\u06F0\u06F2\u06F6\u200F \u061C\u0661\u0662\n'
    + '\u2764\uFE0F \u{1F44D}\u{1F3FD} 1\uFE0F\u20E3 \u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F} \u{1F3F3}\uFE0F\u200D\u{1F308}';
  assert.equal((await comment(env, id, name, body)).status, 200);
  assert.deepEqual(await stored(env), [{ name, body }]);
  assert.deepEqual((await read(env, id)).comments.map((item) => ({ name: item.name, body: item.body })), [{ name, body }]);
});

test('a comment name becomes one line while the body keeps its lines', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // A carriage return or next-line character is a line break too: it parts the words, it does not glue them.
  const saved = await comment(env, id, '  First\nSecond\r\n\tThird\u2028Fourth\rFifth\u0085Sixth  ',
    'One line\nanother line\rold Mac line\r\nWindows line\u0085next line');
  assert.equal(saved.status, 200);
  assert.deepEqual(await stored(env), [{
    name: 'First Second Third Fourth Fifth Sixth',
    body: 'One line\nanother line\nold Mac line\nWindows line\nnext line'
  }]);
});

test('a name or body that is empty once cleaned is refused and nothing is stored', async (t) => {
  const env = database(t);
  const id = await publish(env);
  for (const name of ['\u202E\u200B\uFEFF', '\u2066\u2069 \t', '\u3164', '\u0000\u0007', '\n\r\n']) {
    const response = await comment(env, id, name);
    assert.equal(response.status, 400, shown(name));
    assert.deepEqual(await response.json(), { ok: false, error: 'invalid-comment' });
  }
  const blankBody = await comment(env, id, 'Reader', '\u200B\u202E\uFEFF\u0000');
  assert.equal(blankBody.status, 400);
  assert.deepEqual(await blankBody.json(), { ok: false, error: 'invalid-comment' });
  assert.deepEqual(await stored(env), []);
});

test('a name or body of only kept marks or characters drawn as nothing is refused', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // ZWNJ, ZWJ, LRM and RLM, ALM, the blank braille cell, a lone combining accent,
  // and unassigned default-ignorable characters, which every font draws as nothing.
  for (const name of ['\u200C', '\u200D', '\u200E \u200F', '\u061C', '\u2800\u2800', '\u0301', '\u2065', '\u{E0080}', '\uFFF0']) {
    const response = await comment(env, id, name);
    assert.equal(response.status, 400, shown(name));
    assert.deepEqual(await response.json(), { ok: false, error: 'invalid-comment' });
  }
  assert.equal((await comment(env, id, 'Reader', '\u200C\u200F\n\u200E')).status, 400);
  assert.equal((await comment(env, id, 'Reader', '\u2065\u2065')).status, 400);
  assert.deepEqual(await stored(env), []);
});

test('visitors cannot comment under the owner name, handle or studio in any spelling', async (t) => {
  const env = database(t);
  const id = await publish(env);
  for (const [spelling, name] of Object.entries(OWNER_NAMES)) {
    const response = await comment(env, id, name);
    assert.equal(response.status, 400, spelling);
    assert.deepEqual(await response.json(), { ok: false, error: 'reserved-name' }, spelling);
  }
  assert.deepEqual(await stored(env), []);
  // A refused name spends nothing of the day's comments and likes.
  assert.equal(await units(env, 'budget:engagement-write'), 0);
  assert.equal(await units(env, await addressKey(env, '192.0.2.10', 'engagement-write-day')), 0);
});

test('the owner may use his name while signed in to Studio, but not with a forged or revoked session', async (t) => {
  const env = database(t);
  const id = await publish(env);
  const cookie = (await issueSession(env)).split(';')[0];
  const forged = cookie.replace(/\.[A-Za-z0-9_-]{43}$/, `.${'A'.repeat(43)}`);
  assert.notEqual(forged, cookie);
  const refused = await comment(env, id, OWNER_NAMES.latin, 'A forged session.', { cookie: forged });
  assert.equal(refused.status, 400);
  assert.deepEqual(await refused.json(), { ok: false, error: 'reserved-name' });
  for (const name of [OWNER_NAMES.latin, OWNER_NAMES.sorani]) {
    assert.equal((await comment(env, id, name, 'Thank you for reading.', { cookie })).status, 200, name);
  }
  assert.deepEqual((await stored(env)).map((row) => row.name), [OWNER_NAMES.latin, OWNER_NAMES.sorani]);
  // Once he signs out, a copy of the same cookie no longer carries the name.
  assert.equal(await revokeSession(new Request(ORIGIN, { headers: { Cookie: cookie } }), env), true);
  const revoked = await comment(env, id, OWNER_NAMES.latin, 'A copied cookie.', { cookie });
  assert.equal(revoked.status, 400);
  assert.deepEqual(await revoked.json(), { ok: false, error: 'reserved-name' });
  assert.equal((await stored(env)).length, 2);
});

test('Barakat alone, Qurtas family members and ordinary names are welcome', async (t) => {
  const env = database(t);
  const id = await publish(env);
  const names = [
    'Barakat',
    'Ahmed Qurtas',
    // A first name that ends in b runs into "bqurtas", and Spence Morris into "pencemor": both are real names.
    'Zeynab Qurtas',
    'Habib Qurtas',
    'Spence Morris',
    '\u0628\u06D5\u0631\u06D5\u06A9\u0627\u062A',
    '\u0626\u0627\u0632\u0627\u062F \u0645\u062D\u06D5\u0645\u06D5\u062F',
    '\u0634\u0646\u06C6 \u0639\u06D5\u0644\u06CC',
    'Rebwar Kurdistani'
  ];
  for (const name of names) assert.equal((await comment(env, id, name)).status, 200, name);
  assert.deepEqual((await stored(env)).map((row) => row.name), names);
});

test('ownerName knows the owner in any spelling and lets real names through', () => {
  const real = [
    // Kurdish, written in Latin letters.
    'Barzan', 'Karwan', 'Bakr', 'Rebaz', 'Berivan', 'Kurdistan', 'Bereket', 'Barak', 'Barakat', 'Rebwar Kurdistani',
    'Hawre Karim', 'Dilan Barzani', 'Barham Salih', 'Bakhtiyar Kareem', 'Burhan Kurtulus', 'Brwa Karim Taha',
    'Barakat Karim', 'Mubarak Rashid', 'Ber\u00EAvan \u015E\u00EAx\u00EE',
    // Turkish.
    'Burak Kurt', 'Bereket Kurt', 'Berk Tekin', 'Bar\u0131\u015F Kurta\u015F', 'Burak Kartal',
    // Qurtas family members, many with a first name that ends in b.
    'Ahmed Qurtas', 'Kawa Qurtas', 'Shilan Qurtas', 'Bakr Qurtas', 'Barak Qurtas', 'Zeynab Qurtas', 'Zainab Qurtas',
    'Habib Qurtas', 'Ayub Qurtas', 'Rajab Qurtas', 'Shahab Qurtas', 'Sohrab Qurtas', 'Najib Qurtas', 'Jacob Qurtas',
    'Yaqub Qurtas', 'Talib Qurtas', 'Shoaib Qurtas', 'Zeynab-Qurtas',
    // Names that run into the studio's name.
    'Spence Morris', 'Spence Morgan',
    // Sorani: Barzan, Karwan, Bakr, Rebaz, Berivan, Kurdistan, Barakat, Ahmed Qurtas, Zeynab Qurtas.
    '\u0628\u06D5\u0631\u0632\u0627\u0646', '\u06A9\u0627\u0631\u0648\u0627\u0646', '\u0628\u06D5\u06A9\u0631',
    '\u0695\u06CE\u0628\u0627\u0632', '\u0628\u06D5\u0631\u06CC\u06A4\u0627\u0646', '\u06A9\u0648\u0631\u062F\u0633\u062A\u0627\u0646',
    '\u0628\u06D5\u0631\u06D5\u06A9\u0627\u062A', '\u0626\u06D5\u062D\u0645\u06D5\u062F \u0642\u0648\u0631\u062A\u0627\u0633',
    '\u0632\u06D5\u06CC\u0646\u06D5\u0628 \u0642\u0648\u0631\u062A\u0627\u0633',
    // Arabic: Barakat, Mubarak, Bakr, and qirtas (paper). Persian: Barakat Karimi, Zeynab Qurtas.
    '\u0628\u0631\u0643\u0627\u062A', '\u0645\u0628\u0627\u0631\u0643', '\u0628\u0643\u0631', '\u0642\u0631\u0637\u0627\u0633',
    '\u0628\u0631\u06A9\u062A \u06A9\u0631\u06CC\u0645\u06CC', '\u0632\u06CC\u0646\u0628 \u0642\u0648\u0631\u062A\u0627\u0633'
  ];
  for (const name of real) assert.equal(ownerName(name), false, shown(name));
  const impersonations = [
    ...Object.values(OWNER_NAMES),
    'Berekat Kurtas', 'Bereket Qurtas', 'Barkat Qurtas', 'Barakat Qurtasi', 'Mr Barakat Qurtas', 'Barakat Qurtas Official', 'Barakat.Qurtas',
    // The handle as one word, from the start of a word, or spelled out.
    '@bqurtas', 'BQurtas', 'RealBQurtas', 'bqurtas_official', 'B. Qurtas', 'B Qurtas', 'b q u r t a s', 'Zeynab Bqurtas',
    'Pencemor', 'PENCEMOR', 'Pence Mor', 'pence-mor',
    // Persian kaf, Arabic presentation forms, Greek capitals, mathematical bold and circled letters.
    '\u0628\u0631\u06A9\u0627\u062A \u0642\u0648\u0631\u062A\u0627\u0633',
    '\uFE91\uFEAE\uFEDB\uFE8E\uFE95 \uFED7\uFEAE\uFEC3\uFE8E\uFEB1',
    '\u0392\u0391R\u0391\u039A\u0391\u03A4 QUR\u03A4\u0391S',
    '\u{1D401}\u{1D41A}\u{1D42B}\u{1D41A}\u{1D424}\u{1D41A}\u{1D42D} \u{1D410}\u{1D42E}\u{1D42B}\u{1D42D}\u{1D41A}\u{1D42C}',
    '\u24B7\u24D0\u24E1\u24D0\u24DA\u24D0\u24E3 \u24C6\u24E4\u24E1\u24E3\u24D0\u24E2',
    // An invisible character joins the letters around it; it does not part two words.
    'Bara\u2065kat Qurtas', 'realb\u2065qurtas', 'Pence\u2065mor', 'Bqur\u{E0080}tas'
  ];
  for (const name of impersonations) assert.equal(ownerName(name), true, shown(name));
});

test('ownerName sees through look-alike letters, leet, symbol letters, doubled letters and the reversed name', () => {
  const refused = {
    'Cyrillic ghe for r': 'Ba\u0433akat Qu\u0433tas',
    'Cyrillic soft sign for b': '\u044Carakat Qurtas',
    'Cyrillic capital soft sign for B': '\u042CARAKAT QURTAS',
    // Cyrillic ve, a, ghe, ka and te, Cyrillic qa and dze, and Armenian se.
    'every letter swapped': '\u0432\u0430\u0433\u0430\u043A\u0430\u0442 \u051B\u057D\u0433\u0442\u0430\u0455',
    'Armenian se for u': 'Barakat Q\u057Drtas',
    'Turkish dotless i': 'Barakat Q\u0131rtas',
    'small capitals': '\u0299\u1D00\u0280\u1D00\u1D0B\u1D00\u1D1B \uA7AF\u1D1C\u0280\u1D1B\u1D00\uA731',
    'handle in small capitals': '\u0299\uA7AF\u1D1C\u0280\u1D1B\u1D00\uA731',
    'studio in small capitals': '\u1D18\u1D07\u0274\u1D04\u1D07\u1D0D\u1D0F\u0280',
    'leet': 'B4r4k4t Qurt4s',
    'leet handle': 'BQUR7A5',
    'leet studio': 'P3NC3M0R',
    // Emoji letters often carry the emoji presentation selector.
    'negative squared letters with emoji presentation': drawn(SYMBOL_BLOCKS.negativeSquared, 'Barakat Qurtas').replace(/\S/gu, '$&\uFE0F'),
    'doubled r': 'Barrakat Qurtas',
    'doubled r in the surname': 'Barakat Qurrtas',
    'doubled r in the handle': 'Bqurrtas',
    'doubled n in the studio': 'Penncemor',
    'surname first': 'Qurtas Barakat',
    'surname first with a comma': 'QURTAS, Barakat',
    'surname first in Sorani': '\u0642\u0648\u0631\u062A\u0627\u0633 \u0628\u06D5\u0631\u06D5\u06A9\u0627\u062A',
    'surname first as one word': 'QurtasBarakat',
    'studio in Sorani': '\u067E\u06D5\u0646\u062C\u06D5\u0645\u06C6\u0631',
    'studio in Sorani with the word studio': '\u067E\u06D5\u0646\u062C\u06D5\u0645\u06C6\u0631 \u0633\u062A\u06C6\u062F\u06CC\u06C6',
    'studio as Penjemor': 'Penjemor',
    'studio as PENJEMOR Studio': 'PENJEMOR Studio',
    'name as one word': 'TheBarakatQurtas',
    'a word glued in front': 'TheBarakat Qurtas',
    'a title glued in front': 'MrBarakat Qurtas',
    'a digit glued in front': '2Barakat Qurtas',
    'a dot letter glued in front': '\u02D1Barakat Qurtas',
    'surname first with a word glued in front': 'TheQurtas Barakat'
  };
  for (const [block, first] of Object.entries(SYMBOL_BLOCKS)) {
    refused[`${block} letters`] = drawn(first, 'Barakat Qurtas');
    refused[`handle in ${block} letters`] = drawn(first, 'BQURTAS');
    refused[`studio in ${block} letters`] = drawn(first, 'Pencemor');
  }
  for (const [label, name] of Object.entries(refused)) assert.equal(ownerName(name), true, `${label}: ${shown(name)}`);

  const allowed = [
    // His letters run through these real names, but only from inside one word on into the next.
    'Mubarak Tikritis', 'Habib Qurtas', 'Mubarak Tikriti Salim', '\u0645\u0628\u0627\u0631\u0643 \u062A\u0643\u0631\u064A\u062A\u064A \u0633\u0627\u0644\u0645', 'Zeynab Qurtas', 'Spence Morris',
    // His first name alone, and a Qurtas who is not him.
    'Barakat', 'Ahmed Qurtas',
    // Kurdish in Latin letters and in Sorani: Hemin Mukriyani, Sherko Bekes, Rebin Hesen, Kawa Barzani, Shilan Abdulla.
    'H\u00EAmin Mukriyan\u00EE', '\u015E\u00EArko B\u00EAkes', 'R\u00EAb\u00EEn Hesen', 'Kawa Barzani', 'Shilan Abdulla',
    '\u0647\u06CE\u0645\u0646 \u0645\u0648\u06A9\u0631\u06CC\u0627\u0646\u06CC', '\u0634\u06CE\u0631\u06A9\u06C6 \u0628\u06CE\u06A9\u06D5\u0633',
    '\u0695\u06CE\u0628\u06CC\u0646 \u062D\u06D5\u0633\u06D5\u0646', '\u0634\u06CC\u0644\u0627\u0646 \u0639\u06D5\u0628\u062F\u0648\u06B5\u06B5\u0627',
    // Arabic: Muhammad Abdullah, Fatima al-Zahra, Omar Barakat.
    '\u0645\u062D\u0645\u062F \u0639\u0628\u062F \u0627\u0644\u0644\u0647', '\u0641\u0627\u0637\u0645\u0629 \u0627\u0644\u0632\u0647\u0631\u0627\u0621', '\u0639\u0645\u0631 \u0628\u0631\u0643\u0627\u062A',
    // Persian: Zahra Karimi, Ali Rezaei, Barakat Ghasemi, Maryam Mirzakhani.
    '\u0632\u0647\u0631\u0627 \u06A9\u0631\u06CC\u0645\u06CC', '\u0639\u0644\u06CC \u0631\u0636\u0627\u06CC\u06CC', '\u0628\u0631\u06A9\u062A \u0642\u0627\u0633\u0645\u06CC',
    '\u0645\u0631\u06CC\u0645 \u0645\u06CC\u0631\u0632\u0627\u062E\u0627\u0646\u06CC',
    // Turkish.
    'Ay\u015Fe Y\u0131lmaz', 'Mehmet \u00D6zt\u00FCrk', 'B\u00FClent Ersoy', 'Bar\u0131\u015F Man\u00E7o', 'Kerem Kurto\u011Flu', 'Bereket Y\u0131ld\u0131z'
  ];
  // Symbol letters are letters like any other: Barakat or Kurdistan drawn with them is still welcome.
  for (const first of Object.values(SYMBOL_BLOCKS)) allowed.push(drawn(first, 'Barakat'), drawn(first, 'Kurdistan'));
  for (const name of allowed) assert.equal(ownerName(name), false, shown(name));
});

test('Greek capital Mu and Nu read as M and N, as the Cyrillic and Latin capitals do', () => {
  // PENCEMOR with Greek capital Nu, Mu or both, with mathematical bold Nu, and PENJEMOR with Greek Mu.
  for (const name of ['PE\u039DCEMOR Studio', 'PENCE\u039COR', 'PE\u039DCE\u039COR', 'PE\u{1D6B4}CEMOR', 'PENJE\u039COR']) {
    assert.equal(ownerName(name), true, shown(name));
  }
  // Cyrillic capitals, and Greek capital Rho, Epsilon and Omicron, are read the same way.
  assert.equal(ownerName('\u0420\u0415N\u0421\u0415\u041C\u041ER'), true);
  assert.equal(ownerName('\u03A1\u0395NC\u0395M\u039FR'), true);
  // Greek names still pass: Nikos Mavridis, MARIA NIKOLAOU.
  for (const name of ['\u039D\u03AF\u03BA\u03BF\u03C2 \u039C\u03B1\u03C5\u03C1\u03AF\u03B4\u03B7\u03C2', '\u039C\u0391\u03A1\u0399\u0391 \u039D\u0399\u039A\u039F\u039B\u0391\u039F\u03A5']) {
    assert.equal(ownerName(name), false, shown(name));
  }
});

test('comments in look-alike, symbol-letter, doubled or reversed spellings of the owner are refused; near names are stored', async (t) => {
  const env = database(t);
  const id = await publish(env);
  const refused = [
    'Ba\u0433akat Qu\u0433tas', '\u044Carakat Qurtas', 'Barakat Q\u057Drtas', 'Barakat Q\u0131rtas',
    '\u0299\u1D00\u0280\u1D00\u1D0B\u1D00\u1D1B \uA7AF\u1D1C\u0280\u1D1B\u1D00\uA731', 'B4r4k4t Qurt4s',
    ...Object.values(SYMBOL_BLOCKS).map((first) => drawn(first, 'Barakat Qurtas')),
    'Barrakat Qurtas', 'Qurtas Barakat', '\u067E\u06D5\u0646\u062C\u06D5\u0645\u06C6\u0631', 'Penjemor', 'TheBarakatQurtas',
    'PE\u039DCE\u039COR Studio'
  ];
  for (const name of refused) {
    const response = await comment(env, id, name);
    assert.equal(response.status, 400, shown(name));
    assert.deepEqual(await response.json(), { ok: false, error: 'reserved-name' }, shown(name));
  }
  assert.deepEqual(await stored(env), []);
  // A refused name spends nothing of the day's comments and likes.
  assert.equal(await units(env, 'budget:engagement-write'), 0);
  assert.equal(await units(env, await addressKey(env, '192.0.2.10', 'engagement-write-day')), 0);

  const allowed = [
    'Mubarak Tikriti Salim', '\u0645\u0628\u0627\u0631\u0643 \u062A\u0643\u0631\u064A\u062A\u064A \u0633\u0627\u0644\u0645',
    drawn(SYMBOL_BLOCKS.negativeSquared, 'Barakat'), drawn(SYMBOL_BLOCKS.flag, 'Kurdistan')
  ];
  for (const name of allowed) {
    assert.equal((await comment(env, id, name, 'A kind word about the work.', { ip: '192.0.2.11' })).status, 200, shown(name));
  }
  assert.deepEqual((await stored(env)).map((row) => row.name), allowed);

  // Signed in to Studio, the owner may use these spellings too.
  const cookie = (await issueSession(env)).split(';')[0];
  const own = [drawn(SYMBOL_BLOCKS.negativeSquared, 'Barakat Qurtas'), '\u067E\u06D5\u0646\u062C\u06D5\u0645\u06C6\u0631'];
  for (const name of own) {
    assert.equal((await comment(env, id, name, 'Thank you for reading.', { ip: '192.0.2.12', cookie })).status, 200, shown(name));
  }
  assert.deepEqual((await stored(env)).map((row) => row.name), [...allowed, ...own]);
});

test('comments stored before cleaning are shown without hidden characters', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // Written straight to D1, as an earlier version of the API could have stored them.
  const kept = '\u0633\u0648\u067E\u0627\u0633\u200C\u06AF\u0648\u0632\u0627\u0631\u0645';
  await env.DB.prepare('INSERT INTO cms_comments(post_id,name,body,created_at) VALUES(?,?,?,?)')
    .bind(id, '\u202EOld\nReader\u200B', `\uFEFFFirst\u2066 line\u0007\nkeeps ${kept}`, '2026-12-01T09:00:00.000Z').run();
  const { comments } = await read(env, id);
  assert.deepEqual(comments, [{ name: 'Old Reader', body: `First line\nkeeps ${kept}`, created_at: '2026-12-01T09:00:00.000Z' }]);
  // The stored row itself is left as it was.
  assert.equal((await stored(env))[0].name, '\u202EOld\nReader\u200B');
});

test('one post gains at most 100 new likes a day; earlier likers and unlikes still work', async (t) => {
  const env = database(t);
  const id = await publish(env);
  const other = await publish(env, 'Another note');
  const like = (postId, token, ip, action = 'like') => post(env, { action, post_id: postId, token }, { ip });
  // Each like from its own address: one address may write 30 times an hour and 40 times a day.
  for (let i = 1; i <= POST_LIKES_DAILY; i++) {
    assert.equal((await like(id, `reader_token_${i}`, `198.51.100.${i}`)).status, 200, `like ${i}`);
  }
  assert.equal(await units(env, `budget:post-likes:${id}`), POST_LIKES_DAILY);
  const siteWrites = await units(env, 'budget:engagement-write');

  const refused = await like(id, 'late_reader_token', '203.0.113.1');
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), { ok: false, error: 'rate-limited' });
  assert.ok(Number(refused.headers.get('Retry-After')) > 0);
  const after = await read(env, id, 'late_reader_token');
  assert.equal(after.likes, POST_LIKES_DAILY);
  assert.equal(after.liked, false);
  // The refused like spent none of the day's writes: not the site's, not the visitor's own.
  assert.equal(await units(env, 'budget:engagement-write'), siteWrites);
  assert.equal(await units(env, await addressKey(env, '203.0.113.1', 'engagement-write-day')), 0);
  // Nor, from IPv6, the writes of the visitor's /48.
  assert.equal((await like(id, 'late_reader_token_v6', '2001:db8:4:1::1')).status, 429);
  assert.equal(await units(env, await networkKey(env, '2001:db8:4:1::1')), 0);
  assert.equal(await units(env, await addressKey(env, '2001:db8:4:1::1', 'engagement-write-day')), 0);
  assert.equal(await units(env, 'budget:engagement-write'), siteWrites);

  // A reader who already liked can like again: no new like, so no slot of the full post is needed.
  const again = await like(id, 'reader_token_1', '203.0.113.2');
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), { ok: true, likes: POST_LIKES_DAILY, liked: true, comments: [] });
  assert.equal(await units(env, `budget:post-likes:${id}`), POST_LIKES_DAILY);
  // Unlike still works.
  const unliked = await like(id, 'reader_token_1', '203.0.113.3', 'unlike');
  assert.equal(unliked.status, 200);
  assert.deepEqual(await unliked.json(), { ok: true, likes: POST_LIKES_DAILY - 1, liked: false, comments: [] });
  // The allowance belongs to one post: another post still takes new likes.
  assert.equal((await like(other, 'late_reader_token', '203.0.113.4')).status, 200);
});

test('a new like that the daily writes refuse gives its slot of the post back', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // The whole site has already used its day of comments and likes.
  const day = PUBLIC_DAILY['engagement-write'];
  for (let i = 0; i < day; i++) assert.equal((await takeDailyBudget(env, 'engagement-write', day)).ok, true);
  const refused = await post(env, { action: 'like', post_id: id, token: 'reader_token_1' });
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), { ok: false, error: 'rate-limited' });
  // The slot of the post and the visitor's daily unit were taken first, then given back.
  assert.equal(await taken(env, `budget:post-likes:${id}`), 0);
  assert.equal(await taken(env, await addressKey(env, '192.0.2.10', 'engagement-write-day')), 0);
  assert.equal((await read(env, id)).likes, 0);
});

test('a new like from a /48 that has used its day gives back its slot and its address unit', async (t) => {
  const env = database(t);
  const id = await publish(env);
  // Four /64s of one /48, each within its hourly 30, write the /48's whole day of comments.
  const perNetwork = PUBLIC_DAILY_PER_NETWORK['engagement-write'];
  for (let i = 0; i < perNetwork; i++) {
    const ip = `2001:db8:9:${Math.floor(i / 30) + 1}::${(i % 30) + 1}`;
    assert.equal((await comment(env, id, 'Reader', `Note ${i + 1}`, { ip })).status, 200, `comment ${i + 1}`);
  }
  const ip = '2001:db8:9:ff::1';
  const refused = await post(env, { action: 'like', post_id: id, token: 'reader_token_1' }, { ip });
  assert.equal(refused.status, 429);
  assert.deepEqual(await refused.json(), { ok: false, error: 'rate-limited' });
  // The like took the post's slot and the new /64's unit, and gave both back.
  assert.equal(await taken(env, `budget:post-likes:${id}`), 0);
  assert.equal(await taken(env, await addressKey(env, ip, 'engagement-write-day')), 0);
  assert.equal(await units(env, await networkKey(env, ip)), perNetwork);
  assert.equal(await units(env, 'budget:engagement-write'), perNetwork);
  assert.equal((await read(env, id)).likes, 0);
  // Another /48 still likes.
  assert.equal((await post(env, { action: 'like', post_id: id, token: 'reader_token_1' }, { ip: '2001:db8:a:1::1' })).status, 200);
});

test('without a working D1, likes and comments fail closed: 503 and nothing stored', async (t) => {
  // No database at all.
  const bare = { SESSION_SECRET: database(t).SESSION_SECRET };
  for (const body of [{ action: 'like', post_id: 1, token: 'reader_token_1' }, { action: 'comment', post_id: 1, name: 'Reader', body: 'Hello' }]) {
    const response = await post(bare, body);
    assert.equal(response.status, 503, body.action);
    assert.deepEqual(await response.json(), { ok: false, error: 'content-unavailable' }, body.action);
  }
  const unread = await engagement({ env: bare, request: new Request(`${ORIGIN}/api/engagement?post_id=1`) });
  assert.equal(unread.status, 503);
  assert.deepEqual(await unread.json(), { ok: false, error: 'content-unavailable' });

  const outage = {};
  const env = database(t, outage);
  const id = await publish(env);
  const like = (token, ip) => post(env, { action: 'like', post_id: id, token }, { ip });
  async function unavailable(response, error, label) {
    assert.equal(response.status, 503, label);
    assert.deepEqual(await response.json(), { ok: false, error }, label);
  }

  // The rate store is down: nothing can be counted, so nothing is written.
  outage.when = (sql) => sql.includes('api_rate');
  await unavailable(await like('reader_token_1', '192.0.2.21'), 'rate-limit-unavailable', 'rate store, like');
  await unavailable(await comment(env, id, 'Reader', 'Hello', { ip: '192.0.2.21' }), 'rate-limit-unavailable', 'rate store, comment');

  // The post's count of new likes cannot be taken: the visitor's and the site's day stay untouched.
  outage.when = (sql, bindings) => sql.includes('INSERT INTO api_rate') && bindings[0] === `budget:post-likes:${id}`;
  await unavailable(await like('reader_token_2', '192.0.2.22'), 'rate-limit-unavailable', 'post likes');
  outage.when = null;
  assert.equal(await taken(env, await addressKey(env, '192.0.2.22', 'engagement-write-day')), null);
  assert.equal(await taken(env, 'budget:engagement-write'), null);

  // The site's day cannot be counted: the post's slot and the visitor's daily unit go back.
  outage.when = (sql, bindings) => sql.includes('INSERT INTO api_rate') && bindings[0] === 'budget:engagement-write';
  await unavailable(await like('reader_token_3', '192.0.2.23'), 'rate-limit-unavailable', 'site day, like');
  await unavailable(await comment(env, id, 'Reader', 'Hello', { ip: '192.0.2.24' }), 'rate-limit-unavailable', 'site day, comment');
  outage.when = null;
  assert.equal(await taken(env, `budget:post-likes:${id}`), 0);
  assert.equal(await taken(env, await addressKey(env, '192.0.2.23', 'engagement-write-day')), 0);
  assert.equal(await taken(env, await addressKey(env, '192.0.2.24', 'engagement-write-day')), 0);

  // The content tables are down: reads and writes answer 503.
  outage.when = (sql) => sql.includes('cms_');
  await unavailable(await like('reader_token_4', '192.0.2.25'), 'content-unavailable', 'content, like');
  await unavailable(await comment(env, id, 'Reader', 'Hello', { ip: '192.0.2.25' }), 'content-unavailable', 'content, comment');
  await unavailable(await engagement({ env, request: new Request(`${ORIGIN}/api/engagement?post_id=${id}`) }), 'content-unavailable', 'content, read');

  // The session store is down: the owner's name stays reserved rather than open to anyone.
  const cookie = (await issueSession(env)).split(';')[0];
  outage.when = (sql) => sql.includes('studio_session_revocations');
  const reserved = await comment(env, id, OWNER_NAMES.latin, 'Signed in, but unchecked.', { ip: '192.0.2.26', cookie });
  assert.equal(reserved.status, 400);
  assert.deepEqual(await reserved.json(), { ok: false, error: 'reserved-name' });

  outage.when = null;
  assert.deepEqual(await stored(env), []);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM cms_likes').first()).n, 0);
});
