/* One privacy choice for the portfolio, archive and individual works. */
export const PRIVACY_COPY = {
  en: ['Your privacy', 'Language and appearance stay on this device. With your permission, Cloudflare and Umami Cloud process page visits and basic connection/device data without tracking cookies. Form content and URL parameters are excluded. Change your choice here anytime.', 'Allow statistics', 'No thanks', 'Privacy settings', 'Your browser’s privacy preference keeps statistics off.'],
  ku: ['تایبەتمەندیی تۆ', 'زمان\u00a0و ڕووکار لەم ئامێرە دەپارێزرێن. بە ڕەزامەندیی تۆ، Cloudflare\u00a0و Umami Cloud ئاماری سەردانی پەڕەکان\u00a0و زانیاریی سەرەتایی پەیوەندی\u00a0و ئامێر پرۆسێس دەکەن، بێ کوکیی بەدواداچوون. ناوەڕۆکی فۆڕم\u00a0و پارامەتەرەکانی لینک نانێردرێن. هەرکات دەتوانیت لێرە هەڵبژاردنەکەت بگۆڕیت.', 'ڕێگەدان بە ئامار', 'نەخێر، سوپاس', 'ڕێکخستنی تایبەتمەندی', 'هەڵبژاردنی پاراستنی تایبەتمەندیی براوزەرەکەت ئامار ناچالاک دەکات.'],
  kmr: ['Taybetiya te', 'Ziman û rûkar li ser vê amûrê dimînin. Bi destûra te, Cloudflare û Umami Cloud serdanên rûpelan û agahiyên bingehîn ên girêdanê û amûrê bê çerezên şopandinê diparêzin û analîz dikin. Naveroka forman û parametreyên URL nayên şandin. Tu dikarî her dem vebijarka xwe li vir biguherînî.', 'Destûr bide statîstîkan', 'Na, spas', 'Mîhengên taybetiyê', 'Vebijarka taybetiyê ya geroka te statîstîkan digire.'],
  ar: ['خصوصيتك', 'تُحفظ اللغة والمظهر على هذا الجهاز. بموافقتك، تعالج Cloudflare وUmami Cloud زيارات الصفحات وبيانات الاتصال والجهاز الأساسية دون ملفات تتبع. لا تُرسل محتويات النماذج أو معاملات الروابط. يمكنك تغيير اختيارك هنا في أي وقت.', 'السماح بالإحصاءات', 'لا، شكرًا', 'إعدادات الخصوصية', 'تفضيل الخصوصية في متصفحك يبقي الإحصاءات معطلة.'],
  fr: ['Votre confidentialité', 'La langue et le thème restent sur cet appareil. Avec votre accord, Cloudflare et Umami Cloud traitent les visites et les données de base de connexion et d’appareil, sans cookies de suivi. Le contenu des formulaires et les paramètres des URL sont exclus. Vous pouvez modifier votre choix ici à tout moment.', 'Autoriser les statistiques', 'Non merci', 'Confidentialité', 'La préférence de confidentialité de votre navigateur désactive les statistiques.'],
  tr: ['Gizliliğiniz', 'Dil ve görünüm bu cihazda saklanır. İzninizle Cloudflare ve Umami Cloud, sayfa ziyaretlerini ve temel bağlantı/cihaz verilerini takip çerezi olmadan işler. Form içerikleri ve URL parametreleri gönderilmez. Seçiminizi buradan istediğiniz zaman değiştirebilirsiniz.', 'İstatistiklere izin ver', 'Hayır, teşekkürler', 'Gizlilik ayarları', 'Tarayıcınızın gizlilik tercihi istatistikleri kapalı tutar.'],
  sv: ['Din integritet', 'Språk och utseende sparas på den här enheten. Med ditt samtycke behandlar Cloudflare och Umami Cloud sidbesök och grundläggande anslutnings- och enhetsdata utan spårningskakor. Formulärinnehåll och URL-parametrar skickas inte. Du kan ändra ditt val här när som helst.', 'Tillåt statistik', 'Nej tack', 'Integritetsinställningar', 'Webbläsarens integritetsval håller statistiken avstängd.']
};
export const PRIVACY_HTML = `<section class="cookie-card" id="cookieCard" role="dialog" aria-modal="false" aria-labelledby="privacyTitle" aria-describedby="privacyText" aria-hidden="true" hidden inert>
  <div class="cookie-card-body">
    <strong class="cookie-card-title" id="privacyTitle" data-privacy-copy="0">Your privacy</strong>
    <p class="cookie-card-text" id="privacyText" data-privacy-copy="1">${PRIVACY_COPY.en[1]}</p>
    <p class="privacy-browser" data-privacy-copy="5" hidden>${PRIVACY_COPY.en[5]}</p>
    <div class="privacy-actions"><button type="button" data-privacy-choice="denied" data-privacy-copy="3">No thanks</button><button type="button" data-privacy-choice="allowed" data-privacy-copy="2">Allow statistics</button></div>
  </div>
</section>`;
export const PRIVACY_STYLE = `
html body #cookieCard#cookieCard.cookie-card{box-sizing:border-box;position:fixed;z-index:820;top:auto!important;left:50%!important;right:auto!important;bottom:calc(var(--bq-dock-top,6px) + 16px)!important;width:min(400px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;max-height:calc(100svh - var(--bq-dock-top,70px) - 32px);overflow:auto;padding:20px!important;display:block;border:1px solid var(--line,#d8d9d1);border-radius:16px!important;background:var(--bg,var(--paper,#f5f4f0))!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;color:var(--ink,#232421);box-shadow:0 12px 36px #00000014;opacity:1;transform:translateX(-50%)!important;pointer-events:auto;font-family:inherit;text-transform:none;letter-spacing:normal}
html body #cookieCard#cookieCard[hidden]{display:none!important}
html body #cookieCard#cookieCard .cookie-card-title{display:block;margin:0 0 8px;font-size:15px!important;font-weight:650;line-height:1.4!important;color:inherit}
html body #cookieCard#cookieCard .cookie-card-text,html body #cookieCard#cookieCard .privacy-browser{margin:0;font-size:13px!important;line-height:1.65!important;color:var(--ink-soft,var(--muted,#5b5d57))}
html body #cookieCard#cookieCard .privacy-browser:not([hidden]){margin-top:10px}
.privacy-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.privacy-actions button{flex:1 1 120px;min-height:44px;padding:10px 12px;border:1px solid var(--line,#d8d9d1);border-radius:9px;background:transparent;color:inherit;font-family:inherit;font-size:12px;font-weight:600;line-height:1.4;cursor:pointer}.privacy-actions button:hover{background:var(--surface,#00000006)}.privacy-actions button:focus-visible,[data-privacy-open]:focus-visible{outline:2px solid currentColor!important;outline-offset:3px!important}.privacy-actions button:disabled{opacity:.5;cursor:not-allowed}[data-privacy-open]{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;max-width:100%;white-space:normal;border-radius:6px;font-family:Manrope,"Noto Naskh Arabic",system-ui,sans-serif;font-size:13px;font-weight:500;font-style:normal;line-height:1.45;letter-spacing:normal;text-transform:none;text-decoration:none;text-align:center;color:inherit;background:none;border:0;padding:8px 10px;cursor:pointer}footer:not(.footer)>[data-privacy-open]{margin-inline:-10px}
@media(max-width:820px){html body #cookieCard#cookieCard.cookie-card{left:max(16px,env(safe-area-inset-left,0px))!important;right:max(16px,env(safe-area-inset-right,0px))!important;transform:none!important;bottom:calc(var(--bq-dock-top,env(safe-area-inset-bottom,0px)) + 16px)!important;width:auto!important}}
@media(min-width:440px) and (min-height:341px) and (max-height:450px){html body #cookieCard#cookieCard.cookie-card{bottom:calc(var(--bq-dock-top,6px) + 8px)!important;max-height:calc(100svh - var(--bq-dock-top,70px) - 16px);max-width:min(400px,calc(100vw - 32px))!important}}
@media(max-height:340px),(max-width:439.98px) and (max-height:450px){html body #cookieCard#cookieCard.cookie-card{bottom:12px!important;max-height:calc(100svh - 24px);max-width:min(400px,calc(100vw - 100px))!important}html body #cookieCard#cookieCard .privacy-actions{position:sticky;bottom:-20px;margin:12px -20px -20px;padding:4px 20px 14px;background:var(--bg,var(--paper,#f5f4f0))}}
html:root[data-theme] body .footer.footer-v249 .footer-bottom{display:grid!important;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;grid-template-areas:none!important;align-items:center!important;justify-content:stretch!important}
html:root[data-theme] body .footer.footer-v249 .footer-bottom > span:first-child{grid-area:auto!important;grid-column:1!important;grid-row:1!important;justify-self:start!important;text-align:start!important}
html:root[data-theme] body .footer.footer-v249 .footer-bottom > span:last-child{grid-area:auto!important;grid-column:3!important;grid-row:1!important;justify-self:end!important;text-align:end!important}
html:root[data-theme] body .footer.footer-v249 .footer-bottom [data-privacy-open]{grid-area:auto!important;grid-column:2!important;grid-row:1!important;justify-self:center!important;justify-content:center!important;align-items:center!important;width:max-content!important;max-width:100%!important;text-align:center!important;text-decoration:none!important;text-transform:none!important;letter-spacing:normal!important;font-family:Manrope,"Noto Naskh Arabic",system-ui,sans-serif!important;font-size:13px!important;font-weight:500!important;font-style:normal!important}
@media(max-width:820px){
html:root[data-theme] body .footer.footer-v249 .footer-bottom{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}
html:root[data-theme] body .footer.footer-v249 .footer-bottom > span:last-child{grid-column:2!important}
html:root[data-theme] body .footer.footer-v249 .footer-bottom [data-privacy-open]{grid-column:1 / -1!important;grid-row:2!important;justify-self:center!important;width:100%!important;max-width:none!important;text-align:center!important}
}
`;
export const VISITOR_PRIVACY_JS = `
(function visitorPrivacy() {
  if (window.__bqPrivacy) return;
  const key = 'bq_analytics_consent';
  const copy = ${JSON.stringify(PRIVACY_COPY)};
  const nonce = document.currentScript && document.currentScript.nonce;
  let choice = null, card, returnFocus, dismissTimer;
  // v1 allowed only Cloudflare. Do not silently extend that permission to Umami.
  // A previous refusal remains a refusal across policy versions.
  function savedChoice(value) {
    if (value === 'denied') return 'denied';
    try {
      const saved = JSON.parse(value);
      if (saved && saved.choice === 'denied') return 'denied';
      return saved && saved.version === 2 && saved.choice === 'allowed' ? 'allowed' : null;
    } catch (e) { return null; }
  }
  try { choice = savedChoice(localStorage.getItem(key)); } catch (e) {}
  const privateBrowser = () => [navigator.doNotTrack,window.doNotTrack,navigator.msDoNotTrack].some(value => /^(1|yes)$/i.test(value || '')) || navigator.globalPrivacyControl === true;
  const state = () => privateBrowser() ? 'denied' : choice;
  function localize() {
    if (!card) return;
    const lang = document.documentElement.dataset.lang || 'en';
    const labels = copy[lang] || copy.en;
    card.querySelectorAll('[data-privacy-copy]').forEach(el => { el.textContent = labels[Number(el.dataset.privacyCopy)]; });
    document.querySelectorAll('[data-privacy-open]').forEach(el => { el.textContent = labels[4]; });
    card.querySelector('[data-privacy-choice="allowed"]').disabled = privateBrowser();
    card.querySelector('.privacy-browser').hidden = !privateBrowser();
  }
  function show(manual) {
    if (!card) return;
    clearTimeout(dismissTimer);
    // Under an open article nobody sees it: no keyboard there until the article closes (enhance.js, siteBehind).
    localize(); card.hidden = false; card.inert = !manual && Boolean(document.querySelector('#reader.is-open'));
    card.classList.add('is-shown'); card.setAttribute('aria-hidden','false');
    if (manual) { returnFocus = document.activeElement; card.querySelector('button').focus(); }
    // The initial notice hides without changing consent. Reopened settings stay available.
    // Not while someone is on it: a keyboard or screen-reader user inside the card, or a
    // pointer resting on it, is still deciding; it waits another quiet fifteen seconds. Nor
    // while it is still under an open article, where nobody has seen it yet.
    else dismissTimer = setTimeout(function quiet() {
      if (card.inert || card.contains(document.activeElement) || card.matches(':hover')) dismissTimer = setTimeout(quiet, 15000);
      else hide();
    }, 15000);
  }
  function hide() {
    clearTimeout(dismissTimer);
    if (!card) return;
    card.hidden = true; card.inert = true;
    card.classList.remove('is-shown'); card.setAttribute('aria-hidden','true');
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    returnFocus = null;
  }
  function choose(value) {
    if (value !== 'allowed' && value !== 'denied') return;
    choice = privateBrowser() ? 'denied' : value;
    try { localStorage.setItem(key,JSON.stringify({version:2,choice})); } catch(e) {}
    hide(); document.dispatchEvent(new CustomEvent('bq:privacy',{detail:{choice:state()}}));
  }
  window.__bqPrivacy = { choice:state, choose, show:() => show(true) };
  function mount() {
    const style = document.createElement('style');
    if (nonce) style.nonce = nonce;
    style.textContent = ${JSON.stringify(PRIVACY_STYLE)};
    document.head.appendChild(style);
    card = document.getElementById('cookieCard');
    if (!card) { const host = document.createElement('div'); host.innerHTML = ${JSON.stringify(PRIVACY_HTML)}; card = host.firstElementChild; document.body.appendChild(card); }
    if (!document.querySelector('[data-privacy-open]')) {
      const footer = document.querySelector('footer');
      if (footer) { const button = document.createElement('button'); button.type = 'button'; button.setAttribute('data-privacy-open',''); footer.appendChild(button); }
    }
    card.querySelectorAll('[data-privacy-choice]').forEach(button => button.addEventListener('click',() => choose(button.dataset.privacyChoice)));
    document.addEventListener('click',event => { if (event.target.closest && event.target.closest('[data-privacy-open]')) { event.preventDefault(); show(true); } });
    card.addEventListener('keydown',event => { if (event.key === 'Escape') hide(); });
    document.addEventListener('bq:language',localize);
    window.addEventListener('storage',event => {
      if (event.key !== key && event.key !== null) return;
      choice = savedChoice(event.newValue);
      document.dispatchEvent(new CustomEvent('bq:privacy',{detail:{choice:state()}}));
      hide();
    });
    localize();
    if (!choice && !privateBrowser()) show(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
})();
`;
