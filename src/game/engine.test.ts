import { describe, expect, it } from 'vitest';
import {
  LevelDefinitionError,
  applyHint,
  areAdjacent,
  buildLevel,
  createGameState,
  evaluateSwipe,
  findWordPaths,
  getAnswerGroups,
  getBoardDimensions,
  getHintWordIndex,
  getNeighbors,
  isAvailablePath,
  isLevelComplete,
  solveWord,
  submitSwipe,
  type RawLevel,
} from './engine';

const RAW_L1: RawLevel = {
  id: 1,
  letters: [...'sokzts'],
  words: ['kot', 'sok', 'tok', 'kosz', 'stos'],
};

const L1 = buildLevel(RAW_L1);

function expectError(fn: () => unknown, pattern: RegExp): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(LevelDefinitionError);
    expect((error as Error).message).toMatch(pattern);
    return;
  }
  throw new Error('Oczekiwano błędu, a funkcja zakończyła się poprawnie.');
}

describe('sąsiedztwo kafelków (tylko 4 kierunki, bez przekątnych)', () => {
  it('zwraca sąsiadów wyłącznie góra/dół/lewo/prawo', () => {
    // 3 kolumny × 2 wiersze: 0 1 2 / 3 4 5
    expect(getNeighbors(3, 2, 0)).toEqual([3, 1]);
    expect(getNeighbors(3, 2, 1).sort((a, b) => a - b)).toEqual([0, 2, 4]);
    expect(getNeighbors(3, 2, 2).sort((a, b) => a - b)).toEqual([1, 5]);
    expect(getNeighbors(3, 2, 3).sort((a, b) => a - b)).toEqual([0, 4]);
    expect(getNeighbors(3, 2, 4).sort((a, b) => a - b)).toEqual([1, 3, 5]);
    expect(getNeighbors(3, 2, 5).sort((a, b) => a - b)).toEqual([2, 4]);
  });

  it('nie uznaje sąsiedztwa po przekątnej', () => {
    expect(areAdjacent(3, 2, 0, 4)).toBe(false);
    expect(areAdjacent(3, 2, 2, 4)).toBe(false);
    expect(areAdjacent(3, 2, 1, 5)).toBe(false);
    expect(areAdjacent(3, 2, 3, 1)).toBe(false);
    expect(areAdjacent(3, 2, 0, 3)).toBe(true);
    expect(areAdjacent(3, 2, 1, 4)).toBe(true);
    expect(areAdjacent(3, 2, 1, 2)).toBe(true);
  });

  it('sąsiedztwo działa dla plansz 3×3, 4×3 i 4×4 (bez zawijania wierszy)', () => {
    // 3×3: 0 1 2 / 3 4 5 / 6 7 8
    expect(getNeighbors(3, 3, 0).sort((a, b) => a - b)).toEqual([1, 3]);
    expect(getNeighbors(3, 3, 4).sort((a, b) => a - b)).toEqual([1, 3, 5, 7]);

    // 4×3: 0 1 2 3 / 4 5 6 7 / 8 9 10 11
    expect(getNeighbors(4, 3, 0).sort((a, b) => a - b)).toEqual([1, 4]);
    expect(getNeighbors(4, 3, 9).sort((a, b) => a - b)).toEqual([5, 8, 10]);
    expect(getNeighbors(4, 3, 10).sort((a, b) => a - b)).toEqual([6, 9, 11]);
    expect(areAdjacent(4, 3, 3, 4)).toBe(false); // koniec wiersza i początek następnego nie sąsiadują
    expect(areAdjacent(4, 3, 3, 7)).toBe(true); // pion
    expect(areAdjacent(4, 3, 2, 6)).toBe(true); // pion
    expect(areAdjacent(4, 3, 2, 5)).toBe(false); // przekątna

    // 4×4: 0 1 2 3 / 4 5 6 7 / 8 9 10 11 / 12 13 14 15
    expect(getNeighbors(4, 4, 0).sort((a, b) => a - b)).toEqual([1, 4]);
    expect(getNeighbors(4, 4, 5).sort((a, b) => a - b)).toEqual([1, 4, 6, 9]);
    expect(getNeighbors(4, 4, 15).sort((a, b) => a - b)).toEqual([11, 14]);
    expect(areAdjacent(4, 4, 3, 4)).toBe(false); // koniec wiersza
    expect(areAdjacent(4, 4, 11, 12)).toBe(false); // granica wierszy 3 i 4
    expect(areAdjacent(4, 4, 7, 11)).toBe(true); // pion
    expect(areAdjacent(4, 4, 6, 9)).toBe(false); // przekątna
  });
});

describe('findWordPaths', () => {
  it('znajduje prostą ścieżkę ortogonalną', () => {
    const letters = [...'kotxyz'];
    expect(findWordPaths(letters, 'kot')).toEqual([[0, 1, 2]]);
    expect(findWordPaths(letters, 'to')).toEqual([[2, 1]]);
    expect(findWordPaths(letters, 'KOT')).toEqual([[0, 1, 2]]);
  });

  it('pomija ścieżki po przekątnej', () => {
    // k x x / x o x — k i o są tylko po przekątnej
    const letters = [...'kxxxox'];
    expect(findWordPaths(letters, 'ko')).toEqual([]);
    expect(findWordPaths(letters, 'kx')).toEqual([
      [0, 3],
      [0, 1],
    ]);
  });

  it('nie pozwala użyć tego samego kafelka dwa razy w słowie', () => {
    const letters = [...'abxyzw'];
    expect(findWordPaths(letters, 'aa')).toEqual([]);
    expect(findWordPaths(letters, 'aba')).toEqual([]);
    expect(findWordPaths(letters, 'ab')).toEqual([[0, 1]]);
  });

  it('zwraca wszystkie ścieżki, gdy słowo da się ułożyć na kilka sposobów', () => {
    // a l a / s a d
    const letters = [...'alasad'];
    expect(findWordPaths(letters, 'las').sort()).toEqual([
      [1, 0, 3],
      [1, 4, 3],
    ]);
    expect(findWordPaths(letters, 'sad')).toEqual([[3, 4, 5]]);
  });

  it('zwraca pustą listę dla słów spoza planszy lub zbyt długich', () => {
    expect(findWordPaths([...'kotxyz'], 'pies')).toEqual([]);
    expect(findWordPaths([...'kotxyz'], 'kotkot')).toEqual([]);
    expect(findWordPaths([...'kotxyz'], '')).toEqual([]);
  });
});

describe('buildLevel — walidacja danych poziomu', () => {
  it('buduje poprawny poziom i wylicza liczniki oraz ścieżki', () => {
    expect(L1.columns).toBe(3);
    expect(L1.rows).toBe(2);
    expect(L1.words.map((w) => w.word)).toEqual(['kot', 'sok', 'tok', 'kosz', 'stos']);
    expect(L1.words.map((w) => w.length)).toEqual([3, 3, 3, 4, 4]);
    expect(L1.words.find((w) => w.word === 'kot')?.path).toEqual([2, 1, 4]);
    expect(L1.words.find((w) => w.word === 'stos')?.path).toEqual([5, 4, 1, 0]);
    expect(L1.initialCounts).toEqual([3, 5, 4, 1, 3, 1]);
    const totalLetters = L1.words.reduce((sum, w) => sum + w.length, 0);
    expect(L1.initialCounts.reduce((a, b) => a + b, 0)).toBe(totalLetters);
    expect(L1.initialCounts.every((count) => count >= 1)).toBe(true);
  });

  it('dla 12 kafelków używa planszy 4 kolumny × 3 wiersze (bez zawijania wierszy)', () => {
    expect(getBoardDimensions(6)).toEqual({ columns: 3, rows: 2 });
    expect(getBoardDimensions(9)).toEqual({ columns: 3, rows: 3 });
    expect(getBoardDimensions(12)).toEqual({ columns: 4, rows: 3 });
    expect(getBoardDimensions(16)).toEqual({ columns: 4, rows: 4 });

    const letters = [...'abcdefghijkl'];
    // 4 kolumny: 0 1 2 3 / 4 5 6 7 / 8 9 10 11
    expect(findWordPaths(letters, 'abcd')).toEqual([[0, 1, 2, 3]]);
    expect(findWordPaths(letters, 'de')).toEqual([]); // 3 i 4 to różne wiersze
    expect(findWordPaths(letters, 'cd')).toEqual([[2, 3]]);
    expect(findWordPaths(letters, 'dh')).toEqual([[3, 7]]); // pion
    expect(findWordPaths(letters, 'il')).toEqual([]); // 8 i 11 to różne kolumny w tym samym wierszu
    expect(findWordPaths(letters, 'kl')).toEqual([[10, 11]]);
    expect(findWordPaths(letters, 'aei')).toEqual([[0, 4, 8]]);

    const level = buildLevel({ id: 12, letters, words: ['abcd', 'efgh', 'ijkl'] });
    expect(level.columns).toBe(4);
    expect(level.rows).toBe(3);
    expect(level.words.map((w) => w.word)).toEqual(['abcd', 'efgh', 'ijkl']);
    expect(level.words.find((w) => w.word === 'abcd')?.path).toEqual([0, 1, 2, 3]);
    expect(level.words.find((w) => w.word === 'efgh')?.path).toEqual([4, 5, 6, 7]);
    expect(level.words.find((w) => w.word === 'ijkl')?.path).toEqual([8, 9, 10, 11]);
    expect(level.initialCounts.every((count) => count >= 1)).toBe(true);
  });

  it('obsługuje planszę 4×4 (16 kafelków) i hasła do 16 liter', () => {
    const letters = [...'opoddniwobeaynpr'];
    expect(letters).toHaveLength(16);
    const raw: RawLevel = {
      id: 1,
      letters,
      words: [
        'podobny',
        'podobnie',
        'prawdopodobny',
        'prawdopodobnie',
        'nieprawdopodobny',
      ],
    };
    const level = buildLevel(raw);
    expect(level.columns).toBe(4);
    expect(level.rows).toBe(4);
    expect(level.words.map((w) => w.length)).toEqual([7, 8, 13, 14, 16]);
    expect(level.words.find((w) => w.word === 'nieprawdopodobny')?.path).toHaveLength(16);
    expect(findWordPaths(letters, 'nieprawdopodobny')).toHaveLength(1);
    expect(level.initialCounts).toHaveLength(16);
    expect(level.initialCounts.every((count) => count >= 1)).toBe(true);
    expect(level.initialCounts.reduce((sum, count) => sum + count, 0)).toBe(
      level.words.reduce((sum, w) => sum + w.length, 0),
    );
  });

  it('sortuje hasła rosnąco po długości, stabilnie w obrębie długości', () => {
    const level = buildLevel({ id: 1, letters: [...'sokzts'], words: ['kosz', 'tok', 'stos', 'kot', 'sok'] });
    expect(level.words.map((w) => w.word)).toEqual(['tok', 'kot', 'sok', 'kosz', 'stos']);
  });

  it('odrzuca hasło, które ma więcej niż jedną ścieżkę', () => {
    // „las” można ułożyć na dwa sposoby: 1>0>3 oraz 1>4>3
    expectError(
      () => buildLevel({ id: 2, letters: [...'alasad'], words: ['las', 'sad'] }),
      /2 ścieżki/,
    );
  });

  it('odrzuca hasło, którego nie da się ułożyć', () => {
    expectError(() => buildLevel({ id: 1, letters: [...'sokzts'], words: ['pies'] }), /nie da się ułożyć/);
  });

  it('odrzuca kafelek nieużywany w żadnym haśle', () => {
    expectError(
      () => buildLevel({ id: 1, letters: [...'kotxyz'], words: ['kot', 'tok'] }),
      /kafelek 4.*nie jest użyty/,
    );
  });

  it('odrzuca zduplikowane hasła', () => {
    expectError(() => buildLevel({ id: 1, letters: [...'sokzts'], words: ['kot', 'kot'] }), /więcej niż raz/);
  });

  it('odrzuca nieprawidłowe litery, hasła, id i liczbę liter', () => {
    expectError(() => buildLevel({ id: 0, letters: [...'sokzts'], words: ['kot'] }), /Identyfikator/);
    expectError(() => buildLevel({ id: 1, letters: [...'sokzt'], words: ['kot'] }), /wielokrotnością 3/);
    expectError(() => buildLevel({ id: 1, letters: [...'sokzt1'], words: ['kot'] }), /nieprawidłowa litera/);
    expectError(() => buildLevel({ id: 1, letters: [...'sokzts'], words: ['k1t'] }), /nieprawidłowe hasło/);
    expectError(() => buildLevel({ id: 1, letters: [...'sokzts'], words: [] }), /co najmniej jedno hasło/);
  });
});

describe('ocenianie i zatwierdzanie ścieżki', () => {
  it('odrzuca ścieżkę krótszą niż 3 litery', () => {
    const state = createGameState(L1);
    expect(evaluateSwipe(state, [2, 1])).toEqual({ status: 'too-short' });
    expect(submitSwipe(state, [2, 1]).changed).toBe(false);
  });

  it('odrzuca nieprawidłową ścieżkę (przekątna, powtórzony kafelek)', () => {
    const state = createGameState(L1);
    // 0 (s) i 4 (t) nie są sąsiadami (przekątna)
    expect(evaluateSwipe(state, [0, 4, 1])).toEqual({ status: 'invalid-path' });
    expect(evaluateSwipe(state, [2, 1, 2])).toEqual({ status: 'invalid-path' });
  });

  it('odrzuca słowo spoza listy poziomu', () => {
    const state = createGameState(L1);
    // „sot” nie jest hasłem poziomu
    expect(evaluateSwipe(state, [0, 1, 4])).toEqual({ status: 'unknown' });
    const outcome = submitSwipe(state, [0, 1, 4]);
    expect(outcome.changed).toBe(false);
    expect(outcome.state).toBe(state);
  });

  it('akceptuje poprawne hasło, zmniejsza liczniki i nie zmienia stanu wejściowego', () => {
    const state = createGameState(L1);
    const before = JSON.stringify(state);
    const outcome = submitSwipe(state, [2, 1, 4]);
    expect(outcome.result).toEqual({ status: 'valid', wordIndex: 0, word: 'kot' });
    expect(outcome.changed).toBe(true);
    expect(outcome.wordIndex).toBe(0);
    expect(outcome.usedTiles).toEqual([2, 1, 4]);
    expect(outcome.state.tiles.map((t) => t.remaining)).toEqual([3, 4, 3, 1, 2, 1]);
    expect(outcome.state.words[0].solved).toBe(true);
    expect(outcome.state.words[0].revealed).toBe(3);
    expect(outcome.state.solvedCount).toBe(1);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('zgłasza hasło już odgadnięte, gdy da się je ułożyć ponownie', () => {
    const first = submitSwipe(createGameState(L1), [2, 1, 4]).state;
    // Po „kot” kafelki k, o, t nadal mają użycia
    expect(evaluateSwipe(first, [2, 1, 4])).toEqual({ status: 'already-solved', wordIndex: 0 });
    const again = submitSwipe(first, [2, 1, 4]);
    expect(again.changed).toBe(false);
    expect(again.state).toBe(first);
  });

  it('solveWord nie zmienia stanu przy powtórnym wywołaniu i rzuca dla złego indeksu', () => {
    const solved = solveWord(createGameState(L1), 0);
    expect(solveWord(solved, 0)).toBe(solved);
    expect(() => solveWord(solved, 99)).toThrow();
  });

  it('isAvailablePath wymaga dostępnych kafelków i sąsiedztwa', () => {
    const state = createGameState(L1);
    expect(isAvailablePath(state, [2, 1, 4])).toBe(true);
    expect(isAvailablePath(state, [2, 1, 2])).toBe(false);
    expect(isAvailablePath(state, [0, 4, 5])).toBe(false);
    expect(isAvailablePath(state, [])).toBe(false);
  });
});

describe('podpowiedzi', () => {
  it('odsłania kolejne litery pierwszego nieodgadniętego hasła (najkrótsze po kolei)', () => {
    let state = createGameState(L1);
    expect(getHintWordIndex(state)).toBe(0);

    const h1 = applyHint(state);
    expect(h1).toMatchObject({ changed: true, done: false, wordIndex: 0, word: 'kot', letter: 'k', completed: false });
    expect(h1.state.words[0].revealed).toBe(1);
    expect(h1.state.words[0].solved).toBe(false);
    expect(h1.state.tiles.map((t) => t.remaining)).toEqual(L1.initialCounts);
    // stan wejściowy bez zmian
    expect(state.words[0].revealed).toBe(0);

    state = h1.state;
    const h2 = applyHint(state);
    expect(h2.letter).toBe('o');
    expect(h2.state.words[0].revealed).toBe(2);
    expect(h2.completed).toBe(false);

    const h3 = applyHint(h2.state);
    expect(h3.letter).toBe('t');
    expect(h3.completed).toBe(true);
    expect(h3.usedTiles).toEqual([2, 1, 4]);
    expect(h3.state.words[0].solved).toBe(true);
    expect(h3.state.words[0].revealed).toBe(3);
    expect(h3.state.solvedCount).toBe(1);
    expect(h3.state.tiles.map((t) => t.remaining)).toEqual([3, 4, 3, 1, 2, 1]);
    expect(getHintWordIndex(h3.state)).toBe(1);
  });

  it('po odsłonięciu całego hasła zalicza je automatycznie (liczniki spadają, zera znikają)', () => {
    let state = createGameState(L1);
    // Gracz odgaduje ręcznie cztery hasła: „stos”, „kot”, „sok”, „tok”.
    state = submitSwipe(state, L1.words[4].path).state; // stos (5>4>1>0)
    // Kafelek 5 („s”) jest użyty tylko w „stos” — po zaliczeniu ma 0 i znika.
    expect(state.tiles[5].remaining).toBe(0);
    expect(state.tiles.filter((t) => t.remaining === 0).map((t) => t.index)).toEqual([5]);

    state = submitSwipe(state, L1.words[0].path).state; // kot
    state = submitSwipe(state, L1.words[1].path).state; // sok
    state = submitSwipe(state, L1.words[2].path).state; // tok
    expect(state.tiles.map((t) => t.remaining)).toEqual([1, 1, 1, 1, 0, 0]);

    // Pierwszym nieodgadniętym hasłem jest „kosz” — podpowiedzi odsłaniają je litera po literze.
    expect(getHintWordIndex(state)).toBe(3);
    let outcome = applyHint(state);
    let guard = 0;
    while (!outcome.completed && guard < 10) {
      outcome = applyHint(outcome.state);
      guard += 1;
    }
    expect(outcome.completed).toBe(true);
    expect(outcome.wordIndex).toBe(3);
    expect(outcome.word).toBe('kosz');
    // Odsłonięcie ostatniej litery automatycznie zalicza hasło: liczniki spadają, wszystkie zera znikają.
    expect(outcome.state.tiles.map((t) => t.remaining)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(isLevelComplete(outcome.state)).toBe(true);
    expect(outcome.state.words.every((w) => w.solved)).toBe(true);
  });

  it('przechodzi do następnego hasła, gdy gracz odgadnie hasło wcześniej', () => {
    let state = createGameState(L1);
    // Podpowiedź odsłania „k” w „kot”
    state = applyHint(state).state;
    expect(state.words[0].revealed).toBe(1);
    // Gracz odgaduje „sok” (indeks 1) zamiast „kot”
    const solvedSok = submitSwipe(state, [0, 1, 2]);
    expect(solvedSok.result.status).toBe('valid');
    state = solvedSok.state;
    // Podpowiedź nadal dotyczy „kot” (pierwszego nieodgadniętego)
    expect(getHintWordIndex(state)).toBe(0);
    const next = applyHint(state);
    expect(next.wordIndex).toBe(0);
    expect(next.letter).toBe('o');
    expect(next.state.words[0].revealed).toBe(2);

    // Gracz odgaduje „kot” — podpowiedź przechodzi do pierwszego nieodgadniętego: „tok”
    const solvedKot = submitSwipe(next.state, L1.words[0].path);
    expect(solvedKot.result.status).toBe('valid');
    expect(getHintWordIndex(solvedKot.state)).toBe(2);
    const afterKot = applyHint(solvedKot.state);
    expect(afterKot.wordIndex).toBe(2);
    expect(afterKot.word).toBe('tok');
    expect(afterKot.letter).toBe('t');
  });

  it('po odgadnięciu wszystkich haseł zwraca done i nie zmienia stanu', () => {
    let state = createGameState(L1);
    for (let i = 0; i < 100 && !isLevelComplete(state); i++) {
      state = applyHint(state).state;
    }
    expect(isLevelComplete(state)).toBe(true);
    const done = applyHint(state);
    expect(done.changed).toBe(false);
    expect(done.done).toBe(true);
    expect(done.state).toBe(state);
  });
});

describe('pola odpowiedzi (getAnswerGroups)', () => {
  it('grupuje pola rosnąco wg długości, a puste pokazują długość', () => {
    const state = createGameState(L1);
    const groups = getAnswerGroups(state);
    expect(groups.map((g) => g.length)).toEqual([3, 4]);
    expect(groups[0].rows).toHaveLength(3);
    expect(groups[1].rows).toHaveLength(2);
    for (const group of groups) {
      for (const row of group.rows) {
        expect(row.kind).toBe('empty');
        expect(row.cells).toEqual(new Array(group.length).fill(null));
        expect(row.cells).toHaveLength(group.length);
        expect(row.word).toBeNull();
      }
    }
  });

  it('umieszcza odsłonięte litery w wierszu podpowiadanego hasła', () => {
    let state = createGameState(L1);
    state = applyHint(applyHint(state).state).state; // „ko” w „kot”
    const groups = getAnswerGroups(state);
    expect(groups[0].rows).toHaveLength(3);
    expect(groups[0].rows[0]).toMatchObject({
      kind: 'partial',
      word: 'kot',
      cells: ['k', 'o', null],
    });
    expect(groups[0].rows[1].kind).toBe('empty');
    expect(groups[0].rows[2].kind).toBe('empty');
    expect(groups[1].rows.every((r) => r.kind === 'empty')).toBe(true);
  });

  it('zaliczone hasło zajmuje miejsce w swojej grupie i nie znika', () => {
    let state = createGameState(L1);
    state = applyHint(state).state; // „k”
    state = applyHint(state).state; // „ko”
    state = applyHint(state).state; // „kot” — automatyczne zaliczenie
    const groups = getAnswerGroups(state);
    expect(groups[0].rows[0]).toMatchObject({ kind: 'solved', word: 'kot', cells: ['k', 'o', 't'] });
    expect(groups[0].rows[1].kind).toBe('empty');
    expect(groups[0].rows[2].kind).toBe('empty');
    expect(groups[1].rows[0].kind).toBe('empty');
  });

  it('kolejne hasła tej samej długości trafiają do pierwszych wolnych pól, a podpowiedź zostaje w swoim wierszu', () => {
    let state = createGameState(L1);
    // Podpowiedź na „kot” („k”), potem gracz odgaduje „sok”
    state = applyHint(state).state;
    state = submitSwipe(state, [0, 1, 2]).state;
    let rows = getAnswerGroups(state)[0].rows;
    expect(rows.map((r) => [r.kind, r.word])).toEqual([
      ['solved', 'sok'],
      ['partial', 'kot'],
      ['empty', null],
    ]);
    expect(rows[1].cells).toEqual(['k', null, null]);

    // Podpowiedź kończy „kot” — wiersz zostaje na miejscu i staje się odgadnięty
    state = applyHint(state).state;
    state = applyHint(state).state;
    rows = getAnswerGroups(state)[0].rows;
    expect(rows.map((r) => [r.kind, r.word])).toEqual([
      ['solved', 'sok'],
      ['solved', 'kot'],
      ['empty', null],
    ]);
  });

  it('sortuje odgadnięte hasła w grupie wg kolejności odgadywania', () => {
    let state = createGameState(L1);
    // Najpierw „stos” (indeks 4), potem „kosz” (indeks 3)
    state = submitSwipe(state, L1.words[4].path).state;
    state = submitSwipe(state, L1.words[3].path).state;
    const rows = getAnswerGroups(state)[1].rows;
    expect(rows.map((r) => r.word)).toEqual(['stos', 'kosz']);
    expect(rows.every((r) => r.kind === 'solved')).toBe(true);
    expect(rows[0].cells).toEqual(['s', 't', 'o', 's']);
    expect(rows[1].cells).toEqual(['k', 'o', 's', 'z']);
  });

  it('nie modyfikuje stanu gry', () => {
    const state = createGameState(L1);
    const snapshot = JSON.stringify(state);
    applyHint(state);
    getAnswerGroups(state);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
