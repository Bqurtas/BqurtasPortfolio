/* =========================================================
   The words of /website-design, in the site's seven languages.

   Rules for editing:
   - only what a visitor can check on the three sites, or what /answers already
     promises (48 hours, half before and half after, 2 to 3 rounds of corrections);
   - no price: it depends on the pages, the languages and what the site has to do;
   - freelance material never names his employer;
   - change UPDATED, the date at the top of the page and in the sitemap, with the words.

   The apostrophes, the French spaces and the Sorani «و» are set by _typeset.js.
   ========================================================= */
import { typesetAll } from './_typeset.js';

export const WEBSITES_UPDATED = '2026-12-28';

const COPY = {
  en: {
    title: 'Website Design in Erbil, Kurdistan | Barakat Qurtas',
    description: 'Barakat Qurtas designs and builds websites in Erbil, in Kurdish, Arabic and English. Open three of them, see how the work runs and what the price depends on.',
    h1: 'Website design in Erbil',
    lede: 'I design and build websites in Kurdish, Arabic and English, with the same care for type as in my printed work. Here are three you can open on your own phone, how the work runs and what the price depends on.',
    updated: 'Updated 28 December 2026',
    skip: 'Skip to content', see: 'See the websites', prices: 'Prices and answers',
    alt: {
      phoneKu: 'bqurtas.com in Kurdish on a phone: four book covers on two shelves',
      phoneAr: 'Kosan Holding in Arabic on a phone: the gold mark on black',
      phoneEn: 'Sun of Erbil in English on a phone: the front page',
      kosan: 'The home page of Kosan Holding on a computer: the gold mark and the line “Eleven companies. One holding.”',
      bq: 'bqurtas.com on a computer: two Kurdish book covers, open like the pages of a book',
      sun: 'The front page of Sun of Erbil on a computer: the Citadel of Erbil at night'
    },
    sitesTitle: 'Three websites you can open',
    sites: {
      kosan: {
        kind: 'Holding company', name: 'Kosan Holding',
        text: 'Eleven companies in six sectors, under one name. The logo, the stationery, a 32-page company profile and the website are one design.',
        facts: [['Languages', 'Kurdish, Arabic, English'], ['Appearance', 'Dark and light'], ['My part', 'Identity, print, website design and front-end'], ['Year', '2026']],
        open: 'Open kosanh.com', project: 'See the whole project'
      },
      bq: {
        kind: 'Portfolio and journal', name: 'bqurtas.com',
        text: 'The site you are reading: the works, the journal and the answers, in seven languages. On a phone the menu stays at the bottom, within reach of a thumb.',
        facts: [['Languages', 'Kurdish (Sorani and Kurmanji), Arabic, English, French, Turkish, Swedish'], ['Appearance', 'Light and dark'], ['My part', 'Identity, design and code'], ['Year', '2026']],
        open: 'Open the home page', project: 'See the whole project'
      },
      sun: {
        kind: 'News and opinion', name: 'Sun of Erbil',
        text: 'A news and opinion site from Erbil, set in type and built to be read. I am its Technical and Art Director.',
        facts: [['Language', 'English'], ['My part', 'Technical and art direction'], ['Opening day', '3 January 2027']],
        open: 'Open sunoferbil.com'
      }
    },
    checksTitle: 'What you can check in them',
    checks: [
      ['On a phone and on a large screen', 'Open any of them on your phone. The page is laid out again for the small screen, not only made smaller.'],
      ['Kurdish, Arabic and Latin type', 'Kurdish and Arabic pages run from right to left, menus and buttons included, in letters made for those scripts.'],
      ['An address for every language', 'bqurtas.com/ku and bqurtas.com/ar are pages of their own, so a search in Kurdish can lead to the Kurdish page.'],
      ['Light and dark', 'Kosan Holding and bqurtas.com have a light and a dark appearance. One button changes it.'],
      ['One design on paper and on screen', 'The gold mark of Kosan Holding is the same on the business card, in the printed profile and on the website.'],
      ['Code written by hand', 'bqurtas.com is written in HTML, CSS and JavaScript, without a ready-made template.']
    ],
    stepsTitle: 'How the work runs',
    steps: [
      ['You send the details', 'What the site is for, the pages and languages it needs, and your date. You get an answer within 48 hours.'],
      ['You get a price and a date', 'The price follows the pages, the languages and what the site has to do. Half of it is paid before the work starts.'],
      ['We agree on colours and style', 'First comes a moodboard, so that I know your taste before the design begins.'],
      ['You see the design', '2 to 3 rounds of corrections are free, until we reach the final result.'],
      ['You approve it', 'The other half is paid after your final approval and before the source files are sent.']
    ],
    questionsTitle: 'Questions about websites',
    questions: {
      'website-price': ['How much does a website cost in Erbil?', 'Three things decide it: the number of pages, the number of languages and what the site has to do. A few pages in one language cost less than a catalogue in three, so no fixed price is given here. Send me those three details and you get an exact quote.'],
      'website-languages': ['Can my website be in Kurdish, Arabic and English?', 'Yes. Kosan Holding is in these three languages and this site is in seven. Every language has its own address, and Kurdish and Arabic are laid out from right to left.'],
      'website-time': ['How long does a website take?', 'It depends on the same three things, and on when the texts and pictures are ready. You get a fixed date before the work starts.'],
      'website-prepare': ['What should I prepare?', 'Your logo as a vector file (AI, SVG or PDF), the texts in every language, your photographs, and two or three websites you like. If something is missing, say so in your message.'],
      'website-logo': ['I have no logo yet. Can you make both?', 'Yes, and that is the better way: the logo, the colours and the type are decided once, for paper and for the screen.', 'What a logo or an identity costs'],
      'website-place': ['Do you work outside Erbil?', 'Yes, everywhere in Kurdistan and Iraq, and remotely for clients in other countries.']
    }
  },

  ku: {
    title: 'دیزاینی وێبسایت لە هەولێر، کوردستان | بەرەکات قورتاس',
    description: 'بەرەکات قورتاس لە هەولێر وێبسایت بە کوردی، عەرەبی و ئینگلیزی دیزاین دەکات و دروستی دەکات. سێیان بکەرەوە و ببینە کارەکە چۆن دەڕوات و نرخەکەی چۆن دیاری دەکرێت.',
    h1: 'دیزاینی وێبسایت لە هەولێر',
    lede: 'وێبسایت بە کوردی، عەرەبی و ئینگلیزی دیزاین دەکەم و دروستی دەکەم، بە هەمان وردی کە لە کارە چاپکراوەکانمدایە. لێرەدا سێ وێبسایت دەبینیت کە دەتوانیت لە مۆبایلەکەی خۆتدا بیانکەیتەوە، لەگەڵ هەنگاوەکانی کار و ئەوەی نرخەکە دیاری دەکات.',
    updated: 'نوێکراوەتەوە: ٢٨ی کانوونی یەکەمی ٢٠٢٦',
    skip: 'بازدان بۆ ناوەڕۆک', see: 'وێبسایتەکان ببینە', prices: 'نرخ و وەڵامەکان',
    alt: {
      phoneKu: 'bqurtas.com بە کوردی لە مۆبایلدا: چوار بەرگی کتێب لە دوو ڕیزدا',
      phoneAr: 'کۆسان هۆڵدینگ بە عەرەبی لە مۆبایلدا: نیشانە زێڕینەکە لەسەر ڕەش',
      phoneEn: 'سەن ئۆف ئەربیل بە ئینگلیزی لە مۆبایلدا: پەڕەی یەکەم',
      kosan: 'پەڕەی سەرەتای کۆسان هۆڵدینگ لە کۆمپیوتەردا: نیشانە زێڕینەکە و دێڕی «یازدە کۆمپانیا، یەک هۆڵدینگ» بە ئینگلیزی',
      bq: 'bqurtas.com لە کۆمپیوتەردا: دوو بەرگی کتێبی کوردی، وەک کتێبێکی کراوە',
      sun: 'پەڕەی یەکەمی سەن ئۆف ئەربیل لە کۆمپیوتەردا: قەڵای هەولێر لە شەودا'
    },
    sitesTitle: 'سێ وێبسایت کە دەتوانیت بیانکەیتەوە',
    sites: {
      kosan: {
        kind: 'کۆمپانیای هۆڵدینگ', name: 'کۆسان هۆڵدینگ',
        text: 'یازدە کۆمپانیا لە شەش بواردا، لەژێر یەک ناودا. لۆگۆ، کاغەزی فەرمی، پرۆفایلێکی ٣٢ لاپەڕەیی و وێبسایتەکە یەک دیزاینن.',
        facts: [['زمانەکان', 'کوردی، عەرەبی، ئینگلیزی'], ['ڕووکار', 'تاریک و ڕووناک'], ['کاری من', 'ناسنامە، چاپەمەنی، دیزاین و کۆدی وێبسایت'], ['ساڵ', '٢٠٢٦']],
        open: 'kosanh.com بکەرەوە', project: 'هەموو پڕۆژەکە ببینە'
      },
      bq: {
        kind: 'پۆرتفۆلیۆ و گۆڤار', name: 'bqurtas.com',
        text: 'ئەو وێبسایتەی ئێستا دەیخوێنیتەوە: کارەکان، گۆڤارەکە و وەڵامەکان، بە حەوت زمان. لە مۆبایلدا مینیوەکە لە خوارەوەیە و پەنجەی گەورە پێی دەگات.',
        facts: [['زمانەکان', 'کوردی (سۆرانی و کرمانجی)، عەرەبی، ئینگلیزی، فەرەنسی، تورکی، سویدی'], ['ڕووکار', 'ڕووناک و تاریک'], ['کاری من', 'ناسنامە، دیزاین و کۆد'], ['ساڵ', '٢٠٢٦']],
        open: 'پەڕەی سەرەتا بکەرەوە', project: 'هەموو پڕۆژەکە ببینە'
      },
      sun: {
        kind: 'هەواڵ و بۆچوون', name: 'سەن ئۆف ئەربیل',
        text: 'ماڵپەڕێکی هەواڵ و بۆچوونە لە هەولێرەوە، بۆ خوێندنەوە دروستکراوە. من بەڕێوەبەری تەکنیکی و هونەریی ئەو ماڵپەڕەم.',
        facts: [['زمان', 'ئینگلیزی'], ['کاری من', 'بەڕێوەبردنی تەکنیکی و هونەری'], ['ڕۆژی کردنەوە', '٣ی کانوونی دووەمی ٢٠٢٧']],
        open: 'sunoferbil.com بکەرەوە'
      }
    },
    checksTitle: 'ئەوەی خۆت دەتوانیت تێیاندا ببینیت',
    checks: [
      ['لە مۆبایل و لە شاشەی گەورەدا', 'هەر کامیان لە مۆبایلەکەتدا بکەرەوە. پەڕەکە بۆ شاشەی بچووک سەرلەنوێ ڕێکخراوەتەوە، نەک تەنها بچووک کرابێتەوە.'],
      ['پیتی کوردی، عەرەبی و لاتینی', 'پەڕەی کوردی و عەرەبی لە ڕاستەوە بۆ چەپ دەڕوات، مینیو و دوگمەکانیش، بەو فۆنتانەی بۆ ئەم پیتانە دروستکراون.'],
      ['ناونیشانی تایبەت بە هەر زمانێک', 'bqurtas.com/ku و bqurtas.com/ar هەریەکەیان پەڕەیەکی سەربەخۆیە، بۆیە گەڕان بە کوردی دەتوانێت بتگەیەنێتە پەڕە کوردییەکە.'],
      ['ڕووناک و تاریک', 'کۆسان هۆڵدینگ و bqurtas.com ڕووکاری ڕووناک و تاریکیان هەیە و بە یەک دوگمە دەگۆڕدرێن.'],
      ['یەک دیزاین لەسەر کاغەز و لە شاشەدا', 'نیشانە زێڕینەکەی کۆسان هۆڵدینگ لەسەر کارتی ناو، لە پرۆفایلە چاپکراوەکەدا و لە وێبسایتەکەدا هەر هەمانە.'],
      ['کۆدی بە دەست نووسراو', 'bqurtas.com بە HTML، CSS و JavaScript نووسراوە، بێ قاڵبی ئامادە.']
    ],
    stepsTitle: 'کارەکە چۆن بەڕێوە دەچێت',
    steps: [
      ['زانیارییەکان دەنێریت', 'وێبسایتەکە بۆ چییە، چ پەڕە و زمانێکی پێویستە و تا کەی دەتەوێت. لە ماوەی ٤٨ کاتژمێردا وەڵامت دەدرێتەوە.'],
      ['نرخ و کاتی تەواوبوون وەردەگریت', 'نرخەکە بەپێی پەڕەکان، زمانەکان و کاری وێبسایتەکە دەبێت. نیوەی پێش دەستپێکردن دەدرێت.'],
      ['لەسەر ڕەنگ و ستایل ڕێک دەکەوین', 'سەرەتا موودبۆردێک دیاری دەکەین، تاکو پێش دیزاینەکە سەلیقەکەت بزانم.'],
      ['دیزاینەکە دەبینیت', '٢ بۆ ٣ جار دەستکاری بەخۆڕایی دەکەم، تا دەگەینە ئەنجامی کۆتایی.'],
      ['پەسەندی دەکەیت', 'نیوەکەی تری نرخەکە دوای پەسەندکردنی کۆتایی و پێش ناردنی فایلە ڕەسەنەکان دەدرێت.']
    ],
    questionsTitle: 'پرسیارەکانی وێبسایت',
    questions: {
      'website-price': ['وێبسایت لە هەولێر چەندی تێدەچێت؟', 'سێ شت دیاری دەکەن: ژمارەی پەڕەکان، ژمارەی زمانەکان و ئەوەی وێبسایتەکە دەبێت بیکات. چەند پەڕەیەک بە یەک زمان هەرزانترە لە کاتالۆگێک بە سێ زمان، بۆیە لێرەدا نرخی جێگیر نەنووسراوە. ئەو سێ زانیارییەم بۆ بنێرە و نرخی ورد وەردەگریت.'],
      'website-languages': ['دەکرێت وێبسایتەکەم بە کوردی، عەرەبی و ئینگلیزی بێت؟', 'بەڵێ. کۆسان هۆڵدینگ بەم سێ زمانەیە و ئەم وێبسایتە بە حەوت زمانە. هەر زمانێک ناونیشانی خۆی هەیە، کوردی و عەرەبیش لە ڕاستەوە بۆ چەپ ڕێکخراون.'],
      'website-time': ['وێبسایتێک چەند کاتی دەوێت؟', 'بەندە بە هەمان ئەو سێ شتە، هەروەها بەوەی دەق و وێنەکان کەی ئامادە دەبن. پێش دەستپێکردن کاتێکی دیاریکراوت دەدەمێ.'],
      'website-prepare': ['چی ئامادە بکەم؟', 'لۆگۆکەت بە فایلی ڤێکتەر (AI، SVG یان PDF)، دەقەکان بە هەموو زمانەکان، وێنەکانت و دوو یان سێ وێبسایت کە بەدڵتن. ئەگەر شتێکت لەبەردەست نییە، لە نامەکەتدا بینووسە.'],
      'website-logo': ['هێشتا لۆگۆم نییە. دەکرێت هەردووکیان دروست بکەیت؟', 'بەڵێ، ئەوە باشتریشە: لۆگۆ، ڕەنگ و فۆنت یەک جار دیاری دەکرێن، بۆ کاغەز و بۆ شاشە.', 'نرخی لۆگۆ و ناسنامە'],
      'website-place': ['لە دەرەوەی هەولێر کار دەکەیت؟', 'بەڵێ، لە سەرانسەری کوردستان و عێراق، هەروەها لە دوورەوە بۆ کڕیارانی وڵاتانی تر.']
    }
  },

  kmr: {
    title: 'Sêwirana Malperê li Hewlêrê, Kurdistan | Barakat Qurtas',
    description: 'Barakat Qurtas li Hewlêrê malperan bi kurdî, erebî û îngilîzî disêwirîne û çêdike. Sêyan ji wan veke û bibîne kar çawa dimeşe û biha bi çi ve girêdayî ye.',
    h1: 'Sêwirana malperê li Hewlêrê',
    lede: 'Ez malperan bi kurdî, erebî û îngilîzî disêwirînim û çêdikim, bi heman baldariya karên xwe yên çapkirî. Li vir sê malper hene ku tu dikarî li ser telefona xwe vekî, û her weha gavên kar û tiştên ku biha diyar dikin.',
    updated: 'Nûkirin: 28ê Kanûna Yekem 2026',
    skip: 'Here naverokê', see: 'Malperan bibîne', prices: 'Biha û bersiv',
    alt: {
      phoneKu: 'bqurtas.com bi soranî li ser telefonê: çar bergên pirtûkan di du rêzan de',
      phoneAr: 'Kosan Holding bi erebî li ser telefonê: nîşana zêrîn li ser reş',
      phoneEn: 'Sun of Erbil bi îngilîzî li ser telefonê: rûpela yekem',
      kosan: 'Rûpela destpêkê ya Kosan Holdingê li ser komputerê: nîşana zêrîn û rêza “Eleven companies. One holding.”',
      bq: 'bqurtas.com li ser komputerê: du bergên pirtûkên kurdî, wek pirtûkeke vekirî',
      sun: 'Rûpela yekem a Sun of Erbil li ser komputerê: Keleha Hewlêrê di şevê de'
    },
    sitesTitle: 'Sê malperên ku tu dikarî vekî',
    sites: {
      kosan: {
        kind: 'Holding', name: 'Kosan Holding',
        text: 'Yazdeh şîrket di şeş waran de, di bin yek navî de. Logo, kaxezên fermî, profîleke 32 rûpelî û malper yek sêwiran in.',
        facts: [['Ziman', 'Kurdî, erebî, îngilîzî'], ['Rûkar', 'Tarî û ronî'], ['Karê min', 'Nasname, çap, sêwiran û koda malperê'], ['Sal', '2026']],
        open: 'kosanh.com veke', project: 'Hemû projeyê bibîne'
      },
      bq: {
        kind: 'Portfolyo û kovar', name: 'bqurtas.com',
        text: 'Malpera ku tu niha dixwînî: kar, kovar û bersiv, bi heft zimanan. Li ser telefonê menu li jêr dimîne û tiliya mezin digihîje wê.',
        facts: [['Ziman', 'Kurdî (soranî û kurmancî), erebî, îngilîzî, fransî, tirkî, swêdî'], ['Rûkar', 'Ronî û tarî'], ['Karê min', 'Nasname, sêwiran û kod'], ['Sal', '2026']],
        open: 'Rûpela destpêkê veke', project: 'Hemû projeyê bibîne'
      },
      sun: {
        kind: 'Nûçe û raman', name: 'Sun of Erbil',
        text: 'Malpereke nûçe û ramanê ye ji Hewlêrê, ji bo xwendinê hatiye çêkirin. Ez Rêveberê wê yê Teknîkî û Hunerî me.',
        facts: [['Ziman', 'Îngilîzî'], ['Karê min', 'Rêveberiya teknîkî û hunerî'], ['Roja vekirinê', '3yê Kanûna Duyem 2027']],
        open: 'sunoferbil.com veke'
      }
    },
    checksTitle: 'Tiştên ku tu bi xwe dikarî tê de bibînî',
    checks: [
      ['Li ser telefonê û li ser ekrana mezin', 'Kîjanê dixwazî li ser telefona xwe veke. Rûpel ji bo ekrana biçûk ji nû ve hatiye rêzkirin, ne tenê hatiye biçûkkirin.'],
      ['Tîpên kurdî, erebî û latînî', 'Rûpelên soranî û erebî ji rastê ber bi çepê ve diçin, menu û bişkok jî, bi fontên ku ji bo van tîpan hatine çêkirin.'],
      ['Navnîşanek ji bo her zimanî', 'bqurtas.com/kmr û bqurtas.com/ku rûpelên serbixwe ne, lewma lêgerîneke bi kurdî dikare te bigihîne rûpela kurdî.'],
      ['Ronî û tarî', 'Kosan Holding û bqurtas.com xwedî rûkareke ronî û yeke tarî ne. Bi bişkokekê diguhere.'],
      ['Yek sêwiran li ser kaxezê û li ser ekranê', 'Nîşana zêrîn a Kosan Holdingê li ser karta navî, di profîla çapkirî de û li ser malperê yek e.'],
      ['Koda bi destan nivîsandî', 'bqurtas.com bi HTML, CSS û JavaScript hatiye nivîsandin, bê şablona amade.']
    ],
    stepsTitle: 'Kar çawa dimeşe',
    steps: [
      ['Tu agahiyan dişînî', 'Malper ji bo çi ye, kîjan rûpel û ziman pêwîst in û heta kengî. Di 48 saetan de bersiv tê dayîn.'],
      ['Tu biha û demê distînî', 'Biha li gorî rûpel, ziman û karê malperê ye. Nîvê wî berî destpêkê tê dayîn.'],
      ['Em li ser reng û şêwazê li hev dikin', 'Pêşî moodboardek tê amadekirin, da ku ez berî sêwiranê zewqa te bizanim.'],
      ['Tu sêwiranê dibînî', '2 heta 3 guhertin belaş in, heta em digihîjin encama dawî.'],
      ['Tu wê dipejirînî', 'Nîvê mayî piştî pejirandina dawî û berî şandina dosyeyên resen tê dayîn.']
    ],
    questionsTitle: 'Pirsên li ser malperan',
    questions: {
      'website-price': ['Malperek li Hewlêrê bi çend e?', 'Sê tişt wê diyar dikin: hejmara rûpelan, hejmara zimanan û karê ku divê malper bike. Çend rûpelên bi yek zimanî ji katalogeke bi sê zimanan erzantir in, lewma li vir bihayekî sabît nehatiye nivîsandin. Van her sê agahiyan ji min re bişîne û bihayekî rast werbigire.'],
      'website-languages': ['Malpera min dikare bi kurdî, erebî û îngilîzî be?', 'Erê. Kosan Holding bi van sê zimanan e û ev malper bi heft zimanan e. Her ziman xwedî navnîşana xwe ye, soranî û erebî jî ji rastê ber bi çepê ve hatine rêzkirin.'],
      'website-time': ['Malperek çiqas dem digire?', 'Bi heman sê tiştan ve girêdayî ye, û bi wê yekê ku nivîs û wêne kengî amade dibin. Berî destpêkê ez demeke diyarkirî didim te.'],
      'website-prepare': ['Divê ez çi amade bikim?', 'Logoya xwe wek dosyeya vektorî (AI, SVG an PDF), nivîsan bi her zimanî, wêneyên xwe û du an sê malperên ku bi dilê te ne. Heke tiştek kêm be, di peyama xwe de binivîse.'],
      'website-logo': ['Hê logoya min tune. Tu dikarî herduyan çêkî?', 'Erê, û ev çêtir e: logo, reng û tîp carekê tên diyarkirin, ji bo kaxezê û ji bo ekranê.', 'Bihayê logo û nasnameyê'],
      'website-place': ['Tu li derveyî Hewlêrê dixebitî?', 'Erê, li seranserê Kurdistan û Iraqê, û ji dûr ve ji bo xerîdarên welatên din.']
    }
  },

  ar: {
    title: 'تصميم مواقع في أربيل، كردستان | بركات قرطاس',
    description: 'يصمّم بركات قرطاس المواقع الإلكترونية ويبنيها في أربيل، بالكردية والعربية والإنجليزية. افتح ثلاثة منها، وتعرّف على سير العمل وعلى ما يحدد السعر.',
    h1: 'تصميم مواقع إلكترونية في أربيل',
    lede: 'أصمّم المواقع الإلكترونية وأبنيها بالكردية والعربية والإنجليزية، بالعناية نفسها التي أوليها للخط في أعمالي المطبوعة. هنا ثلاثة مواقع يمكنك فتحها على هاتفك، ثم خطوات العمل وما يحدد السعر.',
    updated: 'آخر تحديث: ٢٨ كانون الأول ٢٠٢٦',
    skip: 'تخطَّ إلى المحتوى', see: 'شاهد المواقع', prices: 'الأسعار والأجوبة',
    alt: {
      phoneKu: 'موقع bqurtas.com بالكردية على الهاتف: أربعة أغلفة كتب في صفين',
      phoneAr: 'موقع Kosan Holding بالعربية على الهاتف: العلامة الذهبية على خلفية سوداء',
      phoneEn: 'موقع Sun of Erbil بالإنجليزية على الهاتف: الصفحة الأولى',
      kosan: 'الصفحة الرئيسية لموقع Kosan Holding على الحاسوب: العلامة الذهبية وعبارة «إحدى عشرة شركة، مجموعة واحدة» بالإنجليزية',
      bq: 'موقع bqurtas.com على الحاسوب: غلافا كتابين كرديين كأنهما كتاب مفتوح',
      sun: 'الصفحة الأولى لموقع Sun of Erbil على الحاسوب: قلعة أربيل ليلًا'
    },
    sitesTitle: 'ثلاثة مواقع يمكنك فتحها',
    sites: {
      kosan: {
        kind: 'شركة قابضة', name: 'Kosan Holding',
        text: 'إحدى عشرة شركة في ستة قطاعات، تحت اسم واحد. الشعار والأوراق الرسمية وملف تعريفي من ٣٢ صفحة والموقع كلها تصميم واحد.',
        facts: [['اللغات', 'الكردية، العربية، الإنجليزية'], ['المظهر', 'داكن وفاتح'], ['عملي', 'الهوية والمطبوعات وتصميم الموقع وبرمجة واجهته'], ['السنة', '٢٠٢٦']],
        open: 'افتح kosanh.com', project: 'شاهد المشروع كاملًا'
      },
      bq: {
        kind: 'معرض أعمال ومجلة', name: 'bqurtas.com',
        text: 'الموقع الذي تقرؤه الآن: الأعمال والمجلة والأجوبة، بسبع لغات. وعلى الهاتف تبقى القائمة في الأسفل، في متناول الإبهام.',
        facts: [['اللغات', 'الكردية (السورانية والكرمانجية)، العربية، الإنجليزية، الفرنسية، التركية، السويدية'], ['المظهر', 'فاتح وداكن'], ['عملي', 'الهوية والتصميم والبرمجة'], ['السنة', '٢٠٢٦']],
        open: 'افتح الصفحة الرئيسية', project: 'شاهد المشروع كاملًا'
      },
      sun: {
        kind: 'أخبار ورأي', name: 'Sun of Erbil',
        text: 'موقع أخبار ورأي من أربيل، بُني ليُقرأ. أنا مديره التقني والفني.',
        facts: [['اللغة', 'الإنجليزية'], ['عملي', 'الإدارة التقنية والفنية'], ['يوم الافتتاح', '٣ كانون الثاني ٢٠٢٧']],
        open: 'افتح sunoferbil.com'
      }
    },
    checksTitle: 'ما يمكنك أن تراه فيها بنفسك',
    checks: [
      ['على الهاتف وعلى الشاشة الكبيرة', 'افتح أيًّا منها على هاتفك: الصفحة مرتّبة من جديد للشاشة الصغيرة، لا مصغّرة فحسب.'],
      ['الخط الكردي والعربي واللاتيني', 'تسير الصفحات الكردية والعربية من اليمين إلى اليسار، ومعها القوائم والأزرار، بخطوط صُنعت لهذه الحروف.'],
      ['عنوان لكل لغة', 'الصفحتان bqurtas.com/ar وbqurtas.com/ku مستقلتان، ولذلك يمكن للبحث بالعربية أن يصل إلى الصفحة العربية.'],
      ['فاتح وداكن', 'لموقعَي Kosan Holding وbqurtas.com مظهر فاتح وآخر داكن، يتبدّلان بزر واحد.'],
      ['تصميم واحد على الورق وعلى الشاشة', 'علامة Kosan Holding الذهبية هي نفسها على بطاقة العمل وفي الملف المطبوع وعلى الموقع.'],
      ['شيفرة مكتوبة يدويًا', 'كُتب موقع bqurtas.com بلغات HTML وCSS وJavaScript، من دون قالب جاهز.']
    ],
    stepsTitle: 'كيف يسير العمل',
    steps: [
      ['ترسل التفاصيل', 'الغرض من الموقع، والصفحات واللغات التي يحتاجها، والموعد الذي تريده. يصلك الرد خلال ٤٨ ساعة.'],
      ['تستلم السعر والموعد', 'يتبع السعر عدد الصفحات واللغات وما يُطلب من الموقع. ويُدفع نصفه قبل بدء العمل.'],
      ['نتفق على الألوان والأسلوب', 'نبدأ بموودبورد، لأعرف ذوقك قبل التصميم.'],
      ['ترى التصميم', 'التعديلات مجانية من ٢ إلى ٣ مرات، حتى نصل إلى النتيجة النهائية.'],
      ['توافق عليه', 'يُدفع النصف الآخر بعد موافقتك النهائية وقبل إرسال الملفات الأصلية.']
    ],
    questionsTitle: 'أسئلة عن المواقع',
    questions: {
      'website-price': ['كم يكلّف تصميم موقع في أربيل؟', 'تحدده ثلاثة أشياء: عدد الصفحات، وعدد اللغات، وما يُطلب من الموقع. بضع صفحات بلغة واحدة أقل كلفة من كتالوج بثلاث لغات، ولذلك لا يُذكر هنا سعر ثابت. أرسل إليّ هذه التفاصيل الثلاثة لتحصل على عرض سعر دقيق.'],
      'website-languages': ['هل يمكن أن يكون موقعي بالكردية والعربية والإنجليزية؟', 'نعم. موقع Kosan Holding بهذه اللغات الثلاث، وهذا الموقع بسبع لغات. لكل لغة عنوانها، والكردية والعربية مرتّبتان من اليمين إلى اليسار.'],
      'website-time': ['كم يستغرق بناء الموقع؟', 'يعتمد ذلك على الأشياء الثلاثة نفسها، وعلى موعد جاهزية النصوص والصور. وتحصل على موعد محدد قبل بدء العمل.'],
      'website-prepare': ['ماذا أجهّز؟', 'شعارك كملف فيكتور (AI أو SVG أو PDF)، والنصوص بكل اللغات، وصورك، وموقعين أو ثلاثة تعجبك. وإن نقصك شيء فاذكره في رسالتك.'],
      'website-logo': ['ليس لديّ شعار بعد. هل تصمّم الاثنين معًا؟', 'نعم، وهذا أفضل: يُحدَّد الشعار والألوان والخطوط مرة واحدة، للورق وللشاشة.', 'أسعار الشعار والهوية'],
      'website-place': ['هل تعمل خارج أربيل؟', 'نعم، في جميع أنحاء كردستان والعراق، وعن بُعد لعملاء في بلدان أخرى.']
    }
  },

  fr: {
    title: 'Création de site web à Erbil, Kurdistan | Barakat Qurtas',
    description: 'Barakat Qurtas conçoit et réalise des sites web à Erbil, en kurde, en arabe et en anglais. Trois sites à ouvrir, les étapes du travail et ce qui fait le prix.',
    h1: 'Création de site web à Erbil',
    lede: 'Je conçois et réalise des sites web en kurde, en arabe et en anglais, avec le même soin de la lettre que dans mes imprimés. Voici trois sites à ouvrir sur votre téléphone, les étapes du travail et ce qui fait le prix.',
    updated: 'Mis à jour le 28 décembre 2026',
    skip: 'Aller au contenu', see: 'Voir les sites', prices: 'Tarifs et réponses',
    alt: {
      phoneKu: 'bqurtas.com en kurde sur un téléphone : quatre couvertures de livres sur deux rangées',
      phoneAr: 'Kosan Holding en arabe sur un téléphone : le signe doré sur fond noir',
      phoneEn: 'Sun of Erbil en anglais sur un téléphone : la une',
      kosan: 'La page d’accueil de Kosan Holding sur un ordinateur : le signe doré et la phrase « Eleven companies. One holding. »',
      bq: 'bqurtas.com sur un ordinateur : deux couvertures de livres kurdes, comme un livre ouvert',
      sun: 'La une de Sun of Erbil sur un ordinateur : la citadelle d’Erbil la nuit'
    },
    sitesTitle: 'Trois sites à ouvrir',
    sites: {
      kosan: {
        kind: 'Holding', name: 'Kosan Holding',
        text: 'Onze sociétés dans six secteurs, sous un seul nom. Le logo, la papeterie, une brochure de 32 pages et le site forment un seul design.',
        facts: [['Langues', 'Kurde, arabe, anglais'], ['Apparence', 'Sombre et claire'], ['Mon rôle', 'Identité, imprimés, design et intégration du site'], ['Année', '2026']],
        open: 'Ouvrir kosanh.com', project: 'Voir tout le projet'
      },
      bq: {
        kind: 'Portfolio et journal', name: 'bqurtas.com',
        text: 'Le site que vous lisez : les travaux, le journal et les réponses, en sept langues. Sur un téléphone, le menu reste en bas, à portée du pouce.',
        facts: [['Langues', 'Kurde (sorani et kurmancî), arabe, anglais, français, turc, suédois'], ['Apparence', 'Claire et sombre'], ['Mon rôle', 'Identité, design et code'], ['Année', '2026']],
        open: 'Ouvrir la page d’accueil', project: 'Voir tout le projet'
      },
      sun: {
        kind: 'Actualité et opinion', name: 'Sun of Erbil',
        text: 'Un site d’actualité et d’opinion d’Erbil, composé pour être lu. J’en suis le directeur technique et artistique.',
        facts: [['Langue', 'Anglais'], ['Mon rôle', 'Direction technique et artistique'], ['Ouverture', '3 janvier 2027']],
        open: 'Ouvrir sunoferbil.com'
      }
    },
    checksTitle: 'Ce que vous pouvez y vérifier',
    checks: [
      ['Sur téléphone et sur grand écran', 'Ouvrez-en un sur votre téléphone : la page est recomposée pour le petit écran, pas seulement réduite.'],
      ['Les écritures kurde, arabe et latine', 'Les pages en sorani et en arabe se lisent de droite à gauche, menus et boutons compris, dans des caractères faits pour ces écritures.'],
      ['Une adresse par langue', 'bqurtas.com/fr et bqurtas.com/ku sont des pages à part entière : une recherche en kurde peut mener à la page kurde.'],
      ['Clair et sombre', 'Kosan Holding et bqurtas.com ont une apparence claire et une apparence sombre. Un bouton suffit pour en changer.'],
      ['Un seul design, sur papier et à l’écran', 'Le signe doré de Kosan Holding est le même sur la carte de visite, dans la brochure imprimée et sur le site.'],
      ['Un code écrit à la main', 'bqurtas.com est écrit en HTML, CSS et JavaScript, sans modèle tout fait.']
    ],
    stepsTitle: 'Comment se déroule le travail',
    steps: [
      ['Vous envoyez les informations', 'À quoi sert le site, ses pages, ses langues et votre date. Vous recevez une réponse sous 48 heures.'],
      ['Vous recevez un prix et une date', 'Le prix suit le nombre de pages, les langues et ce que le site doit faire. La moitié est payée avant le début du travail.'],
      ['Nous choisissons les couleurs et le style', 'D’abord un moodboard, pour que je connaisse votre goût avant de dessiner.'],
      ['Vous voyez le design', '2 à 3 séries de corrections sont gratuites, jusqu’au résultat final.'],
      ['Vous le validez', 'L’autre moitié est payée après votre validation finale et avant l’envoi des fichiers sources.']
    ],
    questionsTitle: 'Questions sur les sites web',
    questions: {
      'website-price': ['Combien coûte un site web à Erbil ?', 'Trois choses en décident : le nombre de pages, le nombre de langues et ce que le site doit faire. Quelques pages en une langue coûtent moins qu’un catalogue en trois : aucun tarif fixe n’est donc indiqué ici. Envoyez-moi ces trois informations et vous recevrez un devis précis.'],
      'website-languages': ['Mon site peut-il être en kurde, en arabe et en anglais ?', 'Oui. Kosan Holding existe dans ces trois langues, et ce site en sept. Chaque langue a son adresse ; le sorani et l’arabe sont composés de droite à gauche.'],
      'website-time': ['Combien de temps faut-il pour un site ?', 'Cela dépend de ces trois mêmes choses, et du moment où les textes et les images sont prêts. Vous recevez une date fixe avant le début du travail.'],
      'website-prepare': ['Que dois-je préparer ?', 'Votre logo en fichier vectoriel (AI, SVG ou PDF), les textes dans chaque langue, vos photos et deux ou trois sites qui vous plaisent. S’il manque quelque chose, dites-le dans votre message.'],
      'website-logo': ['Je n’ai pas encore de logo. Faites-vous les deux ?', 'Oui, et c’est préférable : le logo, les couleurs et les caractères sont choisis une seule fois, pour le papier et pour l’écran.', 'Le prix d’un logo ou d’une identité'],
      'website-place': ['Travaillez-vous hors d’Erbil ?', 'Oui, dans tout le Kurdistan et l’Irak, et à distance pour des clients d’autres pays.']
    }
  },

  tr: {
    title: 'Erbil’de Web Tasarım ve Web Sitesi | Barakat Qurtas',
    description: 'Barakat Qurtas Erbil’de Kürtçe, Arapça ve İngilizce web siteleri tasarlar ve kurar. Üç siteyi açın; işin nasıl yürüdüğünü ve fiyatın neye bağlı olduğunu görün.',
    h1: 'Erbil’de web tasarım',
    lede: 'Kürtçe, Arapça ve İngilizce web siteleri tasarlıyor ve kuruyorum; yazıya basılı işlerimdeki özeni gösteriyorum. Burada telefonunuzda açabileceğiniz üç site, işin adımları ve fiyatı belirleyen şeyler var.',
    updated: 'Güncelleme: 28 Aralık 2026',
    skip: 'İçeriğe geç', see: 'Siteleri görün', prices: 'Fiyatlar ve yanıtlar',
    alt: {
      phoneKu: 'Telefonda Kürtçe bqurtas.com: iki sırada dört kitap kapağı',
      phoneAr: 'Telefonda Arapça Kosan Holding: siyah üzerinde altın işaret',
      phoneEn: 'Telefonda İngilizce Sun of Erbil: ilk sayfa',
      kosan: 'Bilgisayarda Kosan Holding ana sayfası: altın işaret ve “Eleven companies. One holding.” satırı',
      bq: 'Bilgisayarda bqurtas.com: açık bir kitap gibi duran iki Kürtçe kitap kapağı',
      sun: 'Bilgisayarda Sun of Erbil’in ilk sayfası: gece Erbil Kalesi'
    },
    sitesTitle: 'Açabileceğiniz üç site',
    sites: {
      kosan: {
        kind: 'Holding', name: 'Kosan Holding',
        text: 'Altı sektörde on bir şirket, tek ad altında. Logo, kurumsal evrak, 32 sayfalık tanıtım dosyası ve site tek bir tasarımdır.',
        facts: [['Diller', 'Kürtçe, Arapça, İngilizce'], ['Görünüm', 'Koyu ve açık'], ['Benim işim', 'Kimlik, baskı, site tasarımı ve ön yüz'], ['Yıl', '2026']],
        open: 'kosanh.com’u açın', project: 'Projenin tamamını görün'
      },
      bq: {
        kind: 'Portfolyo ve günlük', name: 'bqurtas.com',
        text: 'Şu an okuduğunuz site: işler, günlük ve yanıtlar, yedi dilde. Telefonda menü altta, başparmağın erişebileceği yerde durur.',
        facts: [['Diller', 'Kürtçe (Sorani ve Kurmanci), Arapça, İngilizce, Fransızca, Türkçe, İsveççe'], ['Görünüm', 'Açık ve koyu'], ['Benim işim', 'Kimlik, tasarım ve kod'], ['Yıl', '2026']],
        open: 'Ana sayfayı açın', project: 'Projenin tamamını görün'
      },
      sun: {
        kind: 'Haber ve görüş', name: 'Sun of Erbil',
        text: 'Erbil’den, okunmak için kurulmuş bir haber ve görüş sitesi. Sitenin Teknik ve Sanat Yönetmeniyim.',
        facts: [['Dil', 'İngilizce'], ['Benim işim', 'Teknik ve sanat yönetimi'], ['Açılış günü', '3 Ocak 2027']],
        open: 'sunoferbil.com’u açın'
      }
    },
    checksTitle: 'Bu sitelerde kendiniz görebilecekleriniz',
    checks: [
      ['Telefonda ve büyük ekranda', 'Birini telefonunuzda açın: sayfa küçük ekran için yeniden düzenlenmiştir, yalnızca küçültülmemiştir.'],
      ['Kürt, Arap ve Latin yazısı', 'Sorani ve Arapça sayfalar, menüleri ve düğmeleriyle birlikte, bu yazılar için yapılmış harflerle sağdan sola akar.'],
      ['Her dile ayrı adres', 'bqurtas.com/tr ve bqurtas.com/ku başlı başına sayfalardır; Kürtçe bir arama Kürtçe sayfaya ulaşabilir.'],
      ['Açık ve koyu', 'Kosan Holding ve bqurtas.com sitelerinin açık ve koyu görünümü vardır. Tek düğmeyle değişir.'],
      ['Kâğıtta ve ekranda tek tasarım', 'Kosan Holding’in altın işareti kartvizitte, basılı dosyada ve sitede aynıdır.'],
      ['Elle yazılmış kod', 'bqurtas.com, hazır şablon kullanılmadan HTML, CSS ve JavaScript ile yazılmıştır.']
    ],
    stepsTitle: 'İş nasıl yürür',
    steps: [
      ['Bilgileri gönderirsiniz', 'Sitenin ne için olduğunu, hangi sayfa ve dilleri istediğinizi ve tarihinizi yazın. 48 saat içinde yanıt alırsınız.'],
      ['Fiyatı ve tarihi alırsınız', 'Fiyat sayfalara, dillere ve sitenin ne yapacağına göre belirlenir. Yarısı işe başlamadan önce ödenir.'],
      ['Renk ve tarzda anlaşırız', 'Önce bir moodboard hazırlarız; böylece tasarımdan önce zevkinizi öğrenirim.'],
      ['Tasarımı görürsünüz', 'Son hâline ulaşana kadar 2 ile 3 düzeltme turu ücretsizdir.'],
      ['Onaylarsınız', 'Diğer yarısı son onayınızdan sonra, kaynak dosyalar gönderilmeden önce ödenir.']
    ],
    questionsTitle: 'Web siteleri hakkında sorular',
    questions: {
      'website-price': ['Erbil’de bir web sitesi ne kadar tutar?', 'Bunu üç şey belirler: sayfa sayısı, dil sayısı ve sitenin ne yapacağı. Tek dilde birkaç sayfa, üç dilde bir katalogdan daha az tutar; bu yüzden burada sabit bir fiyat verilmez. Bu üç bilgiyi bana gönderin, net bir teklif alın.'],
      'website-languages': ['Sitem Kürtçe, Arapça ve İngilizce olabilir mi?', 'Evet. Kosan Holding bu üç dilde, bu site ise yedi dilde. Her dilin kendi adresi vardır; Sorani ve Arapça sağdan sola düzenlenir.'],
      'website-time': ['Bir web sitesi ne kadar sürer?', 'Aynı üç şeye ve metinlerle görsellerin ne zaman hazır olacağına bağlıdır. İşe başlamadan önce kesin bir tarih alırsınız.'],
      'website-prepare': ['Ne hazırlamalıyım?', 'Vektör dosyası olarak logonuzu (AI, SVG veya PDF), her dildeki metinleri, fotoğraflarınızı ve beğendiğiniz iki üç siteyi. Eksik bir şey varsa mesajınızda belirtin.'],
      'website-logo': ['Henüz logom yok. İkisini birlikte yapar mısınız?', 'Evet, hatta böylesi daha iyi: logo, renkler ve yazı karakteri, kâğıt ve ekran için bir kez belirlenir.', 'Logo ve kimlik fiyatları'],
      'website-place': ['Erbil dışında çalışıyor musunuz?', 'Evet, Kürdistan ve Irak genelinde; başka ülkelerdeki müşterilerle de uzaktan çalışırım.']
    }
  },

  sv: {
    title: 'Webbdesign i Erbil, Kurdistan | Barakat Qurtas',
    description: 'Barakat Qurtas formger och bygger webbplatser i Erbil på kurdiska, arabiska och engelska. Öppna tre av dem och se hur arbetet går till och vad som styr priset.',
    h1: 'Webbdesign i Erbil',
    lede: 'Jag formger och bygger webbplatser på kurdiska, arabiska och engelska, med samma omsorg om skriften som i det tryckta. Här är tre som du kan öppna i din egen telefon, stegen i arbetet och vad som styr priset.',
    updated: 'Uppdaterad 28 december 2026',
    skip: 'Hoppa till innehållet', see: 'Se webbplatserna', prices: 'Priser och svar',
    alt: {
      phoneKu: 'bqurtas.com på kurdiska i en telefon: fyra bokomslag på två rader',
      phoneAr: 'Kosan Holding på arabiska i en telefon: guldmärket på svart',
      phoneEn: 'Sun of Erbil på engelska i en telefon: förstasidan',
      kosan: 'Kosan Holdings startsida på en dator: guldmärket och raden ”Eleven companies. One holding.”',
      bq: 'bqurtas.com på en dator: två kurdiska bokomslag, som en uppslagen bok',
      sun: 'Sun of Erbils förstasida på en dator: Erbils citadell om natten'
    },
    sitesTitle: 'Tre webbplatser att öppna',
    sites: {
      kosan: {
        kind: 'Holdingbolag', name: 'Kosan Holding',
        text: 'Elva bolag i sex branscher under ett namn. Logotypen, brevpapperet, en företagsprofil på 32 sidor och webbplatsen är en och samma formgivning.',
        facts: [['Språk', 'Kurdiska, arabiska, engelska'], ['Utseende', 'Mörkt och ljust'], ['Min del', 'Identitet, tryck, webbdesign och front-end'], ['År', '2026']],
        open: 'Öppna kosanh.com', project: 'Se hela projektet'
      },
      bq: {
        kind: 'Portfölj och journal', name: 'bqurtas.com',
        text: 'Sajten du läser nu: arbetena, journalen och svaren, på sju språk. I telefonen ligger menyn längst ner, inom räckhåll för tummen.',
        facts: [['Språk', 'Kurdiska (sorani och kurmanji), arabiska, engelska, franska, turkiska, svenska'], ['Utseende', 'Ljust och mörkt'], ['Min del', 'Identitet, formgivning och kod'], ['År', '2026']],
        open: 'Öppna startsidan', project: 'Se hela projektet'
      },
      sun: {
        kind: 'Nyheter och opinion', name: 'Sun of Erbil',
        text: 'En sajt för nyheter och opinion i Erbil, byggd för att läsas. Jag är dess tekniska chef och art director.',
        facts: [['Språk', 'Engelska'], ['Min del', 'Teknisk och konstnärlig ledning'], ['Öppningsdag', '3 januari 2027']],
        open: 'Öppna sunoferbil.com'
      }
    },
    checksTitle: 'Det du själv kan se i dem',
    checks: [
      ['I telefonen och på stor skärm', 'Öppna någon av dem i telefonen. Sidan är ombruten för den lilla skärmen, inte bara förminskad.'],
      ['Kurdisk, arabisk och latinsk skrift', 'Sidorna på sorani och arabiska går från höger till vänster, menyer och knappar också, med typsnitt gjorda för de skrifterna.'],
      ['En adress för varje språk', 'bqurtas.com/sv och bqurtas.com/ku är egna sidor, så en sökning på kurdiska kan leda till den kurdiska sidan.'],
      ['Ljust och mörkt', 'Kosan Holding och bqurtas.com har ett ljust och ett mörkt utseende. En knapp växlar mellan dem.'],
      ['Samma form på papper och skärm', 'Kosan Holdings guldmärke är detsamma på visitkortet, i den tryckta profilen och på webbplatsen.'],
      ['Handskriven kod', 'bqurtas.com är skriven i HTML, CSS och JavaScript, utan färdig mall.']
    ],
    stepsTitle: 'Så går arbetet till',
    steps: [
      ['Du skickar uppgifterna', 'Vad sajten är till för, vilka sidor och språk den behöver och ditt datum. Du får svar inom 48 timmar.'],
      ['Du får ett pris och ett datum', 'Priset följer sidorna, språken och vad sajten ska göra. Hälften betalas innan arbetet börjar.'],
      ['Vi enas om färger och stil', 'Först kommer en moodboard, så att jag känner din smak innan formgivningen börjar.'],
      ['Du ser formgivningen', '2 till 3 ändringsrundor är kostnadsfria, fram till det färdiga resultatet.'],
      ['Du godkänner den', 'Den andra hälften betalas efter ditt slutliga godkännande och innan källfilerna skickas.']
    ],
    questionsTitle: 'Frågor om webbplatser',
    questions: {
      'website-price': ['Vad kostar en webbplats i Erbil?', 'Tre saker avgör: antalet sidor, antalet språk och vad webbplatsen ska göra. Några sidor på ett språk kostar mindre än en katalog på tre, så här anges inget fast pris. Skicka mig de tre uppgifterna så får du en exakt offert.'],
      'website-languages': ['Kan min webbplats vara på kurdiska, arabiska och engelska?', 'Ja. Kosan Holding finns på de tre språken och den här sajten på sju. Varje språk har sin egen adress, och sorani och arabiska går från höger till vänster.'],
      'website-time': ['Hur lång tid tar en webbplats?', 'Det beror på samma tre saker, och på när texterna och bilderna är klara. Du får ett fast datum innan arbetet börjar.'],
      'website-prepare': ['Vad ska jag förbereda?', 'Din logotyp som vektorfil (AI, SVG eller PDF), texterna på varje språk, dina bilder och två eller tre webbplatser du tycker om. Saknas något, skriv det i meddelandet.'],
      'website-logo': ['Jag har ingen logotyp än. Kan du göra båda?', 'Ja, och det är bättre så: logotyp, färger och typsnitt bestäms en gång, för papper och för skärm.', 'Vad en logotyp eller en identitet kostar'],
      'website-place': ['Arbetar du utanför Erbil?', 'Ja, i hela Kurdistan och Irak, och på distans för kunder i andra länder.']
    }
  }
};

export const WEBSITES = Object.fromEntries(Object.entries(COPY).map(([lang, page]) => [lang, typesetAll(page, lang)]));
