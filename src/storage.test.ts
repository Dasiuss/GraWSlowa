import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  loadProgress,
  loadSettings,
  resetProgress,
  saveProgress,
  saveSettings,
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
});

describe('ustawienia', () => {
  it('domyślnie dźwięki są włączone', () => {
    const { storage } = createMemoryStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ sound: true });
  });

  it('zapisuje i odczytuje wyciszenie dźwięków', () => {
    const { storage, data } = createMemoryStorage();
    expect(saveSettings({ sound: false }, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual({ sound: false });
    expect(data.get(STORAGE_KEYS.settings)).toBe(JSON.stringify({ sound: false }));
    saveSettings({ sound: true }, storage);
    expect(loadSettings(storage)).toEqual({ sound: true });
  });

  it('w razie uszkodzonych danych wraca do wartości domyślnych', () => {
    expect(loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: '???' }).storage)).toEqual({ sound: true });
    expect(
      loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify({ sound: 'nie' }) }).storage),
    ).toEqual({ sound: true });
    expect(loadSettings(createMemoryStorage({ [STORAGE_KEYS.settings]: JSON.stringify(null) }).storage)).toEqual({
      sound: true,
    });
  });
});

describe('brak dostępu do pamięci (tryb prywatny / błędy)', () => {
  it('nie rzuca wyjątków i zwraca bezpieczne wartości', () => {
    expect(loadProgress(5, null)).toEqual({ levelIndex: 0 });
    expect(saveProgress({ levelIndex: 2 }, null)).toBe(false);
    expect(resetProgress(null)).toBe(false);
    expect(loadSettings(null)).toEqual({ sound: true });
    expect(saveSettings({ sound: false }, null)).toBe(false);

    expect(loadProgress(5, throwingStorage)).toEqual({ levelIndex: 0 });
    expect(saveProgress({ levelIndex: 2 }, throwingStorage)).toBe(false);
    expect(resetProgress(throwingStorage)).toBe(false);
    expect(loadSettings(throwingStorage)).toEqual({ sound: true });
    expect(saveSettings({ sound: false }, throwingStorage)).toBe(false);
  });
});
