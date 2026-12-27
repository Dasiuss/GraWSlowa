import { buildLevel, type LevelDefinition, type RawLevel } from './engine';

function letters(flat: string): string[] {
  return [...flat];
}

/**
 * Poziomy gry — 30 poziomów w ustalonej kolejności:
 *  - L1–L2: plansze 3×2 (6 liter) — samouczek,
 *  - L3–L10: plansze 3×3 (9 liter),
 *  - L11–L19: przeplatanie 1× plansza 4×3 (12 liter) i 2× plansza 3×3 (9 liter),
 *  - L20–L30: wyłącznie plansze 4×3 (12 liter) — od tego miejsca zaczyna się tryb trudny.
 *
 * Zasady doboru haseł (sprawdzane w testach i walidatorze):
 *  - pospolite, codzienne wyrazy w podstawowych formach (bez nazw własnych, skrótów, wulgaryzmów),
 *  - każde hasło ma DOKŁADNIE JEDNĄ prostą ścieżkę ortogonalną na planszy,
 *  - każdy kafelek jest użyty w co najmniej jednym haśle, a liczniki wynikają ze ścieżek,
 *  - w każdym poziomie 5–8 haseł, większość stanowią wyrazy 3–4-literowe,
 *  - na planszach 6- i 9-kafelkowych najwyżej jedno hasło ma ≥ 6 liter,
 *  - na planszach 12-kafelkowych najwyżej jedno hasło ma 12 liter (i najwyżej dwa mają ≥ 6 liter),
 *  - żadne hasło nie powtarza się między poziomami.
 *
 * Kolejność haseł w obrębie tej samej długości wyznacza kolejność podpowiedzi.
 */
export const RAW_LEVELS: RawLevel[] = [
  {
    id: 1,
    // 3×2: s o k / z t s
    letters: letters('sokzts'),
    words: ['kot', 'sok', 'tok', 'kosz', 'stos'],
  },
  {
    id: 2,
    // 3×2: o ó d / g r a
    letters: letters('oódgra'),
    words: ['dar', 'gra', 'ród', 'grad', 'gród', 'ogród'],
  },
  {
    id: 3,
    // 3×3: l u d / o s a / p i ć
    letters: letters('ludosapić'),
    words: ['dać', 'los', 'lud', 'pić', 'opis', 'udać', 'opisać'],
  },
  {
    id: 4,
    // 3×3: g ó ż / t r a / s ó l
    letters: letters('góżtrasól'),
    words: ['żal', 'żar', 'sól', 'róg', 'góra', 'róża', 'żart', 'straż'],
  },
  {
    id: 5,
    // 3×3: ó r k / b a n / o k a
    letters: letters('órkbanoka'),
    words: ['bór', 'bar', 'bok', 'kark', 'kran', 'bank', 'rana'],
  },
  {
    id: 6,
    // 3×3: m a ł / i n u / l e k
    letters: letters('małinulek'),
    words: ['łan', 'lek', 'łuk', 'kuna', 'lina', 'mina'],
  },
  {
    id: 7,
    // 3×3: u d ó / c a ł / h m g
    letters: letters('udócałhmg'),
    words: ['cud', 'dół', 'dach', 'duch', 'mgła', 'gmach'],
  },
  {
    id: 8,
    // 3×3: d t k / r u r / ę k a
    letters: letters('dtkruręka'),
    words: ['drut', 'kruk', 'ręka', 'druk', 'rura', 'tura'],
  },
  {
    id: 9,
    // 3×3: s t a / p o r / a s t
    letters: letters('staporast'),
    words: ['osa', 'pas', 'tor', 'pora', 'port', 'tort', 'tost', 'stopa'],
  },
  {
    id: 10,
    // 3×3: a m s / d a k / ń r b
    letters: letters('amsdakńrb'),
    words: ['darń', 'rada', 'smar', 'smak', 'brama', 'skarb'],
  },
  {
    id: 11,
    // 4×3: p o m y / a r a w / ń c z o
    letters: letters('pomyarawńczo'),
    words: ['raz', 'mop', 'por', 'ramy', 'para', 'ropa', 'czar', 'pomarańczowy'],
  },
  {
    id: 12,
    // 3×3: d a r / o w t / s k o
    letters: letters('darowtsko'),
    words: ['owad', 'sowa', 'woda', 'wosk', 'wart', 'skwar', 'warto'],
  },
  {
    id: 13,
    // 3×3: i ć t / n ś e / k o c
    letters: letters('ićtnśekoc'),
    words: ['koc', 'kość', 'ocet', 'teść', 'śnić'],
  },
  {
    id: 14,
    // 4×3: z ć a w / a s t o / i n a l
    letters: letters('zćawastoinal'),
    words: ['lot', 'lato', 'stal', 'stać', 'wola', 'zainstalować'],
  },
  {
    id: 15,
    // 3×3: u ż o / t a n / s i l
    letters: letters('użotansil'),
    words: ['lis', 'tuż', 'list', 'żona', 'staż', 'lista'],
  },
  {
    id: 16,
    // 3×3: y z l / n c ó / p o m
    letters: letters('yzlncópom'),
    words: ['mól', 'moc', 'móc', 'czyn', 'pomóc', 'mocny'],
  },
  {
    id: 17,
    // 4×3: r k a z / a b r o / j o y w
    letters: letters('rkazabrojoyw'),
    words: ['rak', 'raj', 'krab', 'kraj', 'brak', 'obraz', 'wyraz', 'krajobrazowy'],
  },
  {
    id: 18,
    // 3×3: s k y / o o z / n k r
    letters: letters('skyooznkr'),
    words: ['nos', 'zoo', 'koks', 'okno', 'skok', 'krzyk', 'okrzyk'],
  },
  {
    id: 19,
    // 3×3: ć s m / a p a / t y ł
    letters: letters('ćsmapatył'),
    words: ['typ', 'tył', 'spać', 'mapa', 'łapa', 'pytać', 'łapać', 'spytać'],
  },
  {
    id: 20,
    // 4×3: k e d n / o n t o / r e s p
    letters: letters('kednontoresp'),
    words: ['sen', 'ser', 'dno', 'ton', 'konto', 'korespondent'],
  },
  {
    id: 21,
    // 4×3: e l o p / n k a e / c y i d
    letters: letters('elopnkaecyid'),
    words: ['len', 'pole', 'idea', 'cykl', 'polka', 'encyklopedia'],
  },
  {
    id: 22,
    // 4×3: e r a s / k a t n / o m p e
    letters: letters('eraskatnompe'),
    words: ['kat', 'mak', 'ptak', 'kara', 'atak', 'komar', 'taras', 'rekompensata'],
  },
  {
    id: 23,
    // 4×3: p a k t / y t u ż / ł e b r
    letters: letters('paktytużłebr'),
    words: ['buk', 'but', 'pył', 'żuk', 'akt', 'buty', 'żubr', 'etap'],
  },
  {
    id: 24,
    // 4×3: a k s y / j l a f / c a k i
    letters: letters('aksyjlafcaki'),
    words: ['las', 'kask', 'sala', 'fala', 'laska', 'klasyfikacja'],
  },
  {
    id: 25,
    // 4×3: p ź b g / ę d ą ł / t e z a
    letters: letters('pźbgędąłteza'),
    words: ['dąb', 'pęd', 'ząb', 'głąb', 'głaz', 'teza', 'bądź'],
  },
  {
    id: 26,
    // 4×3: u r e ć / c n i ś / h o m o
    letters: letters('urećcniśhomo'),
    words: ['iść', 'ruch', 'ucho', 'mieć', 'nieruchomość'],
  },
  {
    id: 27,
    // 4×3: u ć a r / ż y m u / z ł a k
    letters: letters('ućarżymuzłak'),
    words: ['mur', 'zły', 'żyć', 'kura', 'rama', 'żyła', 'mały', 'użyć'],
  },
  {
    id: 28,
    // 4×3: ż y r o / ą w e l / o ł z a
    letters: letters('żyroąwelołza'),
    words: ['lew', 'łza', 'ryż', 'wąż', 'zło', 'lewy', 'zero'],
  },
  {
    id: 29,
    // 4×3: s o ś ć / a ł g i / d ó w n
    letters: letters('sośćałgidówn'),
    words: ['łoś', 'nić', 'sad', 'wół', 'głos', 'głód', 'igła', 'ołów'],
  },
  {
    id: 30,
    // 4×3: p o ę p / e s t o / i n a w
    letters: letters('poępestoinaw'),
    words: ['sto', 'staw', 'stan', 'post', 'tani', 'stop', 'postępowanie'],
  },
];

export const LEVELS: LevelDefinition[] = RAW_LEVELS.map((raw) => buildLevel(raw));

/** Liczba liter (kafelków) na kolejnych poziomach: 6, 6, 9×8, 12, 9, 9, 12, 9, 9, 12, 9, 9, 12×11. */
export const EXPECTED_LETTER_COUNTS: readonly number[] = [6, 6, 9, 9, 9, 9, 9, 9, 9, 9, 12, 9, 9, 12, 9, 9, 12, 9, 9, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12];

/** Liczba haseł na kolejnych poziomach (każda w zakresie 5–8). */
export const EXPECTED_WORD_COUNTS: readonly number[] = [5, 6, 7, 8, 7, 6, 6, 6, 8, 6, 8, 7, 5, 6, 6, 6, 8, 7, 8, 6, 6, 8, 8, 6, 7, 5, 8, 7, 8, 7];

/** Numer poziomu (1-based), od którego zaczynają się wyłącznie plansze 12-kafelkowe. */
export const HARD_MODE_START_LEVEL = 20;

/** Indeks (0-based) poziomu startowego trybu trudnego. */
export const HARD_MODE_START_INDEX = HARD_MODE_START_LEVEL - 1;

export const RAW_VERY_HARD_LEVELS: RawLevel[] = [
  {
    id: 1,
    // 3×3: b a r / i n o / u r k
    letters: letters('barinourk'),
    words: ['baron', 'konar', 'rabin', 'ruina', 'biurko'],
  },
  {
    id: 2,
    // 4×3: d o r a / e t w z / k y b a
    letters: letters('doraetwzkyba'),
    words: ['bazar', 'dotyk', 'zwrot', 'zabytek', 'zarodek'],
  },
  {
    id: 3,
    // 4×4: m o c j / e d e o / l s i n / y n l a
    letters: letters('mocjedeolsinynla'),
    words: ['model', 'nieco', 'silny', 'siedem', 'emocjonalny'],
  },
  {
    id: 4,
    // 3×3: l a n / o k o / t a z
    letters: letters('lanokotaz'),
    words: ['nakaz', 'nalot', 'zakon', 'kolano', 'zatoka'],
  },
  {
    id: 5,
    // 4×3: d i w y / o l a r / t k a p
    letters: letters('diwyolartkap'),
    words: ['dolar', 'prawy', 'rywal', 'walka', 'dotkliwy'],
  },
  {
    id: 6,
    // 4×4: e w y z / z a ć a / o p i k / r t s u
    letters: letters('ewyzzaćaopikrtsu'),
    words: ['kusić', 'pozew', 'zapis', 'tropić', 'ukazywać'],
  },
  {
    id: 7,
    // 3×3: z u a / a r p / w y s
    letters: letters('zuaarpwys'),
    words: ['pauza', 'prawy', 'wyraz', 'wyspa', 'zarys'],
  },
  {
    id: 8,
    // 4×3: o d a ć / p r o y / s e c z
    letters: letters('odaćproysecz'),
    words: ['adres', 'podać', 'precz', 'proces', 'odroczyć'],
  },
  {
    id: 9,
    // 4×4: j c a w / a z r t / r d ł y / n y u k
    letters: letters('jcawazrtrdłynyuk'),
    words: ['racja', 'twarz', 'czarny', 'artykuł', 'zdrajca'],
  },
  {
    id: 10,
    // 3×3: t k a / y w r / ł a t
    letters: letters('tkaywrłat'),
    words: ['karta', 'ławka', 'trakt', 'aktywa', 'trwały'],
  },
  {
    id: 11,
    // 4×3: a n o w / z p r a / s a t ć
    letters: letters('anowzprasatć'),
    words: ['pasza', 'prawo', 'warta', 'patron', 'szanować'],
  },
  {
    id: 12,
    // 4×4: b s e r / o o z w / d n a a / a w j c
    letters: letters('bseroozwdnaaawjc'),
    words: ['dawno', 'nazwa', 'sezon', 'sonda', 'obserwacja'],
  },
  {
    id: 13,
    // 3×3: k e n / a r a / s e t
    letters: letters('kenaraset'),
    words: ['arena', 'ranek', 'taras', 'teren', 'kaseta'],
  },
  {
    id: 14,
    // 4×3: r a w o / l p t t / a m e n
    letters: letters('rawolpttamen'),
    words: ['lampa', 'netto', 'towar', 'raptem', 'parlament'],
  },
  {
    id: 15,
    // 4×4: a n i p / g a b r / t r ó z / s p d o
    letters: letters('anipgabrtrózspdo'),
    words: ['dozór', 'naród', 'próba', 'przód', 'rabin', 'stragan'],
  },
  {
    id: 16,
    // 3×3: a r e / n o p / a k u
    letters: letters('arenopaku'),
    words: ['epoka', 'konar', 'kupon', 'opera', 'peron'],
  },
  {
    id: 17,
    // 4×3: z k t s / c a r e / y ż o p
    letters: letters('zktscareyżop'),
    words: ['opera', 'pożar', 'straż', 'pestka', 'pożyczka'],
  },
  {
    id: 18,
    // 4×4: a t e m / o w o p / z c n s / a r a t
    letters: letters('atemowopzcnsarat'),
    words: ['naraz', 'poeta', 'tempo', 'tarcza', 'stanowczo'],
  },
  {
    id: 19,
    // 3×3: t e m / k s a / a r t
    letters: letters('temksaart'),
    words: ['karta', 'maska', 'setka', 'temat', 'trakt'],
  },
  {
    id: 20,
    // 4×3: j k e m / ó a z a / w d r ć
    letters: letters('jkemóazawdrć'),
    words: ['kazać', 'rzeka', 'zamek', 'dwójka', 'drzemać'],
  },
  {
    id: 21,
    // 4×4: ś c c ó / r e a r / p i w k / r a t a
    letters: letters('śccórearpiwkrata'),
    words: ['córka', 'katar', 'kwiat', 'pierś', 'krawiec'],
  },
  {
    id: 22,
    // 3×3: a i l / k s a / r a t
    letters: letters('ailksarat'),
    words: ['iskra', 'krata', 'laska', 'talia', 'latarka'],
  },
  {
    id: 23,
    // 4×3: p k a z / r a m g / o n i e
    letters: letters('pkazramgonie'),
    words: ['gmina', 'nakaz', 'pranie', 'egzamin', 'makaron'],
  },
  {
    id: 24,
    // 4×4: p s e z / o t ć r / r k a p / y i w o
    letters: letters('psezotćrrkapyiwo'),
    words: ['aktor', 'kiwać', 'spory', 'oprzeć', 'spotkać'],
  },
  {
    id: 25,
    // 3×3: n o k / a p a / r o z
    letters: letters('nokaparoz'),
    words: ['konar', 'opona', 'pokaz', 'zakon', 'zapora'],
  },
  {
    id: 26,
    // 4×3: k a i n / r ó m o / d a r k
    letters: letters('kainrómodark'),
    words: ['armia', 'darmo', 'komin', 'koniak', 'komórka'],
  },
  {
    id: 27,
    // 4×4: b a z ć / i e r a / u r a w / k o d i
    letters: letters('bazćieraurawkodi'),
    words: ['biuro', 'dawać', 'uroda', 'widok', 'zabierać'],
  },
  {
    id: 28,
    // 3×3: k o r / a p t / r m e
    letters: letters('koraptrme'),
    words: ['metro', 'tempo', 'pokarm', 'raport', 'raptem'],
  },
  {
    id: 29,
    // 4×3: s e k t / o w r o / i n a w
    letters: letters('sektowroinaw'),
    words: ['ekran', 'krowa', 'towar', 'sektor', 'wniosek'],
  },
  {
    id: 30,
    // 4×4: k t o p / w y m p / i k a a / ć a i n
    letters: letters('ktopwympikaaćain'),
    words: ['motyw', 'pompa', 'tkwić', 'potykać', 'kampania'],
  },
];

/** Liczba liter (kafelków) na kolejnych poziomach trybu bardzo trudnego: (9, 12, 16) × 10. */
export const VERY_HARD_EXPECTED_LETTER_COUNTS: readonly number[] = [9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16];

/** Liczba haseł na kolejnych poziomach trybu bardzo trudnego. */
export const VERY_HARD_EXPECTED_WORD_COUNTS: readonly number[] = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];

/** Wymiary plansz trybu bardzo trudnego: 3×3 (9), 4×3 (12), 4×4 (16). */
export const VERY_HARD_BOARD_DIMENSIONS: readonly { columns: number; rows: number }[] = [
  { columns: 3, rows: 3 },
  { columns: 4, rows: 3 },
  { columns: 4, rows: 4 },
];

export const VERY_HARD_LEVELS: LevelDefinition[] = RAW_VERY_HARD_LEVELS.map((raw) => buildLevel(raw));


export const RAW_NEXT_CHAPTER_LEVELS: RawLevel[] = [
  {
    id: 1,
    // 3×3: g n a / a t r / n e k
    letters: letters('gnaatrnek'),
    words: ['ekran', 'ganek', 'narta', 'ranga', 'antena'],
  },
  {
    id: 2,
    // 4×3: ć a r b / y k u a / t s i n
    letters: letters('ćarbykuatsin'),
    words: ['nauka', 'ruina', 'skarb', 'nabrać', 'urbanistyka'],
  },
  {
    id: 3,
    // 4×4: ć a w s / i z o k / y p r u / t s o t
    letters: letters('ćawsizokyprutsot'),
    words: ['proza', 'skoro', 'wozić', 'prosty', 'utorować'],
  },
  {
    id: 4,
    // 3×3: ż o p / a s a / r t m
    letters: letters('żopasartm'),
    words: ['astma', 'masaż', 'pożar', 'straż', 'trasa'],
  },
  {
    id: 5,
    // 4×3: ć e l a / ś k o w / y z r y
    letters: letters('ćelaśkowyzry'),
    words: ['rywal', 'walor', 'woleć', 'wyrok', 'korzyść'],
  },
  {
    id: 6,
    // 4×4: o s c k / w i e i / k a n c / o l o j
    letters: letters('osckwieikancoloj'),
    words: ['scena', 'siano', 'kolano', 'ojciec', 'sowiecki'],
  },
  {
    id: 7,
    // 3×3: r a z / y w s / l a ł
    letters: letters('razywslał'),
    words: ['rywal', 'sława', 'szary', 'wyraz', 'zawał'],
  },
  {
    id: 8,
    // 4×3: t ć o s / r a w a / s t o p
    letters: letters('tćosrawastop'),
    words: ['start', 'stopa', 'towar', 'trawa', 'pasować'],
  },
  {
    id: 9,
    // 4×4: d o b o / a t s w / a r a n / t e i k
    letters: letters('doboatswaranteik'),
    words: ['narta', 'stado', 'taras', 'ankieta', 'swoboda'],
  },
  {
    id: 10,
    // 3×3: b i l / o t e / h a r
    letters: letters('bilotehar'),
    words: ['bilet', 'elita', 'hotel', 'litera', 'bohater'],
  },
  {
    id: 11,
    // 4×3: e c o w / n a r a / e k p ć
    letters: letters('ecownaraekpć'),
    words: ['karać', 'ocena', 'prawo', 'ranek', 'pracować'],
  },
  {
    id: 12,
    // 4×4: w y r e / o p a c / m s z z / j e ć y
    letters: letters('wyreopacmszzjećy'),
    words: ['szary', 'wyraz', 'raczyć', 'spacer', 'sejmowy'],
  },
  {
    id: 13,
    // 3×3: ć i a / y w t / ż a r
    letters: letters('ćiaywtżar'),
    words: ['warta', 'ważyć', 'wiatr', 'żywić', 'trawić'],
  },
  {
    id: 14,
    // 4×3: z y w c / s j a z / a p r o
    letters: letters('zywcsjazapro'),
    words: ['pasja', 'prawy', 'proza', 'szyja', 'wczorajszy'],
  },
  {
    id: 15,
    // 4×4: m a r p / e d z o / i n e b / ć i w a
    letters: letters('marpedzoinebćiwa'),
    words: ['bawić', 'pozew', 'winda', 'marzenie', 'bezradnie'],
  },
  {
    id: 16,
    // 3×3: n a t / e r u / s a k
    letters: letters('naterusak'),
    words: ['arena', 'senat', 'taras', 'akurat', 'natura'],
  },
  {
    id: 17,
    // 4×3: p o r e / m e t t / i n i s
    letters: letters('poremettinis'),
    words: ['metro', 'tempo', 'tenis', 'import', 'minister'],
  },
  {
    id: 18,
    // 4×4: n b o d / i e p o / l r a n / e k k i
    letters: letters('nbodiepolranekki'),
    words: ['ekran', 'lekki', 'niebo', 'opona', 'podobnie'],
  },
  {
    id: 19,
    // 3×3: t o d / a w a / ć k r
    letters: letters('todawaćkr'),
    words: ['dawać', 'kwota', 'towar', 'krawat', 'radować'],
  },
  {
    id: 20,
    // 4×3: r a n y / t c i n / a j e m
    letters: letters('ranytcinajem'),
    words: ['mniej', 'narta', 'racja', 'ciemny', 'tajemnica'],
  },
  {
    id: 21,
    // 4×4: n o ś ć / r e i w / e t k o / s z a p
    letters: letters('nośćreiwetkoszap'),
    words: ['pokaz', 'setka', 'pakiet', 'resztka', 'wierność'],
  },
  {
    id: 22,
    // 3×3: k w o / a a t / t r s
    letters: letters('kwoaattrs'),
    words: ['kwota', 'start', 'towar', 'warta', 'stawka'],
  },
  {
    id: 23,
    // 4×3: d a m g / k t o r / a r s z
    letters: letters('damgktorarsz'),
    words: ['aktor', 'grosz', 'karta', 'matka', 'gromadka'],
  },
  {
    id: 24,
    // 4×4: p o k o / i a o w / t p r y / r a a b
    letters: letters('pokoiaowtpryraab'),
    words: ['kopia', 'wyrok', 'partia', 'pokora', 'barokowy'],
  },
  {
    id: 25,
    // 3×3: a z s / k o a / u p k
    letters: letters('azskoaupk'),
    words: ['kasza', 'kupka', 'pokaz', 'zakup', 'szopka'],
  },
  {
    id: 26,
    // 4×3: i l k a / k a z s / y w t e
    letters: letters('ilkakazsywte'),
    words: ['kasza', 'walka', 'wykaz', 'szalik', 'kilkaset'],
  },
  {
    id: 27,
    // 4×4: o b z d / ó i i o / r a d l / ć ś o n
    letters: letters('obzdóiioradlćśon'),
    words: ['obiad', 'radio', 'zbiór', 'radość', 'zdolność'],
  },
  {
    id: 28,
    // 3×3: t e m / k t a / a r l
    letters: letters('temktaarl'),
    words: ['karta', 'matka', 'metal', 'temat', 'trakt'],
  },
  {
    id: 29,
    // 4×3: w d o w / w o s y / a z a r
    letters: letters('wdowwosyazar'),
    words: ['wdowa', 'wyraz', 'zarys', 'rasowy', 'zawodowy'],
  },
  {
    id: 30,
    // 4×4: y j n y / c i l a / a s u m / r t a p
    letters: letters('yjnycilaasumrtap'),
    words: ['lampa', 'lista', 'silny', 'ulica', 'lustracyjny'],
  },
];

/** Liczba liter (kafelków) na kolejnych poziomach rozdziału 4: (9, 12, 16) × 10. */
export const NEXT_CHAPTER_EXPECTED_LETTER_COUNTS: readonly number[] = [9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16];

/** Liczba haseł na kolejnych poziomach rozdziału 4. */
export const NEXT_CHAPTER_EXPECTED_WORD_COUNTS: readonly number[] = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];

/** Wymiary plansz rozdziału 4: 3×3 (9), 4×3 (12), 4×4 (16). */
export const NEXT_CHAPTER_BOARD_DIMENSIONS: readonly { columns: number; rows: number }[] = [
  { columns: 3, rows: 3 },
  { columns: 4, rows: 3 },
  { columns: 4, rows: 4 },
];

export const NEXT_CHAPTER_LEVELS: LevelDefinition[] = RAW_NEXT_CHAPTER_LEVELS.map((raw) => buildLevel(raw));


export const RAW_FIFTH_CHAPTER_LEVELS: RawLevel[] = [
  {
    id: 1,
    // 3×3: a k t / d r o / m a w
    letters: letters('aktdromaw'),
    words: ['aktor', 'kadra', 'krowa', 'marka', 'towar'],
  },
  {
    id: 2,
    // 4×3: o k n a / w r e b / y a s a
    letters: letters('oknawrebyasa'),
    words: ['arena', 'basen', 'nerwy', 'okres', 'bankowy'],
  },
  {
    id: 3,
    // 4×4: i e w ó / n b o d / a r p o / w d o p
    letters: letters('iewónbodarpowdop'),
    words: ['dobra', 'niebo', 'powód', 'pranie', 'prawdopodobnie'],
  },
  {
    id: 4,
    // 3×3: k a r / a n e / z r k
    letters: letters('karanezrk'),
    words: ['arena', 'krzak', 'nakaz', 'ranek', 'kanarek'],
  },
  {
    id: 5,
    // 4×3: k a t e / o w d i / r z a n
    letters: letters('kateowdirzan'),
    words: ['danie', 'dieta', 'nazwa', 'wzrok', 'adwokat'],
  },
  {
    id: 6,
    // 4×4: e ć a i / z e d z / r p o z / a w t y
    letters: letters('ećaizedzrpozawty'),
    words: ['dziać', 'podać', 'twarz', 'depozyt', 'odeprzeć'],
  },
  {
    id: 7,
    // 3×3: a b t / k r o / l a w
    letters: letters('abtkrolaw'),
    words: ['brawo', 'krowa', 'torba', 'towar', 'walka'],
  },
  {
    id: 8,
    // 4×3: m a y b / o d n a / r g a d
    letters: letters('maybodnargad'),
    words: ['banda', 'modny', 'organ', 'badany', 'nagroda'],
  },
  {
    id: 9,
    // 4×4: i ł m u / s e o n / o k k i / p c j a
    letters: letters('iłmuseonokkipcja'),
    words: ['opcja', 'poseł', 'sekcja', 'komunia', 'posiłek'],
  },
  {
    id: 10,
    // 3×3: n a t / e r e / s a p
    letters: letters('nateresap'),
    words: ['arena', 'saper', 'senat', 'taras', 'teren'],
  },
  {
    id: 11,
    // 4×3: i e r a / n c o b / y ż n i
    letters: letters('ierancobyżni'),
    words: ['baron', 'nieco', 'nocny', 'rabin', 'inżynier'],
  },
  {
    id: 12,
    // 4×4: o k d a / m e r a / u s t t / n i k a
    letters: letters('okdamerausttnika'),
    words: ['adres', 'katar', 'numer', 'strata', 'komunikat'],
  },
  {
    id: 13,
    // 3×3: n a r / o k e / z a m
    letters: letters('narokezam'),
    words: ['konar', 'nakaz', 'zakon', 'zamek', 'kamera'],
  },
  {
    id: 14,
    // 4×3: a i p ę / t r a t / k a w s
    letters: letters('aipętratkaws'),
    words: ['karta', 'pirat', 'start', 'wstęp', 'wariatka'],
  },
  {
    id: 15,
    // 4×4: d m o k / o o d z / y w i s / n a p o
    letters: letters('dmokoodzywisnapo'),
    words: ['napis', 'widok', 'domowy', 'odmowa', 'poszkodowany'],
  },
  {
    id: 16,
    // 3×3: ż o n / e r a / p o k
    letters: letters('żonerapok'),
    words: ['epoka', 'opera', 'peron', 'korona', 'poroże'],
  },
  {
    id: 17,
    // 4×3: z s y w / k o r a / a d g ć
    letters: letters('zsywkoraadgć'),
    words: ['grosz', 'rodak', 'wyrok', 'szkoda', 'odgrywać'],
  },
  {
    id: 18,
    // 4×4: n a k s / y w o r / r o m p / s k i l
    letters: letters('naksyworrompskil'),
    words: ['wyrok', 'komiks', 'morski', 'promil', 'skomplikowany'],
  },
  {
    id: 19,
    // 3×3: ł p d / y r o / w a l
    letters: letters('łpdyrowal'),
    words: ['dolar', 'prawy', 'rywal', 'walor', 'odpływ'],
  },
  {
    id: 20,
    // 4×3: a k i l / s t g o / m a r y
    letters: letters('akilstgomary'),
    words: ['matka', 'stary', 'targi', 'logika', 'kilogram'],
  },
  {
    id: 21,
    // 4×4: d i o g / d a l r / o t i a / m e k m
    letters: letters('diogdalrotiamekm'),
    words: ['domek', 'metal', 'talia', 'dialog', 'metoda', 'kilogram'],
  },
  {
    id: 22,
    // 3×3: l a w / k r y / a p s
    letters: letters('lawkryaps'),
    words: ['prawy', 'rywal', 'walka', 'wyspa', 'kaprys'],
  },
  {
    id: 23,
    // 4×3: d o r p / z c e n / i n a t
    letters: letters('dorpzceninat'),
    words: ['ocean', 'precz', 'renta', 'procent', 'rodzina'],
  },
  {
    id: 24,
    // 4×4: w e i z / c z a d / n y r n / a s t y
    letters: letters('weizczadnyrnasty'),
    words: ['radny', 'zarys', 'czarny', 'czysty', 'dziewczyna'],
  },
  {
    id: 25,
    // 3×3: a z a / r e k / a n o
    letters: letters('azarekano'),
    words: ['arena', 'konar', 'naraz', 'ranek', 'zakon'],
  },
  {
    id: 26,
    // 4×3: r i e t / a b r o / g n a w
    letters: letters('rietabrognaw'),
    words: ['brawo', 'ranga', 'torba', 'towar', 'bariera'],
  },
  {
    id: 27,
    // 4×4: w i r u / ś e a t / ć s u k / a t r a
    letters: letters('wiruśeatćsukatra'),
    words: ['karta', 'trakt', 'ustać', 'wieść', 'struktura'],
  },
  {
    id: 28,
    // 3×3: p a r / t k t / e m a
    letters: letters('partktema'),
    words: ['karta', 'matka', 'temat', 'trakt', 'raptem'],
  },
  {
    id: 29,
    // 4×3: ć p a k / a r t y / k a k s
    letters: letters('ćpakartykaks'),
    words: ['patyk', 'kartka', 'skakać', 'skarpa', 'praktyka'],
  },
  {
    id: 30,
    // 4×4: e t o b / l a w y / e k s r / t a t a
    letters: letters('etoblawyeksrtata'),
    words: ['katar', 'rywal', 'stary', 'tekst', 'statek', 'obywatel'],
  },
];

/** Liczba liter (kafelków) na kolejnych poziomach rozdziału 5: (9, 12, 16) × 10. */
export const FIFTH_CHAPTER_EXPECTED_LETTER_COUNTS: readonly number[] = [9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16];

/** Liczba haseł na kolejnych poziomach rozdziału 5. */
export const FIFTH_CHAPTER_EXPECTED_WORD_COUNTS: readonly number[] = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 5, 5, 5, 5, 5, 5, 5, 5, 6];

/** Wymiary plansz rozdziału 5: 3×3 (9), 4×3 (12), 4×4 (16). */
export const FIFTH_CHAPTER_BOARD_DIMENSIONS: readonly { columns: number; rows: number }[] = [
  { columns: 3, rows: 3 },
  { columns: 4, rows: 3 },
  { columns: 4, rows: 4 },
];

export const FIFTH_CHAPTER_LEVELS: LevelDefinition[] = RAW_FIFTH_CHAPTER_LEVELS.map((raw) => buildLevel(raw));
