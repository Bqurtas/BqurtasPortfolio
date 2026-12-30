/* Translations of a journal article that have been read and corrected.

   The Studio translates an article by machine when it is saved, and nobody sees the
   result first: the World Cup article turned "both faces" into "both plants", a digital
   twin into a digital gym and human officers into humanitarian ones. What is written
   here replaces the machine's text for as long as the article itself is unchanged.
   After that the Studio's own translations apply again, because these would be of
   another text. The Studio opens the article with these words too, so its next save
   stores them.

   Kurdish is the original. Every language has its paragraphs and its numbers;
   tests/journal-translations.test.mjs checks both. */
import { typesetAll } from '../_typeset.js';

/* The words of an article as one short number (FNV-1a); spaces and line breaks do not count. */
export const fingerprint = (post) => {
  let hash = 0x811c9dc5;
  const words = ['title', 'subtitle', 'body'].map((key) => post?.[key] || '').join(' ').replace(/\s+/g, ' ').trim();
  for (const character of words) hash = Math.imul(hash ^ character.codePointAt(0), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const WORLD_CUP = {
  ku: {
    title: 'هەژموونی زیرەکیی دەستکرد لە مۆندیالی ٢٠٢٦دا',
    subtitle: 'ئەمجارە تۆپ تەنها لە دوو پێ نییە — لە نێوان گووگڵ، لینۆڤۆ و فیفادایە.',
    body: [
      'ئەمڕۆ، لە یاریگای ئەزتێکای شاری مەکسیکۆ، مۆندیالی ٢٠٢٦ بە یاریی مەکسیک و باشووری ئەفریقا دەستی پێکرد. بەڵام لە پشت ئەم دیمەنە گەورەیەوە، پێشبڕکێیەکی تری بێ‌دەنگ ڕووداوە: کۆمپانیا تەکنەلۆژییەکان مۆندیالیان کردووە بە گەورەترین تاقیکردنەوەی زیندووی زیرەکیی دەستکرد لە مێژووی وەرزشدا. ئەمجارە تۆپ تەنها لە دوو پێ نییە — لە نێوان گووگڵ، لینۆڤۆ و فیفادایە.',
      'قەبارەی ئەم پێشبڕکێیە بێ‌وێنەیە: ٤٨ تیم، ١٠٤ یاری، ١٦ شار لە سێ وڵاتی ئەمریکا، کەنەدا و مەکسیکدا. بەپێی فیفا، ٧ ملیۆن کەس ئامادە دەبن و ٦ ملیار کەس لە ماڵەوە تەماشای دەکەن. بەڕێوەبردنی یاریگایەکی ئاوا گەورە بەبێ زیرەکیی دەستکرد ئەستەمە — بۆیە فیفا ئەی‌ئایی کردووە بە ستوونی سەرەکیی هەموو شتێک.',
      'گرنگترین نوێکاری «Football AI Pro»یە. ئەمە یاریدەدەرێکی زیرەکیی دەستکردی بەرهەمهێنەرە کە لەسەر «مۆدێلی زمانی تۆپی پێی» فیفا بنیات نراوە، و هەر ٤٨ تیمەکە بە یەکسانی دەستیان پێی دەگات. ئەم ئامرازە زیاتر لە ٢٠٠٠ پێوەر و ملیۆنان خاڵی داتا لە هەر یارییەکدا شی دەکاتەوە، و ڕاهێنەران دەتوانن گۆڕانکاریی تەکتیکی لە دژی بەرامبەرەکانیان پێش یاری مۆدێل بکەن. ئامانجی ئینفانتینۆ ڕوونە: «دیموکراتیکردنی داتا» و کەمکردنەوەی جیاوازیی شیکاری لەنێوان نەتەوەکاندا — واتە تیمی هەژار و دەوڵەمەند یەک ئامرازیان هەیە.',
      'دواتر ئاڤاتاری سێ‌ڕەهەندییە. فیفا مۆدێلی سێ‌ڕەهەندیی وردی هەموو ١٢٤٨ یاریزانی دروستکردووە، و هەر سکانێک نزیکەی یەک چرکە دەخایەنێت و پێوانەی وردی ئەندامەکانی لەش تۆمار دەکات بۆ چاودێریی متمانەپێکراو لە کاتی جووڵەی خێرا یان شاراوەدا. ئەنجامەکە؟ بڕیاری خێراتری ئۆفساید، و گرافیکێکی لە ڕاستی نزیک کە بۆ شاشەی یاریگا و بینەرانی جیهانی پەخش دەکرێت بۆ ئەوەی بڕیارە ئاڵۆزەکان ئاسانتر تێبگەن.',
      'تەنانەت تۆپەکەش زیرەکە. تۆپی Trionda چیپێکی هەستەوەری ١٤ گرامی هەیە، پێویستی بە ٩٠ خولەک شارژکردنە و شەش کاتژمێر کار دەکات، و زانیاری دەربارەی هەموو جووڵەیەکی دەگەیەنێت. لەگەڵ ئەمەدا، بۆ یەکەم جار لە پێشبڕکێیەکی گەورەی فیفادا، کۆکردنەوەی داتای زیندوو بە شێوەیەکی خۆکار بەرهەم دەهێنرێت، نەک بە تۆمارکردنی دەستی.',
      'تیمە نیشتمانییەکانیش بێ‌بەش نین: Geminiی گووگڵ بووە بە سپۆنسەری یەکێتیی تۆپی پێی ئەرژەنتین — هەروەها ڕێککەوتنی هاوشێوە لەگەڵ برازیل و فەرەنساش هەیە — و یاریزان و ڕاهێنەران بۆ شیکردنەوەی پلانەکان و داتای بەرامبەرەکان بەکاریدەهێنن. ئەمەش بۆ گووگڵ بووە بە مەیدانێکی تاقیکردنەوەی گەورە بۆ Gemini لەژێر فشاری بەرزدا. گۆڤاری زانستیی Nature ئەمی ناوناوە بەرزترین ئاستی تەکنەلۆژی لە مێژووی پێشبڕکێکەدا، تەنانەت قوتابیانی دکتۆراش لەناو تیمەکاندا جێگیر کراون.',
      'ئەو زانیارییانەی سەبارەت بە خێرایی سەگە ڕۆبۆتەکان باس کراون',
      'سەگە ڕۆبۆتە بنەڕەتییەکانی Boston Dynamics (ناوی Spot) خێرایی بەرزیان ١٫٦ مەتر لە چرکەیەکدایە، واتە نزیکەی ٣٫٥ میل لە کاتژمێردا — هاوتای خێرایی ڕۆیشتنی ئاساییی مرۆڤ. ئەوەش دەکاتە نزیکەی ٥٫٨ کیلۆمەتر لە کاتژمێردا. باتریشیان نزیکەی ٩٠ خولەک کار دەکات بۆ هەر شارژێک. واتە ئەمانە بۆ ڕاکردن و ڕاونان دروست نەکراون — بۆ گەشتی ئاسایی و چاودێریی دەوروبەرن.',
      'دەزگای توێژینەوەی RAI توانیویەتی بە فێرکاریی بەهێزکراو خێرایی Spot بگەیەنێتە ٥٫٢ مەتر لە چرکەدا (١١٫٦ میل لە کاتژمێر) — زیاتر لە سێ‌بەرابەری خێرایی کارگە — بەڵام ئەوە وەشانی توێژینەوەیە، نەک ئەوەی لە مۆندیالدا بەکاردێت. هەروەها لە مەکسیکدا ئەو ڕۆبۆتانە پێدەچێت مۆدێلی Unitree Go2ی چینی بن، نەک Spot.',
      'سەبارەت بەو زانیارییانەی ڕۆبۆتەکان تۆماری دەکەن بۆ کوێ دەگوازرێنەوە',
      'بە کاتی ڕاستەقینە بۆ سەنتەرە فەرماندەییەکانی ئاسایش و بەرپرسە مرۆییەکان دەنێردرێن. گواستنەوەی داتای ڕاستەقینە ڕێگە بە سەنتەرەکانی فەرماندەیی دەدات چەند شوێنێک لە یەک کاتدا چاودێری بکەن، و ڕۆبۆتەکان ڤیدیۆی زیندوو بۆ هێزە ئاسایشییەکان پەخش دەکەن، کە پێش هەر کردارێک تەماشای دەکەن.',
      'وردەکارییەکان جیاوازن بەپێی وڵات:',
      'لە ئەمریکا: ڕۆبۆتەکان لە سەنتەری پەخشی نێودەوڵەتی (IBC) لە داڵاس و یاریگای نیویۆرک/نیوجێرزی گەشت دەکەن، و سیستەمەکەیان بە کیتی بەڕێوەبردنی Hyundai کار دەکات.',
      'لە مەکسیک: ڕۆبۆتەکان ڤیدیۆی زیندوو بۆ خزمەتگوزاریی فریاگوزاری دەنێرن و دەتوانن لە ڕێگەی بڵندگۆوە لەگەڵ کەساندا قسە بکەن، و کارمەندان لە دوورەوە چاودێری دەکەن.',
      'چینی گەورەتر: لینۆڤۆ بە تەکنەلۆژیای «جمکی دیجیتاڵ» کۆپییەکی مەجازیی هەر ١٦ یاریگاکەی دروستکردووە کە ڕۆیشتنی ئاپۆرە و بەکارهێنانی ئاسایش بە کاتی ڕاستەقینە چاودێری دەکات، هەروەها دامەزراوە فیدراڵییەکان ٣٦٥ ملیۆن دۆلار وەبەردەهێنن و کۆمپانیای Booz Allen Hamilton پلاتفۆڕمی فەرماندەیی یەکگرتوو دروست دەکات.',
      'مۆندیالی ٢٠٢٦ تەنها پێشبڕکێی تۆپی پێی نییە — ئاوێنەیەکە بۆ سەردەمی ئەی‌ئای. هەمان تەکنەلۆژیا کە یارییەکە دادپەروەرتر و ڕوونتر دەکات، دەتوانێت ببێتە ئامرازی چاودێری کە مافی تاکەکەس کەم دەکاتەوە. هەردوو ڕووەکە لە یەک کاتدا، لە یەک یاریگادا ڕوودەدەن.'
    ]
  },

  en: {
    title: 'The dominance of artificial intelligence at the 2026 World Cup',
    subtitle: 'This time the ball is not only at the players’ feet — it is between Google, Lenovo and FIFA.',
    body: [
      'Today the 2026 World Cup kicked off at the Azteca Stadium in Mexico City, with Mexico against South Africa. But behind this great scene another, silent contest is under way: technology companies have turned the World Cup into the largest live test of artificial intelligence in the history of sport. This time the ball is not only at the players’ feet — it is between Google, Lenovo and FIFA.',
      'The scale of the tournament is unprecedented: 48 teams, 104 matches and 16 cities in three countries, the United States, Canada and Mexico. According to FIFA, 7 million people will attend and 6 billion will watch from home. Running a stadium of this size without artificial intelligence is all but impossible, so FIFA has made AI the main pillar of everything.',
      'The most important innovation is Football AI Pro. It is a generative AI assistant built on FIFA’s “football language model”, and all 48 teams have equal access to it. It analyses more than 2,000 metrics and millions of data points in every match, and coaches can model tactical changes against their opponents before the game. Infantino’s aim is clear: “to democratise data” and to narrow the analytical gap between nations. In other words, poor and rich teams have the same tool.',
      'Then come the three-dimensional avatars. FIFA has made a detailed three-dimensional model of each of the 1,248 players. Each scan takes about one second and records exact measurements of the body, so that players can be tracked reliably during fast or obstructed movement. The result? Quicker offside decisions, and lifelike graphics shown on the stadium screens and to viewers around the world, so that complex decisions are easier to understand.',
      'Even the ball is smart. The Trionda ball carries a 14-gram sensor chip; it needs 90 minutes of charging, works for six hours and reports its every movement. With it, for the first time at a major FIFA tournament, live data is collected automatically rather than recorded by hand.',
      'The national teams have their share too: Google Gemini has become a sponsor of the Argentine Football Association, with similar agreements with Brazil and France, and players and coaches use it to analyse their opponents’ plans and data. For Google this has become a great testing ground for Gemini under high pressure. The scientific journal Nature has called it the highest level of technology in the tournament’s history; even PhD students have been placed inside the teams.',
      'What has been reported about the speed of the robot dogs',
      'Boston Dynamics’ basic robot dogs, named Spot, have a top speed of 1.6 metres per second, about 3.5 miles per hour — the normal walking speed of a person. That is about 5.8 kilometres per hour. Their battery lasts about 90 minutes on each charge. In other words, they are not built for running and chasing, but for ordinary patrols and for watching their surroundings.',
      'The RAI research institute has used reinforcement learning to bring Spot up to 5.2 metres per second (11.6 miles per hour) — more than three times its factory speed — but that is the research version, not the one used at the World Cup. In Mexico, moreover, the robots appear to be the Chinese Unitree Go2 model, not Spot.',
      'Where the information recorded by the robots goes',
      'It is sent in real time to the security command centres and to human officers. This live transfer of data lets the command centres watch several places at once, and the robots stream live video to the security forces, who watch it before taking any action.',
      'The details differ from country to country:',
      'In the United States: the robots patrol the International Broadcast Centre (IBC) in Dallas and the New York/New Jersey stadium, and their system runs on Hyundai’s management kit.',
      'In Mexico: the robots send live video to the emergency services and can speak to people through a loudspeaker, while staff watch from a distance.',
      'The larger layer: with its “digital twin” technology, Lenovo has made a virtual copy of all 16 stadiums, which follows the flow of the crowds and the use of security in real time. Federal agencies are investing 365 million dollars, and Booz Allen Hamilton is building a unified command platform.',
      'The 2026 World Cup is not only a football tournament — it is a mirror of the age of AI. The same technology that makes the game fairer and clearer can become a tool of surveillance that reduces the rights of the individual. Both faces appear at the same time, in the same stadium.'
    ]
  },

  ar: {
    title: 'هيمنة الذكاء الاصطناعي على كأس العالم ٢٠٢٦',
    subtitle: 'هذه المرة ليست الكرة بين أقدام اللاعبين وحدهم، بل بين غوغل ولينوفو وفيفا.',
    body: [
      'انطلقت اليوم كأس العالم ٢٠٢٦ على ملعب أزتيكا في مكسيكو سيتي بمباراة المكسيك وجنوب أفريقيا. لكن خلف هذا المشهد الكبير تجري منافسة أخرى صامتة: فقد حوّلت شركات التكنولوجيا كأس العالم إلى أكبر اختبار حيّ للذكاء الاصطناعي في تاريخ الرياضة. هذه المرة ليست الكرة بين أقدام اللاعبين وحدهم، بل بين غوغل ولينوفو وفيفا.',
      'حجم البطولة غير مسبوق: ٤٨ منتخبًا و١٠٤ مباريات و١٦ مدينة في ثلاث دول هي الولايات المتحدة وكندا والمكسيك. وبحسب فيفا، سيحضر المباريات ٧ ملايين شخص ويشاهدها ٦ مليارات من بيوتهم. وإدارة ملعب بهذا الحجم من دون ذكاء اصطناعي تكاد تكون مستحيلة، ولذلك جعله فيفا الركيزة الأساسية لكل شيء.',
      'أهم المستجدات هو Football AI Pro، وهو مساعد ذكاء اصطناعي توليدي مبني على «النموذج اللغوي لكرة القدم» الخاص بفيفا، ومتاح للمنتخبات الـ٤٨ كلها بالتساوي. يحلّل أكثر من ٢٠٠٠ مؤشر وملايين نقاط البيانات في كل مباراة، ويستطيع المدربون أن يختبروا التغييرات التكتيكية أمام خصومهم قبل المباراة. هدف إنفانتينو واضح: «جعل البيانات متاحة للجميع ديمقراطيًا» وتقليص الفجوة التحليلية بين الدول، أي أن تملك المنتخبات الفقيرة والغنية الأداة نفسها.',
      'ثم تأتي الشخصيات الرقمية ثلاثية الأبعاد. فقد أنشأ فيفا نموذجًا دقيقًا ثلاثي الأبعاد لكل لاعب من اللاعبين الـ١٢٤٨، ويستغرق كل مسح نحو ثانية واحدة ويسجّل قياسات الجسم بدقة، لتتبّع موثوق أثناء الحركة السريعة أو المحجوبة. والنتيجة؟ قرارات تسلّل أسرع، ورسوم تحاكي الواقع تُعرض على شاشات الملعب وللمشاهدين حول العالم، كي يسهل فهم القرارات المعقدة.',
      'حتى الكرة ذكية. ففي كرة Trionda شريحة استشعار تزن ١٤ غرامًا، تحتاج إلى ٩٠ دقيقة من الشحن وتعمل ست ساعات، وتنقل معلومات عن كل حركة من حركاتها. وبذلك تُجمع البيانات الحية آليًا لأول مرة في بطولة كبرى لفيفا، بدلًا من تسجيلها يدويًا.',
      'وللمنتخبات الوطنية نصيبها أيضًا: فقد أصبح Google Gemini راعيًا للاتحاد الأرجنتيني لكرة القدم، وله اتفاقات مماثلة مع البرازيل وفرنسا، ويستخدمه اللاعبون والمدربون لتحليل خطط الخصوم وبياناتهم. وقد صار ذلك لغوغل ميدان اختبار كبيرًا لنموذج Gemini تحت ضغط عالٍ. ووصفت مجلة Nature العلمية ذلك بأنه أعلى مستوى تقني في تاريخ البطولة، حتى إن طلاب دكتوراه وُضعوا داخل المنتخبات.',
      'ما ذُكر عن سرعة الكلاب الروبوتية',
      'تبلغ السرعة القصوى للكلاب الروبوتية الأساسية من Boston Dynamics، واسمها Spot، ١٫٦ متر في الثانية، أي نحو ٣٫٥ ميل في الساعة، وهي سرعة المشي العادية للإنسان، وتعادل نحو ٥٫٨ كيلومتر في الساعة. وتعمل بطاريتها نحو ٩٠ دقيقة في كل شحنة. أي أنها لم تُصنع للركض والمطاردة، بل للدوريات العادية ومراقبة ما حولها.',
      'تمكّن معهد أبحاث RAI، بالتعلّم المعزّز، من إيصال سرعة Spot إلى ٥٫٢ متر في الثانية (١١٫٦ ميل في الساعة)، أي أكثر من ثلاثة أضعاف سرعة المصنع. لكن هذه نسخة بحثية، وليست المستخدمة في كأس العالم. كما يبدو أن الروبوتات في المكسيك من طراز Unitree Go2 الصيني، لا من طراز Spot.',
      'إلى أين تُنقل المعلومات التي تسجّلها الروبوتات',
      'تُرسل في الوقت الحقيقي إلى مراكز قيادة الأمن وإلى مسؤولين من البشر. ويتيح هذا النقل المباشر لمراكز القيادة مراقبة أماكن عدة في وقت واحد، وتبث الروبوتات فيديو حيًّا لقوات الأمن التي تشاهده قبل أي إجراء.',
      'تختلف التفاصيل من بلد إلى آخر:',
      'في الولايات المتحدة: تجوب الروبوتات مركز البث الدولي (IBC) في دالاس وملعب نيويورك/نيوجيرسي، ويعمل نظامها بحزمة إدارة من Hyundai.',
      'في المكسيك: ترسل الروبوتات فيديو حيًّا إلى خدمات الطوارئ، وتستطيع أن تتحدث إلى الناس عبر مكبّر الصوت، بينما يراقب الموظفون عن بُعد.',
      'الطبقة الأوسع: أنشأت لينوفو بتقنية «التوأم الرقمي» نسخة افتراضية من الملاعب الـ١٦ كلها، تتابع حركة الحشود وعمل الأمن في الوقت الحقيقي. وتستثمر وكالات اتحادية ٣٦٥ مليون دولار، وتبني شركة Booz Allen Hamilton منصة قيادة موحدة.',
      'كأس العالم ٢٠٢٦ ليست بطولة كرة قدم فحسب، بل مرآة لعصر الذكاء الاصطناعي. فالتقنية نفسها التي تجعل اللعبة أعدل وأوضح يمكن أن تصبح أداة مراقبة تنتقص من حقوق الفرد. والوجهان يظهران في وقت واحد، وفي ملعب واحد.'
    ]
  },

  tr: {
    title: '2026 Dünya Kupası’nda yapay zekânın hâkimiyeti',
    subtitle: 'Bu kez top yalnızca oyuncuların ayağında değil: Google, Lenovo ve FIFA arasında.',
    body: [
      '2026 Dünya Kupası bugün Mexico City’deki Azteca Stadyumu’nda Meksika-Güney Afrika maçıyla başladı. Ama bu büyük sahnenin arkasında sessiz bir yarış daha var: teknoloji şirketleri Dünya Kupası’nı spor tarihinin en büyük canlı yapay zekâ denemesine dönüştürdü. Bu kez top yalnızca oyuncuların ayağında değil: Google, Lenovo ve FIFA arasında.',
      'Turnuvanın büyüklüğü benzersiz: 48 takım, 104 maç ve üç ülkede, Amerika Birleşik Devletleri, Kanada ve Meksika’da 16 şehir. FIFA’ya göre maçlara 7 milyon kişi gelecek, 6 milyar kişi evinden izleyecek. Bu büyüklükte bir stadyumu yapay zekâ olmadan yönetmek neredeyse imkânsız; bu yüzden FIFA onu her şeyin ana direği yaptı.',
      'En önemli yenilik Football AI Pro. FIFA’nın “futbol dil modeli” üzerine kurulan bu üretken yapay zekâ yardımcısına 48 takımın hepsi eşit biçimde erişebiliyor. Her maçta 2.000’den fazla ölçütü ve milyonlarca veri noktasını çözümlüyor; antrenörler de rakiplerine karşı taktik değişiklikleri maçtan önce modelleyebiliyor. Infantino’nun amacı açık: “veriyi demokratikleştirmek” ve ülkeler arasındaki çözümleme farkını azaltmak. Yani yoksul takımın da zengin takımın da elinde aynı araç var.',
      'Sırada üç boyutlu avatarlar var. FIFA 1.248 oyuncunun her birinin ayrıntılı üç boyutlu modelini çıkardı. Her tarama yaklaşık bir saniye sürüyor ve vücudun ölçülerini tam olarak kaydediyor; böylece oyuncular hızlı ya da önü kapalı hareketlerde de güvenle izlenebiliyor. Sonuç? Daha hızlı ofsayt kararları ve karmaşık kararlar daha kolay anlaşılsın diye stadyum ekranlarında ve dünyanın her yerindeki izleyicilere gösterilen gerçeğe yakın grafikler.',
      'Top bile akıllı. Trionda topunda 14 gramlık bir algılayıcı çip var; 90 dakika şarj istiyor, altı saat çalışıyor ve her hareketini bildiriyor. Böylece büyük bir FIFA turnuvasında canlı veri ilk kez elle kaydedilmek yerine kendiliğinden toplanıyor.',
      'Milli takımlar da bundan payını alıyor: Google Gemini, Arjantin Futbol Federasyonu’nun sponsoru oldu; Brezilya ve Fransa ile de benzer anlaşmaları var. Oyuncular ve antrenörler onu rakiplerin planlarını ve verilerini çözümlemek için kullanıyor. Google için bu, Gemini’nin yüksek baskı altında sınandığı büyük bir deneme alanı oldu. Bilim dergisi Nature bunu turnuva tarihinin en yüksek teknoloji düzeyi olarak niteledi; takımların içine doktora öğrencileri bile yerleştirildi.',
      'Robot köpeklerin hızı hakkında söylenenler',
      'Boston Dynamics’in Spot adlı temel robot köpeklerinin en yüksek hızı saniyede 1,6 metre, yani saatte yaklaşık 3,5 mil: bir insanın olağan yürüyüş hızı. Bu da saatte yaklaşık 5,8 kilometre eder. Bataryaları her şarjla yaklaşık 90 dakika dayanıyor. Yani koşmak ve kovalamak için değil, olağan devriye ve çevreyi gözlemek için yapıldılar.',
      'RAI araştırma enstitüsü, pekiştirmeli öğrenmeyle Spot’u saniyede 5,2 metreye (saatte 11,6 mil) çıkarmayı başardı; bu, fabrika hızının üç katından fazla. Ama bu araştırma sürümü, Dünya Kupası’nda kullanılan değil. Ayrıca Meksika’daki robotlar Spot değil, Çin yapımı Unitree Go2 modeli gibi görünüyor.',
      'Robotların kaydettiği bilgiler nereye gidiyor',
      'Bilgiler gerçek zamanlı olarak güvenlik komuta merkezlerine ve insan görevlilere gönderiliyor. Bu anlık aktarım, komuta merkezlerinin birkaç yeri aynı anda izlemesini sağlıyor; robotlar da güvenlik güçlerine canlı görüntü yayımlıyor ve onlar her müdahaleden önce bu görüntüyü izliyor.',
      'Ayrıntılar ülkeye göre değişiyor:',
      'Amerika Birleşik Devletleri’nde: robotlar Dallas’taki Uluslararası Yayın Merkezi’nde (IBC) ve New York/New Jersey stadyumunda devriye geziyor; sistemleri Hyundai’nin yönetim kitiyle çalışıyor.',
      'Meksika’da: robotlar acil servislere canlı görüntü gönderiyor, hoparlörle insanlarla konuşabiliyor; görevliler de uzaktan izliyor.',
      'Daha büyük katman: Lenovo, “dijital ikiz” teknolojisiyle 16 stadyumun hepsinin sanal bir kopyasını oluşturdu; bu kopya kalabalığın akışını ve güvenliğin kullanımını gerçek zamanlı izliyor. Federal kurumlar 365 milyon dolar yatırıyor, Booz Allen Hamilton ise birleşik bir komuta platformu kuruyor.',
      '2026 Dünya Kupası yalnızca bir futbol turnuvası değil, yapay zekâ çağının aynası. Oyunu daha adil ve daha açık kılan aynı teknoloji, bireyin haklarını azaltan bir gözetim aracına dönüşebilir. İki yüz de aynı anda, aynı stadyumda ortaya çıkıyor.'
    ]
  },

  fr: {
    title: 'L’hégémonie de l’intelligence artificielle à la Coupe du monde 2026',
    subtitle: 'Cette fois, le ballon n’est pas seulement dans les pieds des joueurs : il est entre Google, Lenovo et la FIFA.',
    body: [
      'La Coupe du monde 2026 a commencé aujourd’hui au stade Azteca de Mexico, avec le match Mexique-Afrique du Sud. Mais derrière cette grande scène se joue une autre compétition, silencieuse : les entreprises technologiques ont fait de la Coupe du monde le plus grand test en direct de l’intelligence artificielle dans l’histoire du sport. Cette fois, le ballon n’est pas seulement dans les pieds des joueurs : il est entre Google, Lenovo et la FIFA.',
      'L’ampleur du tournoi est sans précédent : 48 équipes, 104 matchs et 16 villes dans trois pays, les États-Unis, le Canada et le Mexique. Selon la FIFA, 7 millions de personnes viendront au stade et 6 milliards regarderont de chez elles. Gérer un stade de cette taille sans intelligence artificielle est presque impossible ; la FIFA en a donc fait le pilier de tout le reste.',
      'La nouveauté la plus importante est Football AI Pro. C’est un assistant d’IA générative construit sur le « modèle de langage du football » de la FIFA, auquel les 48 équipes ont un accès égal. À chaque match, il analyse plus de 2\u00a0000 critères et des millions de données, et les entraîneurs peuvent modéliser avant la rencontre des changements tactiques face à leurs adversaires. L’objectif d’Infantino est clair : « démocratiser les données » et réduire l’écart d’analyse entre les nations. Autrement dit, équipes pauvres et équipes riches ont le même outil.',
      'Viennent ensuite les avatars en trois dimensions. La FIFA a créé un modèle détaillé en trois dimensions de chacun des 1\u00a0248 joueurs. Chaque numérisation dure environ une seconde et relève les mesures exactes du corps, pour un suivi fiable pendant les mouvements rapides ou masqués. Le résultat ? Des décisions de hors-jeu plus rapides, et des images réalistes diffusées sur les écrans du stade et aux spectateurs du monde entier, afin que les décisions complexes soient plus faciles à comprendre.',
      'Même le ballon est intelligent. Le Trionda contient une puce à capteur de 14 grammes ; il lui faut 90 minutes de charge, elle fonctionne six heures et transmet chacun de ses mouvements. Ainsi, pour la première fois dans une grande compétition de la FIFA, les données sont recueillies en direct de façon automatique, et non notées à la main.',
      'Les équipes nationales ne sont pas en reste : Google Gemini est devenu sponsor de la Fédération argentine de football, avec des accords semblables au Brésil et en France, et les joueurs comme les entraîneurs s’en servent pour analyser les plans et les données de leurs adversaires. Pour Google, c’est devenu un grand terrain d’essai de Gemini sous forte pression. La revue scientifique Nature y voit le plus haut niveau technologique de l’histoire de la compétition ; même des doctorants ont été intégrés aux équipes.',
      'Ce qui a été dit de la vitesse des chiens robots',
      'Les chiens robots de base de Boston Dynamics, nommés Spot, atteignent au plus 1,6 mètre par seconde, soit environ 3,5 miles à l’heure : la vitesse normale d’une personne qui marche. Cela fait environ 5,8 kilomètres à l’heure. Leur batterie tient environ 90 minutes par charge. Ils ne sont donc pas faits pour courir et poursuivre, mais pour des rondes ordinaires et la surveillance des alentours.',
      'Grâce à l’apprentissage par renforcement, l’institut de recherche RAI a porté Spot à 5,2 mètres par seconde (11,6 miles à l’heure), plus de trois fois sa vitesse d’usine. Mais c’est la version de recherche, pas celle de la Coupe du monde. Au Mexique, d’ailleurs, ces robots semblent être des Unitree Go2 chinois, et non des Spot.',
      'Où vont les informations enregistrées par les robots',
      'Elles sont envoyées en temps réel aux centres de commandement de la sécurité et à des responsables humains. Cette transmission immédiate permet aux centres de commandement de surveiller plusieurs lieux à la fois ; les robots diffusent aussi de la vidéo en direct aux forces de sécurité, qui la regardent avant toute intervention.',
      'Les détails varient selon le pays :',
      'Aux États-Unis : les robots patrouillent au Centre international de diffusion (IBC) de Dallas et au stade de New York/New Jersey, et leur système fonctionne avec un kit de gestion Hyundai.',
      'Au Mexique : les robots envoient de la vidéo en direct aux services d’urgence et peuvent parler aux gens par haut-parleur, tandis que le personnel surveille à distance.',
      'La couche plus large : avec sa technologie de « jumeau numérique », Lenovo a créé une copie virtuelle des 16 stades, qui suit en temps réel les mouvements de foule et l’emploi des forces de sécurité. Des agences fédérales investissent 365 millions de dollars, et Booz Allen Hamilton construit une plateforme de commandement unifiée.',
      'La Coupe du monde 2026 n’est pas seulement un tournoi de football : c’est un miroir de l’époque de l’IA. La technologie qui rend le jeu plus juste et plus clair peut aussi devenir un outil de surveillance qui réduit les droits de l’individu. Les deux visages apparaissent en même temps, dans le même stade.'
    ]
  },

  sv: {
    title: 'Den artificiella intelligensens dominans i fotbolls-VM 2026',
    subtitle: 'Den här gången ligger bollen inte bara vid spelarnas fötter – den ligger mellan Google, Lenovo och FIFA.',
    body: [
      'I dag inleddes fotbolls-VM 2026 på Aztecastadion i Mexico City med matchen Mexiko–Sydafrika. Men bakom den stora scenen pågår en annan, tyst tävling: teknikföretagen har gjort VM till det största liveprovet av artificiell intelligens i idrottens historia. Den här gången ligger bollen inte bara vid spelarnas fötter – den ligger mellan Google, Lenovo och FIFA.',
      'Turneringens omfattning saknar motstycke: 48 lag, 104 matcher och 16 städer i tre länder, USA, Kanada och Mexiko. Enligt FIFA kommer 7 miljoner människor att vara på plats och 6 miljarder att titta hemifrån. Att driva en så stor arena utan artificiell intelligens är nästan omöjligt, och därför har FIFA gjort AI till grundpelaren i allt.',
      'Den viktigaste nyheten är Football AI Pro. Det är en generativ AI-assistent som bygger på FIFA:s ”språkmodell för fotboll”, och alla 48 lag har lika tillgång till den. Den analyserar mer än 2\u00a0000 mått och miljontals datapunkter i varje match, och tränarna kan modellera taktiska förändringar mot sina motståndare före matchen. Infantinos mål är tydligt: att ”demokratisera data” och minska skillnaden i analys mellan nationerna. Fattiga och rika lag har alltså samma verktyg.',
      'Sedan kommer de tredimensionella avatarerna. FIFA har skapat en detaljerad tredimensionell modell av var och en av de 1\u00a0248 spelarna. Varje skanning tar ungefär en sekund och registrerar kroppens exakta mått, så att spelarna kan följas tillförlitligt även i snabba eller skymda rörelser. Resultatet? Snabbare offsidebeslut och verklighetstrogen grafik på arenans skärmar och hos tittare över hela världen, så att svåra beslut blir lättare att förstå.',
      'Till och med bollen är smart. Bollen Trionda har ett sensorchip på 14 gram, behöver 90 minuters laddning, fungerar i sex timmar och rapporterar varje rörelse. Därmed samlas livedata för första gången i en stor FIFA-turnering in automatiskt i stället för att antecknas för hand.',
      'Landslagen står inte utanför: Google Gemini har blivit sponsor till det argentinska fotbollsförbundet och har liknande avtal med Brasilien och Frankrike. Spelare och tränare använder det för att analysera motståndarnas planer och data. För Google har detta blivit ett stort testfält för Gemini under hög press. Den vetenskapliga tidskriften Nature kallar det den högsta tekniska nivån i turneringens historia; till och med doktorander har placerats i lagen.',
      'Vad som har sagts om robothundarnas hastighet',
      'Boston Dynamics grundläggande robothundar, som heter Spot, når högst 1,6 meter i sekunden, ungefär 3,5 miles i timmen – en människas vanliga gångtakt. Det blir ungefär 5,8 kilometer i timmen. Batteriet räcker i ungefär 90 minuter per laddning. De är alltså inte byggda för att springa och jaga, utan för vanlig patrullering och för att hålla uppsikt över omgivningen.',
      'Forskningsinstitutet RAI har med förstärkningsinlärning fått upp Spot i 5,2 meter i sekunden (11,6 miles i timmen), mer än tre gånger fabrikshastigheten. Men det är forskningsversionen, inte den som används i VM. I Mexiko verkar robotarna dessutom vara av den kinesiska modellen Unitree Go2, inte Spot.',
      'Vart informationen som robotarna registrerar tar vägen',
      'Den skickas i realtid till säkerhetens ledningscentraler och till mänskliga befäl. Den direkta överföringen gör att ledningscentralerna kan bevaka flera platser samtidigt, och robotarna sänder livevideo till säkerhetsstyrkorna, som ser den före varje ingripande.',
      'Detaljerna skiljer sig från land till land:',
      'I USA: robotarna patrullerar det internationella sändningscentret (IBC) i Dallas och arenan i New York/New Jersey, och deras system drivs med ett hanteringspaket från Hyundai.',
      'I Mexiko: robotarna skickar livevideo till räddningstjänsten och kan tala med människor genom en högtalare, medan personalen övervakar på distans.',
      'Det större lagret: med sin teknik för ”digitala tvillingar” har Lenovo skapat en virtuell kopia av alla 16 arenor, som följer folkströmmarna och säkerhetens insatser i realtid. Federala myndigheter investerar 365 miljoner dollar, och Booz Allen Hamilton bygger en gemensam ledningsplattform.',
      'Fotbolls-VM 2026 är inte bara en fotbollsturnering – det är en spegel av AI-eran. Samma teknik som gör spelet rättvisare och tydligare kan bli ett övervakningsverktyg som inskränker individens rättigheter. Båda ansiktena visar sig samtidigt, på samma arena.'
    ]
  },

  kmr: {
    title: 'Serdestiya hişê çêkirî di Kûpaya Cîhanê ya 2026an de',
    subtitle: 'Vê carê top ne tenê li ber lingên lîstikvanan e: di navbera Google, Lenovo û FIFAyê de ye.',
    body: [
      'Îro Kûpaya Cîhanê ya 2026an li Stadyuma Aztecayê ya bajarê Meksîkoyê bi lîstika Meksîka û Afrîkaya Başûr dest pê kir. Lê li pişt vê dîmena mezin pêşbaziyeke din a bêdeng heye: şîrketên teknolojiyê Kûpaya Cîhanê kirine ceribandina zindî ya herî mezin a hişê çêkirî di dîroka werzîşê de. Vê carê top ne tenê li ber lingên lîstikvanan e: di navbera Google, Lenovo û FIFAyê de ye.',
      'Mezinahiya vê pêşbaziyê bêhempa ye: 48 tîm, 104 lîstik û 16 bajar li sê welatan, Amerîka, Kanada û Meksîkayê. Li gorî FIFAyê, 7 milyon kes dê li stadyuman bin û 6 milyar kes dê li malê temaşe bikin. Birêvebirina stadyumeke ewqas mezin bê hişê çêkirî hema bêje ne mimkun e; ji ber vê yekê FIFAyê ew kiriye stûna sereke ya her tiştî.',
      'Nûbûna herî girîng Football AI Pro ye. Ev alîkareke hişê çêkirî yê afirîner e ku li ser «modela zimanê futbolê» ya FIFAyê hatiye avakirin, û her 48 tîm bi wekhevî dikarin bi kar bînin. Di her lîstikê de zêdetirî 2.000 pîvan û bi milyonan xalên daneyan dinirxîne, û rahêner dikarin berî lîstikê guhertinên taktîkî yên li dijî hevrikên xwe model bikin. Armanca Infantino zelal e: «demokratîkkirina daneyan» û kêmkirina ferqa nirxandinê di navbera neteweyan de. Ango tîma xizan û ya dewlemend xwedî heman amûrê ne.',
      'Paşê avatara sêalî tê. FIFAyê ji her yek ji 1.248 lîstikvanan modeleke sêalî ya hûrgilî çêkiriye. Her skan bi qasî saniyeyekê didome û pîvanên rast ên laş tomar dike, da ku lîstikvan di tevgerên bilez an veşartî de jî bi pêbawerî bên şopandin. Encam? Biryarên ofsaytê yên zûtir, û grafîkên mîna rastiyê ku li ser ekranên stadyumê û ji temaşevanên cîhanê re tên weşandin, da ku biryarên aloz hêsantir bên fêmkirin.',
      'Heta top jî jîr e. Topa Trionda xwedî çîpeke senzorê ya 14 gramî ye; 90 deqe şarjkirin jê re divê, şeş saetan dixebite û her tevgera xwe radigihîne. Bi vê yekê, cara yekem e ku di pêşbaziyeke mezin a FIFAyê de daneyên zindî bixweber tên berhevkirin, ne bi destan tên tomarkirin.',
      'Tîmên neteweyî jî bêpar nînin: Google Gemini bûye sponsorê Yekîtiya Futbolê ya Arjantînê, û bi Brezîlya û Fransayê re jî peymanên bi vî rengî hene. Lîstikvan û rahêner wê ji bo nirxandina plan û daneyên hevrikan bi kar tînin. Ji bo Googleê ev bûye qada mezin a ceribandina Gemini di bin zexta bilind de. Kovara zanistî Nature ji vê re gotiye asta herî bilind a teknolojiyê di dîroka pêşbaziyê de; heta xwendekarên doktorayê jî di nav tîman de hatine bicihkirin.',
      'Agahiyên ku li ser leza kûçikên robotî hatine gotin',
      'Kûçikên robotî yên bingehîn ên Boston Dynamicsê, bi navê Spot, herî zêde 1,6 metreyan di saniyeyekê de diçin, ango nêzîkî 3,5 mîlan di saetekê de: leza asayî ya meşa mirov. Ev dike nêzîkî 5,8 kîlometreyan di saetekê de. Bataryaya wan bi her şarjkirinê nêzîkî 90 deqeyan dixebite. Ango ew ne ji bo bazdan û şopandinê, lê ji bo gera asayî û çavdêriya derdorê hatine çêkirin.',
      'Enstîtuya lêkolînê ya RAI bi fêrbûna bihêzkirî leza Spot gihandiye 5,2 metreyan di saniyeyekê de (11,6 mîl di saetekê de), ji sê qatên leza kargehê zêdetir. Lê ew guhertoya lêkolînê ye, ne ya ku di Kûpaya Cîhanê de tê bikaranîn. Herwiha dixuye ku li Meksîkayê ev robot modela çînî ya Unitree Go2 ne, ne Spot.',
      'Agahiyên ku robot tomar dikin diçin ku derê',
      'Ew di dema rast de ji navendên fermandariya ewlehiyê û ji berpirsên mirov re tên şandin. Ev veguhastina yekser rê dide navendên fermandariyê ku di heman demê de çend cihan bişopînin, û robot vîdyoya zindî ji hêzên ewlehiyê re diweşînin, yên ku berî her destwerdanê lê dinêrin.',
      'Hûrgilî li gorî welatan diguherin:',
      'Li Amerîkayê: robot li Navenda Weşana Navneteweyî (IBC) ya Dallasê û li stadyuma New York/New Jerseyê digerin, û pergala wan bi kîta rêvebirinê ya Hyundai dixebite.',
      'Li Meksîkayê: robot vîdyoya zindî ji xizmetguzariyên acîl re dişînin û dikarin bi bilindgoyekê bi mirovan re biaxivin, û karmend ji dûr ve çavdêriyê dikin.',
      'Qata mezintir: Lenovo bi teknolojiya «cêwiyê dîjîtal» kopiyeke virtual ji her 16 stadyuman çêkiriye, ku herikîna girseyê û bikaranîna ewlehiyê di dema rast de dişopîne. Dezgehên federal 365 milyon dolar veberhênan dikin, û Booz Allen Hamilton platformeke fermandariyê ya yekbûyî ava dike.',
      'Kûpaya Cîhanê ya 2026an ne tenê pêşbaziyeke futbolê ye: neynika serdema hişê çêkirî ye. Heman teknolojiya ku lîstikê dadperwertir û zelaltir dike, dikare bibe amûreke çavdêriyê ku mafên kesan kêm dike. Her du rû di heman demê de, di heman stadyumê de xuya dibin.'
    ]
  }
};

const written = (article) => Object.fromEntries(Object.entries(article).map(([lang, { title, subtitle, body }]) =>
  [lang, typesetAll({ title, subtitle, body: body.join('\n\n') }, lang)]));

/* By article id: the words these translations are of, and the day they were corrected. */
export const REVIEWED = {
  27: { original: '452f28ec', updated: '2026-12-30', i18n: written(WORLD_CUP) }
};

export function withReviewed(post) {
  const reviewed = post && Object.hasOwn(REVIEWED, post.id) ? REVIEWED[post.id] : null;
  if (!reviewed || fingerprint(post) !== reviewed.original) return post;
  return {
    ...post, ...reviewed.i18n.ku, i18n: { ...post.i18n, ...reviewed.i18n },
    updated_at: String(post.updated_at || '') > reviewed.updated ? post.updated_at : reviewed.updated
  };
}
