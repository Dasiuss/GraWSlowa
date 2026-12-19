import { buildLevel, type LevelDefinition, type RawLevel } from './engine';

function letters(flat: string): string[] {
  return [...flat];
}

/**
 * Poziomy gry (5 poziomów; plansze: 3×2, 3×2, 3×3, 3×3 oraz 4×3 dla 12 liter).
 *
 * Zasady doboru haseł:
 *  - pospolite, codzienne wyrazy i podstawowe formy (bez nazw własnych, skrótów, wulgaryzmów),
 *  - każde hasło ma DOKŁADNIE JEDNĄ prostą ścieżkę ortogonalną na planszy (sprawdza buildLevel),
 *  - każdy kafelek jest użyty w co najmniej jednym haśle,
 *  - większość haseł ma 3–4 litery, a w poziomie 12-kafelkowym jest tylko jedno hasło 12-literowe.
 *
 * Kolejność haseł w obrębie tej samej długości wyznacza kolejność podpowiedzi
 * (hasła i tak są sortowane rosnąco po długości).
 */
export const RAW_LEVELS: RawLevel[] = [
  {
    id: 1,
    // s o k / z t s
    letters: letters('sokzts'),
    words: ['kot', 'sok', 'tok', 'kosz', 'stos'],
  },
  {
    id: 2,
    // o ó d / g r a
    letters: letters('oódgra'),
    words: ['dar', 'gra', 'ród', 'grad', 'gród', 'ogród'],
  },
  {
    id: 3,
    // l u d / o s a / p i ć
    letters: letters('ludosapić'),
    words: ['dać', 'los', 'lud', 'pić', 'opis', 'udać', 'opisać'],
  },
  {
    id: 4,
    // g ó ż / t r a / s ó l
    letters: letters('góżtrasól'),
    words: ['żal', 'żar', 'sól', 'róg', 'góra', 'róża', 'żart', 'straż'],
  },
  {
    id: 5,
    // 4 kolumny × 3 wiersze: p o m y / a r a w / ń c z o
    letters: letters('pomyarawńczo'),
    words: ['raz', 'mop', 'por', 'ramy', 'para', 'ropa', 'czar', 'pomarańczowy'],
  },
];

export const LEVELS: LevelDefinition[] = RAW_LEVELS.map((raw) => buildLevel(raw));

/** Wymagana liczba liter (kafelków) na kolejnych poziomach. */
export const EXPECTED_LETTER_COUNTS = [6, 6, 9, 9, 12] as const;

/** Proponowana liczba haseł na kolejnych poziomach (rosnąco). */
export const EXPECTED_WORD_COUNTS = [5, 6, 7, 8, 8] as const;
