/* Search-facing titles and descriptions: what a result page, a browser tab and
   an answer engine read for each room and each Design Room tab.

   The OG table in [[route]].js stays the SHARE copy (short and poetic; the
   share covers are drawn from it). This table names the service and the place,
   because that is what people type: "logo design Erbil", «دیزاینی لۆگۆ لە
   هەولێر», «تصميم شعار في أربيل».

   One source, three readers: the edge (<title>, meta description, JSON-LD page
   name), the browser (scripts/build-i18n-runtime.mjs writes these titles into
   the dictionaries as meta.title.*) and tests/search-copy.test.mjs.
   Home is HOME_SEO in [[route]].js. Titles stay under about 60 characters. */
export const SEARCH_COPY = {
  en: {
    design: { t: 'Graphic Design Portfolio, Erbil | Barakat Qurtas', d: 'The portfolio of Barakat Qurtas, graphic designer in Erbil, Kurdistan: logos, brand identity, book covers, posters, social media, photography and video.' },
    logo: { t: 'Logo Design in Erbil, Kurdistan | Barakat Qurtas', d: 'Logos, wordmarks and brand identities by Barakat Qurtas, graphic designer in Erbil. Since 2014, marks for companies and institutions in Kurdistan.' },
    official: { t: 'Official & Institutional Design, Kurdistan | Barakat Qurtas', d: 'Official and institutional design by Barakat Qurtas in Erbil, Kurdistan: editorial layouts, publications and visual material for public institutions.' },
    book: { t: 'Book Cover Designer in Kurdistan | Barakat Qurtas', d: 'Book cover design by Barakat Qurtas in Erbil: Kurdish, Arabic and English covers, with typography, illustration and print-ready layout.' },
    posters: { t: 'Poster Design in Erbil, Kurdistan | Barakat Qurtas', d: 'Cultural, political and typographic posters designed by Barakat Qurtas, graphic designer in Erbil, Kurdistan. Browse the poster series.' },
    social: { t: 'Social Media Design in Erbil | Barakat Qurtas', d: 'Social media design by Barakat Qurtas in Erbil, Kurdistan: Instagram posts, grids, carousels and campaigns in Kurdish, Arabic and English.' },
    events: { t: 'Event & Conference Design, Erbil | Barakat Qurtas', d: 'Event design by Barakat Qurtas in Erbil, Kurdistan: ceremony material, banners and visual identities for conferences and cultural events.' },
    stationery: { t: 'Business Card & Stationery Design | Barakat Qurtas', d: 'Business cards, letterheads, invoices and receipts designed by Barakat Qurtas in Erbil, Kurdistan: the printed side of a brand identity.' },
    image: { t: 'Photography & Photo Editing, Erbil | Barakat Qurtas', d: 'Photography by Barakat Qurtas in Erbil and the Kurdistan Region: editorial photographs, Lightroom editing, composites and retouching.' },
    video: { t: 'Video Editing & Motion Graphics, Erbil | Barakat Qurtas', d: 'Video editing and motion graphics by Barakat Qurtas in Erbil, Kurdistan: documentary edits, motion reels and official media coverage since 2019.' },
    other: { t: 'Flex Banners & Other Print Design | Barakat Qurtas', d: 'Other graphic design work by Barakat Qurtas in Erbil, Kurdistan: flex banners, type experiments and pieces outside the main categories.' },
    certificate: { t: 'Certificates & Credentials | Barakat Qurtas, Designer', d: 'Professional certificates held by Barakat Qurtas, graphic designer in Erbil: graphic design, digital marketing, photography, video editing, generative AI.' },
    bio: { t: 'About Barakat Qurtas | Kurdish Graphic Designer, Erbil', d: 'Barakat Qurtas is a Kurdish graphic designer in Erbil, in practice since 2014. Experience, tools, honours, press and print credits, each with its source.' },
    blog: { t: 'Kurdish Design Journal: Type, Print, AI | Barakat Qurtas', d: 'Articles on Kurdish type, print, colour, motion, AI and photography from Barakat Qurtas, graphic designer in Erbil, with measurements and sources.' },
    contact: { t: 'Hire a Graphic Designer in Erbil | Barakat Qurtas', d: 'Start a logo, brand identity, book cover, poster or social media project with Barakat Qurtas in Erbil. Email or WhatsApp; replies within 48 hours.' },
    behance: { t: 'Behance Projects & Case Studies | Barakat Qurtas', d: 'Every Behance project by Barakat Qurtas, graphic designer in Erbil, page by page: brand identity, book covers, posters, photography and websites.' }
  },
  ku: {
    design: { t: 'پۆرتفۆلیۆی دیزاینی گرافیک لە هەولێر | بەرەکات قورتاس', d: 'کارەکانی بەرەکات قورتاس، گرافیک دیزاینەر لە هەولێر، کوردستان: لۆگۆ، ناسنامەی براند، بەرگی کتێب، پۆستەر، سۆشیال میدیا، وێنەگری و ڤیدیۆ.' },
    logo: { t: 'دیزاینی لۆگۆ لە هەولێر و کوردستان | بەرەکات قورتاس', d: 'دیزاینی لۆگۆ و ناسنامەی براند لەلایەن بەرەکات قورتاس، دیزاینەری گرافیک لە هەولێر. لە ٢٠١٤ـەوە لۆگۆ بۆ کۆمپانیا و دامەزراوەکانی کوردستان دروست دەکات.' },
    official: { t: 'دیزاینی فەرمی و دامەزراوەیی لە کوردستان | بەرەکات قورتاس', d: 'دیزاینی فەرمی و دامەزراوەیی لەلایەن بەرەکات قورتاس لە هەولێر، کوردستان: کاری ئەدیتۆریاڵ، بڵاوکراوە و کەرەستەی بینراو بۆ دامەزراوە گشتییەکان.' },
    book: { t: 'دیزاینی بەرگی کتێب لە کوردستان | بەرەکات قورتاس', d: 'دیزاینی بەرگی کتێب لەلایەن بەرەکات قورتاس لە هەولێر: بەرگی کتێبی کوردی، عەرەبی و ئینگلیزی بە تایپۆگرافی، وێنەکێشان و ئامادەکردن بۆ چاپ.' },
    posters: { t: 'دیزاینی پۆستەر لە هەولێر و کوردستان | بەرەکات قورتاس', d: 'پۆستەری کلتووری، سیاسی و تایپۆگرافی، دیزاینی بەرەکات قورتاس، گرافیک دیزاینەر لە هەولێر، کوردستان. زنجیرە پۆستەرەکان ببینە.' },
    social: { t: 'دیزاینی سۆشیال میدیا لە هەولێر | بەرەکات قورتاس', d: 'دیزاینی سۆشیال میدیا لەلایەن بەرەکات قورتاس لە هەولێر، کوردستان: پۆستی ئینستاگرام، گرید، کارۆسێل و کەمپەین بە کوردی، عەرەبی و ئینگلیزی.' },
    events: { t: 'دیزاینی بۆنە و کۆنفرانس لە هەولێر | بەرەکات قورتاس', d: 'دیزاینی بۆنە لەلایەن بەرەکات قورتاس لە هەولێر، کوردستان: کەرەستەی ڕێوڕەسم، بانێر و ناسنامەی بینراو بۆ کۆنفرانس و بۆنە کلتوورییەکان.' },
    stationery: { t: 'دیزاینی بزنس کارد و سەرپەڕە | بەرەکات قورتاس', d: 'بزنس کارد، سەرپەڕە، پسووڵە و وەسڵ، دیزاینی بەرەکات قورتاس لە هەولێر، کوردستان: لایەنی چاپکراوی ناسنامەی هەر براندێک.' },
    image: { t: 'وێنەگری و دەستکاریی وێنە لە هەولێر | بەرەکات قورتاس', d: 'وێنەگریی بەرەکات قورتاس لە هەولێر و هەرێمی کوردستان: وێنەی ئەدیتۆریاڵ، دەستکاری بە Lightroom، کۆمپۆزیت و ڕیتاچی وێنە. ئەرشیفەکە ببینە.' },
    video: { t: 'مۆنتاژی ڤیدیۆ و مۆشن گرافیک، هەولێر | بەرەکات قورتاس', d: 'مۆنتاژی ڤیدیۆ و مۆشن گرافیک لەلایەن بەرەکات قورتاس لە هەولێر، کوردستان: مۆنتاژی دۆکیۆمێنتاری، ڕیلز و ڕووماڵی میدیایی فەرمی لە ٢٠١٩ـەوە.' },
    other: { t: 'بانێری فلێکس و کارە چاپییەکانی تر | بەرەکات قورتاس', d: 'کارەکانی تری دیزاینی گرافیک لەلایەن بەرەکات قورتاس لە هەولێر، کوردستان: بانێری فلێکس، تاقیکردنەوەی تایپ و ئەو کارانەی لە بەشەکانی تردا نین.' },
    certificate: { t: 'بڕوانامە و شایستەنامەکان | بەرەکات قورتاس', d: 'بڕوانامە پیشەییەکانی بەرەکات قورتاس، دیزاینەری گرافیک لە هەولێر: دیزاینی گرافیک، مارکێتینگی دیجیتاڵ، وێنەگری، مۆنتاژی ڤیدیۆ و زیرەکیی دەستکرد.' },
    bio: { t: 'بەرەکات قورتاس کێیە؟ دیزاینەری گرافیک لە هەولێر', d: 'بەرەکات قورتاس بابەکر دیزاینەری گرافیکی کوردە لە هەولێر و لە ٢٠١٤ـەوە کار دەکات. ئەزموون، ئامراز، ڕێزلێنان و سەرچاوەکانی لێرە ببینە.' },
    blog: { t: 'بلۆگی دیزاین، چاپ، مۆشن و AI | بەرەکات قورتاس', d: 'وتار لەسەر فۆنتی کوردی، چاپ، ڕەنگ، مۆشن، AI و وێنەگرتن لە بلۆگی بەرەکات قورتاس، گرافیک دیزاینەر لە هەولێر، هەموویان بە پێوانە و سەرچاوەوە.' },
    contact: { t: 'پەیوەندی بە دیزاینەری گرافیک لە هەولێر | بەرەکات قورتاس', d: 'پڕۆژەی لۆگۆ، ناسنامەی براند، بەرگی کتێب، پۆستەر یان سۆشیال میدیا لەگەڵ بەرەکات قورتاس لە هەولێر دەست پێ بکە. ئیمەیڵ یان واتساپ؛ وەڵام لە ٤٨ کاتژمێردا.' },
    behance: { t: 'پڕۆژەکانی Behance | بەرەکات قورتاس، دیزاینەری گرافیک', d: 'هەموو پڕۆژەکانی بەرەکات قورتاس، گرافیک دیزاینەر لە هەولێر، لە Behance لاپەڕە بە لاپەڕە: ناسنامەی براند، بەرگی کتێب، پۆستەر، وێنەگری و ماڵپەڕ.' }
  },
  kmr: {
    design: { t: 'Portfolyoya Sêwirana Grafîk, Hewlêr | Barakat Qurtas', d: 'Karên Barakat Qurtas, sêwirmendê grafîk li Hewlêrê, Kurdistan: logo, nasnameya brandê, bergên pirtûkan, poster, medyaya civakî, wênekêşî û vîdyo.' },
    logo: { t: 'Sêwirana Logoyê li Hewlêr û Kurdistanê | Barakat Qurtas', d: 'Logo û nasnameyên brandê ji Barakat Qurtas, sêwirmendê grafîk li Hewlêrê. Ji 2014an ve ji bo şîrket û saziyên Kurdistanê logo çêdike.' },
    official: { t: 'Sêwirana Fermî û Sazûmanî li Kurdistanê | Barakat Qurtas', d: 'Sêwirana fermî û sazûmanî ji Barakat Qurtas li Hewlêrê, Kurdistan: rûpelsaziya edîtoryal, weşan û materyalên dîtbarî ji bo saziyên giştî.' },
    book: { t: 'Sêwirana Bergê Pirtûkê li Kurdistanê | Barakat Qurtas', d: 'Sêwirana bergên pirtûkan ji Barakat Qurtas li Hewlêrê: bergên kurdî, erebî û îngilîzî bi tîpografî, wênesazî û amadekirina ji bo çapê.' },
    posters: { t: 'Sêwirana Posteran li Hewlêrê | Barakat Qurtas', d: 'Posterên çandî, siyasî û tîpografîk ên ku Barakat Qurtas, sêwirmendê grafîk li Hewlêrê, Kurdistan, sêwirandine. Li rêzeposteran binêre.' },
    social: { t: 'Sêwirana Medyaya Civakî li Hewlêrê | Barakat Qurtas', d: 'Sêwirana medyaya civakî ji Barakat Qurtas li Hewlêrê, Kurdistan: postên Instagramê, grid, karûsel û kampanya bi kurdî, erebî û îngilîzî.' },
    events: { t: 'Sêwirana Bûyer û Konferansan, Hewlêr | Barakat Qurtas', d: 'Sêwirana bûyeran ji Barakat Qurtas li Hewlêrê, Kurdistan: materyalên merasîman, banner û nasnameya dîtbarî ji bo konferans û bûyerên çandî.' },
    stationery: { t: 'Kartên Karsaziyê û Kaxezên Nivîsgehê | Barakat Qurtas', d: 'Kartên karsaziyê, serkaxez, fatûre û meqbûz ên ku Barakat Qurtas li Hewlêrê, Kurdistan, sêwirandine: aliyê çapkirî yê nasnameya her brandekê.' },
    image: { t: 'Wênekêşî û Sererastkirina Wêneyan, Hewlêr | Barakat Qurtas', d: 'Wênekêşiya Barakat Qurtas li Hewlêr û Herêma Kurdistanê: wêneyên edîtoryal, sererastkirina bi Lightroomê, kompozît û retûş.' },
    video: { t: 'Montaja Vîdyoyê û Motion Graphics, Hewlêr | Barakat Qurtas', d: 'Montaja vîdyoyê û motion graphics ji Barakat Qurtas li Hewlêrê, Kurdistan: montajên belgefîlman, reels û karên medyaya fermî ji 2019an ve.' },
    other: { t: 'Bannerên Flex û Karên Din ên Çapê | Barakat Qurtas', d: 'Karên din ên sêwirana grafîk ji Barakat Qurtas li Hewlêrê, Kurdistan: bannerên flex, ceribandinên tîpografîk û karên li derveyî beşên sereke.' },
    certificate: { t: 'Sertîfîka û Bawername | Barakat Qurtas', d: 'Sertîfîkayên pîşeyî yên Barakat Qurtas, sêwirmendê grafîk li Hewlêrê: sêwirana grafîk, marketînga dîjîtal, wênekêşî, montaja vîdyoyê û AI-ya afirîner.' },
    bio: { t: 'Barakat Qurtas kî ye? Sêwirmendê Grafîk li Hewlêrê', d: 'Barakat Qurtas sêwirmendekî grafîk ê Kurd e li Hewlêrê û ji 2014an ve dixebite. Ezmûn, amûr, xelat, çapemenî û çavkaniyên wan li vir in.' },
    blog: { t: 'Bloga Sêwiranê: çap, tevger û AI | Barakat Qurtas', d: 'Gotar li ser fontên kurdî, çap, reng, tevger, AI û wênekêşiyê, ji bloga Barakat Qurtas, sêwirmendê grafîk li Hewlêrê, bi pîvan û çavkaniyan.' },
    contact: { t: 'Têkilî bi Sêwirmendê Grafîk re, Hewlêr | Barakat Qurtas', d: 'Dest bi projeya logo, brand, bergê pirtûkê, poster an medyaya civakî bi Barakat Qurtas re li Hewlêrê bike. E-name an WhatsApp; bersiv di 48 saetan de.' },
    behance: { t: 'Projeyên Behance | Barakat Qurtas, Sêwirmendê Grafîk', d: 'Hemû projeyên Behance yên Barakat Qurtas, sêwirmendê grafîk li Hewlêrê, rûpel bi rûpel: nasnameya brandê, bergên pirtûkan, poster, wênekêşî û malper.' }
  },
  ar: {
    design: { t: 'معرض أعمال تصميم الجرافيك في أربيل | بركات قرطاس', d: 'أعمال بركات قرطاس، مصمم جرافيك في أربيل، كردستان: شعارات، هوية بصرية، أغلفة كتب، ملصقات، تصاميم سوشيال ميديا، تصوير وفيديو.' },
    logo: { t: 'تصميم شعار في أربيل وكردستان | بركات قرطاس', d: 'تصميم شعارات وهويات بصرية من بركات قرطاس، مصمم جرافيك (كرافيك) في أربيل. منذ ٢٠١٤ يصمم شعارات للشركات والمؤسسات في إقليم كردستان العراق.' },
    official: { t: 'تصميم رسمي ومؤسسي في كردستان | بركات قرطاس', d: 'تصميم رسمي ومؤسسي من بركات قرطاس في أربيل، كردستان: تصميم تحريري ومطبوعات ومواد بصرية للمؤسسات العامة في الإقليم.' },
    book: { t: 'تصميم أغلفة الكتب في كردستان | بركات قرطاس', d: 'تصميم أغلفة كتب من بركات قرطاس في أربيل: أغلفة كردية وعربية وإنجليزية تجمع التايبوغرافيا والرسم والتجهيز للطباعة. تصفّح الأغلفة.' },
    posters: { t: 'تصميم بوسترات وملصقات في أربيل | بركات قرطاس', d: 'ملصقات ثقافية وسياسية وتايبوغرافية من تصميم بركات قرطاس، مصمم جرافيك في أربيل، كردستان. تصفّح سلاسل الملصقات.' },
    social: { t: 'تصميم سوشيال ميديا في أربيل | بركات قرطاس', d: 'تصاميم سوشيال ميديا من بركات قرطاس في أربيل، كردستان: منشورات إنستغرام، شبكات، كاروسيل وحملات بالكردية والعربية والإنجليزية.' },
    events: { t: 'تصميم الفعاليات والمؤتمرات في أربيل | بركات قرطاس', d: 'تصميم الفعاليات من بركات قرطاس في أربيل، كردستان: مواد المراسم واللافتات والهوية البصرية للمؤتمرات والفعاليات الثقافية في الإقليم.' },
    stationery: { t: 'تصميم بطاقات العمل والقرطاسية | بركات قرطاس', d: 'بطاقات عمل، ترويسات، فواتير وإيصالات من تصميم بركات قرطاس في أربيل، كردستان: الجانب المطبوع من الهوية البصرية لأي علامة.' },
    image: { t: 'تصوير فوتوغرافي وتعديل الصور في أربيل | بركات قرطاس', d: 'تصوير بركات قرطاس في أربيل وإقليم كردستان: صور تحريرية، تعديل الصور ببرنامج Lightroom، تركيب الصور والريتوش. تصفّح الأرشيف.' },
    video: { t: 'مونتاج فيديو وموشن جرافيك في أربيل | بركات قرطاس', d: 'مونتاج فيديو وموشن جرافيك من بركات قرطاس في أربيل، كردستان: مونتاج وثائقي، مقاطع ريلز وتغطية إعلامية رسمية منذ ٢٠١٩. شاهد الأعمال.' },
    other: { t: 'لافتات فليكس وأعمال طباعية أخرى | بركات قرطاس', d: 'أعمال تصميم جرافيك أخرى من بركات قرطاس في أربيل، كردستان: لافتات فليكس، تجارب خطية وأعمال لا تندرج ضمن الأقسام الرئيسية.' },
    certificate: { t: 'الشهادات والمؤهلات المهنية | بركات قرطاس', d: 'الشهادات المهنية لبركات قرطاس، مصمم جرافيك في أربيل: تصميم الجرافيك، التسويق الرقمي، التصوير، مونتاج الفيديو والذكاء الاصطناعي التوليدي.' },
    bio: { t: 'من هو بركات قرطاس؟ مصمم جرافيك كردي في أربيل', d: 'بركات قرطاس بابكر مصمم جرافيك كردي في أربيل، يعمل منذ ٢٠١٤. الخبرة والأدوات والتكريمات والمصادر الموثّقة في صفحة واحدة.' },
    blog: { t: 'مدونة التصميم والطباعة والذكاء الاصطناعي | بركات قرطاس', d: 'مقالات عن الخط الكردي والطباعة واللون والموشن والذكاء الاصطناعي والتصوير من مدونة بركات قرطاس، مصمم جرافيك في أربيل، بقياسات ومصادر.' },
    contact: { t: 'تواصل مع مصمم جرافيك في أربيل | بركات قرطاس', d: 'ابدأ مشروع شعار، هوية بصرية، غلاف كتاب، ملصق أو سوشيال ميديا مع بركات قرطاس في أربيل. بريد إلكتروني أو واتساب؛ الرد خلال ٤٨ ساعة.' },
    behance: { t: 'مشاريع Behance | بركات قرطاس، مصمم جرافيك', d: 'جميع مشاريع Behance لبركات قرطاس، مصمم جرافيك في أربيل، صفحةً بعد صفحة: الهوية البصرية، أغلفة الكتب، الملصقات، التصوير والمواقع.' }
  },
  fr: {
    design: { t: 'Portfolio de design graphique, Erbil | Barakat Qurtas', d: 'Le portfolio de Barakat Qurtas, graphiste à Erbil, Kurdistan : logos, identités de marque, couvertures de livres, affiches, réseaux sociaux, photo et vidéo.' },
    logo: { t: 'Création de logo à Erbil, Kurdistan | Barakat Qurtas', d: 'Logos, logotypes et identités de marque par Barakat Qurtas, graphiste à Erbil. Depuis 2014, des signes pour des entreprises et des institutions du Kurdistan.' },
    official: { t: 'Design officiel et institutionnel | Barakat Qurtas', d: 'Design officiel et institutionnel par Barakat Qurtas à Erbil : mises en page éditoriales, publications et supports visuels pour des institutions publiques.' },
    book: { t: 'Couvertures de livres au Kurdistan | Barakat Qurtas', d: 'Conception de couvertures de livres par Barakat Qurtas à Erbil : couvertures en kurde, arabe et anglais, typographie, illustration et fichiers prêts à imprimer.' },
    posters: { t: 'Création d’affiches à Erbil, Kurdistan | Barakat Qurtas', d: 'Affiches culturelles, politiques et typographiques conçues par Barakat Qurtas, graphiste à Erbil, Kurdistan. Parcourez les séries d’affiches.' },
    social: { t: 'Design pour réseaux sociaux à Erbil | Barakat Qurtas', d: 'Design pour réseaux sociaux par Barakat Qurtas à Erbil, Kurdistan : publications Instagram, grilles, carrousels et campagnes en kurde, arabe et anglais.' },
    events: { t: 'Design d’événements et de conférences | Barakat Qurtas', d: 'Design événementiel par Barakat Qurtas à Erbil, Kurdistan : supports de cérémonie, bannières et identités visuelles pour conférences et événements culturels.' },
    stationery: { t: 'Cartes de visite et papeterie | Barakat Qurtas', d: 'Cartes de visite, papiers à en-tête, factures et reçus conçus par Barakat Qurtas à Erbil, Kurdistan : la face imprimée d’une identité de marque.' },
    image: { t: 'Photographie et retouche photo, Erbil | Barakat Qurtas', d: 'Photographie de Barakat Qurtas à Erbil et dans la région du Kurdistan : images éditoriales, traitement Lightroom, photomontage et retouche.' },
    video: { t: 'Montage vidéo et motion design, Erbil | Barakat Qurtas', d: 'Montage vidéo et motion design par Barakat Qurtas à Erbil, Kurdistan : montages documentaires, reels animés et couverture médiatique officielle depuis 2019.' },
    other: { t: 'Bâches et autres travaux imprimés | Barakat Qurtas', d: 'Autres travaux de design graphique de Barakat Qurtas à Erbil, Kurdistan : bâches publicitaires, essais typographiques et pièces hors des grandes catégories.' },
    certificate: { t: 'Certificats et qualifications | Barakat Qurtas, graphiste', d: 'Certificats professionnels de Barakat Qurtas, graphiste à Erbil : design graphique, marketing numérique, photographie, montage vidéo et IA générative.' },
    bio: { t: 'Qui est Barakat Qurtas ? Graphiste kurde à Erbil', d: 'Barakat Qurtas est un graphiste kurde installé à Erbil, en activité depuis 2014. Parcours, outils, distinctions, presse et crédits d’édition, sources à l’appui.' },
    blog: { t: 'Journal de design : typo, impression, IA | Barakat Qurtas', d: 'Typographie kurde, impression, couleur, motion design, IA et photo : les articles de Barakat Qurtas, graphiste à Erbil, avec mesures et sources.' },
    contact: { t: 'Engager un graphiste à Erbil | Barakat Qurtas', d: 'Lancez un projet de logo, d’identité de marque, de couverture de livre ou d’affiche avec Barakat Qurtas à Erbil. E-mail ou WhatsApp ; réponse sous 48 h.' },
    behance: { t: 'Projets Behance et études de cas | Barakat Qurtas', d: 'Tous les projets Behance de Barakat Qurtas, graphiste à Erbil, page par page : identité de marque, couvertures de livres, affiches, photographie et sites web.' }
  },
  tr: {
    design: { t: 'Grafik Tasarım Portfolyosu, Erbil | Barakat Qurtas', d: 'Erbil, Kürdistan’da grafik tasarımcı Barakat Qurtas’ın portfolyosu: logo, marka kimliği, kitap kapağı, afiş, sosyal medya, fotoğraf ve video.' },
    logo: { t: 'Erbil ve Kürdistan’da Logo Tasarımı | Barakat Qurtas', d: 'Erbil’de grafik tasarımcı Barakat Qurtas’tan logolar, logotipler ve marka kimlikleri. 2014’ten beri Kürdistan’daki şirketler ve kurumlar için.' },
    official: { t: 'Resmî ve Kurumsal Tasarım, Kürdistan | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’tan resmî ve kurumsal tasarım: editoryal sayfa düzenleri, yayınlar ve kamu kurumları için görsel materyaller.' },
    book: { t: 'Kürdistan’da Kitap Kapağı Tasarımı | Barakat Qurtas', d: 'Erbil’de Barakat Qurtas’tan kitap kapağı tasarımı: Kürtçe, Arapça ve İngilizce kapaklar; tipografi, illüstrasyon ve baskıya hazır dosyalar.' },
    posters: { t: 'Erbil’de Afiş Tasarımı | Barakat Qurtas', d: 'Erbil, Kürdistan’da grafik tasarımcı Barakat Qurtas’ın tasarladığı kültürel, politik ve tipografik afişler. Afiş serilerine göz atın.' },
    social: { t: 'Erbil’de Sosyal Medya Tasarımı | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’tan sosyal medya tasarımı: Instagram gönderileri, grid düzenleri, kaydırmalı gönderiler ve kampanyalar.' },
    events: { t: 'Etkinlik ve Konferans Tasarımı, Erbil | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’tan etkinlik tasarımı: tören materyalleri, pankartlar, konferans ve kültürel etkinlikler için görsel kimlikler.' },
    stationery: { t: 'Kartvizit ve Kurumsal Kırtasiye Tasarımı | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’ın tasarladığı kartvizitler, antetli kâğıtlar, faturalar ve makbuzlar: bir marka kimliğinin basılı yüzü.' },
    image: { t: 'Fotoğraf ve Fotoğraf Düzenleme, Erbil | Barakat Qurtas', d: 'Barakat Qurtas’ın Erbil ve Kürdistan Bölgesi’ndeki fotoğrafları: editoryal kareler, Lightroom düzenlemeleri, kompozit çalışmalar ve rötuş.' },
    video: { t: 'Video Kurgu ve Motion Grafik, Erbil | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’tan video kurgu ve motion grafik: belgesel kurguları, kısa videolar ve 2019’dan beri resmî medya çalışmaları.' },
    other: { t: 'Branda Afişler ve Diğer Baskı İşleri | Barakat Qurtas', d: 'Erbil, Kürdistan’da Barakat Qurtas’ın diğer grafik tasarım işleri: branda afişler, tipografi denemeleri ve ana kategorilerin dışında kalan çalışmalar.' },
    certificate: { t: 'Sertifikalar ve Yeterlilikler | Barakat Qurtas', d: 'Erbil’de grafik tasarımcı Barakat Qurtas’ın mesleki sertifikaları: grafik tasarım, dijital pazarlama, fotoğraf, video kurgu ve üretken yapay zekâ.' },
    bio: { t: 'Barakat Qurtas Kimdir? Erbil’de Kürt Grafik Tasarımcı', d: 'Barakat Qurtas, Erbil’de yaşayan ve 2014’ten beri çalışan Kürt grafik tasarımcıdır. Deneyim, araçlar, ödüller, basın ve yayın künyeleri kaynaklarıyla burada.' },
    blog: { t: 'Tasarım Günlüğü: tipografi, baskı, AI | Barakat Qurtas', d: 'Kürtçe tipografi, baskı, renk, hareketli grafik, yapay zekâ ve fotoğraf üzerine yazılar; Erbil’de grafik tasarımcı Barakat Qurtas’tan, kaynaklarıyla.' },
    contact: { t: 'Erbil’de Grafik Tasarımcı ile Çalışın | Barakat Qurtas', d: 'Logo, marka kimliği, kitap kapağı, afiş veya sosyal medya projenizi Erbil’de Barakat Qurtas ile başlatın. E-posta veya WhatsApp; 48 saat içinde yanıt.' },
    behance: { t: 'Behance Projeleri | Barakat Qurtas, Grafik Tasarımcı', d: 'Erbil’de grafik tasarımcı Barakat Qurtas’ın tüm Behance projeleri, sayfa sayfa: marka kimliği, kitap kapakları, afişler, fotoğraf ve web siteleri.' }
  },
  sv: {
    design: { t: 'Portfolio för grafisk design, Erbil | Barakat Qurtas', d: 'Portfolio av Barakat Qurtas, grafisk designer i Erbil, Kurdistan: logotyper, varumärkesidentiteter, bokomslag, affischer, sociala medier, foto och video.' },
    logo: { t: 'Logotypdesign i Erbil, Kurdistan | Barakat Qurtas', d: 'Logotyper, ordmärken och varumärkesidentiteter av Barakat Qurtas, grafisk designer i Erbil. Sedan 2014 för företag och institutioner i Kurdistan.' },
    official: { t: 'Officiell och institutionell design | Barakat Qurtas', d: 'Officiell och institutionell design av Barakat Qurtas i Erbil, Kurdistan: redaktionell layout, publikationer och visuellt material för offentliga institutioner.' },
    book: { t: 'Bokomslagsdesign i Kurdistan | Barakat Qurtas', d: 'Bokomslag av Barakat Qurtas i Erbil: omslag på kurdiska, arabiska och engelska med typografi, illustration och tryckfärdiga filer.' },
    posters: { t: 'Affischdesign i Erbil, Kurdistan | Barakat Qurtas', d: 'Kulturella, politiska och typografiska affischer formgivna av Barakat Qurtas, grafisk designer i Erbil, Kurdistan. Se affischserierna.' },
    social: { t: 'Design för sociala medier i Erbil | Barakat Qurtas', d: 'Design för sociala medier av Barakat Qurtas i Erbil, Kurdistan: Instagraminlägg, rutnät, karuseller och kampanjer på kurdiska, arabiska och engelska.' },
    events: { t: 'Design för evenemang och konferenser | Barakat Qurtas', d: 'Evenemangsdesign av Barakat Qurtas i Erbil, Kurdistan: ceremonimaterial, banderoller och visuella identiteter för konferenser och kulturevenemang.' },
    stationery: { t: 'Visitkort och kontorstryck | Barakat Qurtas', d: 'Visitkort, brevpapper, fakturor och kvitton formgivna av Barakat Qurtas i Erbil, Kurdistan: den tryckta sidan av en varumärkesidentitet.' },
    image: { t: 'Fotografi och bildredigering, Erbil | Barakat Qurtas', d: 'Fotografi av Barakat Qurtas i Erbil och Kurdistanregionen: redaktionella bilder, redigering i Lightroom, bildmontage och retusch.' },
    video: { t: 'Videoredigering och motion graphics | Barakat Qurtas', d: 'Videoredigering och motion graphics av Barakat Qurtas i Erbil, Kurdistan: dokumentära klipp, korta filmer och officiell mediebevakning sedan 2019.' },
    other: { t: 'Flexbanderoller och övrigt tryck | Barakat Qurtas', d: 'Övriga grafiska arbeten av Barakat Qurtas i Erbil, Kurdistan: flexbanderoller, typografiska experiment och arbeten utanför huvudkategorierna.' },
    certificate: { t: 'Certifikat och yrkesmeriter | Barakat Qurtas', d: 'Yrkescertifikat som Barakat Qurtas, grafisk designer i Erbil, innehar: grafisk design, digital marknadsföring, fotografi, videoredigering och generativ AI.' },
    bio: { t: 'Vem är Barakat Qurtas? Kurdisk grafisk designer i Erbil', d: 'Barakat Qurtas är en kurdisk grafisk designer i Erbil, verksam sedan 2014. Erfarenhet, verktyg, utmärkelser, press och bokkrediteringar med källor.' },
    blog: { t: 'Designjournal: typografi, tryck, AI | Barakat Qurtas', d: 'Artiklar om kurdisk typografi, tryck, färg, motion graphics, AI och foto från Barakat Qurtas, grafisk designer i Erbil, med mätningar och källor.' },
    contact: { t: 'Anlita en grafisk designer i Erbil | Barakat Qurtas', d: 'Starta ett projekt för logotyp, varumärkesidentitet, bokomslag eller affisch med Barakat Qurtas i Erbil. E-post eller WhatsApp; svar inom 48 timmar.' },
    behance: { t: 'Behance-projekt | Barakat Qurtas, grafisk designer', d: 'Alla Behance-projekt av Barakat Qurtas, grafisk designer i Erbil, sida för sida: varumärkesidentitet, bokomslag, affischer, fotografi och webbplatser.' }
  }
};

/* The browser's title keys: the room a title belongs to, as main.js names it. */
export const SEARCH_TITLE_ROOMS = { portfolio: 'design', blog: 'blog', bio: 'bio', contact: 'contact', behance: 'behance' };
export const SEARCH_TITLE_TABS = ['logo', 'official', 'book', 'posters', 'social', 'events', 'stationery', 'image', 'video', 'other', 'certificate'];
