import { describe, expect, it } from 'vitest';
import {
  applyHint,
  areAdjacent,
  buildLevel,
  createGameState,
  displayLetter,
  displayWord,
  findWordPaths,
  getHintWordIndex,
  isAvailablePath,
  isLevelComplete,
  isPolishLetter,
  isPolishWord,
  submitSwipe,
} from './engine';
import { EXPECTED_LETTER_COUNTS, EXPECTED_WORD_COUNTS, LEVELS, RAW_LEVELS } from './levels';
import { validateRawLevel } from './validate';

const ALL_POLISH_LETTERS = [...'aąbcćdeęfghijklłmnńoóprsśtuwyzźż'];
const DIACRITICS = [...'ąćęłńóśźż'];

/** Nazwy własne, skróty, wulgaryzmy i niepodstawowe formy, których nie chcemy w hasłach. */
const BANNED_WORDS = new Set([
  'ala',
  'ola',
  'ela',
  'ula',
  'ewa',
  'ania',
  'arek',
  'joe',
  'tomek',
  'kasia',
  'basia',
  'piotr',
  'marek',
  'jagielloński',
  'usa',
  'nato',
  'psl',
  'prl',
  'sld',
  'onz',
  'rpa',
  'osp',
  'irak',
  'iks',
  'ano',
  'rop',
  'car',
  'tir',
  'kurwa',
  'cholera',
  'kuźwa',
  'ja',
  'nie',
  'tak',
]);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

describe('alfabet polski', () => {
  it('obsługuje wszystkie 32 litery, w tym znaki diakrytyczne', () => {
    expect(ALL_POLISH_LETTERS).toHaveLength(32);
    for (const letter of ALL_POLISH_LETTERS) {
      expect(isPolishLetter(letter)).toBe(true);
      expect(isPolishLetter(displayLetter(letter))).toBe(false); // w danych tylko małe litery
    }
    for (const letter of DIACRITICS) {
      expect(displayLetter(letter)).not.toBe(letter);
      expect(displayLetter(letter).toLocaleLowerCase('pl-PL')).toBe(letter);
    }
    expect(displayWord('żółć')).toBe('ŻÓŁĆ');
    expect(displayWord('pomarańczowy')).toBe('POMARAŃCZOWY');
    expect(displayWord('źdźbło')).toBe('ŹDŹBŁO');
    expect(isPolishWord('źdźbło')).toBe(true);
    for (const bad of ['ąx', 'a b', 'kot1', '', 'KOT', 'kot-']) {
      expect(isPolishLetter(bad)).toBe(false);
    }
    for (const badWord of ['a b', 'kot1', '', 'KOT', 'kot-']) {
      expect(isPolishWord(badWord)).toBe(false);
    }
  });

  it('buildLevel przyjmuje polskie znaki diakrytyczne na kafelkach i w hasłach', () => {
    // ż ó ł / p i ć  →  „pić” (3>4>5) i „żółć” (0>1>2>5)
    const level = buildLevel({ id: 9, letters: [...'żółpić'], words: ['żółć', 'pić'] });
    expect(level.letters).toEqual(['ż', 'ó', 'ł', 'p', 'i', 'ć']);
    expect(level.words.map((w) => w.word)).toEqual(['pić', 'żółć']);
    expect(level.words.find((w) => w.word === 'żółć')?.path).toEqual([0, 1, 2, 5]);
    expect(level.initialCounts).toEqual([1, 1, 1, 1, 1, 2]);
  });
});

describe.each(LEVELS.map((level, index) => ({ level, index, raw: RAW_LEVELS[index] })))(
  'poziom $level.id',
  ({ level, index, raw }) => {
    it('ma wymaganą liczbę liter, wymiary planszy i haseł', () => {
      expect(level.id).toBe(index + 1);
      expect(level.letters).toHaveLength(EXPECTED_LETTER_COUNTS[index]);
      const expectedColumns = EXPECTED_LETTER_COUNTS[index] === 12 ? 4 : 3;
      expect(level.columns).toBe(expectedColumns);
      expect(level.rows).toBe(EXPECTED_LETTER_COUNTS[index] / expectedColumns);
      expect(level.columns * level.rows).toBe(level.letters.length);
      expect(level.words.length).toBeGreaterThanOrEqual(5);
      expect(level.words.length).toBeLessThanOrEqual(8);
      expect(level.words.length).toBe(EXPECTED_WORD_COUNTS[index]);
    });

    it('każde hasło ma dokładnie jedną prostą ścieżkę ortogonalną (bez przekątnych i powtórzeń)', () => {
      const cols = level.columns;
      for (const entry of level.words) {
        const paths = findWordPaths(level.letters, entry.word);
        expect(paths, `hasło „${entry.word}”`).toHaveLength(1);
        expect(paths[0]).toEqual(entry.path);
        expect(entry.path).toHaveLength(entry.word.length);
        expect(new Set(entry.path).size).toBe(entry.path.length);
        for (let i = 1; i < entry.path.length; i++) {
          const a = entry.path[i - 1];
          const b = entry.path[i];
          expect(
            areAdjacent(level.columns, level.rows, a, b),
            `krok ${a}→${b} w „${entry.word}”`,
          ).toBe(true);
          // tylko bokiem: różnica wiersza + różnica kolumny = 1
          const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
          const dc = Math.abs((a % cols) - (b % cols));
          expect(dr + dc).toBe(1);
        }
        expect(entry.path.map((i) => level.letters[i]).join('')).toBe(entry.word);
      }
    });

    it('każdy kafelek jest użyty co najmniej raz, a liczniki wynikają ze ścieżek', () => {
      const expected = new Array<number>(level.letters.length).fill(0);
      for (const entry of level.words) {
        for (const tileIndex of entry.path) expected[tileIndex] += 1;
      }
      expect(level.initialCounts).toEqual(expected);
      expect(level.initialCounts.every((count) => count >= 1)).toBe(true);
      const totalUses = level.initialCounts.reduce((sum, count) => sum + count, 0);
      const totalLetters = level.words.reduce((sum, entry) => sum + entry.length, 0);
      expect(totalUses).toBe(totalLetters);
    });

    it('ma polskie hasła: pospolite, bez duplikatów, większość 3–4-literowa', () => {
      const seen = new Set<string>();
      for (const entry of level.words) {
        expect(isPolishWord(entry.word), `„${entry.word}”`).toBe(true);
        expect(entry.length).toBeGreaterThanOrEqual(3);
        expect(seen.has(entry.word)).toBe(false);
        seen.add(entry.word);
        expect(BANNED_WORDS.has(entry.word), `zakazane słowo „${entry.word}”`).toBe(false);
      }
      const short = level.words.filter((w) => w.length === 3 || w.length === 4);
      expect(short.length * 2).toBeGreaterThan(level.words.length);
      // hasła posortowane rosnąco po długości
      const lengths = level.words.map((w) => w.length);
      expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
      // żadne hasło nie może być dłuższe niż plansza
      for (const entry of level.words) expect(entry.length).toBeLessThanOrEqual(level.letters.length);
    });

    it('walidator akceptuje poziom i zwraca spójne statystyki', () => {
      const result = validateRawLevel(raw, {
        expectedId: index + 1,
        expectedLetterCount: EXPECTED_LETTER_COUNTS[index],
        minWords: 5,
        maxWords: 8,
      });
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
      const stats = result.stats;
      expect(stats).not.toBeNull();
      expect(stats?.id).toBe(index + 1);
      expect(stats?.letterCount).toBe(EXPECTED_LETTER_COUNTS[index]);
      expect(stats?.wordCount).toBe(EXPECTED_WORD_COUNTS[index]);
      expect(stats?.rows).toBe(level.rows);
      expect(stats?.lengths).toEqual(level.words.map((w) => w.length));
      expect(stats?.maxWordLength).toBe(Math.max(...level.words.map((w) => w.length)));
      expect(stats?.initialCounts).toEqual(level.initialCounts);
      expect(stats?.totalUses).toBe(stats?.totalWordLetters);
      expect(stats?.hasDiacritics).toBe(index !== 0);
    });
  },
);

describe('zestaw poziomów — reguły globalne', () => {
  it('ma 5 poziomów o rosnacych wymaganiach: 6, 6, 9, 9, 12 liter i 5, 6, 7, 8, 8 haseł', () => {
    expect(LEVELS).toHaveLength(5);
    expect(LEVELS.map((l) => l.letters.length)).toEqual([6, 6, 9, 9, 12]);
    expect(LEVELS.map((l) => l.words.length)).toEqual([5, 6, 7, 8, 8]);
    expect([...EXPECTED_WORD_COUNTS].sort((a, b) => a - b)).toEqual([...EXPECTED_WORD_COUNTS]);
    // plansze: 3×2, 3×2, 3×3, 3×3 oraz 4×3 dla 12 liter
    expect(LEVELS.map((l) => [l.columns, l.rows])).toEqual([
      [3, 2],
      [3, 2],
      [3, 3],
      [3, 3],
      [4, 3],
    ]);
  });

  it('poziom 5 ma planszę 4×3 z 12-literowym hasłem „pomarańczowy” przechodzącym przez wszystkie kafelki', () => {
    const level5 = LEVELS[4];
    expect(level5.columns).toBe(4);
    expect(level5.rows).toBe(3);
    expect(level5.letters.join('')).toBe('pomyarawńczo');
    const longWord = level5.words.find((w) => w.word === 'pomarańczowy');
    expect(longWord?.path).toEqual([0, 1, 2, 6, 5, 4, 8, 9, 10, 11, 7, 3]);
    expect(new Set(longWord?.path).size).toBe(12);
    // pierwsze 4 kafelki to pierwszy wiersz: p o m y
    expect(level5.letters.slice(0, 4).join('')).toBe('pomy');
  });

  it('tylko poziom 12-literowy ma hasło 12-literowe i jest ono jedyne', () => {
    LEVELS.forEach((level, index) => {
      const twelve = level.words.filter((w) => w.length === 12);
      if (EXPECTED_LETTER_COUNTS[index] === 12) {
        expect(twelve).toHaveLength(1);
        expect(twelve[0].word).toBe('pomarańczowy');
      } else {
        expect(twelve).toHaveLength(0);
      }
      // długich haseł jest mało: poza planszą 12-literową maksymalnie jedno hasło ≥ 6 liter
      if (EXPECTED_LETTER_COUNTS[index] < 12) {
        expect(level.words.filter((w) => w.length >= 6).length).toBeLessThanOrEqual(1);
      }
    });
  });

  it('w poziomach występują polskie znaki diakrytyczne (ó, ż, ć, ń)', () => {
    const usedDiacritics = new Set<string>();
    LEVELS.forEach((level) => {
      for (const ch of [...level.letters, ...level.words.map((w) => w.word)].join('')) {
        if (DIACRITICS.includes(ch)) usedDiacritics.add(ch);
      }
    });
    expect([...usedDiacritics].sort()).toEqual(['ć', 'ń', 'ó', 'ż'].sort());
    const levelsWithDiacritics = LEVELS.filter(
      (level) =>
        level.letters.some((ch) => DIACRITICS.includes(ch)) ||
        level.words.some((w) => [...w.word].some((ch) => DIACRITICS.includes(ch))),
    );
    expect(levelsWithDiacritics.map((l) => l.id)).toEqual([2, 3, 4, 5]);
  });

  it('każda kolejność rozwiązywania haseł jest bezpieczna na każdym poziomie', () => {
    const rng = mulberry32(20261219);
    for (const level of LEVELS) {
      const naturalOrder = level.words.map((_, i) => i);
      const orders: number[][] = [naturalOrder, [...naturalOrder].reverse()];
      for (let k = 0; k < 40; k++) orders.push(shuffled(naturalOrder, rng));

      for (const order of orders) {
        let state = createGameState(level);
        for (const wordIndex of order) {
          const word = level.words[wordIndex];
          expect(isAvailablePath(state, word.path), `L${level.id} „${word.word}”`).toBe(true);
          const outcome = submitSwipe(state, word.path);
          expect(outcome.result).toEqual({ status: 'valid', wordIndex, word: word.word });
          expect(outcome.changed).toBe(true);
          state = outcome.state;
          expect(state.tiles.every((t) => t.remaining >= 0)).toBe(true);
          expect(state.solvedCount).toBeLessThanOrEqual(level.words.length);
        }
        expect(isLevelComplete(state)).toBe(true);
        expect(state.tiles.every((t) => t.remaining === 0)).toBe(true);
        expect(state.words.every((w) => w.solved)).toBe(true);
      }
    }
  });

  it('same podpowiedzi wystarczą do ukończenia każdego poziomu (w kolejności: najkrótsze, potem kolejność pól)', () => {
    for (const level of LEVELS) {
      let state = createGameState(level);
      const revealedLetters: string[] = [];
      const completedWords: string[] = [];
      let guard = 0;

      while (!isLevelComplete(state) && guard < 200) {
        const expectedIndex = getHintWordIndex(state);
        const outcome = applyHint(state);
        expect(outcome.changed).toBe(true);
        expect(outcome.wordIndex).toBe(expectedIndex);
        if (outcome.letter !== null) revealedLetters.push(outcome.letter);
        if (outcome.completed) completedWords.push(outcome.word ?? '');
        state = outcome.state;
        guard += 1;
      }

      expect(isLevelComplete(state)).toBe(true);
      expect(guard).toBe(level.words.reduce((sum, w) => sum + w.length, 0));
      expect(revealedLetters.join('')).toBe(level.words.map((w) => w.word).join(''));
      expect(completedWords).toEqual(level.words.map((w) => w.word));
      expect(state.tiles.every((t) => t.remaining === 0)).toBe(true);
      expect(applyHint(state)).toMatchObject({ changed: false, done: true });
    }
  });
});

describe('walidator poziomów — przypadki błędne', () => {
  it('odrzuca planszę z hasłem mającym wiele ścieżek', () => {
    const result = validateRawLevel(
      { id: 9, letters: [...'alasad'], words: ['las', 'sad'] },
      { expectedId: 9, expectedLetterCount: 6, minWords: 2, maxWords: 5 },
    );
    expect(result.ok).toBe(false);
    expect(result.stats).toBeNull();
    expect(result.errors.join(' ')).toMatch(/2 ścieżki/);
  });

  it('odrzuca złą liczbę liter, złe id, za mało/za dużo haseł', () => {
    const wrongLetters = validateRawLevel(RAW_LEVELS[0], {
      expectedId: 1,
      expectedLetterCount: 9,
      minWords: 5,
      maxWords: 8,
    });
    expect(wrongLetters.ok).toBe(false);
    expect(wrongLetters.errors.join(' ')).toMatch(/oczekiwano 9 liter/);

    const wrongId = validateRawLevel(RAW_LEVELS[0], {
      expectedId: 2,
      expectedLetterCount: 6,
      minWords: 5,
      maxWords: 8,
    });
    expect(wrongId.ok).toBe(false);
    expect(wrongId.errors.join(' ')).toMatch(/oczekiwane id 2/);

    const tooMany = validateRawLevel(
      { id: 1, letters: [...'sokzts'], words: ['kot', 'sok', 'tok', 'kosz', 'stos'] },
      { expectedId: 1, expectedLetterCount: 6, minWords: 1, maxWords: 4 },
    );
    expect(tooMany.ok).toBe(false);
    expect(tooMany.errors.join(' ')).toMatch(/1–4/);
  });

  it('odrzuca duplikaty, za krótkie hasła, złe znaki i nieużywane kafelki', () => {
    const rules = { expectedId: 1, expectedLetterCount: 6, minWords: 1, maxWords: 8, minWordLength: 3 };

    const duplicate = validateRawLevel(
      { id: 1, letters: [...'sokzts'], words: ['kot', 'sok', 'tok', 'kosz', 'stos', 'kot'] },
      rules,
    );
    expect(duplicate.ok).toBe(false);
    expect(duplicate.errors.join(' ')).toMatch(/powtórzone hasła: kot/);

    const tooShort = validateRawLevel({ id: 1, letters: [...'sokzts'], words: ['kot', 'stos', 'ok'] }, rules);
    expect(tooShort.ok).toBe(false);
    expect(tooShort.errors.join(' ')).toMatch(/krótsze niż 3/);

    const badLetter = validateRawLevel({ id: 1, letters: [...'sokzt1'], words: ['kot', 'stos'] }, rules);
    expect(badLetter.ok).toBe(false);
    expect(badLetter.errors.join(' ')).toMatch(/nieprawidłowa litera/);

    const unusedTile = validateRawLevel(
      { id: 1, letters: [...'kotxyz'], words: ['kot', 'tok'] },
      { ...rules, expectedLetterCount: 6 },
    );
    expect(unusedTile.ok).toBe(false);
    expect(unusedTile.errors.join(' ')).toMatch(/nie jest użyty/);
  });
});
