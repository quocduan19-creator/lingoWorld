// LingoWorld sample learning content: languages, vocabulary, phrases, grammar.

export type LangCode = 'en' | 'zh' | 'ja' | 'ko' | 'fr' | 'de' | 'es' | 'pt' | 'it' | 'ru' | 'th' | 'vi';
export type Level = 'Beginner' | 'Intermediate' | 'Advanced';

export interface Lang {
  code: LangCode;
  name: string;
  native: string;
  flag: string;
  tts: string;
  joiner: string; // how sentence tokens are joined when displayed
  rom: boolean; // vocabulary carries a romanization
}

export const LANGS: Lang[] = [
  { code: 'en', name: 'English', native: 'English', flag: '🇬🇧', tts: 'en-GB', joiner: ' ', rom: false },
  { code: 'zh', name: 'Chinese', native: '中文', flag: '🇨🇳', tts: 'zh-CN', joiner: '', rom: true },
  { code: 'ja', name: 'Japanese', native: '日本語', flag: '🇯🇵', tts: 'ja-JP', joiner: '', rom: true },
  { code: 'ko', name: 'Korean', native: '한국어', flag: '🇰🇷', tts: 'ko-KR', joiner: ' ', rom: true },
  { code: 'fr', name: 'French', native: 'Français', flag: '🇫🇷', tts: 'fr-FR', joiner: ' ', rom: false },
  { code: 'de', name: 'German', native: 'Deutsch', flag: '🇩🇪', tts: 'de-DE', joiner: ' ', rom: false },
  { code: 'es', name: 'Spanish', native: 'Español', flag: '🇪🇸', tts: 'es-ES', joiner: ' ', rom: false },
  { code: 'pt', name: 'Portuguese', native: 'Português', flag: '🇵🇹', tts: 'pt-PT', joiner: ' ', rom: false },
  { code: 'it', name: 'Italian', native: 'Italiano', flag: '🇮🇹', tts: 'it-IT', joiner: ' ', rom: false },
  { code: 'ru', name: 'Russian', native: 'Русский', flag: '🇷🇺', tts: 'ru-RU', joiner: ' ', rom: true },
  { code: 'th', name: 'Thai', native: 'ไทย', flag: '🇹🇭', tts: 'th-TH', joiner: '', rom: true },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt', flag: '🇻🇳', tts: 'vi-VN', joiner: ' ', rom: false },
];
export const LANG: Record<string, Lang> = Object.fromEntries(LANGS.map((l) => [l.code, l]));
const ORDER = LANGS.map((l) => l.code);

export const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced'];
export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const CEFR_NAMES: Record<string, string> = {
  A1: 'Beginner', A2: 'Elementary', B1: 'Intermediate', B2: 'Upper Intermediate', C1: 'Advanced', C2: 'Proficient',
};

// ---------------------------------------------------------------- vocabulary
export const CATEGORIES = [
  { id: 'greetings', name: 'Greetings', icon: '👋' },
  { id: 'family', name: 'Family', icon: '👪' },
  { id: 'food', name: 'Food and Drinks', icon: '🍜' },
  { id: 'travel', name: 'Travel', icon: '✈️' },
  { id: 'education', name: 'Education', icon: '🎓' },
  { id: 'business', name: 'Business', icon: '💼' },
  { id: 'technology', name: 'Technology', icon: '💻' },
  { id: 'shopping', name: 'Shopping', icon: '🛍️' },
  { id: 'daily', name: 'Daily Life', icon: '🏡' },
  { id: 'entertainment', name: 'Entertainment', icon: '🎬' },
  { id: 'sports', name: 'Sports', icon: '⚽' },
  { id: 'health', name: 'Health', icon: '🩺' },
];

export interface Word {
  id: string;
  cat: string;
  ex: string;
  forms: Record<string, { w: string; rom?: string }>;
}

const WORDS: Word[] = [];
function c(cat: string, ex: string, row: string) {
  const parts = row.split(';');
  const forms: Word['forms'] = {};
  parts.forEach((p, i) => {
    const [w, rom] = p.split('|');
    forms[ORDER[i]] = rom ? { w, rom } : { w };
  });
  WORDS.push({ id: `${cat}-${WORDS.filter((x) => x.cat === cat).length + 1}`, cat, ex, forms });
}
c('greetings', 'Hello! Nice to see you.', 'hello;你好|nǐ hǎo;こんにちは|konnichiwa;안녕하세요|annyeonghaseyo;bonjour;hallo;hola;olá;ciao;привет|privet;สวัสดี|sà-wàt-dii;xin chào');
c('greetings', 'Goodbye, see you soon.', 'goodbye;再见|zàijiàn;さようなら|sayōnara;안녕히 가세요|annyeonghi gaseyo;au revoir;auf Wiedersehen;adiós;adeus;arrivederci;до свидания|do svidaniya;ลาก่อน|laa gòn;tạm biệt');
c('greetings', 'Could you help me, please?', 'please;请|qǐng;お願いします|onegaishimasu;부탁합니다|butakhamnida;s’il vous plaît;bitte;por favor;por favor;per favore;пожалуйста|pozhaluysta;กรุณา|gà-rú-naa;làm ơn');
c('greetings', 'Sorry, I am late.', 'sorry;对不起|duìbuqǐ;ごめんなさい|gomennasai;죄송합니다|joesonghamnida;désolé;Entschuldigung;lo siento;desculpe;scusa;извините|izvinite;ขอโทษ|kɔ̌ɔ-tôot;xin lỗi');
c('family', 'My mother cooks dinner every night.', 'mother;妈妈|māma;お母さん|okāsan;어머니|eomeoni;mère;Mutter;madre;mãe;madre;мама|mama;แม่|mâae;mẹ');
c('family', 'My father works in a bank.', 'father;爸爸|bàba;お父さん|otōsan;아버지|abeoji;père;Vater;padre;pai;padre;папа|papa;พ่อ|pɔ̂ɔ;bố');
c('family', 'My older sister lives in the city.', 'older sister;姐姐|jiějie;お姉さん|onēsan;언니|eonni;grande sœur;ältere Schwester;hermana mayor;irmã mais velha;sorella maggiore;старшая сестра|starshaya sestra;พี่สาว|pîi-sǎao;chị');
c('food', 'A glass of water, please.', 'water;水|shuǐ;水|mizu;물|mul;eau;Wasser;agua;água;acqua;вода|voda;น้ำ|náam;nước');
c('food', 'Fresh bread smells wonderful.', 'bread;面包|miànbāo;パン|pan;빵|ppang;pain;Brot;pan;pão;pane;хлеб|khleb;ขนมปัง|kà-nǎm-bpang;bánh mì');
c('food', 'I drink coffee in the morning.', 'coffee;咖啡|kāfēi;コーヒー|kōhī;커피|keopi;café;Kaffee;café;café;caffè;кофе|kofe;กาแฟ|gaa-fae;cà phê');
c('travel', 'The airport is far from the center.', 'airport;机场|jīchǎng;空港|kūkō;공항|gonghang;aéroport;Flughafen;aeropuerto;aeroporto;aeroporto;аэропорт|aeroport;สนามบิน|sà-nǎam-bin;sân bay');
c('travel', 'One ticket to the capital, please.', 'ticket;票|piào;切符|kippu;표|pyo;billet;Fahrkarte;billete;bilhete;biglietto;билет|bilet;ตั๋ว|dtǔa;vé');
c('travel', 'We booked a hotel near the beach.', 'hotel;酒店|jiǔdiàn;ホテル|hoteru;호텔|hotel;hôtel;Hotel;hotel;hotel;hotel;гостиница|gostinitsa;โรงแรม|roong-raem;khách sạn');
c('education', 'This book is very interesting.', 'book;书|shū;本|hon;책|chaek;livre;Buch;libro;livro;libro;книга|kniga;หนังสือ|nǎng-sǔue;sách');
c('education', 'Our teacher is kind and patient.', 'teacher;老师|lǎoshī;先生|sensei;선생님|seonsaengnim;professeur;Lehrer;profesor;professor;insegnante;учитель|uchitel;ครู|khruu;giáo viên');
c('education', 'The school opens at eight.', 'school;学校|xuéxiào;学校|gakkō;학교|hakgyo;école;Schule;escuela;escola;scuola;школа|shkola;โรงเรียน|roong-rian;trường học');
c('business', 'The meeting starts at nine.', 'meeting;会议|huìyì;会議|kaigi;회의|hoeui;réunion;Besprechung;reunión;reunião;riunione;встреча|vstrecha;การประชุม|gaan bprà-chum;cuộc họp');
c('business', 'What is the price?', 'price;价格|jiàgé;値段|nedan;가격|gagyeok;prix;Preis;precio;preço;prezzo;цена|tsena;ราคา|raa-khaa;giá');
c('business', 'She works for a large company.', 'company;公司|gōngsī;会社|kaisha;회사|hoesa;entreprise;Firma;empresa;empresa;azienda;компания|kompaniya;บริษัท|bɔɔ-ri-sàt;công ty');
c('technology', 'My computer is very fast.', 'computer;电脑|diànnǎo;コンピューター|konpyūtā;컴퓨터|keompyuteo;ordinateur;Computer;ordenador;computador;computer;компьютер|kompyuter;คอมพิวเตอร์|kom-piw-dtə̂ə;máy tính');
c('technology', 'I left my phone at home.', 'phone;手机|shǒujī;携帯電話|keitai denwa;휴대폰|hyudaepon;téléphone;Telefon;teléfono;telefone;telefono;телефон|telefon;โทรศัพท์|too-ra-sàp;điện thoại');
c('technology', 'The internet is down again.', 'internet;互联网|hùliánwǎng;インターネット|intānetto;인터넷|inteonet;internet;Internet;internet;internet;internet;интернет|internet;อินเทอร์เน็ต|in-tə̂ə-nét;mạng internet');
c('shopping', 'The shop closes at six.', 'shop;商店|shāngdiàn;店|mise;가게|gage;magasin;Geschäft;tienda;loja;negozio;магазин|magazin;ร้านค้า|ráan-kháa;cửa hàng');
c('shopping', 'I do not have enough money.', 'money;钱|qián;お金|okane;돈|don;argent;Geld;dinero;dinheiro;soldi;деньги|dengi;เงิน|ngən;tiền');
c('shopping', 'This jacket is cheap.', 'cheap;便宜|piányi;安い|yasui;싸다|ssada;pas cher;billig;barato;barato;economico;дешёвый|deshyovyy;ถูก|thùuk;rẻ');
c('daily', 'Our house has a small garden.', 'house;房子|fángzi;家|ie;집|jip;maison;Haus;casa;casa;casa;дом|dom;บ้าน|bâan;nhà');
c('daily', 'He is my best friend.', 'friend;朋友|péngyou;友達|tomodachi;친구|chingu;ami;Freund;amigo;amigo;amico;друг|drug;เพื่อน|phʉ̂an;bạn');
c('daily', 'I do not have much time.', 'time;时间|shíjiān;時間|jikan;시간|sigan;temps;Zeit;tiempo;tempo;tempo;время|vremya;เวลา|way-laa;thời gian');
c('entertainment', 'We listen to music together.', 'music;音乐|yīnyuè;音楽|ongaku;음악|eumak;musique;Musik;música;música;musica;музыка|muzyka;ดนตรี|don-dtrii;âm nhạc');
c('entertainment', 'Let us watch a movie tonight.', 'movie;电影|diànyǐng;映画|eiga;영화|yeonghwa;film;Film;película;filme;film;фильм|film;ภาพยนตร์|phâap-pha-yon;phim');
c('entertainment', 'The children play a game.', 'game;游戏|yóuxì;ゲーム|gēmu;게임|geim;jeu;Spiel;juego;jogo;gioco;игра|igra;เกม|geem;trò chơi');
c('sports', 'He plays football on weekends.', 'football;足球|zúqiú;サッカー|sakkā;축구|chukgu;football;Fußball;fútbol;futebol;calcio;футбол|futbol;ฟุตบอล|fút-bon;bóng đá');
c('sports', 'Swimming is good exercise.', 'swimming;游泳|yóuyǒng;水泳|suiei;수영|suyeong;natation;Schwimmen;natación;natação;nuoto;плавание|plavaniye;ว่ายน้ำ|wâai-náam;bơi lội');
c('sports', 'We want to win the match.', 'to win;赢|yíng;勝つ|katsu;이기다|igida;gagner;gewinnen;ganar;ganhar;vincere;победить|pobedit;ชนะ|chá-ná;thắng');
c('health', 'You should see a doctor.', 'doctor;医生|yīshēng;医者|isha;의사|uisa;médecin;Arzt;médico;médico;medico;врач|vrach;หมอ|mɔ̌ɔ;bác sĩ');
c('health', 'Take this medicine twice a day.', 'medicine;药|yào;薬|kusuri;약|yak;médicament;Medikament;medicina;remédio;medicina;лекарство|lekarstvo;ยา|yaa;thuốc');
c('health', 'The hospital is next to the park.', 'hospital;医院|yīyuàn;病院|byōin;병원|byeongwon;hôpital;Krankenhaus;hospital;hospital;ospedale;больница|bolnitsa;โรงพยาบาล|roong-phá-yaa-baan;bệnh viện');

export const VOCAB = WORDS;

// ---------------------------------------------------------------- phrases
// Twelve everyday sentences in every language. Tokens are separated by spaces.
export const PHRASE_EN = [
  'Hello, how are you?', 'My name is Anna.', 'Nice to meet you.', 'Thank you very much.',
  'Where is the station?', 'How much is this?', 'A table for two, please.', 'The bill, please.',
  'I do not understand.', 'Can you help me?', 'I would like some water.', 'See you tomorrow.',
];
const PH: Record<LangCode, string[]> = {
  en: PHRASE_EN,
  zh: ['你好， 你 好吗？', '我 叫 安娜。', '很 高兴 认识 你。', '非常 感谢。', '火车站 在 哪里？', '这个 多少 钱？', '我们 要 一 张 两人 桌。', '请 买单。', '我 听不懂。', '你 能 帮 我 吗？', '我 想 要 一些 水。', '明天 见。'],
  ja: ['こんにちは、 お元気 ですか？', '私 の 名前 は アンナ です。', 'はじめまして。 よろしく お願いします。', 'どうも ありがとう ございます。', '駅 は どこ ですか？', 'これ は いくら ですか？', '二 人 の テーブル を お願いします。', 'お会計 を お願いします。', '私 は わかりません。', '手伝って もらえ ますか？', '水 を ください。', 'また 明日。'],
  ko: ['안녕하세요, 잘 지내세요?', '제 이름은 안나입니다.', '만나서 반갑습니다.', '대단히 감사합니다.', '역이 어디에 있어요?', '이거 얼마예요?', '두 명 자리 주세요.', '계산서 주세요.', '이해가 안 돼요.', '저를 도와주실 수 있나요?', '물 좀 주세요.', '내일 봐요.'],
  fr: ['Bonjour, comment allez-vous?', "Je m'appelle Anna.", 'Enchanté de vous rencontrer.', 'Merci beaucoup.', 'Où est la gare?', 'Combien ça coûte?', "Une table pour deux, s'il vous plaît.", "L'addition, s'il vous plaît.", 'Je ne comprends pas.', "Pouvez-vous m'aider?", "Je voudrais de l'eau.", 'À demain.'],
  de: ['Hallo, wie geht es Ihnen?', 'Ich heiße Anna.', 'Freut mich, Sie kennenzulernen.', 'Vielen Dank.', 'Wo ist der Bahnhof?', 'Wie viel kostet das?', 'Einen Tisch für zwei, bitte.', 'Die Rechnung, bitte.', 'Ich verstehe nicht.', 'Können Sie mir helfen?', 'Ich möchte etwas Wasser.', 'Bis morgen.'],
  es: ['Hola, ¿cómo estás?', 'Me llamo Ana.', 'Mucho gusto.', 'Muchas gracias.', '¿Dónde está la estación?', '¿Cuánto cuesta esto?', 'Una mesa para dos, por favor.', 'La cuenta, por favor.', 'No entiendo.', '¿Puede ayudarme?', 'Quiero un poco de agua.', 'Hasta mañana.'],
  pt: ['Olá, como está?', 'O meu nome é Ana.', 'Prazer em conhecê-lo.', 'Muito obrigado.', 'Onde fica a estação?', 'Quanto custa isto?', 'Uma mesa para dois, por favor.', 'A conta, por favor.', 'Eu não entendo.', 'Pode ajudar-me?', 'Eu queria um pouco de água.', 'Até amanhã.'],
  it: ['Ciao, come stai?', 'Mi chiamo Anna.', 'Piacere di conoscerti.', 'Grazie mille.', "Dov'è la stazione?", 'Quanto costa questo?', 'Un tavolo per due, per favore.', 'Il conto, per favore.', 'Non capisco.', 'Può aiutarmi?', "Vorrei un po' d'acqua.", 'A domani.'],
  ru: ['Привет, как дела?', 'Меня зовут Анна.', 'Приятно познакомиться.', 'Большое спасибо.', 'Где находится вокзал?', 'Сколько это стоит?', 'Столик на двоих, пожалуйста.', 'Счёт, пожалуйста.', 'Я не понимаю.', 'Вы можете мне помочь?', 'Я хочу воды.', 'До завтра.'],
  th: ['สวัสดี สบายดี ไหม', 'ฉัน ชื่อ แอนนา', 'ยินดี ที่ ได้ รู้จัก', 'ขอบคุณ มาก', 'สถานี อยู่ ที่ไหน', 'อัน นี้ ราคา เท่าไหร่', 'ขอ โต๊ะ สำหรับ สอง คน', 'ขอ เช็คบิล หน่อย', 'ฉัน ไม่ เข้าใจ', 'ช่วย ฉัน ได้ ไหม', 'ฉัน อยาก ได้ น้ำ', 'แล้ว พบ กัน พรุ่งนี้'],
  vi: ['Xin chào, bạn khỏe không?', 'Tên tôi là Anna.', 'Rất vui được gặp bạn.', 'Cảm ơn bạn rất nhiều.', 'Nhà ga ở đâu?', 'Cái này giá bao nhiêu?', 'Cho tôi một bàn hai người.', 'Cho tôi xin hóa đơn.', 'Tôi không hiểu.', 'Bạn có thể giúp tôi không?', 'Tôi muốn một ít nước.', 'Hẹn mai gặp lại.'],
};

export function phraseTokens(lang: string, id: number): string[] {
  return PH[lang as LangCode][id].split(' ');
}
export function phrase(lang: string, id: number): string {
  return phraseTokens(lang, id).join(LANG[lang].joiner);
}
export const PHRASE_COUNT = PHRASE_EN.length;

// Phrase sets per CEFR level (reading, listening, speaking, writing).
export const LEVEL_PHRASES: Record<string, number[]> = {
  A1: [0, 1, 2, 3], A2: [4, 5, 6, 7], B1: [8, 9, 10, 11],
  B2: [0, 3, 6, 9], C1: [1, 4, 7, 10], C2: [2, 5, 8, 11],
};

export const DIALOGUES = [
  { id: 'meet', title: 'Meeting someone new', lines: [['You', 0], ['Anna', 1], ['You', 2], ['Anna', 11]] as [string, number][] },
  { id: 'cafe', title: 'At the restaurant', lines: [['You', 6], ['Waiter', 10], ['You', 7], ['Waiter', 3]] as [string, number][] },
  { id: 'help', title: 'Asking for help', lines: [['You', 9], ['Local', 4], ['You', 8], ['Local', 5]] as [string, number][] },
];

// ---------------------------------------------------------------- grammar
export interface GLesson {
  title: string;
  rule: string;
  ex: [string, string][];
  mistake: string;
  q: { q: string; opts: string[]; a: string; why: string };
}
function L(title: string, rule: string, ex: [string, string][], mistake: string, q: string, opts: string, why: string): GLesson {
  const o = opts.split('/');
  return { title, rule, ex, mistake, q: { q, opts: o, a: o[0], why } };
}
// The first option of every exercise is the correct one; options are shuffled when shown.
export const GRAMMAR: Record<LangCode, GLesson[]> = {
  en: [
    L('Present simple', 'Use the base verb with I, you, we and they. Add -s with he, she and it for habits and facts.', [['She works every day.', 'Habit'], ['They live in Leeds.', 'Fact']], 'She work every day. (missing -s)', 'He ___ coffee every morning.', 'drinks/drink/drinking', 'Third person singular needs -s.'),
    L('Present perfect', 'have/has + past participle links the past to now, for experience or unfinished time.', [['I have visited Paris.', 'Experience'], ['She has lived here since 2020.', 'Unfinished time']], 'I have visited Paris last year. (do not use with a finished time)', 'She ___ lived here since 2020.', 'has/have/is', 'She takes has, and since 2020 shows the period continues.'),
    L('Third conditional', 'If + past perfect, would have + past participle describes unreal past situations.', [['If I had studied, I would have passed.', 'Unreal past']], 'If I would have studied... (do not use would in the if-clause)', 'If I ___ harder, I would have passed.', 'had studied/studied/would study', 'The if-clause takes the past perfect.'),
  ],
  zh: [
    L('Word order and 是', 'Chinese uses Subject + Verb + Object. 是 (shì) links nouns: "A 是 B".', [['我是学生。 (wǒ shì xuéshēng)', 'I am a student.'], ['他喝茶。 (tā hē chá)', 'He drinks tea.']], 'Adding 是 before adjectives: 我是高 (wrong).', '我 ___ 学生。', '是/有/在', '是 equates two nouns.'),
    L('Completed action 了', 'Put 了 after the verb to show a completed action.', [['我吃了饭。 (wǒ chī le fàn)', 'I ate.'], ['她买了书。 (tā mǎi le shū)', 'She bought a book.']], 'Using 了 for every past event. It marks completion, not time.', '我昨天看___一部电影。', '了/的/吗', '了 after the verb marks completion.'),
    L('The 把 construction', '把 moves the object before the verb to show what happens to it.', [['我把书放在桌子上。 (wǒ bǎ shū fàng zài zhuōzi shang)', 'I put the book on the table.']], 'Using 把 with verbs that do not affect the object, such as 喜欢.', '请 ___ 门关上。', '把/被/给', '把 + object + verb describes handling the object.'),
  ],
  ja: [
    L('Particles は and を', 'は marks the topic; を marks the direct object.', [['私は水を飲みます。 (watashi wa mizu o nomimasu)', 'I drink water.']], 'Using は where を is needed: 水は飲みます changes the meaning to contrast.', '水 ___ 飲みます。', 'を/は/に', 'を marks what is drunk.'),
    L('The て-form', 'The て-form links actions in sequence and builds requests.', [['朝起きて、顔を洗います。 (asa okite, kao o araimasu)', 'I wake up, then wash my face.']], 'Using the dictionary form to link verbs.', 'ご飯を___、学校に行きます。', '食べて/食べた/食べない', 'て-form connects the first action to the second.'),
    L('Honorific speech', 'Respectful verbs raise the listener. いらっしゃる is the honorific of 行く, 来る and いる.', [['先生がいらっしゃいました。 (sensei ga irasshaimashita)', 'The teacher has come.']], 'Using honorifics for your own actions. Use humble forms like まいる.', 'Honorific of 来る:', 'いらっしゃる/まいる/来た', 'いらっしゃる honors the person acting.'),
  ],
  ko: [
    L('Topic particles 은/는', '은 follows a consonant, 는 follows a vowel. They mark the topic.', [['저는 학생입니다. (jeoneun haksaengimnida)', 'I am a student.']], 'Using 은 after a vowel: 저은 (wrong).', '저___ 학생이에요.', '는/은/가', '저 ends in a vowel, so 는.'),
    L('Past tense -았/었-', 'Add -았/었- to the verb stem for the past.', [['어제 영화를 봤어요. (eoje yeonghwareul bwasseoyo)', 'I watched a movie yesterday.']], 'Using the present form with 어제 (yesterday).', '어제 친구를 ___.', '만났어요/만나요/만날 거예요', '어제 needs the past tense.'),
    L('Reported speech -다고 하다', 'Quote what someone said by adding -다고 하다 to the sentence.', [['그는 바쁘다고 했어요. (geuneun bappeudago haesseoyo)', 'He said he is busy.']], 'Keeping the polite ending -요 inside the quote.', '그는 피곤하다고 ___.', '했어요/해요/할게요', 'Reporting past speech uses 했어요.'),
  ],
  fr: [
    L('Gender and articles', 'Nouns are masculine or feminine: le/un for masculine, la/une for feminine.', [['le livre', 'the book'], ['la maison', 'the house']], 'Using la with livre. Learn each noun with its article.', '___ livre est sur la table.', 'Le/La/Les', 'Livre is masculine.'),
    L('Passé composé', 'Past events use avoir or être + past participle. Movement verbs use être.', [["J'ai mangé une pomme.", 'I ate an apple.'], ['Elle est allée au marché.', 'She went to the market.']], 'Using avoir with aller: elle a allé.', 'Elle ___ allée au marché.', 'est/a/ont', 'Aller takes être.'),
    L('The subjunctive', 'Il faut que triggers the subjunctive, with its own verb endings.', [['Il faut que tu viennes.', 'You must come.']], 'Using the indicative: il faut que tu viens.', 'Il faut que nous ___ partir.', 'partions/partons/partirons', 'Subjunctive nous form: partions.'),
  ],
  de: [
    L('Verb in second position', 'In a main clause the conjugated verb is always the second element.', [['Heute gehe ich nach Hause.', 'Today I go home.']], 'Heute ich gehe nach Hause (wrong order).', 'Heute ___ ich ins Kino.', 'gehe/gehen/gegangen', 'The verb comes right after Heute and takes the ich form.'),
    L('Accusative case', 'Direct objects take the accusative. Masculine der becomes den.', [['Ich sehe den Mann.', 'I see the man.']], 'Using der for a masculine object: Ich sehe der Mann.', 'Ich sehe ___ Hund.', 'den/der/dem', 'Hund is masculine and the direct object.'),
    L('Konjunktiv II', 'Konjunktiv II expresses wishes and unreal conditions.', [['Wenn ich reich wäre, würde ich reisen.', 'If I were rich, I would travel.']], 'Using the indicative: Wenn ich reich bin, würde ich reisen.', 'Wenn ich Zeit ___, würde ich kommen.', 'hätte/habe/hatte', 'hätte is the Konjunktiv II of haben.'),
  ],
  es: [
    L('Ser vs estar', 'Ser describes identity and permanent traits. Estar describes states and location.', [['Soy estudiante.', 'I am a student.'], ['Estoy cansado.', 'I am tired.']], 'Using ser for temporary states: Soy cansado.', 'Ella ___ cansada hoy.', 'está/es/son', 'Tiredness is a temporary state.'),
    L('Preterite vs imperfect', 'Use the preterite for completed events and the imperfect for habits and background.', [['Ayer comí paella.', 'Yesterday I ate paella.'], ['Cuando era niño, jugaba.', 'As a child I used to play.']], 'Using the preterite for repeated childhood habits.', 'Cuando era niña, ___ en el campo.', 'vivía/viví/vivo', 'A habit in the past takes the imperfect.'),
    L('The subjunctive', 'Wishes and doubts such as quiero que trigger the subjunctive.', [['Espero que tengas suerte.', 'I hope you are lucky.']], 'Using the indicative: Espero que tienes suerte.', 'Quiero que tú ___ conmigo.', 'vengas/vienes/vendrás', 'Quiero que requires the subjunctive.'),
  ],
  pt: [
    L('Articles and gender', 'Use o/um for masculine nouns and a/uma for feminine nouns.', [['o livro', 'the book'], ['a casa', 'the house']], 'Using o with casa.', '___ casa é grande.', 'A/O/Os', 'Casa is feminine.'),
    L('Preterite vs imperfect', 'The pretérito perfeito marks finished events; the imperfeito marks habits.', [['Ontem comi arroz.', 'Yesterday I ate rice.'], ['Quando era criança, brincava.', 'As a child I used to play.']], 'Using the imperfect for a single finished event.', 'Ontem eu ___ ao cinema.', 'fui/ia/vou', 'Ontem marks a finished event.'),
    L('Personal infinitive', 'Portuguese conjugates the infinitive to show who does the action.', [['É importante nós chegarmos cedo.', 'It is important that we arrive early.']], 'Leaving the infinitive unconjugated when the subject differs.', 'É importante nós ___ cedo.', 'chegarmos/chegar/chegamos', 'The personal infinitive agrees with nós.'),
  ],
  it: [
    L('Essere and avere', 'Essere states identity; avere appears in many idioms such as avere fame.', [['Sono stanco.', 'I am tired.'], ['Ho fame.', 'I am hungry.']], 'Using essere for hunger: Sono fame.', 'Io ___ fame.', 'ho/sono/ha', 'Hunger uses avere.'),
    L('Passato prossimo', 'Use avere or essere + past participle. Motion verbs use essere and agree with the subject.', [['Ho mangiato la pizza.', 'I ate pizza.'], ['Siamo andati al mare.', 'We went to the sea.']], 'Using avere with andare: abbiamo andato.', 'Ieri noi ___ al mare.', 'siamo andati/abbiamo andato/andiamo', 'Andare takes essere.'),
    L('The congiuntivo', 'Verbs of opinion such as credo che are followed by the subjunctive.', [['Penso che lui sia felice.', 'I think he is happy.']], 'Using the indicative: Penso che lui è felice.', 'Credo che Maria ___ a casa.', 'sia/è/sarà', 'Credo che takes the congiuntivo.'),
  ],
  ru: [
    L('Noun gender', 'Most nouns ending in -а or -я are feminine, consonants are masculine, -о is neuter.', [['книга', 'book (feminine)'], ['стол', 'table (masculine)']], 'Guessing gender from meaning instead of the ending.', 'Which noun is feminine?', 'книга/стол/окно', 'Ending in -а, so feminine.'),
    L('Genitive after нет', 'Absence ("there is no...") takes the genitive case.', [['У меня нет книги.', 'I do not have a book.']], 'Using the nominative: У меня нет книга.', 'У меня нет ___.', 'воды/вода/воду', 'нет requires the genitive.'),
    L('Verbal aspect', 'Imperfective verbs describe a process; perfective verbs describe a finished result.', [['Я читал книгу.', 'I was reading a book.'], ['Я прочитал книгу.', 'I finished the book.']], 'Using imperfective when the result matters.', 'Вчера я ___ книгу полностью.', 'прочитал/читал/читаю', 'Полностью stresses completion.'),
  ],
  th: [
    L('Word order', 'Thai uses Subject + Verb + Object and verbs never conjugate.', [['ฉัน กิน ข้าว (chǎn gin khâao)', 'I eat rice.']], 'Adding endings to verbs. Time words show tense.', 'ฉัน ___ ข้าว (I ___ rice)', 'กิน/ไป/ดื่ม', 'กิน means eat.'),
    L('Classifiers', 'Numbers need a classifier word: ตัว for animals, คน for people, อัน for objects.', [['แมว สอง ตัว (maew sǎawng dtua)', 'Two cats.']], 'Omitting the classifier after a number.', 'แมว สอง ___ (two cats)', 'ตัว/คน/อัน', 'Animals take ตัว.'),
    L('Polite particles', 'Men end polite sentences with ครับ and women with ค่ะ.', [['ขอบคุณ ค่ะ', 'Thank you (spoken by a woman).']], 'Using the male particle as a woman.', 'A woman says thank you politely: ขอบคุณ ___', 'ค่ะ/ครับ/นะ', 'ค่ะ is the female polite particle.'),
  ],
  vi: [
    L('Basic word order', 'Vietnamese uses Subject + Verb + Object. Verbs do not change form.', [['Tôi ăn cơm.', 'I eat rice.']], 'Conjugating the verb for person.', 'Tôi ___ cơm. (I eat rice)', 'ăn/uống/đi', 'ăn means eat.'),
    L('Tense markers', 'Place đã (past), đang (ongoing) or sẽ (future) before the verb.', [['Tôi đã ăn.', 'I ate.'], ['Tôi sẽ đi.', 'I will go.']], 'Dropping the marker when time is unclear.', 'Tôi ___ học bài. (I am studying)', 'đang/đã/sẽ', 'đang marks an ongoing action.'),
    L('Classifiers', 'Nouns take classifiers such as con (animals) and cái (objects).', [['Hai con mèo.', 'Two cats.']], 'Using cái for animals.', 'Hai ___ mèo. (two cats)', 'con/cái/người', 'Animals take con.'),
  ],
};

// ---------------------------------------------------------------- tutor scenarios
export interface Scenario {
  id: string; title: string; icon: string; intro: string;
  steps: { narr?: string; tutor?: number; you: number; others: number[] }[];
}
export const SCENARIOS: Scenario[] = [
  { id: 'restaurant', title: 'Ordering food at a restaurant', icon: '🍽️', intro: 'You walk into a small restaurant.', steps: [
    { tutor: 0, you: 6, others: [5, 11] }, { narr: 'The waiter nods and asks what you would like to drink.', you: 10, others: [4, 8] }, { narr: 'You have finished your meal.', you: 7, others: [1, 9] } ] },
  { id: 'shopping', title: 'Shopping', icon: '🛍️', intro: 'You enter a shop and look at a jacket.', steps: [
    { tutor: 0, you: 5, others: [4, 7] }, { narr: 'The price is higher than you expected.', you: 9, others: [3, 11] }, { narr: 'You are ready to leave.', you: 3, others: [2, 6] } ] },
  { id: 'travel', title: 'Traveling abroad', icon: '✈️', intro: 'You arrive in a new city and need the train station.', steps: [
    { tutor: 0, you: 4, others: [6, 10] }, { narr: 'The answer was too fast for you.', you: 8, others: [5, 1] }, { narr: 'A stranger points you the right way.', you: 3, others: [7, 11] } ] },
  { id: 'meeting', title: 'Meeting new people', icon: '🤝', intro: 'A friendly person greets you at a party.', steps: [
    { tutor: 0, you: 1, others: [7, 10] }, { tutor: 2, you: 2, others: [8, 5] }, { tutor: 11, you: 11, others: [0, 4] } ] },
  { id: 'interview', title: 'Job interviews', icon: '💼', intro: 'You sit down for an interview.', steps: [
    { tutor: 0, you: 0, others: [7, 11] }, { narr: 'The interviewer asks you to introduce yourself.', you: 1, others: [4, 10] }, { narr: 'The interview is over.', you: 3, others: [6, 8] } ] },
  { id: 'study', title: 'Studying and working', icon: '📚', intro: 'You are in a class and the topic is difficult.', steps: [
    { tutor: 0, you: 8, others: [6, 11] }, { narr: 'The teacher repeats the point more slowly.', you: 9, others: [5, 7] }, { narr: 'The lesson ends.', you: 3, others: [10, 4] } ] },
  { id: 'daily', title: 'Everyday conversations', icon: '☕', intro: 'You meet a neighbor in the morning.', steps: [
    { tutor: 0, you: 0, others: [8, 7] }, { narr: 'Your neighbor offers you something to drink.', you: 10, others: [4, 2] }, { narr: 'You say goodbye.', you: 11, others: [1, 5] } ] },
];
