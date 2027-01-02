/* =========================================================
   Barakat Qurtas — the words and the addresses of /links
   (functions/_links-page.js draws the page)

   - the list is the one on the designer's page (index.html, "Connect"): the same names, the same
     addresses; tests/links-page.test.mjs compares the two;
   - the description names six platforms and counts the others: a new profile changes that number;
   - change LINKS_UPDATED, the page's date in the sitemap, with the words or the list.
   ========================================================= */

export const LINKS_UPDATED = '2027-01-02';

export const PROFILES = {
  social: [
    ['Instagram', 'https://instagram.com/bqurtas'],
    ['Facebook', 'https://facebook.com/bqurtas'],
    ['X', 'https://x.com/bqurtas'],
    ['Threads', 'https://www.threads.com/@bqurtas'],
    ['TikTok', 'https://www.tiktok.com/@bqurtas'],
    ['YouTube', 'https://www.youtube.com/@Bqurtas'],
    ['Telegram', 'https://t.me/bqurtas'],
    ['Bluesky', 'https://bsky.app/profile/bqurtas.bsky.social'],
    ['Truth Social', 'https://truthsocial.com/@Bqurtas']
  ],
  work: [
    ['Behance', 'https://www.behance.net/bqurtas'],
    ['LinkedIn', 'https://www.linkedin.com/in/bqurtas/'],
    ['LinkedIn Page', 'https://www.linkedin.com/company/bqurtas'],
    ['Pinterest', 'https://www.pinterest.com/Bqurtas/'],
    ['Flickr', 'https://www.flickr.com/people/bqurtas'],
    ['Issuu', 'https://issuu.com/bqurtas'],
    ['GitHub', 'https://github.com/Bqurtas']
  ],
  more: [
    ['WordPress', 'https://bqurtas.wordpress.com/'],
    ['Blogger', 'https://bqurtas.blogspot.com/'],
    ['SoundCloud', 'https://soundcloud.com/bqurtas'],
    ['Gravatar', 'https://gravatar.com/bqurtas'],
    ['HiHello', 'https://hihello.com/p/3f637263-31ed-49a5-af0a-26826198205b']
  ]
};

/* The two ways to reach him that are not profiles: no rel="me", and the description does not count them.
   Same addresses as on the contact page; the third part is what a reader sees, null = the street address in his language. */
export const CONTACT = [
  ['WhatsApp', 'https://wa.me/9647517884985', '+964\u00a0751\u00a0788\u00a04985'],
  ['Google Maps', 'https://www.google.com/maps?cid=14895402126368389505', null]
];

export const LINKS = {
  en: {
    title: 'Barakat Qurtas (Bqurtas) | Official Profiles and Links',
    description: 'Every official profile of Barakat Qurtas, graphic designer in Erbil, on one page: Instagram, LinkedIn, Behance, YouTube, TikTok, X and 15 more.',
    h1: 'All my links',
    lede: 'One name everywhere: @Bqurtas. These are my official profiles, each with its own address.',
    skip: 'Skip to the links',
    groups: { social: 'Social media', work: 'Work and portfolio', more: 'Blogs, sound and contact card', contact: 'Contact and location' }
  },
  ku: {
    title: 'بەرەکات قورتاس (Bqurtas) | هەموو لینک\u00a0و پرۆفایلەکان',
    description: 'هەموو پرۆفایلە فەرمییەکانی بەرەکات قورتاس، دیزاینەری گرافیک لە هەولێر، لە یەک پەڕەدا: ئینستاگرام، لینکدئین، بیهانس، یوتیوب، تیکتۆک، ئێکس\u00a0و ١٥ی تر.',
    h1: 'هەموو لینکەکانم',
    lede: 'لە هەموو شوێنێک یەک ناو: @Bqurtas. ئەمانە پرۆفایلە فەرمییەکانی منن، هەر یەکەیان بە ناونیشانی خۆیەوە.',
    skip: 'بازدان بۆ لینکەکان',
    groups: { social: 'سۆشیاڵ میدیا', work: 'کار\u00a0و پۆرتفۆلیۆ', more: 'بلۆگ، دەنگ\u00a0و کارتی پەیوەندی', contact: 'پەیوەندی\u00a0و شوێن' }
  },
  kmr: {
    title: 'Barakat Qurtas (Bqurtas) | Hemû Girêdan û Profîl',
    description: 'Hemû profîlên fermî yên Barakat Qurtas, sêwirmendê grafîk li Hewlêrê, li ser yek rûpelê: Instagram, LinkedIn, Behance, YouTube, TikTok, X û 15 yên din.',
    h1: 'Hemû girêdanên min',
    lede: 'Li her derê yek nav: @Bqurtas. Ev profîlên min ên fermî ne, her yek bi navnîşana xwe.',
    skip: 'Here girêdanan',
    groups: { social: 'Medyaya civakî', work: 'Kar û portfolyo', more: 'Blog, deng û karta têkiliyê', contact: 'Têkilî û cî' }
  },
  ar: {
    title: 'بركات قرطاس (Bqurtas) | كل الروابط والحسابات الرسمية',
    description: 'كل الحسابات الرسمية لبركات قرطاس، مصمم الجرافيك في أربيل، في صفحة واحدة: إنستغرام، لينكدإن، بيهانس، يوتيوب، تيك توك، إكس و١٥ حساباً آخر.',
    h1: 'كل روابطي',
    lede: 'اسم واحد في كل مكان: @Bqurtas. هذه حساباتي الرسمية، كلٌّ منها بعنوانه.',
    skip: 'انتقل إلى الروابط',
    groups: { social: 'وسائل التواصل الاجتماعي', work: 'الأعمال والمعرض', more: 'المدونات والصوت وبطاقة التواصل', contact: 'التواصل والموقع' }
  },
  fr: {
    title: 'Barakat Qurtas (Bqurtas) | Profils et liens officiels',
    description: 'Tous les profils officiels de Barakat Qurtas, graphiste à Erbil, sur une seule page\u00a0: Instagram, LinkedIn, Behance, YouTube, TikTok, X et 15 autres.',
    h1: 'Tous mes liens',
    lede: 'Un seul nom partout\u00a0: @Bqurtas. Voici mes profils officiels, chacun avec son adresse.',
    skip: 'Aller aux liens',
    groups: { social: 'Réseaux sociaux', work: 'Travaux et portfolio', more: 'Blogs, son et carte de contact', contact: 'Contact et adresse' }
  },
  tr: {
    title: 'Barakat Qurtas (Bqurtas) | Resmî Profiller ve Bağlantılar',
    description: 'Erbil’de çalışan grafik tasarımcı Barakat Qurtas’ın tüm resmî profilleri tek sayfada: Instagram, LinkedIn, Behance, YouTube, TikTok, X ve 15 profil daha.',
    h1: 'Tüm bağlantılarım',
    lede: 'Her yerde tek isim: @Bqurtas. Bunlar resmî profillerim, her biri kendi adresiyle.',
    skip: 'Bağlantılara geç',
    groups: { social: 'Sosyal medya', work: 'İşler ve portfolyo', more: 'Bloglar, ses ve kartvizit', contact: 'İletişim ve konum' }
  },
  sv: {
    title: 'Barakat Qurtas (Bqurtas) | Officiella profiler och länkar',
    description: 'Alla officiella profiler för Barakat Qurtas, grafisk designer i Erbil, på en sida: Instagram, LinkedIn, Behance, YouTube, TikTok, X och 15 till.',
    h1: 'Alla mina länkar',
    lede: 'Ett namn överallt: @Bqurtas. Det här är mina officiella profiler, var och en med sin adress.',
    skip: 'Hoppa till länkarna',
    groups: { social: 'Sociala medier', work: 'Arbeten och portfolio', more: 'Bloggar, ljud och visitkort', contact: 'Kontakt och plats' }
  }
};
