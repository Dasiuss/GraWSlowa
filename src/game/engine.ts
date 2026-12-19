export const MIN_WORD_LENGTH = 3;

const POLISH_WORD_RE = /^[a-ząćęłńóśźż]+$/;

export type Path = number[];

export interface BoardDimensions {
  columns: number;
  rows: number;
}

/**
 * Wymiary planszy zależnie od liczby kafelków:
 * 6 liter → 3×2, 9 liter → 3×3, 12 liter → 4×3 (4 kolumny mieszczą się niżej, zostawiając więcej miejsca na hasła),
 * 16 liter → 4×4 (tryb bardzo trudny).
 */
export function getBoardDimensions(tileCount: number): BoardDimensions {
  if (tileCount === 16) return { columns: 4, rows: 4 };
  if (tileCount === 12) return { columns: 4, rows: 3 };
  if (tileCount > 0 && tileCount % 3 === 0) return { columns: 3, rows: tileCount / 3 };
  throw new LevelDefinitionError(
    `Liczba liter (${tileCount}) musi być wielokrotnością 3 lub wynosić 16.`,
  );
}

export interface RawLevel {
  id: number;
  /** Litery planszy od lewej do prawej, wiersz po wierszu (układ wg getBoardDimensions). */
  letters: string[];
  /** Hasła poziomu (małymi literami). Kolejność w obrębie tej samej długości wyznacza kolejność podpowiedzi. */
  words: string[];
}

export interface LevelWord {
  word: string;
  length: number;
  /** Unikalna ścieżka ortogonalna na planszy. */
  path: Path;
}

export interface LevelDefinition {
  id: number;
  letters: string[];
  columns: number;
  rows: number;
  /** Posortowane rosnąco po długości (stabilnie). */
  words: LevelWord[];
  /** Liczniki wynikające z użyć kafelków w hasłach. */
  initialCounts: number[];
}

export interface TileState {
  index: number;
  letter: string;
  remaining: number;
}

export interface WordState {
  index: number;
  word: string;
  length: number;
  path: Path;
  /** Ile początkowych liter odsłoniła podpowiedź (0..length). */
  revealed: number;
  solved: boolean;
  solvedOrder: number | null;
}

export interface GameState {
  level: LevelDefinition;
  tiles: TileState[];
  words: WordState[];
  solvedCount: number;
  nextSolveOrder: number;
}

export type SwipeResult =
  | { status: 'too-short' }
  | { status: 'invalid-path' }
  | { status: 'unknown' }
  | { status: 'already-solved'; wordIndex: number }
  | { status: 'valid'; wordIndex: number; word: string };

export interface SwipeOutcome {
  result: SwipeResult;
  state: GameState;
  changed: boolean;
  wordIndex: number | null;
  usedTiles: number[];
}

export interface HintOutcome {
  state: GameState;
  changed: boolean;
  done: boolean;
  wordIndex: number | null;
  word: string | null;
  letter: string | null;
  completed: boolean;
  usedTiles: number[];
}

export interface AnswerRow {
  length: number;
  kind: 'solved' | 'partial' | 'empty';
  cells: Array<string | null>;
  word: string | null;
  wordIndex: number | null;
}

export interface AnswerGroup {
  length: number;
  rows: AnswerRow[];
}

export class LevelDefinitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LevelDefinitionError';
  }
}

export function normalizeLetter(value: string): string {
  return value.trim().toLowerCase();
}

export function isPolishLetter(value: string): boolean {
  return value.length === 1 && POLISH_WORD_RE.test(value);
}

export function isPolishWord(value: string): boolean {
  return value.length > 0 && POLISH_WORD_RE.test(value);
}

export function displayLetter(letter: string): string {
  return letter.toLocaleUpperCase('pl-PL');
}

export function displayWord(word: string): string {
  return word.toLocaleUpperCase('pl-PL');
}

export function getNeighbors(columns: number, rows: number, index: number): number[] {
  const row = Math.floor(index / columns);
  const col = index % columns;
  const result: number[] = [];
  if (row > 0) result.push(index - columns);
  if (row < rows - 1) result.push(index + columns);
  if (col > 0) result.push(index - 1);
  if (col < columns - 1) result.push(index + 1);
  return result;
}

export function areAdjacent(columns: number, rows: number, a: number, b: number): boolean {
  return getNeighbors(columns, rows, a).includes(b);
}

/**
 * Zwraca wszystkie proste ścieżki ortogonalne (bez powtarzania kafelków),
 * które układają podane słowo na planszy.
 */
export function findWordPaths(letters: string[], word: string): Path[] {
  if (letters.length === 0 || (letters.length % 3 !== 0 && letters.length !== 16)) return [];
  const { columns, rows } = getBoardDimensions(letters.length);
  const target = normalizeLetter(word);
  if (target.length === 0 || target.length > letters.length) return [];

  const paths: Path[] = [];
  const used = new Array<boolean>(letters.length).fill(false);
  const path: Path = [];

  const walk = (letterPos: number): void => {
    if (letterPos === target.length) {
      paths.push([...path]);
      return;
    }
    const candidates =
      letterPos === 0
        ? letters.map((_, i) => i)
        : getNeighbors(columns, rows, path[path.length - 1]);
    for (const index of candidates) {
      if (used[index]) continue;
      if (letters[index] !== target[letterPos]) continue;
      used[index] = true;
      path.push(index);
      walk(letterPos + 1);
      path.pop();
      used[index] = false;
    }
  };

  walk(0);
  return paths;
}

export function buildLevel(raw: RawLevel): LevelDefinition {
  if (!Number.isInteger(raw.id) || raw.id < 1) {
    throw new LevelDefinitionError('Identyfikator poziomu musi być dodatnią liczbą całkowitą.');
  }
  if (raw.letters.length === 0 || (raw.letters.length % 3 !== 0 && raw.letters.length !== 16)) {
    throw new LevelDefinitionError(
      `Poziom ${raw.id}: liczba liter musi być wielokrotnością 3 lub wynosić 16.`,
    );
  }
  const { columns, rows } = getBoardDimensions(raw.letters.length);
  const letters = raw.letters.map(normalizeLetter);
  for (const letter of letters) {
    if (!isPolishLetter(letter)) {
      throw new LevelDefinitionError(`Poziom ${raw.id}: nieprawidłowa litera „${letter}”.`);
    }
  }
  if (raw.words.length === 0) {
    throw new LevelDefinitionError(`Poziom ${raw.id}: poziom musi mieć co najmniej jedno hasło.`);
  }

  const seen = new Set<string>();
  const entries = raw.words.map((rawWord, inputOrder) => {
    const word = normalizeLetter(rawWord);
    if (!isPolishWord(word)) {
      throw new LevelDefinitionError(`Poziom ${raw.id}: nieprawidłowe hasło „${rawWord}”.`);
    }
    if (seen.has(word)) {
      throw new LevelDefinitionError(`Poziom ${raw.id}: hasło „${word}” występuje więcej niż raz.`);
    }
    seen.add(word);
    return { word, inputOrder };
  });

  entries.sort((a, b) => a.word.length - b.word.length || a.inputOrder - b.inputOrder);

  const words: LevelWord[] = entries.map(({ word }) => {
    const paths = findWordPaths(letters, word);
    if (paths.length === 0) {
      throw new LevelDefinitionError(
        `Poziom ${raw.id}: hasła „${word}” nie da się ułożyć ortogonalnie na planszy.`,
      );
    }
    if (paths.length > 1) {
      throw new LevelDefinitionError(
        `Poziom ${raw.id}: hasło „${word}” ma ${paths.length} ścieżki (wymagana dokładnie jedna).`,
      );
    }
    return { word, length: word.length, path: paths[0] };
  });

  const initialCounts = new Array<number>(letters.length).fill(0);
  for (const word of words) {
    for (const index of word.path) initialCounts[index] += 1;
  }
  const unusedTile = initialCounts.findIndex((count) => count < 1);
  if (unusedTile >= 0) {
    throw new LevelDefinitionError(
      `Poziom ${raw.id}: kafelek ${unusedTile + 1} („${letters[unusedTile]}”) nie jest użyty w żadnym haśle.`,
    );
  }

  return {
    id: raw.id,
    letters,
    columns,
    rows,
    words,
    initialCounts,
  };
}

export function createGameState(level: LevelDefinition): GameState {
  return {
    level,
    tiles: level.letters.map((letter, index) => ({
      index,
      letter,
      remaining: level.initialCounts[index],
    })),
    words: level.words.map((entry, index) => ({
      index,
      word: entry.word,
      length: entry.length,
      path: [...entry.path],
      revealed: 0,
      solved: false,
      solvedOrder: null,
    })),
    solvedCount: 0,
    nextSolveOrder: 0,
  };
}

export function spellTiles(state: GameState, path: Path): string {
  return path.map((index) => state.tiles[index]?.letter ?? '').join('');
}

export function isAvailablePath(state: GameState, path: Path): boolean {
  if (path.length === 0) return false;
  const seen = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const index = path[i];
    const tile = state.tiles[index];
    if (!tile || tile.remaining <= 0 || seen.has(index)) return false;
    seen.add(index);
    if (i > 0 && !areAdjacent(state.level.columns, state.level.rows, path[i - 1], index)) return false;
  }
  return true;
}

/**
 * Ocenia ścieżkę przeciągniętą przez gracza. Hasło jest akceptowane tylko wtedy,
 * gdy ścieżka jest poprawna, a słowo istnieje na liście i nie zostało jeszcze odgadnięte.
 */
export function evaluateSwipe(state: GameState, path: Path): SwipeResult {
  if (path.length < MIN_WORD_LENGTH) return { status: 'too-short' };
  if (!isAvailablePath(state, path)) return { status: 'invalid-path' };

  const spelled = spellTiles(state, path);
  const wordIndex = state.words.findIndex((entry) => entry.word === spelled);
  if (wordIndex < 0) return { status: 'unknown' };

  const target = state.words[wordIndex];
  if (target.solved) return { status: 'already-solved', wordIndex };
  if (target.path.length !== path.length) return { status: 'invalid-path' };
  for (let i = 0; i < path.length; i++) {
    if (target.path[i] !== path[i]) return { status: 'invalid-path' };
  }
  return { status: 'valid', wordIndex, word: target.word };
}

/** Zalicza hasło: zmniejsza liczniki kafelków i oznacza hasło jako odgadnięte. */
export function solveWord(state: GameState, wordIndex: number): GameState {
  const word = state.words[wordIndex];
  if (!word) throw new Error(`Nie istnieje hasło o indeksie ${wordIndex}.`);
  if (word.solved) return state;

  const tiles = state.tiles.map((tile) => {
    if (!word.path.includes(tile.index)) return tile;
    if (tile.remaining <= 0) {
      throw new Error(`Kafelek ${tile.index} nie ma już użyć dla hasła „${word.word}”.`);
    }
    return { ...tile, remaining: tile.remaining - 1 };
  });

  const words = state.words.map((entry) => {
    if (entry.index !== wordIndex) return entry;
    return {
      ...entry,
      revealed: entry.length,
      solved: true,
      solvedOrder: state.nextSolveOrder,
    };
  });

  return {
    ...state,
    tiles,
    words,
    solvedCount: state.solvedCount + 1,
    nextSolveOrder: state.nextSolveOrder + 1,
  };
}

export function submitSwipe(state: GameState, path: Path): SwipeOutcome {
  const result = evaluateSwipe(state, path);
  if (result.status !== 'valid') {
    return { result, state, changed: false, wordIndex: null, usedTiles: [] };
  }
  const word = state.words[result.wordIndex];
  return {
    result,
    state: solveWord(state, result.wordIndex),
    changed: true,
    wordIndex: result.wordIndex,
    usedTiles: [...word.path],
  };
}

/** Indeks pierwszego nieodgadniętego hasła w kolejności: najkrótsze, potem kolejność z danych. */
export function getHintWordIndex(state: GameState): number {
  return state.words.findIndex((entry) => !entry.solved);
}

/**
 * Podpowiedź: odsłania kolejną literę pierwszego nieodgadniętego hasła.
 * Odsłonięcie ostatniej litery automatycznie zalicza hasło.
 */
export function applyHint(state: GameState): HintOutcome {
  const wordIndex = getHintWordIndex(state);
  if (wordIndex < 0) {
    return {
      state,
      changed: false,
      done: true,
      wordIndex: null,
      word: null,
      letter: null,
      completed: false,
      usedTiles: [],
    };
  }

  const word = state.words[wordIndex];
  const nextPos = Math.min(word.revealed, word.length - 1);
  const letter = word.word[nextPos];

  if (nextPos + 1 >= word.length) {
    return {
      state: solveWord(state, wordIndex),
      changed: true,
      done: false,
      wordIndex,
      word: word.word,
      letter,
      completed: true,
      usedTiles: [...word.path],
    };
  }

  const words = state.words.map((entry) =>
    entry.index === wordIndex ? { ...entry, revealed: entry.revealed + 1 } : entry,
  );
  return {
    state: { ...state, words },
    changed: true,
    done: false,
    wordIndex,
    word: word.word,
    letter,
    completed: false,
    usedTiles: [],
  };
}

export function isLevelComplete(state: GameState): boolean {
  return state.solvedCount === state.words.length;
}

/**
 * Wiersze pól odpowiedzi: grupy rosnąco po długości.
 * W obrębie grupy: najpierw odgadnięte hasła w kolejności zgadywania (pierwsze wolne pole),
 * potem bieżąca podpowiedź (jeśli dotyczy tej długości), potem puste pola.
 */
export function getAnswerGroups(state: GameState): AnswerGroup[] {
  const lengths = [...new Set(state.words.map((entry) => entry.length))].sort((a, b) => a - b);
  const hintIndex = getHintWordIndex(state);
  const hintWord = hintIndex >= 0 && state.words[hintIndex].revealed > 0 ? state.words[hintIndex] : null;

  return lengths.map((length) => {
    const total = state.words.filter((entry) => entry.length === length).length;
    const solved = state.words
      .filter((entry) => entry.length === length && entry.solved)
      .sort((a, b) => (a.solvedOrder ?? 0) - (b.solvedOrder ?? 0));

    const rows: AnswerRow[] = solved.map((entry) => ({
      length,
      kind: 'solved',
      cells: entry.word.split(''),
      word: entry.word,
      wordIndex: entry.index,
    }));

    if (hintWord && hintWord.length === length) {
      const chars = hintWord.word.split('');
      rows.push({
        length,
        kind: 'partial',
        cells: chars.map((ch, i) => (i < hintWord.revealed ? ch : null)),
        word: hintWord.word,
        wordIndex: hintWord.index,
      });
    }

    while (rows.length < total) {
      rows.push({
        length,
        kind: 'empty',
        cells: new Array<string | null>(length).fill(null),
        word: null,
        wordIndex: null,
      });
    }
    return { length, rows };
  });
}
