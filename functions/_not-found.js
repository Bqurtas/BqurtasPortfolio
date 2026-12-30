/* "Page not found" in the language of its address. preview_site/404.html is the page, and the English
   one; the other six languages get their words here. The way back is the dictionaries' own (rh.return). */
import { LANGUAGES } from './_page-shell.js';
import { LOCALIZED_COPY } from './_localized-copy.js';

const WORDS = {
  ku: {
    title: 'لاپەڕەکە نەدۆزرایەوە — بەرەکات قورتاس', error: 'هەڵە · ٤٠٤', head: 'ئەم لاپەڕەیە ڕێگای لێ ون بووە.',
    text: 'ئەو لاپەڕەیەی بەدوایدا دەگەڕێیت بوونی نییە — بەڵام کارەکان هێشتا لێرەن.'
  },
  kmr: {
    title: 'Rûpel nehat dîtin — Barakat Qurtas', error: 'Çewtî · 404', head: 'Vê rûpelê rêya xwe winda kiriye.',
    text: 'Rûpela ku tu lê digerî tune ye — lê kar hîn jî li vir in.'
  },
  ar: {
    title: 'الصفحة غير موجودة — بركات قرطاس', error: 'خطأ · ٤٠٤', head: 'هذه الصفحة ضلّت طريقها.',
    text: 'الصفحة التي تبحث عنها غير موجودة — لكن الأعمال ما زالت هنا.'
  },
  fr: {
    title: 'Page introuvable — Barakat Qurtas', error: 'Erreur · 404', head: 'Cette page s’est égarée.',
    text: 'La page demandée n’existe pas — mais les travaux sont toujours là.'
  },
  tr: {
    title: 'Sayfa bulunamadı — Barakat Qurtas', error: 'Hata · 404', head: 'Bu sayfa yolunu şaşırmış.',
    text: 'Aradığınız sayfa yok — ama işler hâlâ burada.'
  },
  sv: {
    title: 'Sidan hittades inte — Barakat Qurtas', error: 'Fel · 404', head: 'Den här sidan har gått vilse.',
    text: 'Sidan du söker finns inte — men arbetena är kvar.'
  }
};

export function notFoundIn(lang, page) {
  const words = WORDS[lang];
  if (!words || typeof HTMLRewriter === 'undefined') return page;
  const { tag, rtl } = LANGUAGES[lang];
  const write = (value, options) => ({ element(el) { el.setInnerContent(value, options); } });
  const rewriter = new HTMLRewriter()
    .on('html', { element(el) {
      el.setAttribute('lang', tag);
      if (rtl) el.setAttribute('dir', 'rtl');
    } })
    .on('title', write(words.title))
    .on('.eyebrow', write(words.error))
    .on('h1', write(words.head))
    .on('p', write(words.text))
    .on('a', { element(el) {
      el.setAttribute('href', '/' + lang);
      el.setInnerContent((rtl ? '→' : '←') + '\u00a0 ' + LOCALIZED_COPY[lang]['rh.return']);
    } });
  if (rtl) rewriter.on('.num', write('٤<span>٠</span>٤', { html: true }));
  return rewriter.transform(page);
}
