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
const TAKES = table('TAKES'), LOOPS = table('LOOPS'), SCORE = table('SCORE'), ROOMS = table('ROOMS'), TABS = table('TABS');
const TOUCH = Function(`return ${source.slice(source.indexOf('[', source.indexOf('const TOUCH = [')), source.indexOf('\n  ];', source.indexOf('const TOUCH = [')) + 4)}`)();
const known = new Set([...Object.keys(TAKES), ...Object.keys(LOOPS)]);

test('every sound has its recording, and every recording its sound', async () => {
  const named = [...Object.values(TAKES), ...Object.values(LOOPS)].map(([address]) => address.split('?')[0].split('/').pop()).sort();
  assert.deepEqual(named, (await readdir(new URL('assets/sound/', site))).filter((name) => !name.startsWith('.')).sort());
});

test('every card that plays in time has a sound, and no card asks for one that does not exist', async () => {
  const scenes = (await readdir(new URL('js/scenes/', site))).filter((name) => name.endsWith('.js'));
  const code = (await Promise.all([...scenes.map((name) => `js/scenes/${name}`), 'js/main.js', 'js/enhance.js', 'js/film.js', 'js/behance.js'].map(read))).join('\n');
  const asked = [...code.matchAll(/(?:ctx|__bqSound)\??\.(?:cue|hold)(?:\?\.)?\(\s*(\[[^\]]+\]|'[a-z]+'|\w+ \? '[a-z]+' : '[a-z]+')/g)].flatMap(([, names]) => [...names.matchAll(/'([a-z]+)'/g)].map(([, name]) => name));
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

test('whatever a visitor presses is heard: every tab as its own kind of work, every other control by the first line that fits it', async () => {
  const html = await read('index.html');
  const tabs = [...html.matchAll(/<button class="tab[^"]*"[^>]*data-filter="([a-z]+)"/g)].map(([, kind]) => kind);
  assert.equal(tabs.length, 12);
  assert.deepEqual(Object.keys(TABS).sort(), [...tabs].sort());
  assert.equal(new Set(Object.values(TABS)).size, tabs.length, 'no two tabs sound the same');
  for (const name of [...Object.values(TABS), ...TOUCH.map(([, name]) => name).filter(Boolean)]) assert.ok(known.has(name), `no recording is called ${name}`);
  for (const [control, name] of [['#loadMoreBtn', 'deal'], ['#loadLessBtn', 'gather'], ['#loadCollapseBtn', 'gather'], ['#langPopBtn', 'type']]) {
    assert.ok(html.includes(`id="${control.slice(1)}"`), control);
    assert.equal(TOUCH.find(([selector]) => selector.split(', ').includes(control))?.[1], name);
  }
  assert.match(TOUCH.at(-1)[0], /a\[href\], button/, 'and everything else clicks');
  assert.match(await read('js/main.js'), /__bqSound\?\.tab\(tab\.dataset\.filter\)/);
});

test('the New Year greeting asks only for sounds that exist', async () => {
  const { NEW_YEAR_JS } = await import('../functions/_new-year.js');
  const asked = [...NEW_YEAR_JS.matchAll(/(?:heard|cue)\('([a-z]+)'/g)].map(([, name]) => name);
  assert.deepEqual([...new Set(asked)].sort(), ['firework', 'newyear', 'rocket']);
  for (const name of asked) assert.ok(TAKES[name], name);
});

test('his name is heard as the splash writes it, and never in the hero, which writes it again every few seconds', async () => {
  const splash = (await read('js/film.js')).match(/__bqSound\?\.hold\('pen'/g) || [];
  assert.equal(splash.length, 2, 'both writers of the splash');
  assert.doesNotMatch(await read('js/scenes/ai-build.js'), /'pen'[^:;]*\)|__bqSound/);
  assert.equal(JSON.stringify(SCORE.aiBuild).includes('"pen"'), false);
  assert.equal(ROOMS.design, undefined, 'nor a pencil as the visitor comes home');
});
