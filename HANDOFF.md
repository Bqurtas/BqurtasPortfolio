# بۆ بەردەوامبوون لە ئەکاونتێکی تر (HANDOFF) — ٣٠ی نۆڤەمبەری ٢٠٢٦

## بۆ بەرەکات (کورتە بە کوردی)

**ئەوەی تەواو بووە و لایڤە لەسەر bqurtas.com:**
- دیمەنی کرانەوە: ناوەکەت بە دەستنووس دەنووسرێت، پاشان پەنجەرەکە دەکرێتەوە.
- تابەکانی پۆرتفلۆ لە کۆمپیوتەر دیسان لە تەنیشتن و شووشەیین. تایتڵی تابەکانیش گەورەترن.
- پۆرتفلۆ لەناو کارتەکەدایە: کارەکان لە لێوارەکان بە نەرمی کاڵ دەبنەوە، و کارتەکانی پشتەوە دیار نین.
- «Each work leads into the next»: پۆستی ئۆفیشیاڵ لابرا و ١٠ کارە.
- «One practice, two directions»: ١٨ کارە. پۆستەرەکان ٦ن. «Line first, then colour» ٦ـە.
- کتێبەکان لە هەر بەشێکدا جیاوازن و بە هەر سەردانێک دەگۆڕێن.
- خێرایی و پاراستن (لە سێشنی جیاواز): Accessibility، Best Practices و SEO لە هەر سێ پەڕەکە ١٠٠ـن، و پاراستنی هێرشیش زیاد کراوە.

**ئەوەی ماوە (داواکاری ٢٩ی نۆڤەمبەر):**
1. «Every work, in flight»: کاری زیاتر، و بە هەر ڕیفرێشێک کاری نوێ، بێ دووبارە تا هەموو کارەکان دەبینرێن.
2. «A book of books»: هەمان شت.
3. «One practice. Every form an idea needs»: هەمان شت (کاری لەسەر دەکرا).
4. «Every discipline, in pictures»: هەمان شت، و گۆڕینی کارەکان کاتێک ماوس لەسەریان ڕادەگیرێت (کاری لەسەر دەکرا).
5. «Not a list of titles»: وێنەکە بچووک و هاوسەنگ کرا (تەواوە، بەڵام هێشتا بڵاو نەکراوەتەوە).
6. دواتر: پشکنین لە کۆمپیوتەر و مۆبایل، پاشان کۆمیت و پووش (بڵاوکردنەوە).

**چۆن بەردەوام بیت لە ئەکاونتێکی تر:**
1. Claude Code بکەرەوە لەم فۆڵدەرەدا:
   `/Users/bqurtas/Documents/GitHub/BqurtasPortfolio/.claude/worktrees/festive-rubin-fa87f7`
2. ئەم ڕستەیە بنووسە: **«ئەم فایلە بخوێنەوە و بەردەوام بە: HANDOFF.md»**

---

## For the next Claude session (English, technical)

Reply to the owner in **Sorani Kurdish**, always. Read the memory index first if it is available
(`~/.claude/projects/-Users-bqurtas-Documents-GitHub-BqurtasPortfolio/memory/MEMORY.md`), especially
`owner-do-exactly-whats-asked.md`, `rooms-scroll-rebuild.md`, `publishing-push-route.md`, `user-barakat.md`.

### Where the work is
- Worktree: `/Users/bqurtas/Documents/GitHub/BqurtasPortfolio/.claude/worktrees/festive-rubin-fa87f7`
- Branch: `claude/festive-rubin-fa87f7`, head `00ca34d` (merge of origin/main) on top of `2a30dea`
  (the shared no-repeat picker). Not yet published.
- `origin/main` has moved on: six newer commits from the speed/security session (up to `d98f0b0`;
  `2bd944e` brought the opening back after that session had switched it off by mistake).
  **First step: `git fetch && git merge origin/main`.** Conflicts are normally only the generated
  stamps in `preview_site/index.html` (`/sw.js?v=`) and `preview_site/sw.js` (`SW_VERSION`): take
  origin's lines, then `npm run build`.
- Uncommitted in the worktree (made by the card builders of the last workflow, check them):
  `preview_site/css/scenes/halftone.css` (done: smaller, balanced note portrait) and
  `preview_site/js/scenes/picture-list.js` (the #index builder was still working on it).

### The shared helper you build on (`preview_site/js/works.js`, `window.__bqWorks`)
- `works.fresh(pool, list, n)`: n works for one place on the page; works this device has not been
  shown come first (localStorage key `bq_seen_v1`, one list per pool key); when a pool is used up a
  new round starts; the same answer for the whole visit. Use a pool key per card and discipline,
  e.g. `'flight:posters'`. Guard calls with `typeof works.fresh === 'function'`.
- `works.deal(sheet, list)`: book covers for cards marked `data-deal="book"` (12 cards), dealt from
  `BOOK_DECK` (82 covers, party/Barzani covers left out) so no cover repeats within a room; covers
  this device has not seen come first. `#pages` ("A book of books") is NOT dealt yet.

### Remaining tasks (owner, 2026-11-29)
1. `#flight` "Every work, in flight" (`js/scenes/flight.js`, `css/scenes/flight.css`): more works
   than today's 36 PICKS, drawn per discipline through `works.fresh`, keeping the alternating order
   and the book slots via `works.deal`; keep the name typing and the call to action.
2. `#pages` "A book of books" (`js/scenes/book-flip.js`, markup `a.sx-flip-face[data-page]` in
   `index.html`): covers new on every visit without repeats (works.fresh on the book deck, or
   `data-deal="book"`), a few more pages if the scroll allows (at most +15% length).
3. `#orbit` "One practice. Every form an idea needs." (`js/scenes/orbit.js`): more works per service,
   fresh each visit (pools: identity -> logo/stationery, editorial -> book/social/posters,
   photo & film -> image/video).
4. `#index` "Every discipline, in pictures" (`js/scenes/picture-list.js`): pictures fresh each visit;
   while the mouse rests on a row (fine pointer only) its picture changes every ~1 s.
5. `#note` "Not a list of titles…": done in `css/scenes/halftone.css` (uncommitted).
6. Then: `npm run build`, `npm test` (838 tests), check every changed card at 390x844 and 1440x900
   (the owner checks on his Mac's Chrome, about 1728x945), commit, publish.

### Hard rules
- Never show official/political work: nothing from the `official` collection, no Nechirvan Barzani,
  no Presidency, no party emblems. `Flex/Flex6.webp` is an empty file (ask the owner for the real one).
- Do exactly what the owner asks; keep the look, colours and motion; no frames, rings or shadows.
- Keep scrolls short ("not boring"): scene lengths grow at most ~15–25%.
- Generated bundles must be rebuilt and committed (`npm run build`); CI checks them.
- Publishing: `git -C /Users/bqurtas/Documents/GitHub/BqurtasPortfolio merge --ff-only <branch>`
  (main checkout must be clean), then GitHub Desktop menu **Repository > Push** (plain `git push`
  fails with 403). Verify: `git ls-remote origin refs/heads/main`, live `https://bqurtas.com/sw.js`
  `SW_VERSION` equals the committed one, and the "Site quality" GitHub Action is green. The owner
  has given a standing go-ahead to publish finished, tested work he asked for.

### Useful tools from this session (scratchpad, may be gone after a reboot)
`/private/tmp/claude-501/-Users-bqurtas-Documents-GitHub-BqurtasPortfolio--claude-worktrees-festive-rubin-fa87f7/b55eda67-7173-40d1-b507-fc69370db455/scratchpad/site/`:
`multi.mjs` (walk a room at many window sizes; it sets the real window size, which matters because
main.js reads outerWidth/innerWidth as browser zoom), `seq.mjs` (real wheel/touch scroll frames),
`probe.mjs` (load, go to a card, run JS, screenshot), `splash.mjs` (film the opening),
`sheet.py` (contact sheets). Local server: `.claude/launch.json` "bqsite" on port 8097
(`scripts/dev-server.mjs` without the file watcher).
