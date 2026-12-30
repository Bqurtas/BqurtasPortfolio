import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { nameWorkPictures } from '../scripts/build-assets.mjs';

/* A crawler, and a visitor whose scripts do not run, read a work's own name under its picture in
   index.html, never "Book Cover 26", once its designer has confirmed the name. */
test('the build writes the confirmed name of a work as the text of its picture, or its number', () => {
  const manifest = {
    images: [
      { path: 'Book/BookCover7.webp', width: 3, height: 4, name: ['خۆر و گوڵەکانی', 'The Sun & "Her Flowers"'] },
      { path: 'Book/BookCover8.webp', width: 3, height: 4 },
    ],
    videos: [{ path: 'Videos/Videos1.mp4', width: 16, height: 9, poster: '/assets/thumbs/Videos/Videos1.jpg', name: ['فیلمەکە', 'The film'] }],
  };
  const page = (named, numbered, film) => `<img src="assets/thumbs/Book/BookCover7.webp" alt="${named} — Barakat Qurtas" width="320">
    <img alt="${numbered} — Barakat Qurtas" src="/assets/thumbs/Book/BookCover8.webp">
    <img src="assets/thumbs/Videos/Videos1.jpg" alt="${film} — Barakat Qurtas">
    <img src="assets/thumbs/Book/BookCover7.webp" alt="" loading="lazy"><img src="assets/thumbs/Book/BookCover7.webp" alt="Words of its own">
    <img src="assets/portrait.webp" alt="Barakat Qurtas">`;
  const written = page('The Sun &amp; &quot;Her Flowers&quot;', 'Book Cover 02', 'The film');
  assert.equal(nameWorkPictures(page('Book Cover 01', 'A name taken away', 'Video 01'), manifest), written);
  assert.equal(nameWorkPictures(written, manifest), written, 'a second build changes nothing');
});

test('the page itself carries the names of the committed manifest', async () => {
  const [html, manifest] = await Promise.all(['index.html', 'assets/gallery-manifest.json']
    .map((path) => readFile(new URL(`../preview_site/${path}`, import.meta.url), 'utf8')));
  assert.equal(nameWorkPictures(html, JSON.parse(manifest)), html);
});
