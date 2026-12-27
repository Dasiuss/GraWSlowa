import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  loadFifthChapterProgress,
  loadNextChapterProgress,
  loadProgress,
  loadSettings,
  loadVeryHardProgress,
  resetFifthChapterProgress,
  resetNextChapterProgress,
  resetProgress,
  resetVeryHardProgress,
  saveFifthChapterProgress,
  saveNextChapterProgress,
  saveProgress,
  saveSettings,
  saveVeryHardProgress,
  type KeyValueStorage,
} from './storage';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return { storage, data };
}

const throwingStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error('brak dostępu');
  },
  setItem: () => {
    throw new Error('brak miejsca');
  },
  removeItem: () => {
    throw new Error('brak dostępu');
  },
};

describe('zapis postępu (localStorage)', () => {
  it('domyślnie zaczyna od poziomu 1 (indeks 0)', () => {
    const { storage } = createMemoryStorage();
    expect(loadProgress(5, storage)).toEqual({ levelIndex: 0 });
  });

  it('zapisuje i odczytuje bieżący poziom', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveProgress({ levelIndex: 3 }, storage)).toBe(true);
    expect(loadProgress(5, storage)).toEqual({ levelIndex: 3 });
    expect(data.get(STORAGE_KEYS.progress)).toBe(JSON.stringify({ levelIndex: 3 }));
  });

  it('odrzuca uszkodzone dane i indeksy spoza zakresu', () => {
    expect(loadProgress(5, createMemoryStorage({ [STORAGE_KEYS.progress]: '{nie-json' }).storage)).toEqual({
      levelIndex: 0,
    });
    expect(loadProgress(5, createMemoryStorage({ [STORAGE_KEYS.progress]: '"tekst"' }).storage)).toEqual({
      levelIndex: 0,
    });
    expect(
      loadProgress(5, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: 99 }) }).storage),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadProgress(5, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: -2 }) }).storage),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadProgress(5, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: '2' }) }).storage),
    ).toEqual({ levelIndex: 0 });
    // zapisany poziom 4 nie istnieje, gdy gra ma tylko 3 poziomy
    expect(
      loadProgress(3, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: 4 }) }).storage),
    ).toEqual({ levelIndex: 0 });
  });

  it('reset usuwa zapisany postęp', () => {
    const { storage, data } = createMemoryStorage();
    saveProgress({ levelIndex: 4 }, storage);
    expect(resetProgress(storage)).toBe(true);
    expect(data.has(STORAGE_KEYS.progress)).toBe(false);
    expect(loadProgress(5, storage)).toEqual({ levelIndex: 0 });
  });

  it('zapisuje liczbę całkowitą (obcina część ułamkową i nie schodzi poniżej zera)', () => {
    const { storage } = createMemoryStorage();
    saveProgress({ levelIndex: 2.9 }, storage);
    expect(loadProgress(5, storage)).toEqual({ levelIndex: 2 });
    saveProgress({ levelIndex: -3 }, storage);
    expect(loadProgress(5, storage)).toEqual({ levelIndex: 0 });
  });

  it('pamięta poziom powrotu z trybu trudnego do normalnego', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveProgress({ levelIndex: 19, normalResumeIndex: 6 }, storage)).toBe(true);
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 6 });
    expect(JSON.parse(data.get(STORAGE_KEYS.progress) ?? '{}')).toEqual({ levelIndex: 19, normalResumeIndex: 6 });

    // Zapis bez pola normalResumeIndex usuwa je.
    saveProgress({ levelIndex: 7 }, storage);
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 7 });

    // Nieprawidłowy wskaźnik powrotu jest ignorowany.
    expect(
      loadProgress(30, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: 19, normalResumeIndex: 99 }) }).storage),
    ).toEqual({ levelIndex: 19 });
    expect(
      loadProgress(30, createMemoryStorage({ [STORAGE_KEYS.progress]: JSON.stringify({ levelIndex: 19, normalResumeIndex: '6' }) }).storage),
    ).toEqual({ levelIndex: 19 });
  });
});

describe('postęp trybu bardzo trudnego (osobny klucz localStorage)', () => {
  it('domyślnie zaczyna od poziomu 1 i zapisuje własny levelIndex', () => {
    const { storage, data } = createMemoryStorage();
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(saveVeryHardProgress({ levelIndex: 7 }, storage)).toBe(true);
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 7 });
    expect(data.get(STORAGE_KEYS.veryHardProgress)).toBe(JSON.stringify({ levelIndex: 7 }));
    expect(data.has(STORAGE_KEYS.progress)).toBe(false);
  });

  it('nie miesza się z postępem trybów normalnego i trudnego', () => {
    const { storage } = createMemoryStorage();
    saveProgress({ levelIndex: 19, normalResumeIndex: 4 }, storage);
    saveVeryHardProgress({ levelIndex: 12 }, storage);
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 12 });
    expect(resetVeryHardProgress(storage)).toBe(true);
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
  });

  it('odrzuca uszkodzone dane i indeksy spoza zakresu', () => {
    expect(
      loadVeryHardProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.veryHardProgress]: '{nie-json' }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadVeryHardProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.veryHardProgress]: JSON.stringify({ levelIndex: 99 }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadVeryHardProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.veryHardProgress]: JSON.stringify({ levelIndex: '2' }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadVeryHardProgress(
        5,
        createMemoryStorage({ [STORAGE_KEYS.veryHardProgress]: JSON.stringify({ levelIndex: 10 }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
  });

  it('bezpiecznie obchodzi się z brakiem dostępu do pamięci', () => {
    expect(loadVeryHardProgress(30, null)).toEqual({ levelIndex: 0 });
    expect(saveVeryHardProgress({ levelIndex: 2 }, null)).toBe(false);
    expect(resetVeryHardProgress(null)).toBe(false);
    expect(loadVeryHardProgress(30, throwingStorage)).toEqual({ levelIndex: 0 });
    expect(saveVeryHardProgress({ levelIndex: 2 }, throwingStorage)).toBe(false);
    expect(resetVeryHardProgress(throwingStorage)).toBe(false);
  });
});

describe('postęp rozdziału 4 „Kolejne 30 poziomów” (osobny klucz localStorage)', () => {
  it('domyślnie zaczyna od poziomu 1 i zapisuje własny levelIndex', () => {
    const { storage, data } = createMemoryStorage();
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(saveNextChapterProgress({ levelIndex: 7 }, storage)).toBe(true);
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 7 });
    expect(data.get(STORAGE_KEYS.nextChapterProgress)).toBe(JSON.stringify({ levelIndex: 7 }));
    expect(data.has(STORAGE_KEYS.progress)).toBe(false);
    expect(data.has(STORAGE_KEYS.veryHardProgress)).toBe(false);
  });

  it('nie miesza się z postępem normalnego, trudnego ani bardzo trudnego', () => {
    const { storage } = createMemoryStorage();
    saveProgress({ levelIndex: 19, normalResumeIndex: 4 }, storage);
    saveVeryHardProgress({ levelIndex: 12 }, storage);
    saveNextChapterProgress({ levelIndex: 21 }, storage);
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 12 });
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 21 });
    expect(resetNextChapterProgress(storage)).toBe(true);
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 12 });
  });

  it('odrzuca uszkodzone dane i indeksy spoza zakresu', () => {
    expect(
      loadNextChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.nextChapterProgress]: '{nie-json' }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadNextChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.nextChapterProgress]: JSON.stringify({ levelIndex: 99 }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadNextChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.nextChapterProgress]: JSON.stringify({ levelIndex: '2' }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadNextChapterProgress(
        5,
        createMemoryStorage({ [STORAGE_KEYS.nextChapterProgress]: JSON.stringify({ levelIndex: 10 }) })
          .storage,
      ),
    ).toEqual({ levelIndex: 0 });
  });

  it('bezpiecznie obchodzi się z brakiem dostępu do pamięci', () => {
    expect(loadNextChapterProgress(30, null)).toEqual({ levelIndex: 0 });
    expect(saveNextChapterProgress({ levelIndex: 2 }, null)).toBe(false);
    expect(resetNextChapterProgress(null)).toBe(false);
    expect(loadNextChapterProgress(30, throwingStorage)).toEqual({ levelIndex: 0 });
    expect(saveNextChapterProgress({ levelIndex: 2 }, throwingStorage)).toBe(false);
    expect(resetNextChapterProgress(throwingStorage)).toBe(false);
  });
});

describe('postęp rozdziału 5 „Następne 30 poziomów” (osobny klucz localStorage)', () => {
  it('domyślnie zaczyna od poziomu 1 i zapisuje własny levelIndex', () => {
    const { storage, data } = createMemoryStorage();
    expect(loadFifthChapterProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(saveFifthChapterProgress({ levelIndex: 7 }, storage)).toBe(true);
    expect(loadFifthChapterProgress(30, storage)).toEqual({ levelIndex: 7 });
    expect(data.get(STORAGE_KEYS.fifthChapterProgress)).toBe(JSON.stringify({ levelIndex: 7 }));
    expect(data.has(STORAGE_KEYS.progress)).toBe(false);
    expect(data.has(STORAGE_KEYS.veryHardProgress)).toBe(false);
    expect(data.has(STORAGE_KEYS.nextChapterProgress)).toBe(false);
  });

  it('nie miesza się z postępem pozostałych rozdziałów', () => {
    const { storage } = createMemoryStorage();
    saveProgress({ levelIndex: 19, normalResumeIndex: 4 }, storage);
    saveVeryHardProgress({ levelIndex: 12 }, storage);
    saveNextChapterProgress({ levelIndex: 21 }, storage);
    saveFifthChapterProgress({ levelIndex: 3 }, storage);
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 12 });
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 21 });
    expect(loadFifthChapterProgress(30, storage)).toEqual({ levelIndex: 3 });
    expect(resetFifthChapterProgress(storage)).toBe(true);
    expect(loadFifthChapterProgress(30, storage)).toEqual({ levelIndex: 0 });
    expect(loadProgress(30, storage)).toEqual({ levelIndex: 19, normalResumeIndex: 4 });
    expect(loadVeryHardProgress(30, storage)).toEqual({ levelIndex: 12 });
    expect(loadNextChapterProgress(30, storage)).toEqual({ levelIndex: 21 });
  });

  it('odrzuca uszkodzone dane i indeksy spoza zakresu', () => {
    expect(
      loadFifthChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.fifthChapterProgress]: '{nie-json' }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadFifthChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.fifthChapterProgress]: JSON.stringify({ levelIndex: 99 }) }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadFifthChapterProgress(
        30,
        createMemoryStorage({ [STORAGE_KEYS.fifthChapterProgress]: JSON.stringify({ levelIndex: '2' }) }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
    expect(
      loadFifthChapterProgress(
        5,
        createMemoryStorage({ [STORAGE_KEYS.fifthChapterProgress]: JSON.stringify({ levelIndex: 10 }) }).storage,
      ),
    ).toEqual({ levelIndex: 0 });
  });

  it('bezpiecznie obchodzi się z brakiem dostępu do pamięci', () => {
    expect(loadFifthChapterProgress(30, null)).toEqual({ levelIndex: 0 });
    expect(saveFifthChapterProgress({ levelIndex: 2 }, null)).toBe(false);
    expect(resetFifthChapterProgress(null)).toBe(false);
    expect(loadFifthChapterProgress(30, throwingStorage)).toEqual({ levelIndex: 0 });
    expect(saveFifthChapterProgress({ levelIndex: 2 }, throwingStorage)).toBe(false);
    expect(resetFifthChapterProgress(throwingStorage)).toBe(false);
  });
});

describe('ustawienia', () => {
  it('domyślnie dźwięki są włączone, a tryb to normalny', () => {
    const { storage } = createMemoryStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ sound: true, difficulty: 'normal' });
  });

  it('zapisuje i odczytuje wyciszenie dźwięków oraz tryb trudny', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveSettings({ sound: false, difficulty: 'hard' }, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual({ sound: false, difficulty: 'hard' });
    expect(data.get(STORAGE_KEYS.settings)).toBe(JSON.stringify({ sound: false, difficulty: 'hard' }));
    saveSettings({ sound: true, difficulty: 'normal' }, storage);
    expect(loadSettings(storage)).toEqual({ sound: true, difficulty: 'normal' });
  });

  it('zapisuje i odczytuje trzeci tryb — bardzo trudny', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveSettings({ sound: true, difficulty: 'very-hard' }, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual({ sound: true, difficulty: 'very-hard' });
    expect(data.get(STORAGE_KEYS.settings)).toBe(
      JSON.stringify({ sound: true, difficulty: 'very-hard' }),
    );
    // stare wpisy nadal działają
    expect(
      loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify({ sound: false, difficulty: 'hard' }) }).storage),
    ).toEqual({ sound: false, difficulty: 'hard' });
  });

  it('zapisuje i odczytuje rozdział 4 „Kolejne 30 poziomów”', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveSettings({ sound: false, difficulty: 'next' }, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual({ sound: false, difficulty: 'next' });
    expect(data.get(STORAGE_KEYS.settings)).toBe(JSON.stringify({ sound: false, difficulty: 'next' }));
  });

  it('zapisuje i odczytuje rozdział 5 „Następne 30 poziomów”', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveSettings({ sound: true, difficulty: 'fifth' }, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual({ sound: true, difficulty: 'fifth' });
    expect(data.get(STORAGE_KEYS.settings)).toBe(JSON.stringify({ sound: true, difficulty: 'fifth' }));
  });

  it('w razie uszkodzonych danych wraca do wartości domyślnych', () => {
    expect(loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: '???' }).storage)).toEqual({ sound: true, difficulty: 'normal' });
    expect(
      loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify({ sound: 'nie', difficulty: 'średni' }) }).storage),
    ).toEqual({ sound: true, difficulty: 'normal' });
    expect(loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify(null) }).storage)).toEqual({
      sound: true,
      difficulty: 'normal',
    });
    // starszy zapis bez pola difficulty (tylko dźwięk) -> tryb normalny
    expect(loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify({ sound: false }) }).storage)).toEqual({
      sound: false,
      difficulty: 'normal',
    });
    expect(
      loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify({ sound: true, difficulty: 'hard' }) }).storage),
    ).toEqual({ sound: true, difficulty: 'hard' });
  });
});

describe('brak dostępu do pamięci (tryb prywatny / błędy)', () => {
  it('nie rzuca wyjątków i zwraca bezpieczne wartości', () => {
    expect(loadProgress(5, null)).toEqual({ levelIndex: 0 });
    expect(saveProgress({ levelIndex: 2 }, null)).toBe(false);
    expect(resetProgress(null)).toBe(false);
    expect(loadSettings(null)).toEqual({ sound: true, difficulty: 'normal' });
    expect(saveSettings({ sound: false, difficulty: 'hard' }, null)).toBe(false);
    expect(saveSettings({ sound: true, difficulty: 'very-hard' }, null)).toBe(false);
    expect(saveSettings({ sound: true, difficulty: 'next' }, null)).toBe(false);
    expect(saveSettings({ sound: true, difficulty: 'fifth' }, null)).toBe(false);

    expect(loadProgress(5, throwingStorage)).toEqual({ levelIndex: 0 });
    expect(saveProgress({ levelIndex: 2 }, throwingStorage)).toBe(false);
    expect(resetProgress(throwingStorage)).toBe(false);
    expect(loadSettings(throwingStorage)).toEqual({ sound: true, difficulty: 'normal' });
    expect(saveSettings({ sound: false, difficulty: 'hard' }, throwingStorage)).toBe(false);
  });
});
