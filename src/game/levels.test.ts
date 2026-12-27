import { describe, expect, it } from 'vitest';
import {
  applyHint,
  areAdjacent,
  buildLevel,
  createGameState,
  displayLetter,
  displayWord,
  findWordPaths,
  getAnswerGroups,
  getHintWordIndex,
  isAvailablePath,
  isLevelComplete,
  isPolishLetter,
  isPolishWord,
  submitSwipe,
} from './engine';
import {
  EXPECTED_LETTER_COUNTS,
  EXPECTED_WORD_COUNTS,
  FIFTH_CHAPTER_BOARD_DIMENSIONS,
  FIFTH_CHAPTER_EXPECTED_LETTER_COUNTS,
  FIFTH_CHAPTER_EXPECTED_WORD_COUNTS,
  FIFTH_CHAPTER_LEVELS,
  HARD_MODE_START_INDEX,
  HARD_MODE_START_LEVEL,
  LEVELS,
  NEXT_CHAPTER_BOARD_DIMENSIONS,
  NEXT_CHAPTER_EXPECTED_LETTER_COUNTS,
  NEXT_CHAPTER_EXPECTED_WORD_COUNTS,
  NEXT_CHAPTER_LEVELS,
  RAW_FIFTH_CHAPTER_LEVELS,
  RAW_LEVELS,
  RAW_NEXT_CHAPTER_LEVELS,
  RAW_VERY_HARD_LEVELS,
  VERY_HARD_BOARD_DIMENSIONS,
  VERY_HARD_EXPECTED_LETTER_COUNTS,
  VERY_HARD_EXPECTED_WORD_COUNTS,
  VERY_HARD_LEVELS,
} from './levels';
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

function longestCommonSubstring(a: string, b: string): number {
  let best = 0;
  const row = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let previous = 0;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = a[i - 1] === b[j - 1] ? previous + 1 : 0;
      if (row[j] > best) best = row[j];
      previous = old;
    }
  }
  return best;
}

function levenshteinDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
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
      const joined = level.letters.join('') + level.words.map((w) => w.word).join('');
      expect(stats?.hasDiacritics).toBe([...joined].some((ch) => DIACRITICS.includes(ch)));
    });
  },
);

describe('zestaw poziomów — reguły globalne', () => {
  const expectedPattern = [6, 6, ...Array(8).fill(9), 12, 9, 9, 12, 9, 9, 12, 9, 9, ...Array(11).fill(12)];

  it('ma 30 poziomów w ustalonym wzorcu: 2×6, 8×9, potem (12, 9, 9)×3 i od poziomu 20 same 12', () => {
    expect(LEVELS).toHaveLength(30);
    expect(expectedPattern).toHaveLength(30);
    expect(LEVELS.map((l) => l.letters.length)).toEqual(expectedPattern);
    expect([...EXPECTED_LETTER_COUNTS]).toEqual(expectedPattern);
    expect(HARD_MODE_START_LEVEL).toBe(20);
    expect(HARD_MODE_START_INDEX).toBe(19);

    // L1–L2: samouczek 3×2 (6 liter)
    expect(LEVELS.slice(0, 2).every((l) => l.columns === 3 && l.rows === 2)).toBe(true);
    // L3–L10: osiem plansz 3×3 (9 liter)
    expect(LEVELS.slice(2, 10).every((l) => l.columns === 3 && l.rows === 3)).toBe(true);
    // L11–L19: 12, 9, 9, 12, 9, 9, 12, 9, 9
    for (let i = 10; i < 19; i++) {
      expect(LEVELS[i].letters.length).toBe([12, 9, 9][(i - 10) % 3]);
    }
    // L20–L30: wyłącznie plansze 4×3 (12 liter)
    expect(
      LEVELS.slice(HARD_MODE_START_INDEX).every((l) => l.letters.length === 12 && l.columns === 4 && l.rows === 3),
    ).toBe(true);
    // przed poziomem 20 żadne dwie plansze 12-kafelkowe nie stoją obok siebie
    for (let i = 1; i < HARD_MODE_START_INDEX; i++) {
      expect(LEVELS[i - 1].letters.length === 12 && LEVELS[i].letters.length === 12).toBe(false);
    }

    const counts = { 6: 0, 9: 0, 12: 0 };
    for (const level of LEVELS) counts[level.letters.length as 6 | 9 | 12] += 1;
    expect(counts).toEqual({ 6: 2, 9: 14, 12: 14 });
    // plansze 9-literowe są co najmniej tak liczne jak 12-literowe i znacznie liczniejsze niż 6-literowe
    expect(counts[9]).toBeGreaterThanOrEqual(counts[12]);
    expect(counts[9]).toBeGreaterThan(counts[6]);

    for (const level of LEVELS) {
      expect(level.columns * level.rows).toBe(level.letters.length);
      expect(level.words.length).toBeGreaterThanOrEqual(5);
      expect(level.words.length).toBeLessThanOrEqual(8);
      expect(level.words.length).toBe(EXPECTED_WORD_COUNTS[level.id - 1]);
    }
  });

  it('pierwszy poziom 4×3 (L11) ma 12-literowe hasło „pomarańczowy” przechodzące przez wszystkie kafelki', () => {
    const level = LEVELS.find((l) => l.words.some((w) => w.word === 'pomarańczowy'));
    expect(level?.id).toBe(11);
    expect(level?.columns).toBe(4);
    expect(level?.rows).toBe(3);
    expect(level?.letters.join('')).toBe('pomyarawńczo');
    const longWord = level?.words.find((w) => w.word === 'pomarańczowy');
    expect(longWord?.path).toEqual([0, 1, 2, 6, 5, 4, 8, 9, 10, 11, 7, 3]);
    expect(new Set(longWord?.path).size).toBe(12);
    // pierwsze 4 kafelki to pierwszy wiersz: p o m y
    expect(level?.letters.slice(0, 4).join('')).toBe('pomy');
  });

  it('długie hasła tylko tam, gdzie pozwalają zasady, i jest ich mało', () => {
    LEVELS.forEach((level) => {
      const twelve = level.words.filter((w) => w.length === 12);
      const long6 = level.words.filter((w) => w.length >= 6);
      expect(twelve.length).toBeLessThanOrEqual(1);
      if (level.letters.length === 12) {
        expect(long6.length).toBeLessThanOrEqual(2);
      } else {
        expect(twelve).toHaveLength(0);
        expect(long6.length).toBeLessThanOrEqual(1);
        if (level.letters.length === 6) {
          expect(Math.max(...level.words.map((w) => w.length))).toBeLessThanOrEqual(5);
        }
      }
    });
    const all = LEVELS.flatMap((l) => l.words);
    expect(all.filter((w) => w.length >= 6).length).toBeLessThan(all.length * 0.1);
  });

  it('żadne hasło nie powtarza się między poziomami (202 unikalne hasła)', () => {
    const all = LEVELS.flatMap((level) => level.words.map((w) => w.word));
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(EXPECTED_WORD_COUNTS.reduce((sum, n) => sum + n, 0));
    expect(all).toHaveLength(202);
  });

  it('w poziomach występują wszystkie polskie znaki diakrytyczne (ą, ć, ę, ł, ń, ó, ś, ź, ż)', () => {
    const usedDiacritics = new Set<string>();
    LEVELS.forEach((level) => {
      for (const ch of [...level.letters, ...level.words.map((w) => w.word)].join('')) {
        if (DIACRITICS.includes(ch)) usedDiacritics.add(ch);
      }
    });
    expect([...usedDiacritics].sort()).toEqual([...DIACRITICS].sort());
    const levelsWithDiacritics = LEVELS.filter((level) => {
      const text = level.letters.join('') + level.words.map((w) => w.word).join('');
      return [...text].some((ch) => DIACRITICS.includes(ch));
    });
    expect(levelsWithDiacritics.length).toBeGreaterThanOrEqual(18);
  });

  it('każda kolejność rozwiązywania haseł jest bezpieczna na każdym poziomie', () => {
    const rng = mulberry32(20261219);
    for (const level of LEVELS) {
      const naturalOrder = level.words.map((_, i) => i);
      const orders: number[][] = [naturalOrder, [...naturalOrder].reverse()];
      for (let k = 0; k < 20; k++) orders.push(shuffled(naturalOrder, rng));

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

const extraChapterCases = [
  ...VERY_HARD_LEVELS.map((level, index) => ({
    chapter: 'bardzo trudny',
    level,
    index,
    raw: RAW_VERY_HARD_LEVELS[index],
    letterCounts: VERY_HARD_EXPECTED_LETTER_COUNTS,
    wordCounts: VERY_HARD_EXPECTED_WORD_COUNTS,
    dimensions: VERY_HARD_BOARD_DIMENSIONS,
  })),
  ...NEXT_CHAPTER_LEVELS.map((level, index) => ({
    chapter: 'kolejne 30 poziomów',
    level,
    index,
    raw: RAW_NEXT_CHAPTER_LEVELS[index],
    letterCounts: NEXT_CHAPTER_EXPECTED_LETTER_COUNTS,
    wordCounts: NEXT_CHAPTER_EXPECTED_WORD_COUNTS,
    dimensions: NEXT_CHAPTER_BOARD_DIMENSIONS,
  })),
  ...FIFTH_CHAPTER_LEVELS.map((level, index) => ({
    chapter: 'następne 30 poziomów',
    level,
    index,
    raw: RAW_FIFTH_CHAPTER_LEVELS[index],
    letterCounts: FIFTH_CHAPTER_EXPECTED_LETTER_COUNTS,
    wordCounts: FIFTH_CHAPTER_EXPECTED_WORD_COUNTS,
    dimensions: FIFTH_CHAPTER_BOARD_DIMENSIONS,
  })),
];

describe.each(extraChapterCases)(
  'poziom $chapter $level.id',
  ({ level, index, raw, letterCounts, wordCounts, dimensions }) => {
    it('ma wymaganą liczbę liter, wymiary planszy (3×3 / 4×3 / 4×4) i co najmniej 5 haseł', () => {
      expect(level.id).toBe(index + 1);
      expect(level.letters).toHaveLength(letterCounts[index]);
      const size = letterCounts[index];
      const expectedDims =
        size === 9 ? { columns: 3, rows: 3 } : size === 12 ? { columns: 4, rows: 3 } : { columns: 4, rows: 4 };
      expect({ columns: level.columns, rows: level.rows }).toEqual(expectedDims);
      expect(level.columns * level.rows).toBe(level.letters.length);
      expect(level.words.length).toBeGreaterThanOrEqual(5);
      expect(level.words.length).toBe(wordCounts[index]);
      expect(dimensions).toContainEqual(expectedDims);
    });

    it('każde hasło ma co najmniej 5 liter (5–tyle ile kafelków), bez duplikatów, dokładnie jedną ścieżkę ortogonalną', () => {
      const cols = level.columns;
      const seen = new Set<string>();
      for (const entry of level.words) {
        expect(isPolishWord(entry.word), `„${entry.word}”`).toBe(true);
        expect(entry.length, `„${entry.word}”`).toBeGreaterThanOrEqual(5);
        expect(entry.length, `„${entry.word}”`).toBeLessThanOrEqual(level.letters.length);
        expect(seen.has(entry.word), `duplikat „${entry.word}”`).toBe(false);
        seen.add(entry.word);
        expect(BANNED_WORDS.has(entry.word), `zakazane słowo „${entry.word}”`).toBe(false);

        const paths = findWordPaths(level.letters, entry.word);
        expect(paths, `hasło „${entry.word}”`).toHaveLength(1);
        expect(paths[0]).toEqual(entry.path);
        expect(entry.path).toHaveLength(entry.word.length);
        expect(new Set(entry.path).size).toBe(entry.path.length);
        for (let i = 1; i < entry.path.length; i++) {
          const a = entry.path[i - 1];
          const b = entry.path[i];
          expect(areAdjacent(level.columns, level.rows, a, b)).toBe(true);
          const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
          const dc = Math.abs((a % cols) - (b % cols));
          expect(dr + dc).toBe(1);
        }
        expect(entry.path.map((i) => level.letters[i]).join('')).toBe(entry.word);
      }
      const lengths = level.words.map((w) => w.length);
      expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
    });

    it('każdy kafelek jest użyty co najmniej raz, a liczniki wynikają wprost ze ścieżek', () => {
      const expected = new Array<number>(level.letters.length).fill(0);
      for (const entry of level.words) {
        for (const tileIndex of entry.path) expected[tileIndex] += 1;
      }
      expect(level.initialCounts).toEqual(expected);
      expect(level.initialCounts.every((count) => count >= 1)).toBe(true);
      expect(level.initialCounts.reduce((sum, count) => sum + count, 0)).toBe(
        level.words.reduce((sum, entry) => sum + entry.length, 0),
      );
    });

    it('walidator akceptuje poziom bardzo trudny (min. 5 liter, bez górnego limitu haseł)', () => {
      const result = validateRawLevel(raw, {
        expectedId: index + 1,
        expectedLetterCount: letterCounts[index],
        minWords: 5,
        minWordLength: 5,
      });
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
      const stats = result.stats;
      expect(stats).not.toBeNull();
      expect(stats?.id).toBe(index + 1);
      expect(stats?.letterCount).toBe(level.letters.length);
      expect(stats?.columns).toBe(level.columns);
      expect(stats?.rows).toBe(level.rows);
      expect(stats?.wordCount).toBe(level.words.length);
      expect(stats?.initialCounts).toEqual(level.initialCounts);
      expect(stats?.totalUses).toBe(stats?.totalWordLetters);
    });

    it('pola odpowiedzi i podpowiedzi obsługują najdłuższe hasła poziomu', () => {
      let state = createGameState(level);
      const maxLen = Math.max(...level.words.map((w) => w.length));
      const groups = getAnswerGroups(state);
      expect(groups.map((g) => g.length)).toEqual([...new Set(level.words.map((w) => w.length))]);
      expect(groups[groups.length - 1].rows.length).toBeGreaterThanOrEqual(1);
      expect(groups[groups.length - 1].rows[0].cells).toHaveLength(maxLen);
      let guard = 0;
      while (!isLevelComplete(state) && guard < 500) {
        const outcome = applyHint(state);
        expect(outcome.changed).toBe(true);
        state = outcome.state;
        guard += 1;
      }
      expect(isLevelComplete(state)).toBe(true);
      expect(guard).toBe(level.words.reduce((sum, w) => sum + w.length, 0));
      expect(state.tiles.every((t) => t.remaining === 0)).toBe(true);
    });
  },
);

const extraChapterGlobalCases = [
  {
    name: 'tryb bardzo trudny',
    levels: VERY_HARD_LEVELS,
    raw: RAW_VERY_HARD_LEVELS,
    letterCounts: VERY_HARD_EXPECTED_LETTER_COUNTS,
    wordCounts: VERY_HARD_EXPECTED_WORD_COUNTS,
    totalWords: 151,
    uniqueWords: 139,
    maxLength: 11,
    seed: 20261220,
  },
  {
    name: 'rozdział 4 — kolejne 30 poziomów',
    levels: NEXT_CHAPTER_LEVELS,
    raw: RAW_NEXT_CHAPTER_LEVELS,
    letterCounts: NEXT_CHAPTER_EXPECTED_LETTER_COUNTS,
    wordCounts: NEXT_CHAPTER_EXPECTED_WORD_COUNTS,
    totalWords: 150,
    uniqueWords: 131,
    maxLength: 11,
    seed: 20261221,
  },
  {
    name: 'rozdział 5 — następne 30 poziomów',
    levels: FIFTH_CHAPTER_LEVELS,
    raw: RAW_FIFTH_CHAPTER_LEVELS,
    letterCounts: FIFTH_CHAPTER_EXPECTED_LETTER_COUNTS,
    wordCounts: FIFTH_CHAPTER_EXPECTED_WORD_COUNTS,
    totalWords: 152,
    uniqueWords: 128,
    maxLength: 14,
    seed: 20261222,
  },
];

describe.each(extraChapterGlobalCases)('$name — reguły globalne', ({ levels, raw, letterCounts, wordCounts, totalWords, uniqueWords, maxLength, seed }) => {
  const expectedPattern = Array.from({ length: 10 }, () => [9, 12, 16]).flat();
  const allWords = levels.flatMap((level) => level.words.map((w) => w.word));

  it('ma dokładnie 30 poziomów w cyklu 9, 12, 16 powtórzonym 10 razy', () => {
    expect(levels).toHaveLength(30);
    expect(raw).toHaveLength(30);
    expect(letterCounts).toEqual(expectedPattern);
    expect(levels.map((l) => l.letters.length)).toEqual(expectedPattern);
    const counts = { 9: 0, 12: 0, 16: 0 };
    for (const level of levels) counts[level.letters.length as 9 | 12 | 16] += 1;
    expect(counts).toEqual({ 9: 10, 12: 10, 16: 10 });

    const dimsBySize: Record<number, { columns: number; rows: number }> = {
      9: { columns: 3, rows: 3 },
      12: { columns: 4, rows: 3 },
      16: { columns: 4, rows: 4 },
    };
    for (const level of levels) {
      const dims = dimsBySize[level.letters.length];
      expect({ columns: level.columns, rows: level.rows }).toEqual(dims);
      expect(level.words.length).toBeGreaterThanOrEqual(5);
    }
    expect(wordCounts).toHaveLength(30);
  });

  it('każdy poziom ma zróżnicowane hasła: brak wspólnego fragmentu 4 liter, anagramów i par z odległością Levenshteina ≤ 2', () => {
    for (const level of levels) {
      const words = level.words.map((entry) => entry.word);
      for (let i = 0; i < words.length; i++) {
        for (let j = i + 1; j < words.length; j++) {
          const shared = longestCommonSubstring(words[i], words[j]);
          expect(shared, `L${level.id}: „${words[i]}” / „${words[j]}”`).toBeLessThan(4);
          expect(
            [...words[i]].sort().join(''),
            `L${level.id}: anagramy „${words[i]}” / „${words[j]}”`,
          ).not.toBe([...words[j]].sort().join(''));
          expect(
            levenshteinDistance(words[i], words[j]),
            `L${level.id}: zbyt podobne „${words[i]}” / „${words[j]}”`,
          ).toBeGreaterThan(2);
        }
      }
    }
  });

  it('wszystkie hasła mieszczą się w zakresie 5–16 liter, a ich długości i liczba są zgodne z danymi', () => {
    expect(allWords.length).toBe(totalWords);
    expect(allWords.every((word) => word.length >= 5 && word.length <= 16)).toBe(true);
    expect(Math.max(...allWords.map((w) => w.length))).toBe(maxLength);
    const lengths = new Set(allWords.map((w) => w.length));
    expect(lengths.has(5)).toBe(true);
    // duplikaty między poziomami są dozwolone (nie wymagamy globalnej unikalności)
    expect(new Set(allWords).size).toBe(uniqueWords);
  });

  it('każda kolejność rozwiązywania haseł jest bezpieczna na każdym poziomie', () => {
    const rng = mulberry32(seed);
    for (const level of levels) {
      const naturalOrder = level.words.map((_, i) => i);
      const orders: number[][] = [naturalOrder, [...naturalOrder].reverse()];
      for (let k = 0; k < 12; k++) orders.push(shuffled(naturalOrder, rng));
      for (const order of orders) {
        let state = createGameState(level);
        for (const wordIndex of order) {
          const word = level.words[wordIndex];
          expect(isAvailablePath(state, word.path), `L${level.id} „${word.word}”`).toBe(true);
          const outcome = submitSwipe(state, word.path);
          expect(outcome.result).toEqual({ status: 'valid', wordIndex, word: word.word });
          state = outcome.state;
          expect(state.tiles.every((t) => t.remaining >= 0)).toBe(true);
        }
        expect(isLevelComplete(state)).toBe(true);
        expect(state.tiles.every((t) => t.remaining === 0)).toBe(true);
      }
    }
  });

  it('same podpowiedzi wystarczą do ukończenia każdego poziomu bardzo trudnego', () => {
    for (const level of levels) {
      let state = createGameState(level);
      let guard = 0;
      while (!isLevelComplete(state) && guard < 500) {
        const outcome = applyHint(state);
        expect(outcome.changed).toBe(true);
        state = outcome.state;
        guard += 1;
      }
      expect(isLevelComplete(state)).toBe(true);
      expect(guard).toBe(level.words.reduce((sum, w) => sum + w.length, 0));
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
