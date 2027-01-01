import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const site = new URL('../preview_site/', import.meta.url);
const read = (name) => readFile(new URL(name, site), 'utf8');
const source = await read('js/sound.js');
/* the tables of sound.js, read as it reads them */
const table = (name) => {
  const from = source.indexOf(`const ${name} = {`);
  return Function(`return ${source.slice(source.indexOf('{', from), source.indexOf('\n  };', from) + 4)}`)();
};
const TAKES = table('TAKES'), LOOPS = table('LOOPS'), SCORE = table('SCORE'), ROOMS = table('ROOMS');
const known = new Set([...Object.keys(TAKES), ...Object.keys(LOOPS)]);

test('every sound has its recording, and every recording its sound', async () => {
  const named = [...Object.values(TAKES), ...Object.values(LOOPS)].map(([address]) => address.split('?')[0].split('/').pop()).sort();
  assert.deepEqual(named, (await readdir(new URL('assets/sound/', site))).filter((name) => !name.startsWith('.')).sort());
});

test('every card that plays in time has a sound, and no card asks for one that does not exist', async () => {
  const scenes = (await readdir(new URL('js/scenes/', site))).filter((name) => name.endsWith('.js'));
  const code = (await Promise.all([...scenes.map((name) => `js/scenes/${name}`), 'js/main.js', 'js/enhance.js', 'js/film.js'].map(read))).join('\n');
  const asked = [...code.matchAll(/(?:ctx|__bqSound)\??\.(?:cue|hold)(?:\?\.)?\(\s*(\[[^\]]+\]|'[a-z]+')/g)].flatMap(([, names]) => [...names.matchAll(/'([a-z]+)'/g)].map(([, name]) => name));
  assert.ok(asked.length > 25);
  const scored = Object.values(SCORE).flatMap((score) => [score.pin, score.rest, score.loop?.[0], ...(score.at || []).map(([, name]) => name), ...(score.also || [])]).filter(Boolean);
  for (const name of [...asked, ...scored, ...Object.values(ROOMS)]) assert.ok(known.has(name), `no recording is called ${name}`);

  const html = await read('index.html');
  const cards = [...html.matchAll(/<[a-z]+\b[^>]*\bdata-scene="([^"]+)"[^>]*>/g)];
  assert.ok(cards.length > 30);
  for (const [tag, scene] of cards) {
    const names = [/\bid="([^"]+)"/.exec(tag)?.[1], ...(/\bclass="([^"]+)"/.exec(tag)?.[1].split(' ') || []), scene];
    assert.ok(names.some((name) => SCORE[name]), `${scene} (${names[0] || names[1]}) makes no sound`);
  }
});

test('one button on each bar turns the sound off; until somebody does, it is on', async () => {
  const html = await read('index.html');
  for (const id of ['soundToggle', 'soundToggleM']) assert.match(html, new RegExp(`<button[^>]*id="${id}"[^>]*role="switch"|<button[^>]*role="switch"[^>]*id="${id}"`));
  assert.match(source, /let on = kept\(KEY\) !== 'off'/);
});
