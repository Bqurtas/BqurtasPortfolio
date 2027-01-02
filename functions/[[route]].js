/* =========================================================
   Barakat Qurtas — Cloudflare Pages Function
   Per-route, per-language Open Graph / Twitter covers.

   Static files (/, /assets/*, /css/*, /js/*) are served directly by Pages.
   This catch-all runs for SPA routes that have no file — optionally
   language-prefixed — and serves the app shell (index.html) with the
   <title> + OG/Twitter meta rewritten so every room, every Design tab,
   in every language, shares with its own cover:

     /blog            /design/logo            /bio
     /ku/blog         /ar/design/logo         /fr/bio
   ========================================================= */

import { MEDIA_ARCHIVE_ROUTES } from './_media-archive-routes.js';
import { parseWorkPath, serveWorkPage } from './_work-page.js';
import { COLLECTIONS, collectionPath } from './_gallery-catalog.js';
import { untransformedDocument } from './_untransformed.js';
import { listPublishedPosts, getPublishedPost, cmsContentDates } from './api/_cms.js';
import { readRequestBytes } from './api/_session.js';
import { rewritePublicPortrait, rewritePortraitSitemap } from './api/_portrait.js';
import { LOCALIZED_COPY, LOCALIZED_TAB_META } from './_localized-copy.js';
import { SEARCH_COPY } from './_search-copy.js';
import { parseAnswersPath, serveAnswersPage } from './_answers-page.js';
import { parseWebsitePath, serveWebsitePage } from './_website-page.js';
import { parseLinksPath, serveLinksPage } from './_links-page.js';
import { tabWorksList } from './_tab-works.js';
import { countIn, projectDescription, projectLinks, projectPath } from './_behance-room.js';
import { notFoundIn } from './_not-found.js';
import { rewritePageSchema } from './_page-schema.js';
import { articleContent, rewriteArticleContent } from './_article-content.js';
import { JOURNAL } from './_journal-index.js';
import { coverOf, journalArticle, journalLinks, journalNode, loadArticle, shareCoverOf } from './_journal.js';
import { BEHANCE_SEGMENT, loadBehanceCatalogue } from './_behance-catalog.js';
import { noteCover, projectCover } from './_share-covers.js';
import { PERMISSIONS_POLICY, HSTS } from './_security-headers.js';
import { KUFI_FACES } from './_font-faces.js';
import { guardAssetVersion, guardCompression } from './_asset-guard.js';
import { newYearScript, siteYear } from './_new-year.js';

/* The face that holds every Sorani and Arabic letter. The shell preloads only
   the Latin face; pages in those two languages preload this one as well, or
   their first text waits for the stylesheets to ask for it. Read from the
   generated faces, so a renamed font file can never leave this stale. */
const ARABIC_FACE = (KUFI_FACES.match(/url\((\/font-assets\/[^)]*noto-kufi-arabic[^)]*\.woff2)\)/) || [])[1] || '';
const ARABIC_SCRIPT = new Set(['ku', 'ar']);

const SITE = 'https://bqurtas.com';
const LANGS = ['ku', 'kmr', 'ar', 'fr', 'tr', 'sv'];                 // en = no prefix
const ROOMS = ['blog', 'bio', 'contact', 'behance'];
const TABS  = ['logo','official','book','posters','social','events','stationery','image','video','other','certificate'];
const LOCALE = { en:'en_US', ku:'ckb_IQ', kmr:'kmr_TR', ar:'ar_IQ', fr:'fr_FR', tr:'tr_TR', sv:'sv_SE' };
// The author's name written in each language's own script — so AI engines and
// Google read & recognise him correctly per language on every blog post.
const AUTHOR_NAME = { en:'Barakat Qurtas', ku:'بەرەکات قورتاس', kmr:'Barakat Qurtas', ar:'بركات قرطاس', fr:'Barakat Qurtas', tr:'Barakat Qurtas', sv:'Barakat Qurtas' };
const BCP47 = { en:'en', ku:'ckb', kmr:'ku', ar:'ar', fr:'fr', tr:'tr', sv:'sv' };
const LANG_PREFIX = { en:'', ku:'/ku', kmr:'/kmr', ar:'/ar', fr:'/fr', tr:'/tr', sv:'/sv' };

const OG = {"en":{"home":{"t":"Barakat Qurtas | Design • Printing • Advertising • AI","d":"Kurdish graphic & motion designer in Hewlêr — branding, editorial, logos, posters, advertising & video. 1000+ works."},"blog":{"t":"The Journal — Barakat Qurtas","d":"Short notes from the desk — on typography, place, and the slow craft of design."},"bio":{"t":"The Designer — Barakat Qurtas","d":"A decade of practice in Hewlêr — the story, the work, and the people behind it."},"contact":{"t":"Let's talk. — Barakat Qurtas","d":"Pitch a project in one careful letter. I reply to every serious enquiry within 48 hours."},"behance":{"t":"Behance — Barakat Qurtas","d":"Every Behance project by Barakat Qurtas, page by page: brand identity, book covers, official design, posters, photography and websites."},"official":{"t":"Official — Barakat Qurtas","d":"Editorial design for the Presidency of the Kurdistan Region."},"book":{"t":"Book Covers — Barakat Qurtas","d":"Typography, illustration, and print composition."},"image":{"t":"Photography — Barakat Qurtas","d":"Lightroom editing, composites, and editorial retouching."},"logo":{"t":"Logos — Barakat Qurtas","d":"Marks, wordmarks, and visual identities — a decade of drawn signs."},"posters":{"t":"Posters — Barakat Qurtas","d":"Cultural, political, and typographic poster series."},"social":{"t":"Social Media — Barakat Qurtas","d":"Instagram grids, campaigns, and digital storytelling."},"events":{"t":"Events — Barakat Qurtas","d":"Ceremony materials, banners, and event identity design."},"business":{"t":"Business Cards — Barakat Qurtas","d":"Personal and client stationery — both sides of the conversation."},"invoices":{"t":"Invoices — Barakat Qurtas","d":"Stationery systems — letterhead, invoice, and receipt."},"video":{"t":"Video — Barakat Qurtas","d":"Documentary edits, motion reels, and protocol media coverage."},"other":{"t":"Other Works — Barakat Qurtas","d":"Miscellaneous — flex banners, type experiments, and notes."},"stationery":{"t":"Stationery — Barakat Qurtas","d":"Business cards, letterheads, invoices & receipts — the quiet system behind a brand."},"design":{"t":"All Work — Barakat Qurtas","d":"Every discipline in one place — brand identity, editorial, books, logos, posters, advertising & video."}},"ku":{"home":{"t":"بەرەکات قورتاس | دیزاین • چاپ • بانگەشە • زیرەکیی دەستکرد","d":"دیزاینەری گرافیک و جووڵە لە هەولێر — ناسنامەی بازرگانی، ئەدیتۆریاڵ، کتێب، لۆگۆ، پۆستەر، بانگەشە و ڤیدیۆ. زیاتر لە ١٠٠٠ کار. با هی تۆشت بۆ دروست بکەین."},"blog":{"t":"گۆڤارەکە — بەرەکات قورتاس","d":"تێبینی کورت لە مێزی کارەوە — لەسەر تایپۆگرافی، شوێن، و پیشەی لەسەرخۆی دیزاین."},"bio":{"t":"دیزاینەرەکە — بەرەکات قورتاس","d":"دەیەیەک پراکتیک لە هەولێر — چیرۆکەکە، کارەکە، و ئەو کەسانەی لە پشتییەوەن."},"contact":{"t":"با قسە بکەین. — بەرەکات قورتاس","d":"پڕۆژەیەک پێشکەش بکە بە نامەیەکی وردبینانە. لە ماوەی ٤٨ کاتژمێردا وەڵامی هەموو داواکارییەکی جددی دەدەمەوە."},"behance":{"t":"Behance — بەرەکات قورتاس","d":"هەموو پڕۆژەکانی Behanceی بەرەکات قورتاس، لاپەڕە بە لاپەڕە: ناسنامەی براند، بەرگی کتێب، دیزاینی فەرمی، پۆستەر، وێنەگری و وێبسایت."},"official":{"t":"فەرمی — بەرەکات قورتاس","d":"دیزاینی ئەدیتۆریاڵ بۆ سەرۆکایەتیی هەرێمی کوردستان."},"book":{"t":"بەرگی کتێب — بەرەکات قورتاس","d":"تایپۆگرافی، وێنەکێشان، و پێکهاتەی چاپ."},"image":{"t":"وێنەگرتن — بەرەکات قورتاس","d":"دەستکاریی وێنە، کۆمپۆزیت، و ڕیتاچی ئەدیتۆریاڵ."},"logo":{"t":"لۆگۆ — بەرەکات قورتاس","d":"مۆر، وشە-مۆر، و ناسنامەی بینراو — دەیەیەک نیشانەی کێشراو."},"posters":{"t":"پۆستەر — بەرەکات قورتاس","d":"زنجیرە پۆستەری کلتووری، سیاسی، و تایپۆگرافی."},"social":{"t":"سۆشیال میدیا — بەرەکات قورتاس","d":"گریدی ئینستاگرام، کەمپەین، و چیرۆکی دیجیتاڵ."},"events":{"t":"بۆنەکان — بەرەکات قورتاس","d":"کەرەستەی ڕێوڕەسم، بانێر، و دیزاینی ناسنامەی بۆنە."},"business":{"t":"کارتی بازرگانی — بەرەکات قورتاس","d":"کارتی کەسی و کڕیار — هەردوو لای گفتوگۆ."},"invoices":{"t":"پسووڵە — بەرەکات قورتاس","d":"سیستەمی نووسراو — سەرپەڕە، پسووڵە، و وەسڵ."},"video":{"t":"ڤیدیۆ — بەرەکات قورتاس","d":"مۆنتاژی دۆکیۆمێنتاری، ڕیلی جووڵە، و ڕووماڵی پرۆتۆکۆڵ."},"other":{"t":"کارەکانی تر — بەرەکات قورتاس","d":"جۆراوجۆر — بانێری فلێکس، تاقیکردنەوەی فۆنت، و تێبینی."},"stationery":{"t":"نووسراو — بەرەکات قورتاس","d":"کارتی بازرگانی، سەرپەڕە، پسووڵە و وەسڵ — سیستەمی بێدەنگی پشت ناسنامەیەک."},"design":{"t":"هەموو کار — بەرەکات قورتاس","d":"هەموو پیشەیەک لە یەک شوێندا — ناسنامەی بازرگانی، ئەدیتۆریاڵ، کتێب، لۆگۆ، پۆستەر، بانگەشە و ڤیدیۆ."}},"kmr":{"home":{"t":"Barakat Qurtas | Sêwiran • Çap • Reklam • Aqilmendiya Çêkirî","d":"Sêwirmendê grafîk û tevger li Hewlêr — nasname, edîtoriyal, pirtûk, logo, poster, reklam û vîdyo. Zêdetirî 1000 kar. Werin em ya te biafirînin."},"blog":{"t":"Kovar — Barakat Qurtas","d":"Notên kurt ji maseyê — li ser tîpografî, cî, û pîşeya hêdî ya sêwirandinê."},"bio":{"t":"Sêwirmend — Barakat Qurtas","d":"Deh sal pratîk li Hewlêr — çîrok, kar, û mirovên li pişt wê."},"contact":{"t":"Em biaxivin. — Barakat Qurtas","d":"Projeyek bi nameyeke baldarane pêşkêş bike. Ez di 48 saetan de bersiva her daxwazeke cidî didim."},"behance":{"t":"Behance — Barakat Qurtas","d":"Hemû projeyên Behance yên Barakat Qurtas, rûpel bi rûpel: nasnameya marqeyê, bergên pirtûkan, sêwirana fermî, poster, wênekêşî û malper."},"official":{"t":"Fermî — Barakat Qurtas","d":"Sêwirana edîtoriyal ji bo Serokatiya Herêma Kurdistanê."},"book":{"t":"Bergên Pirtûkan — Barakat Qurtas","d":"Tîpografî, wênesazî û pêkhateya çapê."},"image":{"t":"Wênekêşî — Barakat Qurtas","d":"Sererastkirina bi Lightroomê, kompozît û retûşa edîtoriyal."},"logo":{"t":"Logo — Barakat Qurtas","d":"Nîşan, peyv-nîşan û nasnameyên dîtbarî — dehsalek nîşanên xêzkirî."},"posters":{"t":"Poster — Barakat Qurtas","d":"Rêze posterên çandî, siyasî û tîpografîk."},"social":{"t":"Medyaya Civakî — Barakat Qurtas","d":"Gridên Instagramê, kampanya û çîrokbêjiya dîjîtal."},"events":{"t":"Bûyer — Barakat Qurtas","d":"Materyalên merasîman, banner û sêwirana nasnameya bûyeran."},"business":{"t":"Kartên Karsaziyê — Barakat Qurtas","d":"Kartên kesane û mişterî — herdu aliyên axaftinê."},"invoices":{"t":"Fatûre — Barakat Qurtas","d":"Sîstemên nivîsgehê — serkaxez, fatûre û meqbûz."},"video":{"t":"Vîdyo — Barakat Qurtas","d":"Montaja dokumenter, reelên tevgerê û pêşkêşkirina protokolê."},"other":{"t":"Karên Din — Barakat Qurtas","d":"Cûrbecûr — bannerên flex, ceribandinên tîpografîk û not."},"stationery":{"t":"Qirtasiye — Barakat Qurtas","d":"Kartên karsaziyê, serkaxez, fatûre û meqbûz — sîstema bêdeng a li pişt brandê."},"design":{"t":"Hemû Kar — Barakat Qurtas","d":"Her dîsîplîn li yek cî — nasname, edîtoriyal, pirtûk, logo, poster, reklam û vîdyo."}},"ar":{"home":{"t":"بركات قرطاس | تصميم • طباعة • إعلان • ذكاء اصطناعي","d":"مصمم جرافيك وموشن كردي في أربيل — هوية بصرية، تصميم تحريري، أغلفة كتب، شعارات، ملصقات، إعلان وفيديو. أكثر من ١٠٠٠ عمل. لنصمّم مشروعك معاً."},"blog":{"t":"المدونة — بركات قرطاس","d":"ملاحظات قصيرة من المكتب — عن التايبوغرافيا والمكان وحرفة التصميم البطيئة."},"bio":{"t":"المصمم — بركات قرطاس","d":"عقد من الممارسة في أربيل — القصة، والعمل، والأشخاص خلفه."},"contact":{"t":"لنتحدث. — بركات قرطاس","d":"قدّم مشروعك في رسالة واحدة دقيقة. أرد على كل استفسار جدي خلال ٤٨ ساعة."},"behance":{"t":"Behance — بركات قرطاس","d":"جميع مشاريع Behance لبركات قرطاس، صفحةً بعد صفحة: الهوية البصرية، أغلفة الكتب، التصميم الرسمي، الملصقات، التصوير الفوتوغرافي والمواقع الإلكترونية."},"official":{"t":"رسمي — بركات قرطاس","d":"تصميم تحريري لرئاسة إقليم كردستان."},"book":{"t":"أغلفة الكتب — بركات قرطاس","d":"التايبوغرافيا والرسم والتجهيز للطباعة."},"image":{"t":"التصوير — بركات قرطاس","d":"تحرير Lightroom والتركيب والتنقيح التحريري."},"logo":{"t":"الشعارات — بركات قرطاس","d":"علامات وشعارات نصية وهويات بصرية — عقد من العلامات المرسومة."},"posters":{"t":"الملصقات — بركات قرطاس","d":"سلسلة ملصقات ثقافية وسياسية وتايبوغرافية."},"social":{"t":"وسائل التواصل — بركات قرطاس","d":"شبكات إنستغرام والحملات والسرد الرقمي."},"events":{"t":"الفعاليات — بركات قرطاس","d":"مواد المراسم واللافتات وتصميم هوية الفعاليات."},"business":{"t":"بطاقات العمل — بركات قرطاس","d":"قرطاسية شخصية وللعملاء — وجها المحادثة."},"invoices":{"t":"الفواتير — بركات قرطاس","d":"أنظمة قرطاسية — ترويسة وفاتورة وإيصال."},"video":{"t":"الفيديو — بركات قرطاس","d":"مونتاج وثائقي ومقاطع موشن وتغطية البروتوكول."},"other":{"t":"أعمال أخرى — بركات قرطاس","d":"متنوعة — لافتات فليكس وتجارب خطية وملاحظات."},"stationery":{"t":"القرطاسية — بركات قرطاس","d":"بطاقات العمل، الترويسات، الفواتير والإيصالات — النظام الهادئ خلف الهوية."},"design":{"t":"كل الأعمال — بركات قرطاس","d":"كل تخصص في مكان واحد — الهوية البصرية، التحرير، الكتب، الشعارات، الملصقات، الإعلان والفيديو."}},"fr":{"home":{"t":"Barakat Qurtas | Design • Impression • Publicité • IA","d":"Designer graphique & motion kurde à Hewlêr — identité de marque, éditorial, livres, logos, affiches, publicité & vidéo. 1000+ travaux. Créons le vôtre."},"blog":{"t":"Le Journal — Barakat Qurtas","d":"De brèves notes du bureau — sur la typographie, le lieu et l'artisanat lent du design."},"bio":{"t":"Le Designer — Barakat Qurtas","d":"Une décennie de pratique à Hewlêr — l'histoire, le travail et les gens derrière."},"contact":{"t":"Parlons. — Barakat Qurtas","d":"Présentez un projet en une lettre soignée. Je réponds à chaque demande sérieuse sous 48 h."},"behance":{"t":"Behance — Barakat Qurtas","d":"Tous les projets Behance de Barakat Qurtas, page par page : identité de marque, couvertures de livres, design officiel, affiches, photographie et sites web."},"official":{"t":"Officiel — Barakat Qurtas","d":"Design éditorial pour la Présidence de la Région du Kurdistan."},"book":{"t":"Couvertures — Barakat Qurtas","d":"Typographie, illustration et composition imprimée."},"image":{"t":"Photographie — Barakat Qurtas","d":"Retouche Lightroom, montages et retouche éditoriale."},"logo":{"t":"Logos — Barakat Qurtas","d":"Marques, logotypes et identités visuelles — une décennie de signes dessinés."},"posters":{"t":"Affiches — Barakat Qurtas","d":"Séries d'affiches culturelles, politiques et typographiques."},"social":{"t":"Réseaux sociaux — Barakat Qurtas","d":"Grilles Instagram, campagnes et narration numérique."},"events":{"t":"Événements — Barakat Qurtas","d":"Matériel de cérémonie, bannières et identité d'événement."},"business":{"t":"Cartes de visite — Barakat Qurtas","d":"Papeterie personnelle et client — les deux côtés de la conversation."},"invoices":{"t":"Factures — Barakat Qurtas","d":"Systèmes de papeterie — en-tête, facture et reçu."},"video":{"t":"Vidéo — Barakat Qurtas","d":"Montages documentaires, reels motion et couverture protocolaire."},"other":{"t":"Autres travaux — Barakat Qurtas","d":"Divers — bâches publicitaires, expériences typographiques et notes."},"stationery":{"t":"Papeterie — Barakat Qurtas","d":"Cartes de visite, en-têtes, factures et reçus — le système discret derrière une marque."},"design":{"t":"Tout le travail — Barakat Qurtas","d":"Chaque discipline en un seul endroit — identité, éditorial, livres, logos, affiches, publicité et vidéo."}},"tr":{"home":{"t":"Barakat Qurtas | Tasarım • Baskı • Reklamcılık • Yapay Zekâ","d":"Hewlêr'deki Kürt grafik ve hareket tasarımcısı — marka kimliği, editoryal, kitaplar, logolar, posterler, reklam ve video. 1000'den fazla çalışma. Haydi sizinkini yaratalım."},"blog":{"t":"Günlük — Barakat Qurtas","d":"Tipografi, mekan ve yavaş tasarım sanatı üzerine masadan kısa notlar."},"bio":{"t":"Tasarımcı — Barakat Qurtas","d":"Hewlêr'de on yıllık pratik; hikaye, çalışma ve arkasındaki insanlar."},"contact":{"t":"Konuşalım. — Barakat Qurtas","d":"Bir projeyi dikkatli bir mektupla anlatın. Her ciddi soruya 48 saat içinde cevap veriyorum."},"behance":{"t":"Behance — Barakat Qurtas","d":"Barakat Qurtas'ın tüm Behance projeleri, sayfa sayfa: marka kimliği, kitap kapakları, resmi tasarım, afişler, fotoğrafçılık ve web siteleri."},"official":{"t":"Resmî işler — Barakat Qurtas","d":"Kürdistan Bölgesi Başkanlığı için editoryal tasarım."},"book":{"t":"Kitap Kapakları — Barakat Qurtas","d":"Tipografi, illüstrasyon ve baskı kompozisyonu."},"image":{"t":"Fotoğraf — Barakat Qurtas","d":"Lightroom düzenlemeleri, kompozitler ve editoryal rötuş."},"logo":{"t":"Logolar — Barakat Qurtas","d":"Amblemler, logotipler ve görsel kimlikler — on yılda çizilmiş işaretler."},"posters":{"t":"Afişler — Barakat Qurtas","d":"Kültürel, siyasi ve tipografik afiş serileri."},"social":{"t":"Sosyal medya — Barakat Qurtas","d":"Instagram grid düzenleri, kampanyalar ve dijital hikâye anlatımı."},"events":{"t":"Etkinlikler — Barakat Qurtas","d":"Tören materyalleri, pankartlar ve etkinlik kimliği tasarımı."},"business":{"t":"Kartvizitler — Barakat Qurtas","d":"Kişisel ve müşteri kırtasiye malzemeleri - konuşmanın her iki tarafı."},"invoices":{"t":"Faturalar — Barakat Qurtas","d":"Kırtasiye sistemleri – antetli kağıt, fatura ve makbuz."},"video":{"t":"Video — Barakat Qurtas","d":"Belgesel kurguları, motion grafik videoları ve protokol çekimleri."},"other":{"t":"Diğer işler — Barakat Qurtas","d":"Çeşitli — branda afişler, tipografi denemeleri ve notlar."},"stationery":{"t":"Kırtasiye — Barakat Qurtas","d":"Kartvizitler, antetli kağıtlar, faturalar ve makbuzlar — markanın arkasındaki sessiz sistem."},"design":{"t":"Tüm İşler — Barakat Qurtas","d":"Her disiplin tek yerde — marka kimliği, editoryal, kitaplar, logolar, posterler, reklam ve video."}},"sv":{"home":{"t":"Barakat Qurtas | Design • Tryck • Reklam • Artificiell intelligens","d":"Kurdisk grafik- och rörelsedesigner i Hewlêr — varumärkesidentitet, redaktionell, böcker, logotyper, affischer, reklam och video. Över 1000 arbeten. Låt oss skapa ditt."},"blog":{"t":"Journalen — Barakat Qurtas","d":"Korta anteckningar från skrivbordet — om typografi, plats och designens långsamma hantverk."},"bio":{"t":"Formgivaren — Barakat Qurtas","d":"Ett decennium av arbete i Hewlêr — historien, verket och människorna bakom det."},"contact":{"t":"Låt oss prata. — Barakat Qurtas","d":"Beskriv ett projekt i ett genomtänkt brev. Jag svarar på alla seriösa förfrågningar inom 48 timmar."},"behance":{"t":"Behance — Barakat Qurtas","d":"Alla Behance-projekt av Barakat Qurtas, sida för sida: varumärkesidentitet, bokomslag, officiell design, affischer, fotografi och webbplatser."},"official":{"t":"Officiellt — Barakat Qurtas","d":"Redaktionell design för Kurdistanregionens presidentämbete."},"book":{"t":"Bokomslag — Barakat Qurtas","d":"Typografi, illustration och komposition för tryck."},"image":{"t":"Fotografi — Barakat Qurtas","d":"Redigering i Lightroom, bildmontage och redaktionell retusch."},"logo":{"t":"Logotyper — Barakat Qurtas","d":"Symboler, ordmärken och visuella identiteter — tio år av tecknade märken."},"posters":{"t":"Affischer — Barakat Qurtas","d":"Kulturella, politiska och typografiska affischserier."},"social":{"t":"Sociala medier — Barakat Qurtas","d":"Instagramflöden, kampanjer och digitalt berättande."},"events":{"t":"Evenemang — Barakat Qurtas","d":"Ceremonimaterial, banderoller och evenemangsidentitet."},"business":{"t":"Visitkort — Barakat Qurtas","d":"Personligt brevpapper och kundbrev - båda sidor av samtalet."},"invoices":{"t":"Fakturor — Barakat Qurtas","d":"Papperssystem — brevhuvud, faktura och kvitto."},"video":{"t":"Video — Barakat Qurtas","d":"Dokumentära klipp, rörlig grafik och officiell mediebevakning."},"other":{"t":"Övriga arbeten — Barakat Qurtas","d":"Blandat — flexbanderoller, typografiska experiment och anteckningar."},"stationery":{"t":"Trycksaker — Barakat Qurtas","d":"Visitkort, brevhuvuden, fakturor och kvitton — det tysta systemet bakom ett varumärke."},"design":{"t":"Allt arbete — Barakat Qurtas","d":"Varje disciplin på ett ställe — varumärke, redaktionellt, böcker, logotyper, affischer, reklam och video."}}};


// Search-facing homepage copy is intentionally explicit about service + place.
// Keep the existing route metadata above for portfolio rooms, while making every
// language homepage useful to both people and search/answer engines before JS.
const HOME_SEO = {
  en: { t: 'Barakat Qurtas (Bqurtas) | Graphic Designer in Erbil, Kurdistan', d: 'Barakat Qurtas, an international Kurdish design brand. Graphic designer in Erbil, Kurdistan, Iraq: brand identity, logos, posters, books, ads and motion.' },
  ku: { t: 'بەرەکات قورتاس (Bqurtas) | دیزاینەری گرافیک لە هەولێر و کوردستان', d: 'بەرەکات قورتاس، براندێکی کوردیی نێودەوڵەتی لە بواری دیزایندا. دیزاینەری گرافیک لە هەولێر، کوردستان، عێراق: براند، لۆگۆ، پۆستەر، بەرگی کتێب، بانگەشە و مۆشن.' },
  kmr: { t: 'Barakat Qurtas (Bqurtas) | Sêwirmendê Grafîk li Hewlêr û Kurdistanê', d: 'Barakat Qurtas, markaya sêwiranê ya kurdî ya navneteweyî. Sêwirmendê grafîk li Hewlêr, Kurdistan, Iraq: nasnameya brandê, logo, poster, pirtûk, reklam û motion.' },
  ar: { t: 'بركات قرطاس (Bqurtas) | مصمم جرافيك في أربيل وكردستان', d: 'بركات قرطاس، علامة كردية دولية في التصميم. مصمم جرافيك في أربيل، كردستان العراق: الهوية البصرية والشعارات والملصقات وأغلفة الكتب والإعلان والموشن جرافيك.' },
  tr: { t: 'Barakat Qurtas (Bqurtas) | Erbil ve Kürdistan Grafik Tasarımcısı', d: 'Barakat Qurtas, uluslararası Kürt tasarım markası. Erbil, Irak Kürdistanı’nda grafik tasarımcı: marka kimliği, logo, afiş, kitap kapağı, reklam ve motion.' },
  fr: { t: 'Barakat Qurtas (Bqurtas) | Graphiste à Erbil, Kurdistan', d: 'Barakat Qurtas, marque kurde internationale de design. Graphiste à Erbil, Kurdistan irakien : identité de marque, logos, affiches, livres, publicité et motion.' },
  sv: { t: 'Barakat Qurtas (Bqurtas) | Grafisk designer i Erbil, Kurdistan', d: 'Barakat Qurtas, internationellt kurdiskt designvarumärke. Grafisk designer i Erbil, irakiska Kurdistan: varumärke, logotyper, affischer, böcker, reklam, motion.' }
};
Object.keys(HOME_SEO).forEach((lang) => { if (OG[lang]) OG[lang].home = HOME_SEO[lang]; });

const CERTIFICATE_SEO = {
  en: { t: 'Certificates — Barakat Qurtas', d: 'Certificates, recognition and professional credentials from the studio archive.' },
  ku: { t: 'بڕوانامەکان — بەرەکات قورتاس', d: 'بڕوانامەکان و پێزانینە پیشەییەکان لە ئەرشیفی ستۆدیۆ.' },
  kmr: { t: 'Sertîfîka — Barakat Qurtas', d: 'Sertîfîka û bawernameyên pîşeyî ji arşîva stûdyoyê.' },
  ar: { t: 'الشهادات — بركات قرطاس', d: 'الشهادات والتقدير والمؤهلات المهنية من أرشيف الاستوديو.' },
  fr: { t: 'Certificats — Barakat Qurtas', d: 'Certificats, distinctions et qualifications professionnelles des archives du studio.' },
  tr: { t: 'Sertifikalar — Barakat Qurtas', d: 'Stüdyo arşivinden sertifikalar, takdir belgeleri ve mesleki yeterlilikler.' },
  sv: { t: 'Certifikat — Barakat Qurtas', d: 'Certifikat, utmärkelser och yrkesmeriter från studions arkiv.' }
};
Object.entries(CERTIFICATE_SEO).forEach(([lang, meta]) => { OG[lang].certificate = meta; });

const HOME_KEYWORDS = {
  en: 'graphic designer Erbil, graphic designer Kurdistan, Kurdish graphic designer, graphic designer Iraq, logo designer Erbil, branding Kurdistan, motion designer Iraq, Barakat Qurtas, Bqurtas',
  ku: 'دیزاینەری گرافیک لە هەولێر, دیزاینەری گرافیک کوردستان, گرافیک دیزاینەر عێراق, دیزاینی لۆگۆ هەولێر, بەرەکات قورتاس, بەرکەت قورتاس',
  kmr: 'sêwirmendê grafîk Hewlêr, sêwirana grafîk Kurdistan, logo Hewlêr, Barakat Qurtas, Bqurtas',
  ar: 'مصمم جرافيك أربيل, مصمم جرافيك كردستان, مصمم جرافيك العراق, تصميم شعار أربيل, هوية بصرية كردستان, بركات قرطاس',
  tr: 'Erbil grafik tasarımcı, Kürdistan grafik tasarımcı, Irak grafik tasarım, Erbil logo tasarımı, Barakat Qurtas',
  fr: 'graphiste Erbil, graphiste Kurdistan, identité visuelle Irak, création logo Erbil, Barakat Qurtas',
  sv: 'grafisk designer Erbil, grafisk designer Kurdistan, varumärkesidentitet Irak, Barakat Qurtas'
};


/* Leading and trailing slashes off, in one linear pass. The regex form
   /^\/+|\/+$/g retries the trailing match at every slash of a long run. */
function trimSlashes(path) {
  let start = 0, end = path.length;
  while (start < end && path.charCodeAt(start) === 47) start++;
  while (end > start && path.charCodeAt(end - 1) === 47) end--;
  return path.slice(start, end);
}

function resolve(pathname) {
  let seg = trimSlashes(pathname).split('/');
  let lang = 'en';
  if (LANGS.includes(seg[0])) { lang = seg[0]; seg = seg.slice(1); }
  const first = seg[0] || '';
  const prefix = lang === 'en' ? '' : '/' + lang;
  if (first === '') return { lang, key: 'home', canon: SITE + (prefix || '/') };   // the hero / landing
  if (first === 'design') {
    const tab = seg[1];
    if (!tab && seg.length === 1) return { lang, key: 'design', canon: SITE + prefix + '/design' };
    if (seg.length === 2 && TABS.includes(tab)) return { lang, key: tab, canon: SITE + prefix + '/design/' + tab };
    return null;
  }
  /* Published post IDs are positive integers. Keep them as strings so a large ID is
     never rounded by JavaScript, and put a finite ceiling on the route space
     so arbitrary digit strings cannot become crawlable application pages. The journal's
     own articles have names, and only the names this release carries are pages. */
  if (first === 'blog' && seg.length === 2 && (/^[1-9]\d{0,17}$/.test(seg[1]) || journalArticle(seg[1]))) return { lang, key: 'blogpost', slug: seg[1], canon: SITE + prefix + '/blog/' + seg[1] };
  /* A Behance project: /behance/<id>-<slug>. Only the shape is checked here;
     whether the project exists, and its one canonical spelling, are decided
     against the published catalogue once it can be read. */
  if (first === 'behance' && seg.length === 2) {
    const project = BEHANCE_SEGMENT.exec(seg[1]);
    return project ? { lang, key: 'behanceproject', id: project[1], segment: seg[1], canon: SITE + prefix + '/behance/' + seg[1] } : null;
  }
  if (seg.length === 1 && ROOMS.includes(first)) return { lang, key: first, canon: SITE + prefix + '/' + first };
  return null;
}

function routePath(r) {
  if (!r || r.key === 'home') return '/';
  if (r.key === 'design') return '/design';
  if (TABS.includes(r.key)) return '/design/' + r.key;
  if (r.key === 'blogpost') return '/blog/' + r.slug;
  if (r.key === 'behanceproject') return '/behance/' + r.segment;
  if (ROOMS.includes(r.key)) return '/' + r.key;
  return '/';
}

function retiredRedirectPath(pathname) {
  let seg = trimSlashes(pathname).split('/');
  let lang = 'en';
  if (LANGS.includes(seg[0])) { lang = seg[0]; seg = seg.slice(1); }
  const prefix = LANG_PREFIX[lang] || '';
  const first = seg[0] || '';
  if (first === 'work') return prefix + '/design';
  /* The Design Room lives at /design; /portfolio is only a way in. */
  if (seg.length === 1 && first === 'portfolio') return prefix + '/design';
  if (seg.length === 1 && ['panjamor', 'pencemor', 'brandboard'].includes(first)) return prefix + '/contact';
  /* /design/flex: a collection without a tab of its own opens the tab that shows it (its works keep
     /design/flex/<n>). The AI tab is gone; its address opens the whole room. */
  if (seg.length === 2 && first === 'design' && !TABS.includes(seg[1])) {
    if (seg[1] === 'ai') return prefix + '/design';
    if (Object.hasOwn(COLLECTIONS, seg[1])) return prefix + collectionPath(seg[1]);
  }
  return '';
}

/* The notes numbered below 27 were taken down in June 2026 at his wish, and no other took the place
   of any one of them. Search engines and old links still ask for them: in the page's own language they
   lead to the journal. A number that never had a note stays a 404. */
const LAST_RETIRED_NOTE = 26;
const isRetiredNote = (id) => /^\d{1,2}$/.test(id) && Number(id) <= LAST_RETIRED_NOTE;

/* The key file that proves an IndexNow notice comes from this site (scripts/indexnow.mjs). */
const INDEXNOW_KEY_FILE = /^\/[0-9a-f]{32}\.txt$/;

function isPassthroughPath(pathname, request) {
  if (/^\/(?:api|assets|font-assets|uploads|css|js|vendor|\.well-known|mail|autodiscover)(?:\/|$)/i.test(pathname)) return true;
  /* Real files at the root, whatever the reader says it accepts: Googlebot asks for everything as
     text/html, and /sw.js, left out of this list, answered it with the 404 page. */
  if (['/index.html', '/404.html', '/favicon.ico', '/llms.txt', '/robots.txt', '/security.txt', '/site.webmanifest', '/sw.js', '/sitemap-images.xml', '/sitemap-gallery.xml', '/sitemap-videos.xml', '/sitemap-media.xml'].includes(pathname)
    || INDEXNOW_KEY_FILE.test(pathname)) return true;
  const acceptsHtml = /(?:^|,)\s*text\/html(?:\s*;|\s*,|$)/i.test(request.headers.get('Accept') || '');
  return !acceptsHtml && /\.[a-z0-9]{2,10}$/i.test(pathname);
}

/* One set of document headers for every HTML page the Function writes
   (functions/_security-headers.js explains each value). */
const documentSecurityHeaders = () => ({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': PERMISSIONS_POLICY,
  'Strict-Transport-Security': HSTS,
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Origin-Agent-Cluster': '?1'
});

const noStoreDocumentHeaders = (extra = {}) => new Headers({
  ...documentSecurityHeaders(),
  'Cache-Control': 'no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  'Pragma': 'no-cache',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  ...extra
});

async function serveNotFound(request, url, env) {
  const [first] = trimSlashes(url.pathname).split('/'), lang = LANGS.includes(first) ? first : 'en';
  const headers = noStoreDocumentHeaders({
    'Content-Language': BCP47[lang],
    'Content-Type': 'text/html; charset=UTF-8',
    'Content-Security-Policy': "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:",
    /* no-transform: Cloudflare otherwise injects its challenge loader, which
       this page's CSP blocks, into the page (a console error on every 404). */
    'Cache-Control': 'no-store, max-age=0, no-transform',
    'X-Robots-Tag': 'noindex, nofollow'
  });
  if (request.method === 'HEAD') return new Response(null, { status: 404, headers });
  if (env && env.ASSETS) {
    try {
      const page = await env.ASSETS.fetch(new URL('/404.html', url.origin));
      return new Response(notFoundIn(lang, page).body, { status: 404, headers });
    } catch (e) {}
  }
  return new Response('<!doctype html><title>Not found</title><h1>404 — Not found</h1>', { status: 404, headers });
}

function serveUnavailable(request) {
  const headers = noStoreDocumentHeaders({
    'Content-Type': 'text/html; charset=UTF-8',
    'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store, max-age=0, no-transform',
    'Retry-After': '60',
    'X-Robots-Tag': 'noindex, nofollow'
  });
  const body = request.method === 'HEAD'
    ? null
    : '<!doctype html><meta name="robots" content="noindex,nofollow"><title>Temporarily unavailable</title><h1>503 — Temporarily unavailable</h1>';
  return new Response(body, { status: 503, headers });
}

function localizedUrl(lang, r) {
  const path = routePath(r);
  const prefix = LANG_PREFIX[lang] || '';
  const suffix = prefix + (path === '/' ? '' : path);
  return SITE + (suffix || '/');
}

const xmlEsc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/* Every language of a page. Google reads two-letter language codes only, with a script if wanted:
   beside ckb it gets ku-Arab, Kurdish in Arabic letters; ku alone is Kurmanji. */
const alternateLinks = (route) => ['en', ...LANGS].flatMap((lang) => (lang === 'ku' ? ['ckb', 'ku-Arab'] : [BCP47[lang] || lang]).map((tag) => [tag, lang]))
  .concat([['x-default', 'en']])
  .map(([tag, lang]) => '    <xhtml:link rel="alternate" hreflang="' + tag + '" href="' + xmlEsc(localizedUrl(lang, route)) + '" />').join('\n');

function blogPostSitemapBlocks(posts) {
  // Posts published later through the dashboard appear automatically.
  const langs = ['en', ...LANGS];
  const seen = new Set();
  return posts.map((p) => {
    const id = p && p.i18n && journalArticle(p.slug) === p ? p.slug : String(p && p.id != null ? p.id : '').trim();
    if ((!/^[1-9]\d{0,17}$/.test(id) && !journalArticle(id)) || seen.has(id)) return '';
    seen.add(id);
    /* a day, like every other date of the sitemaps */
    const lastmod = (cmsContentDates(p).dateModified || '').slice(0, 10);
    return langs.map((lang) => {
      const loc = localizedUrl(lang, { key: 'blogpost', slug: id });
      return [
        '  <url>',
        '    <loc>' + xmlEsc(loc) + '</loc>',
        ...(lastmod ? ['    <lastmod>' + xmlEsc(lastmod) + '</lastmod>'] : []),
        '    <changefreq>monthly</changefreq>',
        '    <priority>0.7</priority>',
        alternateLinks({ key: 'blogpost', slug: id }),
        '  </url>'
      ].join('\n');
    }).join('\n');
  }).filter(Boolean).join('\n');
}

function behanceSitemapBlocks(projects) {
  // One page per project in every language, each listing all eight
  // alternates, dated by the project's Behance publication date.
  const langs = ['en', ...LANGS];
  return projects.map((project) => {
    const route = { key: 'behanceproject', segment: project.segment };
    const altLinks = alternateLinks(route);
    return langs.map((lang) => [
      '  <url>',
      '    <loc>' + xmlEsc(localizedUrl(lang, route)) + '</loc>',
      ...(project.date ? ['    <lastmod>' + xmlEsc(project.date) + '</lastmod>'] : []),
      '    <changefreq>monthly</changefreq>',
      '    <priority>0.7</priority>',
      altLinks,
      '  </url>'
    ].join('\n')).join('\n');
  }).join('\n');
}

const sitemapHeaders = () => new Headers({
  ...documentSecurityHeaders(),
  'Content-Type': 'application/xml; charset=UTF-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff'
});

/* The pages: the static file with the journal and the Behance projects added; null when the file is missing. */
async function pagesSitemap(url, env) {
  const base = await env.ASSETS.fetch(new URL('/sitemap.xml', url.origin));
  if (!base.ok) return null;
  let body = await base.text();
  // Never expose the old generated numeric entries if the live lookup fails.
  // Omitting a post briefly is safer than advertising known soft-404 URLs.
  body = body.replace(
    /[ \t]*<url>(?:(?!<\/url>)[\s\S])*?<loc>[^<]*\/blog\/\d+<\/loc>[\s\S]*?<\/url>\s*/gi,
    ''
  );
  body = body.replace(/\s*<\/urlset>\s*$/i, '\n' + blogPostSitemapBlocks(JOURNAL) + '\n</urlset>\n');
  try {
    const live = await listPublishedPosts(env.DB);
    if (!Array.isArray(live)) throw new Error('invalid-post-list');
    // Rebuild from published D1 rows so drafts and retired IDs stay out of the sitemap.
    const blocks = blogPostSitemapBlocks(live);
    if (blocks) body = body.replace(/\s*<\/urlset>\s*$/i, '\n' + blocks + '\n</urlset>\n');
  } catch (e) { console.warn('sitemap posts query threw', String(e)); }
  // Behance project pages come from the published catalogue. A catalogue that
  // is missing or unreadable only leaves them out; the sitemap is still served.
  try {
    const catalogue = await loadBehanceCatalogue(env, url.origin);
    const blocks = behanceSitemapBlocks(catalogue.projects);
    if (blocks) body = body.replace(/\s*<\/urlset>\s*$/i, '\n' + blocks + '\n</urlset>\n');
  } catch (e) { console.warn('sitemap behance catalogue unavailable', String(e)); }
  return body;
}

async function serveSitemap(request, url, env, next) {
  if (!env || !env.ASSETS) return next();
  const body = await pagesSitemap(url, env);
  if (body === null) return serveUnavailable(request);
  /* Build the headers rather than inheriting the static asset's. The body
     leaving here is not the body that came out of ASSETS — blog posts and
     Behance projects get appended — so the asset's ETag and Content-Length
     describe something else, and its Age / CF-Cache-Status describe a fetch
     the client never made. */
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers: sitemapHeaders() });
}

/* The one address robots.txt gives: every sitemap of the site, each with the day of its newest page. */
const SITEMAPS = ['/sitemap.xml', '/sitemap-images.xml', '/sitemap-gallery.xml', '/sitemap-videos.xml'];
async function serveSitemapIndex(request, url, env, next) {
  if (!env || !env.ASSETS) return next();
  const bodies = await Promise.all(SITEMAPS.map(async (file) => {
    if (file === '/sitemap.xml') return pagesSitemap(url, env);
    const response = await env.ASSETS.fetch(new URL(file, url.origin));
    return response.ok ? response.text() : null;
  }));
  if (bodies.includes(null)) return serveUnavailable(request);
  const entries = bodies.map((xml, index) => {
    const newest = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(([, day]) => day).sort().pop();
    return '  <sitemap>\n    <loc>' + SITE + SITEMAPS[index] + '</loc>\n' + (newest ? '    <lastmod>' + newest + '</lastmod>\n' : '') + '  </sitemap>';
  });
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.join('\n') + '\n</sitemapindex>\n';
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers: sitemapHeaders() });
}

const setContent = (v) => ({ element(el) { el.setAttribute('content', v); } });
const setHref    = (v) => ({ element(el) { el.setAttribute('href', v); } });
const setText    = (v) => ({ element(el) { el.setInnerContent(v); } });
const setLangAttr = (v) => ({ element(el) {
  el.setAttribute('lang', BCP47[v] || v);
  el.setAttribute('dir', v === 'ku' || v === 'ar' ? 'rtl' : 'ltr');
  el.setAttribute('data-lang', v);
} });

const MAIL_AUTOCONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<clientConfig version="1.1">
  <emailProvider id="bqurtas.com">
    <domain>bqurtas.com</domain>
    <displayName>Barakat Qurtas</displayName>
    <displayShortName>bqurtas</displayShortName>
    <incomingServer type="imap">
      <hostname>mail.spacemail.com</hostname>
      <port>993</port>
      <socketType>SSL</socketType>
      <username>%EMAILADDRESS%</username>
      <authentication>password-cleartext</authentication>
    </incomingServer>
    <incomingServer type="pop3">
      <hostname>mail.spacemail.com</hostname>
      <port>995</port>
      <socketType>SSL</socketType>
      <username>%EMAILADDRESS%</username>
      <authentication>password-cleartext</authentication>
      <pop3>
        <leaveMessagesOnServer>true</leaveMessagesOnServer>
      </pop3>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>mail.spacemail.com</hostname>
      <port>465</port>
      <socketType>SSL</socketType>
      <username>%EMAILADDRESS%</username>
      <authentication>password-cleartext</authentication>
    </outgoingServer>
    <outgoingServer type="smtp">
      <hostname>mail.spacemail.com</hostname>
      <port>587</port>
      <socketType>STARTTLS</socketType>
      <username>%EMAILADDRESS%</username>
      <authentication>password-cleartext</authentication>
    </outgoingServer>
  </emailProvider>
</clientConfig>`;

function mailXmlHeaders(type) {
  return {
    ...documentSecurityHeaders(),
    'Content-Type': type,
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex',
    /* Mail apps ignore it. A browser that opens one of these files (autodiscover
       repeats the address it was asked about) runs and loads nothing. */
    'Content-Security-Policy': "default-src 'none'; sandbox"
  };
}

function mailAutodiscoverXml(login) {
  const user = String(login || 'hello@bqurtas.com').trim() || 'hello@bqurtas.com';
  const safe = xmlEsc(user);
  return `<?xml version="1.0" encoding="utf-8"?>
<Autodiscover xmlns="http://schemas.microsoft.com/exchange/autodiscover/responseschema/2006">
  <Response xmlns="http://schemas.microsoft.com/exchange/autodiscover/outlook/responseschema/2006a">
    <Account>
      <AccountType>email</AccountType>
      <Action>settings</Action>
      <Protocol>
        <Type>IMAP</Type>
        <Server>mail.spacemail.com</Server>
        <Port>993</Port>
        <DomainRequired>off</DomainRequired>
        <SPA>off</SPA>
        <SSL>on</SSL>
        <AuthRequired>on</AuthRequired>
        <LoginName>${safe}</LoginName>
      </Protocol>
      <Protocol>
        <Type>SMTP</Type>
        <Server>mail.spacemail.com</Server>
        <Port>465</Port>
        <DomainRequired>off</DomainRequired>
        <SPA>off</SPA>
        <SSL>on</SSL>
        <AuthRequired>on</AuthRequired>
        <LoginName>${safe}</LoginName>
      </Protocol>
    </Account>
  </Response>
</Autodiscover>`;
}

async function serveAutodiscover(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: mailXmlHeaders('text/xml; charset=utf-8') });
  }
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { ...mailXmlHeaders('text/plain; charset=utf-8'), Allow: 'GET, HEAD, POST, OPTIONS' }
    });
  }
  let login = 'hello@bqurtas.com';
  if (request.method === 'POST') {
    try {
      /* An Outlook request is a few hundred bytes. One bounded capture, no
         overlapping quantifiers: the old \s*([^<]+)\s* backtracked cubically
         and a few KB of spaces could hold the Worker for minutes. */
      const body = new TextDecoder().decode(await readRequestBytes(request, 4_096));
      const m = /<EMailAddress>([^<]{1,320})<\/EMailAddress>/i.exec(body);
      if (m && /@bqurtas\.com$/i.test(m[1].trim())) login = m[1].trim();
    } catch (error) {
      if (error?.status === 413) return new Response(null, { status: 413, headers: mailXmlHeaders('text/plain; charset=utf-8') });
    }
  } else {
    const url = new URL(request.url);
    const q = url.searchParams.get('Email') || url.searchParams.get('email');
    if (q && /@bqurtas\.com$/i.test(q.trim())) login = q.trim();
  }
  const xml = mailAutodiscoverXml(login);
  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers: mailXmlHeaders('text/xml; charset=utf-8') });
  }
  return new Response(xml, { status: 200, headers: mailXmlHeaders('text/xml; charset=utf-8') });
}

function serveAutoconfig(request) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { ...mailXmlHeaders('text/plain; charset=utf-8'), Allow: 'GET, HEAD, OPTIONS' }
    });
  }
  if (request.method === 'OPTIONS' || request.method === 'HEAD') {
    return new Response(null, {
      status: request.method === 'OPTIONS' ? 204 : 200,
      headers: mailXmlHeaders('application/xml; charset=utf-8')
    });
  }
  return new Response(MAIL_AUTOCONFIG_XML, {
    status: 200,
    headers: mailXmlHeaders('application/xml; charset=utf-8')
  });
}

/* The notes published from the Studio, for the list and the data of the journal's page: their words in
   the page's language and their own picture. Without the database the page is served with its articles. */
async function studioNotes(env, lang) {
  try {
    return (await listPublishedPosts(env.DB)).map((post) => {
      const { id, title, subtitle, cover } = articleContent(post, lang, LOCALIZED_COPY[lang]);
      return { slug: id, title, subtitle, created_at: post.created_at, picture: cover, ...cmsContentDates(post) };
    });
  } catch (e) {
    console.warn('journal notes unavailable', String(e));
    return [];
  }
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (/^\/autodiscover\/autodiscover\.xml$/i.test(url.pathname)) {
    return serveAutodiscover(request);
  }
  if (
    /^\/\.well-known\/autoconfig\/mail\/config-v1\.1\.xml$/i.test(url.pathname) ||
    /^\/mail\/config-v1\.1\.xml$/i.test(url.pathname)
  ) {
    return serveAutoconfig(request);
  }
  // Google Search Console ownership token — served from the function because
  // Pages' pretty-URL normalisation 308-redirects any static *.html path,
  // and Google's verifier requires a plain 200 at the exact URL.
  if (url.pathname === '/googlece435b444cb43243.html') {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: noStoreDocumentHeaders({ Allow: 'GET, HEAD' }) });
    }
    return new Response(request.method === 'HEAD' ? null : 'google-site-verification: googlece435b444cb43243.html', {
      status: 200,
      headers: noStoreDocumentHeaders({ 'Content-Type': 'text/html; charset=UTF-8' })
    });
  }
  if (url.hostname === 'www.bqurtas.com') {
    url.hostname = 'bqurtas.com';
    /* HSTS on the redirect too, so a first visit through www is remembered as HTTPS-only. */
    return new Response(null, { status: 301, headers: { Location: url.toString(), 'Strict-Transport-Security': HSTS } });
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: noStoreDocumentHeaders({ Allow: 'GET, HEAD' })
    });
  }
  if (url.pathname === '/sitemap.xml') return serveSitemap(request, url, env, next);
  if (url.pathname === '/sitemap-index.xml') return serveSitemapIndex(request, url, env, next);
  // The image sitemap is a static file, but the CDN edge kept serving stale
  // HITs after deploys (Google would read an old copy). Serve it through the
  // function with no-store — freshness over speed, same policy as sitemap.xml.
  if (['/sitemap-images.xml', '/sitemap-media.xml', '/sitemap-gallery.xml', '/sitemap-videos.xml'].includes(url.pathname) && env && env.ASSETS) {
    // Retain the old media alias, but each generated sitemap has its own body.
    const sitemapPath = url.pathname === '/sitemap-media.xml' ? '/sitemap-images.xml' : url.pathname;
    const r = await env.ASSETS.fetch(new URL(sitemapPath, url.origin));
    if (!r.ok) return serveUnavailable(request);
    if (sitemapPath === '/sitemap-images.xml' && request.method !== 'HEAD') {
      const xml = await rewritePortraitSitemap(await r.text(), env.DB);
      return new Response(xml, { status: 200, headers: sitemapHeaders() });
    }
    return new Response(request.method === 'HEAD' ? null : r.body, { status: 200, headers: sitemapHeaders() });
  }
  // Only generated archive pages may reach static delivery. An unknown path
  // must remain a real 404 even if Pages' fallback policy changes later.
  if (/^\/archive(?:\/|$)/i.test(url.pathname)) {
    const candidate = url.pathname.endsWith('/index.html')
      ? url.pathname.slice(0, -'index.html'.length)
      : url.pathname.replace(/\/?$/, '/');
    if (!MEDIA_ARCHIVE_ROUTES.has(candidate)) return serveNotFound(request, url, env);
    if (url.pathname !== candidate) {
      url.pathname = candidate;
      return Response.redirect(url.toString(), 301);
    }
    return untransformedDocument(request, await next());
  }
  const redirectPath = retiredRedirectPath(url.pathname);
  if (redirectPath) {
    url.pathname = redirectPath;
    return Response.redirect(url.toString(), 301);
  }
  /* One server-rendered page per work: /design/book/7. Language-prefixed and
     trailing-slash variants fold into the single English canonical URL. */
  const work = parseWorkPath(url.pathname);
  if (work) {
    if (work.redirect) {
      url.pathname = work.redirect;
      return Response.redirect(url.toString(), 301);
    }
    if (work.status === 404) return serveNotFound(request, url, env);
    return untransformedDocument(request, await serveWorkPage(request, url, env, work, {
      next,
      notFound: () => serveNotFound(request, url, env),
      unavailable: () => serveUnavailable(request),
      securityHeaders: documentSecurityHeaders
    }));
  }
  /* The standalone pages, each in seven languages as plain HTML with its own data:
     /answers, prices, process and the questions people ask (functions/_answers-page.js);
     /website-design, the websites he makes in Erbil (functions/_website-page.js);
     /links, all his profiles (functions/_links-page.js). */
  for (const [parse, serve] of [[parseAnswersPath, serveAnswersPage], [parseWebsitePath, serveWebsitePage], [parseLinksPath, serveLinksPage]]) {
    const page = parse(url.pathname);
    if (!page) continue;
    if (page.redirect) {
      url.pathname = page.redirect;
      return Response.redirect(url.toString(), 301);
    }
    const projects = serve === serveWebsitePage ? await loadBehanceCatalogue(env, url.origin).catch(() => null) : null;
    return untransformedDocument(request, serve(request, page.lang, { securityHeaders: documentSecurityHeaders, projects }));
  }
  const r = resolve(url.pathname);
  if (!r) {
    if (isPassthroughPath(url.pathname, request)) {
      /* a versioned file this release does not carry is served, never cached, and none is kept uncompressed (_asset-guard.js) */
      const guarded = await guardAssetVersion(url, next) || await guardCompression(url, request, next);
      return guarded || next();
    }
    return serveNotFound(request, url, env);
  }
  if (!env || !env.ASSETS) return next();

  let meta, img, imgType = 'image/jpeg';
  /* Rooms and Design tabs have two voices: `meta` is the share copy the covers
     are drawn from (og:/twitter:), `search` is what a result page and a browser
     tab read (<title>, meta description, the page's name in the identity graph). */
  let search = null;
  let imgSize = null;    // set when the share image is not the shell's 1200×630 cover
  let imgSizeUnknown = false;   // a journal cover: its own size, not recorded with the post
  let publishedPost = null;
  let postJsonLd = '';   // per-page schema: BlogPosting for blog posts, CreativeWork for Behance projects
  let articleOg = '';    // an article says so to whoever previews its link: when, by whom, about what
  if (r.key === 'blogpost') {
    // Share metadata reads the same published D1 row as the journal.
    const id = r.slug;
    const own = journalArticle(id);
    let post = null;
    let lookupFailed = false;
    try {
      post = own ? await loadArticle(env, url.origin, own, r.lang) : await getPublishedPost(env.DB, id);
      if (post !== null && (!post || typeof post !== 'object' || Array.isArray(post))) lookupFailed = true;
      if (lookupFailed) post = null;
    } catch (e) { lookupFailed = true; console.warn('blogpost lookup threw', id, String(e)); }
    /* A post id that does not exist, or is not published, is not a page.
       /blog/999999999999 was answering 200 with index,follow, which invites
       Google to index an unbounded number of empty URLs. Only a lookup that
       actually failed receives a temporary, noindex 503 — returning a generic
       200 would turn an outage into a soft 404 and teach crawlers bad state. */
    if (!post && !lookupFailed && isRetiredNote(id)) {
      url.pathname = (LANG_PREFIX[r.lang] || '') + '/blog';
      return Response.redirect(url.toString(), 301);
    }
    if (!post && !lookupFailed) return serveNotFound(request, url, env);
    if (!post && lookupFailed) return serveUnavailable(request);
    if (post) {
      publishedPost = post;
      const article = articleContent(post, r.lang, LOCALIZED_COPY[r.lang]);
      const blogD = (OG[r.lang] && OG[r.lang].blog && OG[r.lang].blog.d) || OG.en.blog.d;
      const headline = article.title.trim() || 'Journal';
      /* His name in the page's own script, as on every other page of that language. */
      meta = { t: headline + ' — ' + (AUTHOR_NAME[r.lang] || AUTHOR_NAME.en),
               d: article.subtitle.trim() || blogD };
      /* The note's own picture, for its data; a link shows the poster with its title, where one is drawn. */
      const picture = article.cover || SITE + '/assets/covers/' + r.lang + '-blog.jpg?v=10';
      const poster = own ? shareCoverOf(id, r.lang) + '?v=3' : noteCover(id, r.lang, article.title.trim());
      img = poster ? SITE + poster : picture;
      imgSizeUnknown = Boolean(article.cover) && !poster;
      imgType = /\.png(\?|$)/i.test(img) ? 'image/png' : /\.webp(\?|$)/i.test(img) ? 'image/webp' : 'image/jpeg';
      // Machine-readable BlogPosting so AI engines + Google attribute every post
      // to Barakat — author named in the page's own language, linked to #person.
      const dates = cmsContentDates(post);
      const biography = SITE + (LANG_PREFIX[r.lang] || '') + '/bio';
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        '@id': r.canon + '#article',
        headline: headline,
        description: meta.d,
        image: own ? [SITE + coverOf(id, '.jpg'), SITE + coverOf(id)] : picture,
        ...dates,
        inLanguage: BCP47[r.lang] || 'en',
        url: r.canon,
        mainEntityOfPage: { '@type': 'WebPage', '@id': r.canon + '#webpage' },
        /* The author's own page is the biography, where the by-line leads as well. */
        author: { '@type': 'Person', '@id': SITE + '/#person', name: AUTHOR_NAME[r.lang] || AUTHOR_NAME.en, url: biography },
        publisher: { '@id': SITE + '/#person' },
        isPartOf: [{ '@id': SITE + '/#website' }, journalNode(r.lang, LOCALIZED_COPY[r.lang]?.['nav.blog'])],
        ...(own ? {
          articleSection: article.tag,
          wordCount: post.words.words,
          timeRequired: 'PT' + post.words.minutes + 'M',
          citation: post.words.sources
        } : {})
      };
      /* The questions stand under the article as well, so they are its own page's questions. */
      const questions = own && post.words.faq.length ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        '@id': r.canon + '#questions',
        inLanguage: BCP47[r.lang] || 'en',
        isPartOf: { '@id': r.canon + '#webpage' },
        mainEntity: post.words.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
      } : null;
      articleOg = [['published_time', dates.datePublished], ['modified_time', dates.dateModified], ['author', biography], ['section', article.tag]]
        .filter(([, value]) => value).map(([name, value]) => '<meta property="article:' + name + '" content="' + xmlEsc(value) + '" />').join('');
      /* The page is about its subject, and its picture is the cover: not him and his portrait. */
      meta.cover = own ? SITE + coverOf(id, '.jpg') : picture;
      postJsonLd = [ld, questions].filter(Boolean).map((node) => '<script type="application/ld+json">' + JSON.stringify(node).replace(/</g, '\\u003c') + '</script>').join('');
    } else {
      meta = (OG[r.lang] && OG[r.lang].blog) || OG.en.blog;
      img  = SITE + '/assets/covers/' + r.lang + '-blog.jpg?v=10';
    }
  } else if (r.key === 'behanceproject') {
    /* Project pages read the same published catalogue as the Behance room.
       As with blog posts, an id the catalogue does not hold is a real 404 and
       only a read that failed is a temporary 503. Every other spelling of a
       known project — the bare id, Behance's capitals, an old slug — 301s to
       its one canonical URL, keeping the language prefix and the query. */
    let catalogue = null;
    try { catalogue = await loadBehanceCatalogue(env, url.origin); }
    catch (e) { console.warn('behance catalogue unavailable', String(e)); }
    if (!catalogue) return serveUnavailable(request);
    const project = catalogue.byId.get(r.id);
    if (!project) return serveNotFound(request, url, env);
    const canonicalPath = (LANG_PREFIX[r.lang] || '') + '/behance/' + project.segment;
    if (url.pathname !== canonicalPath) {
      url.pathname = canonicalPath;
      return Response.redirect(url.toString(), 301);
    }
    r.segment = project.segment;
    r.canon = SITE + canonicalPath;
    const author = AUTHOR_NAME[r.lang] || AUTHOR_NAME.en;
    /* Two project titles already open with the owner's name. */
    const named = /Barakat Qurtas/i.test(project.title) || project.title.includes(author);
    /* A project named like a Design tab ("Social Media") says where it is, so no two project
       pages share one title; its description says what it is, in the page's language. */
    const baseTitle = named ? project.title : project.title + ' — ' + author;
    const sameAsRoom = Object.values(OG[r.lang] || OG.en).some((entry) => entry && entry.t === baseTitle);
    meta = { t: sameAsRoom ? project.title + ' · Behance — ' + author : baseTitle,
             d: projectDescription(project, r.lang) };
    const poster = projectCover(project);
    if (poster) img = SITE + poster;
    else if (project.cover) {
      img = SITE + project.cover.src;
      imgType = project.cover.type;
      imgSize = { w: project.cover.w, h: project.cover.h };
    } else {
      img = SITE + '/assets/covers/' + r.lang + '-behance.jpg?v=10';
    }
    const images = [...new Set([project.cover && project.cover.src, ...project.images].filter(Boolean))]
      .map((src) => SITE + src);
    // The work itself, credited to Barakat (#person) in the page's language
    // and tied to the Behance original.
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      '@id': r.canon + '#work',
      name: project.title,
      description: meta.d,
      ...(images.length ? { image: images } : {}),
      ...(project.date ? { datePublished: project.date } : {}),
      ...(project.tags.length ? { keywords: project.tags } : {}),
      url: r.canon,
      ...(project.url ? { sameAs: project.url } : {}),
      mainEntityOfPage: { '@type': 'ItemPage', '@id': r.canon + '#webpage' },
      author: { '@type': 'Person', '@id': SITE + '/#person', name: author, url: SITE + '/' },
      isPartOf: { '@id': SITE + '/#website' }
    };
    postJsonLd = '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>';
  } else {
    meta = (OG[r.lang] && OG[r.lang][r.key]) || OG.en[r.key] || OG.en.home;
    img  = SITE + '/assets/covers/' + r.lang + '-' + r.key + '.jpg?v=10';
    search = (SEARCH_COPY[r.lang] && SEARCH_COPY[r.lang][r.key]) || SEARCH_COPY.en[r.key] || null;
  }
  const page = search || meta;

  // A unique CSP nonce is meaningful only when the HTML response itself is not
  // reused. Fingerprinted assets retain their own long immutable cache.
  const FRESH = 'no-store, max-age=0';
  /* Per-request nonce -> a strong, XSS-effective Content-Security-Policy with NO
     'unsafe-inline' and NO 'unsafe-eval'. Every <script> in the shell gets this
     nonce below; 'strict-dynamic' then trusts scripts loaded by those nonce'd
     bootstraps. Inline styles were moved to CSS/data-css helpers, so style-src
     can stay strict too. */
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const CSP = [
    "default-src 'self'", "base-uri 'self'", "object-src 'none'",
    "frame-ancestors 'self'", "form-action 'self'", "upgrade-insecure-requests",
    "script-src 'nonce-" + nonce + "' 'strict-dynamic' 'self'",
    "style-src 'nonce-" + nonce + "' 'self'",
    "font-src 'self' data:",
    /* GitHub only as the owner's own repository: the gallery's fallback
       images and the Studio's work previews. No script fetches GitHub, so it
       is not a connect-src origin an injected script could post to. */
    "img-src 'self' data: blob: https://raw.githubusercontent.com/Bqurtas/BqurtasPortfolio/",
    "media-src 'self' blob: https://raw.githubusercontent.com/Bqurtas/BqurtasPortfolio/",
    "connect-src 'self' https://gateway.umami.is/api/send",
    "frame-src 'self'",
    "worker-src 'self' blob:"
  ].join('; ');
  const withFresh = (res) => {
    const headers = new Headers(res.headers);
    /* These values describe the untouched static shell. The route, language,
       nonce and metadata change its representation on every request. */
    for (const name of ['ETag', 'Last-Modified', 'Content-Length', 'Content-MD5', 'Age', 'CF-Cache-Status']) headers.delete(name);
    for (const [name, value] of Object.entries(documentSecurityHeaders())) headers.set(name, value);
    headers.set('Cache-Control', FRESH);
    headers.set('CDN-Cache-Control', 'no-store');   // Cloudflare edge: don't cache the HTML shell
    /* Cloudflare reads its own vendor directive ahead of CDN-Cache-Control and
       ahead of Cache-Control, so this is the strongest thing an origin can say.
       Measured before adding it: three requests to / returned the same CSP
       nonce with cf-cache-status HIT and Age climbing past 9400 — the shell was
       two and a half hours old and still advertising main?v=531 while the build
       had moved to 533. Every deploy was invisible. */
    headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
    headers.set('Pragma', 'no-cache');
    headers.set('Content-Security-Policy', CSP);
    // env.ASSETS.fetch returns the shell with Pages' default wildcard CORS; the
    // _headers override only applies to directly-served files, not this internal
    // fetch — so pin it here too. The HTML shell is same-origin only; no wildcard.
    headers.set('Access-Control-Allow-Origin', 'https://bqurtas.com');
    headers.set('Content-Language', BCP47[r.lang] || r.lang);
    /* Pages copies the shell's preloads into a Link header (and Early Hints)
       exactly as written: relative. The document resolves them through
       <base href="/">, a header does not, so under /ku/bio or /design/logo
       every one of them asked for a file that does not exist. */
    const link = headers.get('Link');
    if (link) headers.set('Link', link.replace(/<(?![a-z][a-z0-9+.-]*:|\/)/gi, '</'));
    if (ARABIC_FACE && ARABIC_SCRIPT.has(r.lang)) headers.append('Link', '<' + ARABIC_FACE + '>; rel=preload; as=font; type="font/woff2"; crossorigin');
    return new Response(request.method === 'HEAD' ? null : res.body, { status: res.status, statusText: res.statusText, headers });
  };
  const addNonce = { element(el) { el.setAttribute('nonce', nonce); } };

  try {
    /* Every page holds the Behance room's number and links to a project; the journal lists its notes. */
    const [shell, behance, notes] = await Promise.all([
      env.ASSETS.fetch(new URL('/index.html', url.origin)),
      loadBehanceCatalogue(env, url.origin).catch((e) => { console.warn('behance catalogue unavailable', String(e)); return null; }),
      r.key === 'blog' ? studioNotes(env, r.lang) : []
    ]);
    if (!shell.ok) return serveUnavailable(request);
    const rewriter = new HTMLRewriter()
      .on('script',                           addNonce)
      .on('style',                            addNonce)
      // A script preload is a script fetch: under 'strict-dynamic' it needs the nonce too.
      .on('link[rel="preload"][as="script"]', addNonce)
      .on('link[rel="modulepreload"]',        addNonce)
      .on('html',                             setLangAttr(r.lang))
      .on('title',                            setText(page.t))
      .on('meta[name="description"]',         setContent(page.d))
      .on('meta[property="og:title"]',        setContent(meta.t))
      .on('meta[property="og:description"]',  setContent(meta.d))
      .on('meta[property="og:image"]',        setContent(img))
      .on('meta[property="og:image:type"]',   setContent(imgType))
      .on('meta[property="og:image:alt"]',    setContent(meta.t))
      .on('meta[property="og:url"]',          setContent(r.canon))
      .on('meta[property="og:locale"]',       setContent(LOCALE[r.lang] || 'en_US'))
      .on('meta[property="og:locale:alternate"]', { element(el) {
        if (el.getAttribute('content') === LOCALE[r.lang]) el.setAttribute('content', LOCALE.en);
      } })
      .on('meta[name="twitter:title"]',       setContent(meta.t))
      .on('meta[name="twitter:description"]', setContent(meta.d))
      .on('meta[name="twitter:image"]',       setContent(img))
      .on('link[rel="canonical"]',            setHref(r.canon))
      .on('link[data-alt-lang="en"]',          setHref(localizedUrl('en', r)))
      .on('link[data-alt-lang="ku"]',          setHref(localizedUrl('ku', r)))
      .on('link[data-alt-lang="kmr"]',         setHref(localizedUrl('kmr', r)))
      .on('link[data-alt-lang="ar"]',          setHref(localizedUrl('ar', r)))
      .on('link[data-alt-lang="fr"]',          setHref(localizedUrl('fr', r)))
      .on('link[data-alt-lang="tr"]',          setHref(localizedUrl('tr', r)))
      .on('link[data-alt-lang="sv"]',          setHref(localizedUrl('sv', r)))
      .on('link[data-alt-lang="x-default"]',   setHref(localizedUrl('en', r)))
      .on('head', { element(el) {
        if (postJsonLd) el.append(postJsonLd.replaceAll('<script ', '<script nonce="' + nonce + '" '), { html: true });
      } });
    if (articleOg) rewriter.on('meta[property="og:type"]', { element(el) {
      el.setAttribute('content', 'article');
      el.after(articleOg, { html: true });
    } });
    if (ARABIC_FACE && ARABIC_SCRIPT.has(r.lang)) {
      rewriter.on('link[rel="preload"][as="font"][href*="noto-kufi-latin"]', { element(el) {
        el.after('<link rel="preload" href="' + ARABIC_FACE + '" as="font" type="font/woff2" crossorigin>', { html: true });
      } });
    }
    // The shell declares its own 1200×630 cover; a project cover has its own size.
    if (imgSize) {
      rewriter
        .on('meta[property="og:image:width"]',  setContent(String(imgSize.w)))
        .on('meta[property="og:image:height"]', setContent(String(imgSize.h)));
    } else if (imgSizeUnknown) {
      // Better no size than the shell's 1200×630 on a cover of another shape.
      const drop = { element(el) { el.remove(); } };
      rewriter.on('meta[property="og:image:width"]', drop).on('meta[property="og:image:height"]', drop);
    }
    /* Each room's hero title is a real h1 in the markup now, so the ARIA
       heading role this used to stamp on the active one is no longer needed. */
    const activeRoom = r.key === 'blogpost' ? 'blog' : r.key === 'behanceproject' ? 'behance' : r.key;

    /* Serve each route with ITS room already open.
       The shell ships with Design visible and every other room carrying
       is-hidden, and the router only swaps them once JavaScript has run. A
       crawler fetching /bio therefore received the biography inside a hidden
       element and the Design room as the page's visible content — which is why
       the inner routes were not being indexed on their own terms while the
       Behance profile was. The meta was already rewritten per route here; the
       body was not. Now it is, so the HTML a crawler is handed shows the
       content that route is about. The bootstrap script sets the same room from
       the path, so nothing changes for a visitor.
       Home ('/') is the room #design; /design and /design/<tab> are the Design
       Room, #portfolio (its gallery and archive live there). */
    const openRoom = ROOMS.includes(activeRoom) ? activeRoom
      : (r.key === 'design' || TABS.includes(r.key)) ? 'portfolio' : 'design';
    const ALL_ROOMS = ['design', 'portfolio'].concat(ROOMS);
    for (const room of ALL_ROOMS) {
      rewriter.on('#' + room + '.room', room === openRoom
        ? { element(el) {
              const cls = (el.getAttribute('class') || '')
                .split(/\s+/).filter((c) => c && c !== 'is-hidden').join(' ');
              el.setAttribute('class', cls);
            } }
        : { element(el) {
              const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
              if (!cls.includes('is-hidden')) cls.push('is-hidden');
              el.setAttribute('class', cls.join(' '));
            } });
    }
    /* One h1, and it names the page's subject. The shell holds every room and each of them has a title
       of its own, so all pages went out with the same six h1, none of them the tab's or the project's.
       Classes carry the look and the scripts, so only the level changes; showRoom (main.js) gives the
       title of an opened room its level again, and the home's title keeps its own here. */
    const titled = TABS.includes(r.key) || r.key === 'behanceproject' || r.key === 'blogpost' ? '' : openRoom;
    for (const room of ALL_ROOMS) if (room !== titled) rewriter.on('#' + room + ' h1', { element(el) {
      el.tagName = 'h2';
      if (room === 'design') el.setAttribute('aria-level', '1');
    } });
    rewriter.on('html', { element(el) {
      el.setAttribute('data-room', openRoom);
      el.setAttribute('data-initial-route', r.key === 'home' ? 'home' : openRoom);
      el.setAttribute('data-rendered-lang', r.lang);
    } });
    /* /design/<tab> arrives with its own tab open and its own header, so the
       eleven tab URLs of a language no longer share one body until JavaScript
       runs. The header is the copy main.js writes for the same tab. */
    if (openRoom === 'portfolio') {
      const activeTab = TABS.includes(r.key) ? r.key : 'all';
      rewriter.on('button.tab[data-filter]', { element(el) {
        const on = el.getAttribute('data-filter') === activeTab;
        const cls = (el.getAttribute('class') || '').split(/\s+/).filter((c) => c && c !== 'is-active');
        if (on) cls.push('is-active');
        el.setAttribute('class', cls.join(' '));
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      } });
      const tabMeta = (LOCALIZED_TAB_META[r.lang] || LOCALIZED_TAB_META.en)[activeTab];
      if (tabMeta) {
        rewriter.on('#tabHeaderTitle', { element(el) {
          if (!titled) el.tagName = 'h1';
          el.setInnerContent(tabMeta.title);
        } });
        rewriter.on('#tabHeaderDesc', setText(tabMeta.desc));
        rewriter.on('#tabHeaderNote', setText(tabMeta.note));
      }
      /* Its works too (functions/_tab-works.js). Without the catalogue the page is served as before. */
      try {
        const works = await tabWorksList(env, url.origin, activeTab, r.lang);
        if (works) rewriter.on('#grid', { element(el) { el.append(works, { html: true }); } });
      } catch (e) { console.warn('tab works unavailable', String(e)); }
    }
    if (r.key === 'blog') rewriter.on('#blogList', { element(el) { el.append(journalLinks(r.lang, notes), { html: true }); } });
    if (behance) {
      rewriter.on('#behanceCount', setText(countIn(behance.projects.length, r.lang)));
      /* The address of a project follows its title on Behance; the browser keeps its language (syncRouteHrefs). */
      rewriter.on('a[href^="/behance/"]', { element(el) {
        const path = projectPath(el.getAttribute('href'), behance);
        el.setAttribute('data-lang-href', path);
        el.setAttribute('href', LANG_PREFIX[r.lang] + path);
      } });
      if (openRoom === 'behance') {
        const project = behance.byId.get(r.id) || null;
        rewriter.on('#behanceGrid', { element(el) { el.append(projectLinks(behance.projects, r.lang, project), { html: true }); } });
        if (project) rewriter.on('#bhvInfoTitle', { element(el) {
          el.tagName = 'h1';
          el.setInnerContent(project.title);
        } });
      }
    }
    /* A language's pages link to that language's pages. The browser already
       rewrites these links after it starts (main.js syncRouteHrefs); a crawler
       reading /ku saw only English URLs. Work pages and the archive are
       English-only and keep their paths. */
    if (r.lang !== 'en') {
      const langPrefix = '/' + r.lang;
      rewriter.on('a[data-route]', { element(el) {
        const href = el.getAttribute('href') || '';
        if (!/^\/(?!\/)/.test(href)) return;
        const target = resolve(href.split(/[?#]/)[0]);
        if (target && target.lang === 'en') el.setAttribute('href', href === '/' ? langPrefix : langPrefix + href);
      } });
      rewriter.on('a[data-lang-href]', { element(el) {
        el.setAttribute('href', langPrefix + el.getAttribute('data-lang-href'));
      } });
    }
    // The copyright year follows the calendar, not the last build: the year in Hewlêr (_new-year.js).
    rewriter.on('[data-year]', setText(String(siteYear())));
    /* In the week around the New Year the page carries the script that turns that year at the
       second of midnight and greets the visitor; for the rest of the year it carries nothing. */
    const newYear = newYearScript(nonce);
    if (newYear) rewriter.on('body', { element(el) { el.append(newYear, { html: true }); } });
    /* Authoring notes stay in the repository. Cloudflare's email_off markers
       are instructions to the edge and must survive. */
    if (typeof rewriter.onDocument === 'function') {
      rewriter.onDocument({ comments(comment) { if (!/email_off/.test(comment.text)) comment.remove(); } });
    }
    const homeKeywords = r.key === 'home' ? (HOME_KEYWORDS[r.lang] || HOME_KEYWORDS.en) : null;
    if (homeKeywords) rewriter.on('meta[name="keywords"]', setContent(homeKeywords));
    // Use the same authored strings as the browser on every locale/room. The
    // former local-SEO selectors no longer existed after the homepage redesign,
    // leaving all translated URLs with an English body until JavaScript ran.
    const copy = LOCALIZED_COPY[r.lang] || LOCALIZED_COPY.en;
    rewriter.on('[data-i18n]', { element(el) {
      const value = copy[el.getAttribute('data-i18n')];
      if (value !== undefined) el.setInnerContent(value, { html: true });
    } });
    for (const [source, target] of [['data-i18n-ph', 'placeholder'], ['data-i18n-aria', 'aria-label']]) {
      rewriter.on('[' + source + ']', { element(el) {
        const value = copy[el.getAttribute(source)];
        if (value !== undefined) el.setAttribute(target, value);
      } });
    }
    rewriter.on('[data-i18n-opt]', { element(el) {
      const value = copy[el.getAttribute('data-i18n-opt')];
      if (value !== undefined) el.setInnerContent(value);
    } });
    rewritePageSchema(rewriter, r, page, LOCALIZED_COPY[r.lang] || LOCALIZED_COPY.en, { picture: img, notes });
    if (publishedPost) rewriteArticleContent(rewriter, publishedPost, r.lang, { nonce, dictionary: copy, html: publishedPost.words?.html });
    await rewritePublicPortrait(rewriter, env.DB);
    const out = rewriter.transform(shell);
    return withFresh(out);
  } catch (e) {
    try {
      const shell = await env.ASSETS.fetch(new URL('/index.html', url.origin));
      if (!shell.ok) return serveUnavailable(request);
      return withFresh(new HTMLRewriter()
        .on('script', addNonce)
        .on('style', addNonce)
        .on('link[rel="preload"][as="script"]', addNonce)
        .on('link[rel="modulepreload"]', addNonce)
        .transform(shell));
    } catch (_) { return next(); }
  }
}
