export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type Difficulty = 'normal' | 'hard' | 'very-hard';

export interface Progress {
  levelIndex: number;
  /** Poziom trybu normalnego zapamiętany w chwili przejścia do trybu trudnego. */
  normalResumeIndex?: number;
}

/** Postęp trybu „Bardzo trudny” — niezależny od postępu trybów Normalny i Trudny. */
export interface VeryHardProgress {
  levelIndex: number;
}

export interface Settings {
  sound: boolean;
  difficulty: Difficulty;
}

export const STORAGE_KEYS = {
  progress: 'gra-w-slowa:progress:v1',
  settings: 'gra-w-slowa:settings:v1',
  veryHardProgress: 'gra-w-slowa:progress-very-hard:v1',
} as const;

export const DEFAULT_SETTINGS: Settings = { sound: true, difficulty: 'normal' };

function resolveStorage(storage?: KeyValueStorage | null): KeyValueStorage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    // Prywatny tryb niektórych przeglądarek blokuje dostęp do localStorage.
  }
  return null;
}

function readJson<T>(storage: KeyValueStorage | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(storage: KeyValueStorage | null, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function clampLevelIndex(value: unknown, levelCount: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const int = Math.trunc(value);
  if (int < 0 || int >= levelCount) return 0;
  return int;
}

function optionalLevelIndex(value: unknown, levelCount: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const int = Math.trunc(value);
  if (int < 0 || int >= levelCount) return undefined;
  return int;
}

export function loadProgress(levelCount: number, storage?: KeyValueStorage | null): Progress {
  const pin = resolveStorage(storage);
  const parsed = readJson<Partial<Progress>>(pin, STORAGE_KEYS.progress);
  const result: Progress = { levelIndex: clampLevelIndex(parsed?.levelIndex, levelCount) };
  const resume = optionalLevelIndex(parsed?.normalResumeIndex, levelCount);
  if (resume !== undefined) result.normalResumeIndex = resume;
  return result;
}

export function saveProgress(progress: Progress, storage?: KeyValueStorage | null): boolean {
  const pin = resolveStorage(storage);
  const payload: Progress = { levelIndex: Math.max(0, Math.trunc(progress.levelIndex)) };
  if (typeof progress.normalResumeIndex === 'number' && Number.isFinite(progress.normalResumeIndex)) {
    payload.normalResumeIndex = Math.max(0, Math.trunc(progress.normalResumeIndex));
  }
  return writeJson(pin, STORAGE_KEYS.progress, payload);
}

export function resetProgress(storage?: KeyValueStorage | null): boolean {
  const pin = resolveStorage(storage);
  if (!pin) return false;
  try {
    pin.removeItem(STORAGE_KEYS.progress);
    return true;
  } catch {
    return false;
  }
}

export function loadVeryHardProgress(
  levelCount: number,
  storage?: KeyValueStorage | null,
): VeryHardProgress {
  const pin = resolveStorage(storage);
  const parsed = readJson<Partial<VeryHardProgress>>(pin, STORAGE_KEYS.veryHardProgress);
  return { levelIndex: clampLevelIndex(parsed?.levelIndex, levelCount) };
}

export function saveVeryHardProgress(
  progress: VeryHardProgress,
  storage?: KeyValueStorage | null,
): boolean {
  const pin = resolveStorage(storage);
  return writeJson(pin, STORAGE_KEYS.veryHardProgress, {
    levelIndex: Math.max(0, Math.trunc(progress.levelIndex)),
  } satisfies VeryHardProgress);
}

export function resetVeryHardProgress(storage?: KeyValueStorage | null): boolean {
  const pin = resolveStorage(storage);
  if (!pin) return false;
  try {
    pin.removeItem(STORAGE_KEYS.veryHardProgress);
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(storage?: KeyValueStorage | null): Settings {
  const pin = resolveStorage(storage);
  const parsed = readJson<Partial<Settings>>(pin, STORAGE_KEYS.settings);
  return {
    sound: typeof parsed?.sound === 'boolean' ? parsed.sound : DEFAULT_SETTINGS.sound,
    difficulty:
      parsed?.difficulty === 'hard' ||
      parsed?.difficulty === 'normal' ||
      parsed?.difficulty === 'very-hard'
        ? parsed.difficulty
        : DEFAULT_SETTINGS.difficulty,
  };
}

export function saveSettings(settings: Settings, storage?: KeyValueStorage | null): boolean {
  const pin = resolveStorage(storage);
  return writeJson(pin, STORAGE_KEYS.settings, {
    sound: settings.sound,
    difficulty: settings.difficulty,
  } satisfies Settings);
}
