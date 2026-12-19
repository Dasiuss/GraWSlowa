import {
  LevelDefinitionError,
  buildLevel,
  isPolishLetter,
  isPolishWord,
  normalizeLetter,
  type RawLevel,
} from './engine';

export interface LevelRules {
  expectedId?: number;
  expectedLetterCount?: number;
  minWords: number;
  /** Brak górnego limitu, gdy nie podano. */
  maxWords?: number;
  minWordLength?: number;
}

export interface LevelStats {
  id: number;
  letterCount: number;
  wordCount: number;
  columns: number;
  rows: number;
  maxWordLength: number;
  lengths: number[];
  lengthHistogram: Record<number, number>;
  initialCounts: number[];
  totalUses: number;
  totalWordLetters: number;
  hasDiacritics: boolean;
}

export interface LevelValidation {
  ok: boolean;
  errors: string[];
  stats: LevelStats | null;
}

const DIACRITIC_RE = /[ąćęłńóśźż]/;

export function validateRawLevel(raw: RawLevel, rules: LevelRules): LevelValidation {
  const errors: string[] = [];
  const label = `Poziom ${rules.expectedId ?? raw.id}`;
  const minWordLength = rules.minWordLength ?? 3;

  if (rules.expectedId !== undefined && raw.id !== rules.expectedId) {
    errors.push(`${label}: oczekiwane id ${rules.expectedId}, otrzymano ${raw.id}.`);
  }
  if (raw.letters.length === 0 || (raw.letters.length % 3 !== 0 && raw.letters.length !== 16)) {
    errors.push(`${label}: liczba liter musi być wielokrotnością 3 lub wynosić 16.`);
  }
  if (rules.expectedLetterCount !== undefined && raw.letters.length !== rules.expectedLetterCount) {
    errors.push(
      `${label}: oczekiwano ${rules.expectedLetterCount} liter, otrzymano ${raw.letters.length}.`,
    );
  }
  const letters = raw.letters.map(normalizeLetter);
  letters.forEach((letter, index) => {
    if (!isPolishLetter(letter)) {
      errors.push(`${label}: nieprawidłowa litera na kafelku ${index + 1}: „${raw.letters[index]}”.`);
    }
  });

  const overMax = rules.maxWords !== undefined && raw.words.length > rules.maxWords;
  if (raw.words.length < rules.minWords || overMax) {
    errors.push(
      rules.maxWords === undefined
        ? `${label}: liczba haseł musi wynosić co najmniej ${rules.minWords}, jest ${raw.words.length}.`
        : `${label}: liczba haseł musi mieścić się w zakresie ${rules.minWords}–${rules.maxWords}, jest ${raw.words.length}.`,
    );
  }

  const words = raw.words.map(normalizeLetter);
  const duplicates = words.filter((word, index) => words.indexOf(word) !== index);
  if (duplicates.length > 0) {
    errors.push(`${label}: powtórzone hasła: ${[...new Set(duplicates)].join(', ')}.`);
  }
  words.forEach((word, index) => {
    if (!isPolishWord(word)) {
      errors.push(`${label}: nieprawidłowe hasło „${raw.words[index]}”.`);
    }
    if (word.length < minWordLength) {
      errors.push(`${label}: hasło „${word}” jest krótsze niż ${minWordLength} litery.`);
    }
    if (word.length > raw.letters.length) {
      errors.push(`${label}: hasło „${word}” jest dłuższe niż plansza.`);
    }
  });

  let built = null;
  try {
    built = buildLevel(raw);
  } catch (error) {
    if (error instanceof LevelDefinitionError) errors.push(error.message);
    else throw error;
  }

  if (!built || errors.length > 0) {
    return { ok: false, errors, stats: null };
  }

  const lengthHistogram: Record<number, number> = {};
  for (const entry of built.words) {
    lengthHistogram[entry.length] = (lengthHistogram[entry.length] ?? 0) + 1;
  }
  const initialCounts = built.initialCounts;
  const totalUses = initialCounts.reduce((sum, count) => sum + count, 0);
  const totalWordLetters = built.words.reduce((sum, entry) => sum + entry.length, 0);
  if (totalUses !== totalWordLetters) {
    errors.push(`${label}: suma liczników (${totalUses}) nie zgadza się z liczbą liter haseł (${totalWordLetters}).`);
  }
  if (initialCounts.some((count) => count < 1)) {
    errors.push(`${label}: każdy kafelek musi być użyty w co najmniej jednym haśle.`);
  }

  const hasDiacritics =
    built.letters.some((letter) => DIACRITIC_RE.test(letter)) ||
    built.words.some((entry) => DIACRITIC_RE.test(entry.word));

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      id: built.id,
      letterCount: built.letters.length,
      wordCount: built.words.length,
      columns: built.columns,
      rows: built.rows,
      maxWordLength: Math.max(...built.words.map((entry) => entry.length)),
      lengths: built.words.map((entry) => entry.length),
      lengthHistogram,
      initialCounts: [...initialCounts],
      totalUses,
      totalWordLetters,
      hasDiacritics,
    },
  };
}
