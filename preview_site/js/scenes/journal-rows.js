/* =========================================================
   Scene: journal-rows — the Journal's reading list (.blog-index-sheet),
   data-scene="journal-rows" data-scene-length="0".

   The list turns its pages (enhance.js, fitPages): a page holds the
   notes that stand in the card, so nothing in it is scrolled and the
   scene takes no scroll time of its own (owner, 2026-12-29; until then
   the scroll walked down the rows, one after another). The rows stand
   in full ink and the card rests like every finished card.

   Before the notes arrive, when there are none, or when they could
   not be loaded, the list is a ruled page waiting for notes: hairline
   rules draw themselves under the journal's own message as the card
   arrives, and after an error a "Try again" asks the journal to load
   once more. The deck measures whenever the list changes, and the
   scene finds its state again in measure().
   ========================================================= */
(function sceneJournalRows() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('journal-rows')) return;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const RULES = 4;   // rules on the waiting page, at most

  S.define('journal-rows', function journalRows(sheet, ctx) {
    const paper = (ctx && ctx.paper) || sheet.querySelector(':scope > .paper-scroll') || sheet;
    const layout = paper.querySelector('#blogIndex') || paper.querySelector('.index-layout--blog');
    const list = paper.querySelector('#blogList') || (layout && layout.querySelector('.index-list'));
    const t = (key, fallback) => (ctx && ctx.t ? ctx.t(key, fallback) : fallback);
    if (!layout || !list) return { render() { return false; } };

    /* ---------- the waiting page: built once, inside a box the size of the paper that
       clips, so a page placed for an older layout never reads as overflow ---------- */
    const clip = document.createElement('div');
    clip.className = 'sx-jr-clip paper-decor';
    const wait = document.createElement('div');
    wait.className = 'sx-jr-wait';
    wait.hidden = true;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'sx-jr-retry';
    retry.hidden = true;
    const retryIcon = document.createElement('i');
    retryIcon.className = 'fa-solid fa-rotate';
    retryIcon.setAttribute('aria-hidden', 'true');
    const retryLabel = document.createElement('span');
    const retryText = document.createTextNode(t('sx.journal.retry', 'Try again'));
    retryLabel.appendChild(retryText);
    retry.append(retryIcon, retryLabel);
    const rules = [];
    for (let i = 0; i < RULES; i++) {
      const rule = document.createElement('span');
      rule.className = 'sx-jr-rule';
      rule.setAttribute('aria-hidden', 'true');
      rules.push(rule);
      wait.appendChild(rule);
    }
    wait.appendChild(retry);
    clip.appendChild(wait);
    paper.appendChild(clip);
    const onRetry = () => {
      if (typeof window.__bqReloadBlog === 'function') window.__bqReloadBlog();
    };
    retry.addEventListener('click', onRetry);

    /* ---------- state ---------- */
    let ready = false;           // the journal has rows to read
    let ruleCount = 0;

    const local = (r, base, k) => ({ left: (r.left - base.left) / k, top: (r.top - base.top) / k, width: r.width / k, height: r.height / k, bottom: (r.bottom - base.top) / k });

    const offLanguage = ctx && ctx.onLanguage
      ? ctx.onLanguage(() => { retryText.data = t('sx.journal.retry', 'Try again'); })
      : null;

    function measure() {
      const state = layout.getAttribute('data-blog-state') || 'loading';
      ready = state === 'ready' && Boolean(list.querySelector(':scope > .index-row'));
      retryText.data = t('sx.journal.retry', 'Try again');

      /* the waiting page: under the journal's own message, as many rules as the paper holds */
      ruleCount = 0;
      if (ready) { wait.hidden = true; return; }
      const pr = paper.getBoundingClientRect();
      const pw = paper.clientWidth, ph = paper.clientHeight;
      if (!pw || !ph || !pr.width) { wait.hidden = true; return; }
      const k = pr.width / (pw + paper.clientLeft * 2 || pw);
      const base = { left: pr.left + paper.clientLeft * k, top: pr.top + paper.clientTop * k };
      const cs = getComputedStyle(paper);
      const bottom = ph - (parseFloat(cs.paddingBottom) || 0);
      const lr = local(list.getBoundingClientRect(), base, k);
      const status = list.querySelector('.blog-feed-status');
      let top = lr.top;
      if (status && !status.hidden && status.offsetHeight) top = local(status.getBoundingClientRect(), base, k).bottom;
      const spacing = clamp(ph * 0.075, 44, 76);
      top += spacing * 0.25;
      ruleCount = clamp(Math.floor((bottom - top) / spacing), 0, RULES);
      if (!ruleCount || lr.width < 120) { wait.hidden = true; ruleCount = 0; return; }
      wait.hidden = false;
      wait.style.setProperty('left', Math.round(lr.left) + 'px');
      wait.style.setProperty('top', Math.round(top) + 'px');
      wait.style.setProperty('width', Math.round(lr.width) + 'px');
      wait.style.setProperty('height', Math.round(ruleCount * spacing) + 'px');
      rules.forEach((rule, i) => {
        rule.hidden = i >= ruleCount;
        rule.style.setProperty('top', Math.round((i + 1) * spacing - 1) + 'px');
      });
      /* "Try again" sits in the first ruled line, centred on it (the button is 32 px tall) */
      retry.hidden = state !== 'error';
      retry.style.setProperty('top', Math.round(spacing / 2 - 16) + 'px');
    }

    /* the waiting page: the rules draw themselves in turn, as the card arrives */
    function render(state) {
      if (ready) return false;
      const q = clamp(Number(state && state.enter) || 0, 0, 1);
      for (let i = 0; i < ruleCount; i++) {
        const e = easeOut((q - 0.06 - 0.14 * i) / 0.4);
        rules[i].style.setProperty('transform', e >= 1 ? 'none' : 'scaleX(' + e.toFixed(4) + ')');
      }
      return false;
    }

    return {
      measure,
      render,
      reset() { wait.hidden = true; },
      /* the list is whole wherever the card rests: the keyboard moves no page */
      focusProgress() { return 0; },
      destroy() {
        retry.removeEventListener('click', onRetry);
        if (offLanguage) offLanguage();
        if (clip.parentNode) clip.parentNode.removeChild(clip);
      }
    };
  });
})();
