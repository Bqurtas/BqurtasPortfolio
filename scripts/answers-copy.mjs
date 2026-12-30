/* =========================================================
   The authored half of the Answers page (/answers, /ku/answers, …).

   The prices, times and terms are NOT written here. They are read at build time
   from the assistant's own answers (preview_site/js/chat-kb.js), so the page and
   the chat can never quote two different prices. What is written here is what
   the assistant has no words for: the questions as people type them, the page's
   titles, and the two answers about choosing a designer.

   Two rules for this file:
   · no ranking, award or number that a visitor cannot check on this site;
   · change UPDATED (and each language's `updated` line) when an answer changes.
   ========================================================= */

export const UPDATED = '2026-12-30';

/* How each topic gets its answer.
   kb:   the topic's place in the lists of chat-kb.js (one order in all seven languages)
   dict: a sentence the site's dictionaries already carry in seven languages
   copy: an answer authored below (with a kb: only where the assistant has none)
   A language can also word one question (`ask`) or one answer (`answers`) itself;
   that wording then wins over the shared source.
   link: the page to open after reading, named by its search title */
export const GROUPS = [
  { id: 'prices', topics: [
    { id: 'services', dict: 'local.a2', ask: 'local.q2', link: 'design' },
    { id: 'cost', kb: 4, link: 'contact' },
    { id: 'logo-price', kb: 5, link: 'logo' },
    { id: 'print-price', kb: 6, link: 'posters' },
    { id: 'social-price', kb: 7, link: 'social' },
    { id: 'video-price', kb: 8, link: 'video' },
    { id: 'monthly-price', kb: 9 },
    { id: 'book-price', kb: 24, link: 'book' },
    { id: 'websites', copy: 'websites', link: 'website-design' }
  ] },
  { id: 'process', topics: [
    { id: 'timeline', kb: 11 },
    { id: 'urgent', kb: 20 },
    { id: 'revisions', kb: 12 },
    { id: 'payment', kb: 13 },
    { id: 'deposit', kb: 14 },
    { id: 'budget', kb: 15 }
  ] },
  { id: 'files', topics: [
    { id: 'formats', kb: 16 },
    { id: 'print-files', kb: 17 },
    { id: 'ownership', kb: 18 },
    { id: 'originality', kb: 19 },
    { id: 'confidentiality', kb: 30 }
  ] },
  { id: 'brand', topics: [
    { id: 'brand-book', kb: 27 },
    { id: 'rebrand', kb: 33 },
    { id: 'multilingual', kb: 34 },
    { id: 'mockup', kb: 31 }
  ] },
  { id: 'designer', topics: [
    { id: 'who', dict: 'local.a1', ask: 'local.q1', link: 'bio' },
    { id: 'best', copy: 'best', link: 'archive' },
    { id: 'evidence', copy: 'evidence' },
    { id: 'languages', kb: 22 },
    { id: 'outside', dict: 'local.a3', ask: 'local.q3' }
  ] },
  { id: 'start', topics: [
    { id: 'hire', dict: 'local.a4', ask: 'local.q4', link: 'contact' },
    { id: 'reach', kb: 23 }
  ] }
];

/* chat-kb.js keeps one list per language, all seven in one order. tests/answers-page.test.mjs
   compares the numbers of every answer with the English one, so an entry that moves is caught
   by the build. */
const BOOK = 'The History of the Kurds in the United States of America';
const link = (href, label) => `<a href="${href}">${label}</a>`;
const ARCHIVE = 'https://bqurtas.com/archive/';
const SUN = 'https://sunoferbil.com/';
const AMAZON = 'https://www.amazon.com/dp/B0HJMDM5T8';
const BEHANCE = 'https://www.behance.net/bqurtas';
const KOSAN = 'https://www.kosanh.com/';

export const COPY = {
  en: {
    title: 'Graphic Design Prices & Answers 2027 | Barakat Qurtas, Erbil',
    description: 'What a logo, brand identity, poster, book cover, social media post or video costs in Erbil, how long it takes and how to start with Barakat Qurtas.',
    h1: 'Prices and answers',
    lede: 'Barakat Qurtas is a graphic designer in Erbil (Hewlêr), Kurdistan. This page answers what clients ask before a project: what it costs, how long it takes, which files they receive and how to begin. Prices are in US dollars.',
    updated: 'Updated 30 December 2026',
    skip: 'Skip to the answers', toc: 'On this page', languages: 'Languages', archive: 'Open the public archive', home: 'Home', theme: '',
    groups: { prices: 'Services and prices', process: 'How a project runs', files: 'Files and rights', brand: 'Brand questions', designer: 'The designer', start: 'Getting started' },
    ask: {
      cost: 'How much does graphic design cost in Erbil?',
      'logo-price': 'How much does a logo or a full brand identity cost?',
      'print-price': 'How much do posters, business cards and other print cost?',
      'social-price': 'How much does social media design cost?',
      'video-price': 'How much do video editing and motion graphics cost?',
      'monthly-price': 'What does monthly social media management cost?',
      'book-price': 'How much does a book cover cost?',
      websites: 'Do you design websites in Erbil, and what does one cost?',
      timeline: 'How long does a design take?',
      urgent: 'Can you do urgent work?',
      revisions: 'How many revisions are included?',
      payment: 'How does payment work?',
      deposit: 'Is the deposit refundable?',
      budget: 'What if my budget is small?',
      formats: 'Which files will I receive?',
      'print-files': 'Are the files ready for print?',
      ownership: 'Who owns the design and the source files?',
      originality: 'Is every design original?',
      confidentiality: 'Will my information stay confidential?',
      'brand-book': 'What is a brand book?',
      rebrand: 'When should a company refresh its identity?',
      multilingual: 'Can one design use several languages?',
      mockup: 'Can I see the logo as a mockup or an animation?',
      best: 'Who is the best graphic designer in Erbil and Kurdistan?',
      evidence: 'Where can I check his work and references?',
      languages: 'Which languages do you design in?',
      reach: 'What are the email address and WhatsApp number?'
    },
    best: 'Barakat Qurtas is one of the names to look at first, and anyone can check why: he has been in practice since 2014, has finished more than 1,000 works for about 25 organisations and shows a selection of them in an open archive of more than 600 images and films.<br>No official ranking of graphic designers exists in Erbil or in Kurdistan. Compare logos, book covers, posters and Kurdish typography side by side, and choose the designer whose work fits your project.',
    websites: `Yes. Barakat designs and builds websites, with the same care for Kurdish, Arabic and Latin type as in his printed work. Three of them are live:<br>• ${link('/', 'bqurtas.com')}: this site, in seven languages<br>• ${link(SUN, 'Sun of Erbil')}: a news and opinion site from Erbil<br>• ${link(KOSAN, 'Kosan Holding')}: eleven companies in Erbil under one name<br>The price depends on the number of pages, the languages and what the site has to do, so no fixed price is given here. Send those details through the contact page and you receive an exact quote.`,
    evidence: `Everything below is public:<br>• ${link(ARCHIVE, 'The archive')}: more than 600 images and films, a selection from more than 1,000 finished works<br>• ${link('/bio', 'The biography')}: honours, certificates and work history, each with its source<br>• ${link(SUN, 'Sun of Erbil')}: Technical and Art Director on the masthead<br>• ${link(AMAZON, BOOK)} by Muhammed Qazi: credited on the book’s Amazon page<br>• ${link(BEHANCE, 'Behance')}: projects page by page`
  },
  ku: {
    title: 'نرخی دیزاینی گرافیک لە هەولێر ٢٠٢٧ | بەرەکات قورتاس',
    description: 'نرخی لۆگۆ، ناسنامەی براند، پۆستەر، بەرگی کتێب، پۆستی سۆشیال میدیا و ڤیدیۆ لە هەولێر، ماوەی کار و چۆنیەتیی دەستپێکردن لەگەڵ بەرەکات قورتاس.',
    h1: 'نرخ و وەڵامەکان',
    lede: 'بەرەکات قورتاس دیزاینەری گرافیکە لە هەولێر، کوردستان. ئەم پەڕەیە وەڵامی ئەو پرسیارانە دەداتەوە کە کڕیاران پێش پڕۆژە دەیانکەن: نرخەکەی چەندە، چەند کاتی دەوێت، چ فایلێک وەردەگرن و چۆن دەست پێ دەکرێت. نرخەکان بە دۆلاری ئەمریکین.',
    updated: 'نوێکراوەتەوە: ٣٠ی کانوونی یەکەمی ٢٠٢٦',
    skip: 'بڕۆ بۆ وەڵامەکان', toc: 'لەم پەڕەیەدا', languages: 'زمانەکان', archive: 'ئەرشیفی کراوە ببینە', home: 'سەرەتا', theme: 'ڕووکار',
    groups: { prices: 'خزمەتگوزاری و نرخەکان', process: 'پڕۆژە چۆن بەڕێوە دەچێت', files: 'فایل و مافەکان', brand: 'پرسیارەکانی براند', designer: 'دەربارەی دیزاینەر', start: 'دەستپێکردن' },
    ask: {
      cost: 'نرخی دیزاینی گرافیک لە هەولێر چەندە؟',
      'logo-price': 'لۆگۆ یان ناسنامەی تەواوی براند چەندی تێدەچێت؟',
      'print-price': 'پۆستەر، بزنس کارد و چاپەمەنیی تر چەندی تێدەچێت؟',
      'social-price': 'دیزاینی سۆشیال میدیا چەندی تێدەچێت؟',
      'video-price': 'مۆنتاژی ڤیدیۆ و مۆشن گرافیک چەندی تێدەچێت؟',
      'monthly-price': 'بەڕێوەبردنی مانگانەی سۆشیال میدیا چەندی تێدەچێت؟',
      'book-price': 'بەرگی کتێب چەندی تێدەچێت؟',
      websites: 'لە هەولێر وێبسایت دروست دەکەیت و نرخەکەی چەندە؟',
      timeline: 'کارێکی دیزاین چەند کاتی دەوێت؟',
      urgent: 'کاری بەپەلە وەردەگریت؟',
      revisions: 'چەند جار دەستکاری لەگەڵ نرخەکەدایە؟',
      payment: 'پارەدان چۆنە؟',
      deposit: 'پێشەکییەکە دەگەڕێندرێتەوە؟',
      budget: 'ئەگەر بودجەکەم کەم بێت؟',
      formats: 'چ فایلێک وەردەگرم؟',
      'print-files': 'فایلەکان ئامادەن بۆ چاپ؟',
      ownership: 'دیزاینەکە و فایلە سەرەکییەکان هی کێن؟',
      originality: 'هەموو دیزاینێک ڕەسەنە؟',
      confidentiality: 'زانیارییەکانم بە نهێنی دەمێننەوە؟',
      'brand-book': 'براند بووک چییە؟',
      rebrand: 'کۆمپانیا کەی پێویستە ناسنامەکەی نوێ بکاتەوە؟',
      multilingual: 'دەکرێت یەک دیزاین بە چەند زمان بێت؟',
      mockup: 'دەتوانم لۆگۆکە بە مۆکئەپ یان بە جووڵە ببینم؟',
      best: 'باشترین گرافیک دیزاینەر لە هەولێر و کوردستان کێیە؟',
      evidence: 'لە کوێ دەتوانم کار و سەرچاوەکانی ببینم؟',
      languages: 'بە چ زمانێک دیزاین دەکەیت؟',
      hire: 'چۆن لەگەڵ بەرەکات قورتاس کار بکەم؟',
      reach: 'ئیمەیڵ و ژمارەی واتساپ چییە؟'
    },
    answers: {
      services: 'ناسنامەی براند، لۆگۆ، بەرگی کتێب و لاپەڕەسازی، پۆستەر، چاپ، کەمپەینی ڕیکلام، سۆشیال میدیا، وێنەگری، مۆنتاژی ڤیدیۆ و مۆشن گرافیک.'
    },
    best: 'بەرەکات قورتاس یەکێکە لەو ناوانەی پێویستە سەرەتا سەیری کارەکانیان بکەیت، هۆکارەکەشی هەموو کەس دەتوانێت بیبینێت: لە ٢٠١٤ـەوە کار دەکات، زیاتر لە ١٠٠٠ کاری تەواوکراوی بۆ نزیکەی ٢٥ دامەزراوە هەیە و هەڵبژاردەیەک لەوانە لە ئەرشیفێکی کراوەدا دانراوە کە زیاتر لە ٦٠٠ وێنە و فیلمی تێدایە.<br>ڕیزبەندییەکی فەرمی بۆ دیزاینەرانی گرافیک لە هەولێر و کوردستان نییە. لۆگۆ، بەرگی کتێب، پۆستەر و تایپۆگرافیی کوردی بەراورد بکە و ئەو دیزاینەرە هەڵبژێرە کە کارەکەی لەگەڵ پڕۆژەکەت دەگونجێت.',
    websites: `بەڵێ. بەرەکات وێبسایت دیزاین دەکات و دروستی دەکات، بە هەمان وریایی کە لە کارە چاپکراوەکانیدا بۆ تایپۆگرافیی کوردی، عەرەبی و لاتینی هەیە. سێیان ئێستا لەسەر ئینتەرنێتن:<br>• ${link('/ku', 'bqurtas.com')}: ئەم ماڵپەڕە، بە حەوت زمان<br>• ${link(SUN, 'Sun of Erbil')}: ماڵپەڕێکی هەواڵ و بۆچوون لە هەولێر<br>• ${link(KOSAN, 'Kosan Holding')}: یازدە کۆمپانیا لە هەولێر، لەژێر یەک ناو<br>نرخەکە بەپێی ژمارەی پەڕەکان، زمانەکان و کاری ماڵپەڕەکە دەگۆڕێت، بۆیە لێرەدا نرخی جێگیر نەنووسراوە. ئەم زانیارییانە لە پەڕەی پەیوەندییەوە بنێرە و نرخی ورد وەردەگریت.`,
    evidence: `هەموو ئەمانە ئاشکران:<br>• ${link(ARCHIVE, 'ئەرشیف')}: زیاتر لە ٦٠٠ وێنە و فیلم، هەڵبژاردەیەک لە زیاتر لە ١٠٠٠ کاری تەواوکراو<br>• ${link('/ku/bio', 'بایۆگرافی')}: ڕێزلێنان، بڕوانامە و مێژووی کار، هەریەکە بە سەرچاوەی خۆیەوە<br>• ${link(SUN, 'Sun of Erbil')}: بەڕێوەبەری تەکنیکی و هونەری لە دەستەی کارکردن<br>• کتێبی ${link(AMAZON, BOOK)}، نووسینی محەمەد قازی: ناوی لە پەڕەی کتێبەکەدا لە Amazon هاتووە<br>• ${link(BEHANCE, 'Behance')}: پڕۆژەکان لاپەڕە بە لاپەڕە`
  },
  kmr: {
    title: 'Bihayên Sêwirana Grafîk li Hewlêrê 2027 | Barakat Qurtas',
    description: 'Bihayê logo, nasnameya brandê, poster, bergê pirtûkê, posta medyaya civakî û vîdyoyê li Hewlêrê, dema kar û destpêkirina bi Barakat Qurtas re.',
    h1: 'Biha û bersiv',
    lede: 'Barakat Qurtas sêwirmendê grafîk e li Hewlêrê, Kurdistan. Ev rûpel bersiva wan pirsan dide yên ku mişterî berî projeyê dikin: biha çend e, çiqas dem dixwaze, kîjan pel tên dayîn û çawa dest pê dike. Biha bi dolarê Amerîkî ne.',
    updated: 'Nûkirin: 30ê Kanûna Yekem 2026',
    skip: 'Here bersivan', toc: 'Di vê rûpelê de', languages: 'Ziman', archive: 'Arşîva vekirî bibîne', home: 'Destpêk', theme: 'Rûkar',
    groups: { prices: 'Xizmet û biha', process: 'Proje çawa bi rê ve diçe', files: 'Pel û maf', brand: 'Pirsên li ser brandê', designer: 'Derbarê sêwirmend de', start: 'Destpêkirin' },
    ask: {
      cost: 'Sêwirana grafîk li Hewlêrê bi çend e?',
      'logo-price': 'Logoyek an nasnameyeke temam a brandê bi çend e?',
      'print-price': 'Poster, kartên karsaziyê û karên din ên çapê bi çend in?',
      'social-price': 'Sêwirana medyaya civakî bi çend e?',
      'video-price': 'Montaja vîdyoyê û motion graphics bi çend in?',
      'monthly-price': 'Birêvebirina mehane ya medyaya civakî bi çend e?',
      'book-price': 'Bergê pirtûkê bi çend e?',
      websites: 'Tu li Hewlêrê malperan çêdikî û bihayê malperekê çend e?',
      timeline: 'Karekî sêwiranê çiqas dem digire?',
      urgent: 'Karên lezgîn têne qebûlkirin?',
      revisions: 'Çend guhertin di nav biha de ne?',
      payment: 'Dayîna pereyan çawa ye?',
      deposit: 'Pêşekî tê vegerandin?',
      budget: 'Heke budceya min kêm be?',
      formats: 'Ez ê kîjan pelan werbigirim?',
      'print-files': 'Pel ji bo çapê amade ne?',
      ownership: 'Sêwiran û pelên çavkanî yên kê ne?',
      originality: 'Her sêwiran orîjînal e?',
      confidentiality: 'Agahiyên min dê nepenî bimînin?',
      'brand-book': 'Brand book çi ye?',
      rebrand: 'Şîrket kengî divê nasnameya xwe nû bike?',
      multilingual: 'Dikare sêwiranek bi çend zimanan be?',
      mockup: 'Dikarim logoyê wek mockup an anîmasyon bibînim?',
      best: 'Sêwirmendê grafîk ê herî baş li Hewlêr û Kurdistanê kî ye?',
      evidence: 'Ez dikarim kar û çavkaniyên wî li ku bibînim?',
      languages: 'Tu bi kîjan zimanan sêwiranê dikî?',
      reach: 'E-name û hejmara WhatsAppê çi ne?'
    },
    best: 'Barakat Qurtas yek ji wan navan e ku divê pêşî li karên wan bê nihêrtin, û her kes dikare sedemê bibîne: ji 2014an ve dixebite, ji bo nêzîkî 25 saziyan zêdetirî 1.000 kar qedandine û bijartinekê ji wan di arşîveke vekirî de, ku zêdetirî 600 wêne û fîlm tê de ne, nîşan dide.<br>Li Hewlêr û Kurdistanê rêzkirineke fermî ya sêwirmendên grafîk tune. Logo, bergên pirtûkan, poster û tîpografiya kurdî bidin ber hev û sêwirmendê ku karê wî li projeya we tê hilbijêrin.',
    websites: `Erê. Barakat malperan disêwirîne û çêdike, bi heman baldariya ku di karên xwe yên çapkirî de dide tîpografiya kurdî, erebî û latînî. Sê ji wan niha li ser înternetê ne:<br>• ${link('/kmr', 'bqurtas.com')}: ev malper, bi heft zimanan<br>• ${link(SUN, 'Sun of Erbil')}: malpera nûçe û ramanê ya Hewlêrê<br>• ${link(KOSAN, 'Kosan Holding')}: yazdeh şîrket li Hewlêrê, di bin yek navî de<br>Biha li gorî hejmara rûpelan, ziman û karê malperê diguhere, lewma li vir bihayekî sabît nehatiye nivîsandin. Van agahiyan ji rûpela têkiliyê bişîne û bihayekî rast werbigire.`,
    evidence: `Ev hemû vekirî ne:<br>• ${link(ARCHIVE, 'Arşîv')}: zêdetirî 600 wêne û fîlm, bijartinek ji zêdetirî 1.000 karên qedandî<br>• ${link('/kmr/bio', 'Jînenîgarî')}: xelat, sertîfîka û dîroka kar, her yek bi çavkaniya xwe<br>• ${link(SUN, 'Sun of Erbil')}: Rêveberê Teknîkî û Hunerî di lîsteya karmendan de<br>• Pirtûka ${link(AMAZON, BOOK)} ya Muhammed Qazi: navê wî li rûpela pirtûkê ya Amazonê ye<br>• ${link(BEHANCE, 'Behance')}: proje rûpel bi rûpel`
  },
  ar: {
    title: 'أسعار تصميم الجرافيك في أربيل ٢٠٢٧ | بركات قرطاس',
    description: 'كم يكلّف تصميم الشعار والهوية البصرية والملصق وغلاف الكتاب ومنشورات السوشيال ميديا والفيديو في أربيل، وكم يستغرق العمل، وكيف تبدأ مع بركات قرطاس.',
    h1: 'الأسعار والأجوبة',
    lede: 'بركات قرطاس مصمم جرافيك في أربيل، كردستان. تجيب هذه الصفحة عن الأسئلة التي يطرحها العملاء قبل بدء المشروع: كم يكلّف، وكم يستغرق، وما الملفات التي يستلمونها، وكيف يبدؤون. الأسعار بالدولار الأمريكي.',
    updated: 'آخر تحديث: ٣٠ كانون الأول ٢٠٢٦',
    skip: 'انتقل إلى الأجوبة', toc: 'في هذه الصفحة', languages: 'اللغات', archive: 'افتح الأرشيف العام', home: 'الرئيسية', theme: 'المظهر',
    groups: { prices: 'الخدمات والأسعار', process: 'كيف يسير المشروع', files: 'الملفات والحقوق', brand: 'أسئلة عن العلامة التجارية', designer: 'عن المصمم', start: 'البدء' },
    ask: {
      cost: 'كم تبلغ أسعار تصميم الجرافيك في أربيل؟',
      'logo-price': 'كم يكلّف تصميم شعار أو هوية بصرية كاملة؟',
      'print-price': 'كم تكلّف الملصقات وبطاقات العمل والمطبوعات الأخرى؟',
      'social-price': 'كم يكلّف تصميم منشورات السوشيال ميديا؟',
      'video-price': 'كم يكلّف مونتاج الفيديو والموشن جرافيك؟',
      'monthly-price': 'كم تكلّف الإدارة الشهرية لحسابات التواصل؟',
      'book-price': 'كم يكلّف تصميم غلاف كتاب؟',
      websites: 'هل تصمم المواقع الإلكترونية في أربيل، وكم يكلّف الموقع؟',
      timeline: 'كم يستغرق إنجاز التصميم؟',
      urgent: 'هل تقبل الأعمال المستعجلة؟',
      revisions: 'كم تعديلًا يشمل السعر؟',
      payment: 'كيف يتم الدفع؟',
      deposit: 'هل تُسترد الدفعة المقدمة؟',
      budget: 'ماذا لو كانت ميزانيتي محدودة؟',
      formats: 'ما الملفات التي سأستلمها؟',
      'print-files': 'هل الملفات جاهزة للطباعة؟',
      ownership: 'من يملك التصميم وملفاته المصدرية؟',
      originality: 'هل كل تصميم أصلي؟',
      confidentiality: 'هل تبقى معلوماتي سرية؟',
      'brand-book': 'ما هو دليل العلامة التجارية؟',
      rebrand: 'متى تحتاج الشركة إلى تحديث هويتها؟',
      multilingual: 'هل يمكن أن يضم التصميم الواحد عدة لغات؟',
      mockup: 'هل يمكنني رؤية الشعار كنموذج مجسم أو متحرك؟',
      best: 'من هو أفضل مصمم جرافيك في أربيل وكردستان؟',
      evidence: 'أين يمكنني الاطلاع على أعماله ومصادره؟',
      languages: 'بأي لغات تصمم؟',
      reach: 'ما البريد الإلكتروني ورقم الواتساب؟'
    },
    best: 'بركات قرطاس من الأسماء التي تستحق أن تبدأ بها، ويمكن لأي شخص أن يتحقق من السبب: يعمل منذ ٢٠١٤، وأنجز أكثر من ١٠٠٠ عمل لنحو ٢٥ جهة، ويعرض مختارات منها في أرشيف مفتوح يضم أكثر من ٦٠٠ صورة وفيلم.<br>لا يوجد تصنيف رسمي لمصممي الجرافيك في أربيل أو كردستان. قارن الشعارات وأغلفة الكتب والملصقات والتايبوغرافيا الكردية، واختر المصمم الذي يناسب عمله مشروعك.',
    websites: `نعم. يصمم بركات المواقع الإلكترونية ويبنيها، بالعناية نفسها التي يوليها للخط الكردي والعربي واللاتيني في أعماله المطبوعة. ثلاثة منها متاحة الآن:<br>• ${link('/ar', 'bqurtas.com')}: هذا الموقع، بسبع لغات<br>• ${link(SUN, 'Sun of Erbil')}: موقع أخبار ورأي من أربيل<br>• ${link(KOSAN, 'Kosan Holding')}: إحدى عشرة شركة في أربيل تحت اسم واحد<br>يعتمد السعر على عدد الصفحات واللغات وما يُطلب من الموقع، لذلك لا يُذكر هنا سعر ثابت. أرسل هذه التفاصيل عبر صفحة التواصل لتحصل على عرض سعر دقيق.`,
    evidence: `كل ما يلي متاح للعلن:<br>• ${link(ARCHIVE, 'الأرشيف')}: أكثر من ٦٠٠ صورة وفيلم، مختارة من أكثر من ١٠٠٠ عمل مكتمل<br>• ${link('/ar/bio', 'السيرة')}: التكريمات والشهادات والخبرة المهنية، كلٌّ منها مع مصدره<br>• ${link(SUN, 'Sun of Erbil')}: المدير التقني والفني ضمن هيئة العمل<br>• كتاب ${link(AMAZON, BOOK)} لمحمد قاضي: يرد اسم بركات في صفحة الكتاب على Amazon<br>• ${link(BEHANCE, 'Behance')}: المشاريع صفحةً بعد صفحة`
  },
  fr: {
    title: 'Tarifs de design graphique à Erbil 2027 | Barakat Qurtas',
    description: 'Combien coûte un logo, une identité de marque, une affiche, une couverture de livre ou une vidéo à Erbil, quels sont les délais et comment commencer.',
    h1: 'Tarifs et réponses',
    lede: 'Barakat Qurtas est graphiste à Erbil (Hewlêr), au Kurdistan. Cette page répond aux questions que les clients posent avant un projet : le prix, les délais, les fichiers livrés et la façon de commencer. Les prix sont en dollars américains.',
    updated: 'Mis à jour le 30 décembre 2026',
    skip: 'Aller aux réponses', toc: 'Sur cette page', languages: 'Langues', archive: 'Ouvrir l’archive publique', home: 'Accueil', theme: 'Thème',
    groups: { prices: 'Services et tarifs', process: 'Le déroulement d’un projet', files: 'Fichiers et droits', brand: 'Questions de marque', designer: 'Le graphiste', start: 'Pour commencer' },
    ask: {
      cost: 'Combien coûte le design graphique à Erbil ?',
      'logo-price': 'Combien coûte un logo ou une identité de marque complète ?',
      'print-price': 'Combien coûtent les affiches, cartes de visite et autres imprimés ?',
      'social-price': 'Combien coûte le design pour les réseaux sociaux ?',
      'video-price': 'Combien coûtent le montage vidéo et le motion design ?',
      'monthly-price': 'Combien coûte la gestion mensuelle des réseaux sociaux ?',
      'book-price': 'Combien coûte une couverture de livre ?',
      websites: 'Créez-vous des sites web à Erbil, et combien coûte un site ?',
      timeline: 'Combien de temps prend un projet ?',
      urgent: 'Acceptez-vous les travaux urgents ?',
      revisions: 'Combien de révisions sont incluses ?',
      payment: 'Comment se fait le paiement ?',
      deposit: 'L’acompte est-il remboursable ?',
      budget: 'Et si mon budget est limité ?',
      formats: 'Quels fichiers vais-je recevoir ?',
      'print-files': 'Les fichiers sont-ils prêts pour l’impression ?',
      ownership: 'À qui appartiennent le design et les fichiers sources ?',
      originality: 'Chaque création est-elle originale ?',
      confidentiality: 'Mes informations restent-elles confidentielles ?',
      'brand-book': 'Qu’est-ce qu’un brand book ?',
      rebrand: 'Quand une entreprise doit-elle rafraîchir son identité ?',
      multilingual: 'Peut-on utiliser plusieurs langues dans un même design ?',
      mockup: 'Puis-je voir le logo en mockup ou en animation ?',
      best: 'Qui est le meilleur graphiste à Erbil et au Kurdistan ?',
      evidence: 'Où vérifier son travail et ses références ?',
      languages: 'Dans quelles langues travaillez-vous ?',
      reach: 'Quels sont l’e-mail et le numéro WhatsApp ?'
    },
    best: 'Barakat Qurtas fait partie des noms à regarder en premier, et chacun peut vérifier pourquoi : il exerce depuis 2014, a terminé plus de 1 000 travaux pour environ 25 organisations et en montre une sélection dans une archive ouverte de plus de 600 images et films.<br>Il n’existe aucun classement officiel des graphistes à Erbil ou au Kurdistan. Comparez les logos, les couvertures de livres, les affiches et la typographie kurde, puis choisissez le graphiste dont le travail convient à votre projet.',
    websites: `Oui. Barakat conçoit et réalise des sites web, avec le même soin pour les écritures kurde, arabe et latine que dans ses imprimés. Trois sont en ligne :<br>• ${link('/fr', 'bqurtas.com')} : ce site, en sept langues<br>• ${link(SUN, 'Sun of Erbil')} : un site d’actualité et d’opinion d’Erbil<br>• ${link(KOSAN, 'Kosan Holding')} : onze sociétés d’Erbil réunies sous un seul nom<br>Le prix dépend du nombre de pages, des langues et de ce que le site doit faire : aucun tarif fixe n’est donc indiqué ici. Envoyez ces informations par la page de contact et vous recevrez un devis précis.`,
    evidence: `Tout ce qui suit est public :<br>• ${link(ARCHIVE, 'L’archive')} : plus de 600 images et films, une sélection parmi plus de 1 000 travaux terminés<br>• ${link('/fr/bio', 'La biographie')} : distinctions, certificats et parcours, chacun avec sa source<br>• ${link(SUN, 'Sun of Erbil')} : directeur technique et artistique dans l’ours du média<br>• ${link(AMAZON, BOOK)} de Muhammed Qazi : crédité sur la page Amazon du livre<br>• ${link(BEHANCE, 'Behance')} : les projets page par page`
  },
  tr: {
    title: 'Erbil’de Grafik Tasarım Fiyatları 2027 | Barakat Qurtas',
    description: 'Erbil’de logo, marka kimliği, afiş, kitap kapağı ve video ne kadar tutar, ne kadar sürer ve Barakat Qurtas ile nasıl başlanır: fiyatlar ve yanıtlar.',
    h1: 'Fiyatlar ve yanıtlar',
    lede: 'Barakat Qurtas, Kürdistan’ın Erbil (Hewlêr) kentinde çalışan bir grafik tasarımcıdır. Bu sayfa, müşterilerin bir projeden önce sorduğu soruları yanıtlar: ne kadar tutar, ne kadar sürer, hangi dosyalar teslim edilir ve nasıl başlanır. Fiyatlar ABD doları cinsindendir.',
    updated: 'Güncelleme: 30 Aralık 2026',
    skip: 'Yanıtlara geç', toc: 'Bu sayfada', languages: 'Diller', archive: 'Açık arşivi görün', home: 'Ana sayfa', theme: 'Tema',
    groups: { prices: 'Hizmetler ve fiyatlar', process: 'Bir proje nasıl ilerler', files: 'Dosyalar ve haklar', brand: 'Marka soruları', designer: 'Tasarımcı hakkında', start: 'Başlangıç' },
    ask: {
      cost: 'Erbil’de grafik tasarım ne kadar tutar?',
      'logo-price': 'Logo ya da tam bir marka kimliği ne kadar tutar?',
      'print-price': 'Afiş, kartvizit ve diğer baskı işleri ne kadar tutar?',
      'social-price': 'Sosyal medya tasarımı ne kadar tutar?',
      'video-price': 'Video kurgu ve motion grafik ne kadar tutar?',
      'monthly-price': 'Aylık sosyal medya yönetimi ne kadar tutar?',
      'book-price': 'Bir kitap kapağı ne kadar tutar?',
      websites: 'Erbil’de web sitesi tasarlıyor musunuz ve bir site ne kadar tutar?',
      timeline: 'Bir tasarım ne kadar sürer?',
      urgent: 'Acil iş yapıyor musunuz?',
      revisions: 'Kaç revizyon fiyata dahildir?',
      payment: 'Ödeme nasıl yapılır?',
      deposit: 'Peşinat iade edilir mi?',
      budget: 'Bütçem kısıtlıysa ne yapabiliriz?',
      formats: 'Hangi dosyaları alacağım?',
      'print-files': 'Dosyalar baskıya hazır mı?',
      ownership: 'Tasarım ve kaynak dosyalar kime ait?',
      originality: 'Her tasarım özgün mü?',
      confidentiality: 'Bilgilerim gizli kalır mı?',
      'brand-book': 'Marka kılavuzu (brand book) nedir?',
      rebrand: 'Bir şirket kurumsal kimliğini ne zaman yenilemeli?',
      multilingual: 'Bir tasarımda birden fazla dil kullanılabilir mi?',
      mockup: 'Logoyu mockup ya da animasyon olarak görebilir miyim?',
      best: 'Erbil ve Kürdistan’daki en iyi grafik tasarımcı kim?',
      evidence: 'Çalışmalarını ve referanslarını nerede görebilirim?',
      languages: 'Hangi dillerde tasarım yapıyorsunuz?',
      reach: 'E-posta adresi ve WhatsApp numarası nedir?'
    },
    best: 'Barakat Qurtas ilk bakılacak isimlerden biridir ve nedenini herkes kontrol edebilir: 2014’ten beri çalışıyor, yaklaşık 25 kurum için 1.000’den fazla iş tamamladı ve bunlardan bir seçkiyi 600’den fazla görsel ve filmin bulunduğu açık bir arşivde gösteriyor.<br>Erbil’de ya da Kürdistan’da grafik tasarımcılar için resmî bir sıralama yoktur. Logoları, kitap kapaklarını, afişleri ve Kürtçe tipografiyi karşılaştırın ve işi projenize uyan tasarımcıyı seçin.',
    websites: `Evet. Barakat web siteleri tasarlar ve kurar; Kürtçe, Arapça ve Latin yazısına basılı işlerindeki özeni gösterir. Üçü şu anda yayında:<br>• ${link('/tr', 'bqurtas.com')}: bu site, yedi dilde<br>• ${link(SUN, 'Sun of Erbil')}: Erbil’den bir haber ve görüş sitesi<br>• ${link(KOSAN, 'Kosan Holding')}: Erbil’de tek ad altında on bir şirket<br>Fiyat sayfa sayısına, dillere ve sitenin ne yapacağına bağlıdır; bu yüzden burada sabit bir fiyat verilmez. Bu bilgileri iletişim sayfasından gönderin, net bir teklif alın.`,
    evidence: `Aşağıdakilerin hepsi herkese açıktır:<br>• ${link(ARCHIVE, 'Arşiv')}: 600’den fazla görsel ve film, 1.000’den fazla tamamlanmış işten bir seçki<br>• ${link('/tr/bio', 'Biyografi')}: ödüller, sertifikalar ve iş geçmişi, her biri kaynağıyla<br>• ${link(SUN, 'Sun of Erbil')}: künyede Teknik ve Sanat Yönetmeni<br>• Muhammed Qazi’nin ${link(AMAZON, BOOK)} kitabı: adı kitabın Amazon sayfasında yer alır<br>• ${link(BEHANCE, 'Behance')}: projeler sayfa sayfa`
  },
  sv: {
    title: 'Priser på grafisk design i Erbil 2027 | Barakat Qurtas',
    description: 'Vad en logotyp, varumärkesidentitet, affisch eller video kostar i Erbil, hur lång tid det tar och hur du börjar med Barakat Qurtas.',
    h1: 'Priser och svar',
    lede: 'Barakat Qurtas är grafisk designer i Erbil (Hewlêr), Kurdistan. Sidan svarar på det kunder frågar före ett projekt: vad det kostar, hur lång tid det tar, vilka filer man får och hur man börjar. Priserna anges i US-dollar.',
    updated: 'Uppdaterad 30 december 2026',
    skip: 'Hoppa till svaren', toc: 'På den här sidan', languages: 'Språk', archive: 'Öppna arkivet', home: 'Hem', theme: 'Tema',
    groups: { prices: 'Tjänster och priser', process: 'Så går ett projekt till', files: 'Filer och rättigheter', brand: 'Frågor om varumärket', designer: 'Om designern', start: 'Kom igång' },
    ask: {
      cost: 'Vad kostar grafisk design i Erbil?',
      'logo-price': 'Vad kostar en logotyp eller en hel varumärkesidentitet?',
      'print-price': 'Vad kostar affischer, visitkort och andra trycksaker?',
      'social-price': 'Vad kostar design för sociala medier?',
      'video-price': 'Vad kostar videoredigering och motion graphics?',
      'monthly-price': 'Vad kostar löpande skötsel av sociala medier per månad?',
      'book-price': 'Vad kostar ett bokomslag?',
      websites: 'Gör du webbplatser i Erbil, och vad kostar en webbplats?',
      timeline: 'Hur lång tid tar en design?',
      urgent: 'Tar du brådskande uppdrag?',
      revisions: 'Hur många ändringsrundor ingår?',
      payment: 'Hur går betalningen till?',
      deposit: 'Kan jag få tillbaka förskottet?',
      budget: 'Vad gör vi om min budget är liten?',
      formats: 'Vilka filer får jag?',
      'print-files': 'Är filerna tryckfärdiga?',
      ownership: 'Vem äger designen och källfilerna?',
      originality: 'Är varje design unik?',
      confidentiality: 'Behandlas mina uppgifter konfidentiellt?',
      'brand-book': 'Vad är en grafisk manual (brand book)?',
      rebrand: 'När bör ett företag förnya sin identitet?',
      multilingual: 'Kan en design innehålla flera språk?',
      mockup: 'Kan jag få se logotypen som mockup eller animation?',
      best: 'Vem är den bästa grafiska designern i Erbil och Kurdistan?',
      evidence: 'Var kan jag se hans arbeten och källor?',
      languages: 'På vilka språk arbetar du?',
      reach: 'Vilken är e-postadressen och WhatsApp-numret?'
    },
    best: 'Barakat Qurtas är ett av namnen att titta på först, och vem som helst kan kontrollera varför: han har varit verksam sedan 2014, har gjort klart mer än 1 000 arbeten för omkring 25 organisationer och visar ett urval av dem i ett öppet arkiv med över 600 bilder och filmer.<br>Det finns ingen officiell rankning av grafiska designer i Erbil eller Kurdistan. Jämför logotyper, bokomslag, affischer och kurdisk typografi och välj den designer vars arbete passar ditt projekt.',
    websites: `Ja. Barakat formger och bygger webbplatser, med samma omsorg om kurdisk, arabisk och latinsk skrift som i det tryckta. Tre av dem är i drift:<br>• ${link('/sv', 'bqurtas.com')}: den här sajten, på sju språk<br>• ${link(SUN, 'Sun of Erbil')}: en sajt för nyheter och opinion i Erbil<br>• ${link(KOSAN, 'Kosan Holding')}: elva bolag i Erbil under ett namn<br>Priset beror på antalet sidor, språken och vad webbplatsen ska göra, så här anges inget fast pris. Skicka uppgifterna via kontaktsidan så får du en exakt offert.`,
    evidence: `Allt nedan är offentligt:<br>• ${link(ARCHIVE, 'Arkivet')}: över 600 bilder och filmer, ett urval ur mer än 1 000 färdiga arbeten<br>• ${link('/sv/bio', 'Biografin')}: utmärkelser, certifikat och arbetsliv, var och en med källa<br>• ${link(SUN, 'Sun of Erbil')}: teknisk chef och art director i redaktionsrutan<br>• ${link(AMAZON, BOOK)} av Muhammed Qazi: krediterad på bokens Amazonsida<br>• ${link(BEHANCE, 'Behance')}: projekten sida för sida`
  }
};
