import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildDrawMap } from '../scripts/generate-logo-draw.mjs';

const site = new URL('../preview_site/', import.meta.url);
const film = await readFile(new URL('js/film.js', site), 'utf8');
const html = await readFile(new URL('index.html', site), 'utf8');

/* The opening was retired with the rooms redesign (2026-11-28): the homepage opens
   straight on its first card. These guards keep it from coming back half-wired. */
test('there is no opening: no splash markup, no splash part, and the head script never starts one', () => {
  assert.doesNotMatch(html, /id="filmSplash"|class="film-splash/);
  assert.doesNotMatch(film, /part: splash/);
  assert.doesNotMatch(html, /classList\.add\('film-splashing'\)/);
  assert.doesNotMatch(film, /__bqFilmSplash/);
  assert.match(html, /<meta name="color-scheme" content="light" \/>/);
});

test('the write map records each pixel\'s keyed alpha and the moment it is first half lit', () => {
  const N = 900 * 200, count = 181;
  const frames = new Uint8Array(N * count).fill(20);
  // pixel 7 lights at frame 60 (1.0 s), pixel 9 at frame 150 (2.5 s), pixel 11 never
  for (let f = 60; f < count; f++) frames[f * N + 7] = 255;
  for (let f = 150; f < count; f++) frames[f * N + 9] = 140;
  const { rgb, ink } = buildDrawMap(frames, count);
  assert.equal(ink, 2);
  const at = i => ({ alpha: rgb[i * 3], q: (rgb[i * 3 + 1] << 2) | Math.round(rgb[i * 3 + 2] / 85) });
  assert.deepEqual(at(7), { alpha: 255, q: Math.round(1 / 3 * 1023) });
  assert.deepEqual(at(9), { alpha: Math.round(120 * 1.085), q: Math.round(2.5 / 3 * 1023) });
  assert.deepEqual(at(11), { alpha: 0, q: 0 });
});
