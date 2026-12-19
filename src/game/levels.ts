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
    // 3×3: d r z / o t e / p a ć
    letters: letters('drzotepać'),
    words: ['dotrzeć', 'patrzeć', 'podrzeć', 'potrzeć', 'dopatrzeć'],
  },
  {
    id: 2,
    // 4×3: e b ś r / z p o e / o i n d
    letters: letters('ebśrzpoeoind'),
    words: ['średnio', 'pośredni', 'pośrednio', 'bezpośredni', 'bezpośrednio'],
  },
  {
    id: 3,
    // 4×4: o p o d / d n i w / o b e a / y n p r
    letters: letters('opoddniwobeaynpr'),
    words: ['podobny', 'podobnie', 'prawdopodobny', 'prawdopodobnie', 'nieprawdopodobny'],
  },
  {
    id: 4,
    // 3×3: y w a / r k ć / d o p
    letters: letters('ywarkćdop'),
    words: ['odrywać', 'okrywać', 'pokrywa', 'podrywać', 'pokrywać'],
  },
  {
    id: 5,
    // 4×3: w o d ć / i p o e / e d z i
    letters: letters('wodćipoeedzi'),
    words: ['wiedzieć', 'dowiedzieć', 'powiedzieć', 'opowiedzieć', 'dopowiedzieć'],
  },
  {
    id: 6,
    // 4×4: p ą d k / o z w o / d r y w / p o ć a
    letters: letters('pądkozwodrywpoća'),
    words: ['odrywać', 'porywać', 'podrywać', 'porządkować', 'podporządkować', 'podporządkowywać'],
  },
  {
    id: 7,
    // 3×3: ć s k / a t a / w o s
    letters: letters('ćskatawos'),
    words: ['kasować', 'katować', 'tasować', 'skasować', 'skatować'],
  },
  {
    id: 8,
    // 4×3: t r o ć / n o l a / s k o w
    letters: letters('troćnolaskow'),
    words: ['lokować', 'rokować', 'kontrola', 'kontrolować', 'skontrolować'],
  },
  {
    id: 9,
    // 4×4: ś ć a w / o k r o / d z a d / u l b u
    letters: letters('śćawokrodzadulbu'),
    words: ['budować', 'darować', 'radować', 'ludzkość', 'zabudowa', 'zabudować'],
  },
  {
    id: 10,
    // 3×3: t o t / a p r / ć e z
    letters: letters('totaprćez'),
    words: ['potrzeć', 'trzepać', 'trzepot', 'otrzepać', 'trzepotać'],
  },
  {
    id: 11,
    // 4×3: s o g ć / p a r a / o d o w
    letters: letters('sogćparaodow'),
    words: ['darować', 'gospoda', 'radować', 'podarować', 'gospodarować'],
  },
  {
    id: 12,
    // 4×4: r k a t / a t a n / ć o k o / a w y r
    letters: letters('rkatatanćokoawyr'),
    words: ['katować', 'kontakt', 'ratować', 'rokować', 'atakować', 'kontaktowy', 'kontaktować'],
  },
  {
    id: 13,
    // 3×3: r u ć / a d a / t o w
    letters: letters('rućadatow'),
    words: ['datować', 'radować', 'ratować', 'uradować', 'uratować'],
  },
  {
    id: 14,
    // 4×3: o w y w / t s m a / r z y ć
    letters: letters('owywtsmarzyć'),
    words: ['trzymać', 'otrzymać', 'wstrzymać', 'otrzymywać', 'wstrzymywać'],
  },
  {
    id: 15,
    // 4×4: t y z r / o m e p / y n z e / n a n i
    letters: letters('tyzromepynzenani'),
    words: ['przemyt', 'nieznany', 'zeznanie', 'przytomny', 'nieprzytomny'],
  },
  {
    id: 16,
    // 3×3: p s ć / a k a / s o w
    letters: letters('psćakasow'),
    words: ['kasować', 'pakować', 'pasować', 'skasować', 'spakować'],
  },
  {
    id: 17,
    // 4×3: w y p r / a s y z / ć i p e
    letters: letters('wyprasyzćipe'),
    words: ['pisywać', 'przepis', 'przypis', 'przepisać', 'przypisać', 'przepisywać', 'przypisywać'],
  },
  {
    id: 18,
    // 4×4: y z r p / ć e t a / a p d z / s i o p
    letters: letters('yzrpćetaapdzsiop'),
    words: ['odpisać', 'patrzeć', 'patrzyć', 'przepis', 'trzepać', 'zaprzeć', 'zatrzeć', 'podpisać', 'przepisać'],
  },
  {
    id: 19,
    // 3×3: d o p / r t a / z e ć
    letters: letters('doprtazeć'),
    words: ['dotrzeć', 'patrzeć', 'podrzeć', 'potrzeć', 'dopatrzeć'],
  },
  {
    id: 20,
    // 4×3: i ć o p / z a t w / d r e i
    letters: letters('ićopzatwdrei'),
    words: ['otwierać', 'twierdza', 'twierdzić', 'potwierdzać', 'potwierdzić'],
  },
  {
    id: 21,
    // 4×4: z y m a / r t u ć / z o r a / k ł a d
    letters: letters('zymartućzorakład'),
    words: ['rozkład', 'trzymać', 'otrzymać', 'utrzymać', 'rozkładać'],
  },
  {
    id: 22,
    // 3×3: p ć a / o d w / k r y
    letters: letters('pćaodwkry'),
    words: ['odrywać', 'okrywać', 'pokrywa', 'podrywać', 'pokrywać'],
  },
  {
    id: 23,
    // 4×3: w o d o / a b u p / ć e z r
    letters: letters('wodoabupćezr'),
    words: ['budować', 'podobać', 'upodobać', 'przebudowa', 'przebudować'],
  },
  {
    id: 24,
    // 4×4: p o z a / a n a s / ć o d z / a w a k
    letters: letters('pozaanasćodzawak'),
    words: ['nadawać', 'panować', 'zadawać', 'opanować', 'zasadzka'],
  },
  {
    id: 25,
    // 3×3: p a s / s k o / ć a w
    letters: letters('passkoćaw'),
    words: ['kasować', 'pakować', 'pasować', 'skasować', 'spakować'],
  },
  {
    id: 26,
    // 4×3: ć a r e / p o b i / r z y w
    letters: letters('ćarepobirzyw'),
    words: ['obierać', 'pobierać', 'przybrać', 'wybierać', 'przybierać'],
  },
  {
    id: 27,
    // 4×4: i e r a / b z e ć / u o r ć / d o w a
    letters: letters('ierabzećuorćdowa'),
    words: ['budować', 'rezerwa', 'ubierać', 'zbierać', 'zbudować', 'rozbierać', 'rozbudowa', 'rozbudować'],
  },
  {
    id: 28,
    // 3×3: t a ć / o p e / t r z
    letters: letters('taćopetrz'),
    words: ['potrzeć', 'trzepać', 'trzepot', 'otrzepać', 'trzepotać'],
  },
  {
    id: 29,
    // 4×3: w y s d / a w u o / ć o m p
    letters: letters('wysdawuoćomp'),
    words: ['odsuwać', 'wysuwać', 'podsuwać', 'podsumować', 'podsumowywać'],
  },
  {
    id: 30,
    // 4×4: a k ł g / ć s a o / i z d p / e c k o
    letters: letters('akłgćsaoizdpecko'),
    words: ['dziecko', 'gładzić', 'głaskać', 'pogładzić', 'pogłaskać'],
  },
];

/** Liczba liter (kafelków) na kolejnych poziomach trybu bardzo trudnego: (9, 12, 16) × 10. */
export const VERY_HARD_EXPECTED_LETTER_COUNTS: readonly number[] = [9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16, 9, 12, 16];

/** Liczba haseł na kolejnych poziomach trybu bardzo trudnego. */
export const VERY_HARD_EXPECTED_WORD_COUNTS: readonly number[] = [5, 5, 5, 5, 5, 6, 5, 5, 6, 5, 5, 7, 5, 5, 5, 5, 7, 9, 5, 5, 5, 5, 5, 5, 5, 5, 8, 5, 5, 5];

/** Wymiary plansz trybu bardzo trudnego: 3×3 (9), 4×3 (12), 4×4 (16). */
export const VERY_HARD_BOARD_DIMENSIONS: readonly { columns: number; rows: number }[] = [
  { columns: 3, rows: 3 },
  { columns: 4, rows: 3 },
  { columns: 4, rows: 4 },
];

export const VERY_HARD_LEVELS: LevelDefinition[] = RAW_VERY_HARD_LEVELS.map((raw) => buildLevel(raw));
