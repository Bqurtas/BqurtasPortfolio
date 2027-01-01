# Scene renderers

One classic strict IIFE per scene (`<scene>.js`); the build joins them into the chunks listed in `scripts/build-assets.mjs`. The contract is SPEC 3.3 (`_attic/scenes-src/SPEC.md`); in short:

- Register once: `const S = window.__bqScenes; if (!S || S.get('name')) return; S.define('name', (sheet, ctx) => renderer);`. The card says `data-scene="name"` and `data-scene-length` (card heights, or `seq`); `data-scene-hold` defaults to 0.12 (0 on the hero).
- The factory builds every node once. Nodes you add carry `paper-decor`, so the deck does not refit for them.
- `measure(geom)`: geom `{ cardW, cardH, fit, rtl, phone, wide, dpr }` (dpr already capped at 2). Read your own stage's layout here, and only here.
- `render(state)`: `{ p, ps, v, enter, exit, active, dt, now }`. Here `p` and `ps` run 0..1, `v` is p per second, `dt` is the ms since this card's previous frame (16.7 after a pause) and `now` is the frame time in ms. Write CSSOM values (transform, opacity, custom properties) on your own actors, and `Text.data` for text. Never read layout, never write `<html>`/`<body>`/the sheet, never use `innerHTML`. Return `true` only while your own easing is still moving.
- It is called on a change, after `ctx.wake()` and after every deck measure. It runs from one card height before the card pins until the card is covered, plus one last call with `active: false`. It is never called during the opening, with the menu open, or in a hidden room.
- `reset()` drops your inline state (room hidden, or the card fell back to reading). `focusProgress(el)` is the p (0..1) where keyboard focus on `el` should land. Without it, focus lands on the resting look: 1, or 0 on a deck's first card (the hero).
- Sound: `ctx.cue('click')` is one thing that happens, `ctx.hold('pen')` a sound for as long as it is called on each frame. Both are silent unless the card is on show. What the card sounds like by its place alone stands in `SCORE` (`js/sound.js`).
- Theme changes call `measure(geom)` again (read colour tokens there), with a full render after.
- Reduce Motion never stops `p`. `ctx.reduced()` only switches off time-based extras. Pointer effects are for `ctx.fine` only: keep a passive listener on your stage, store the sample, call `ctx.wake()`, and do the work in `render`.
- The CSS rest state (no renderer yet) must be complete: the p = 1 look, or the p = 0 look on the hero. Check with `__bqScenes.info(sheet)` and `__bqScenes.cards(roomId)`.
