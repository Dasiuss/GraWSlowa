// Test end-to-end w prawdziwej przeglądarce (Chrome + playwright-core).
// Uruchomienie: npm run build && npm run test:e2e
// Wymaga zainstalowanego Google Chrome (lub zmiennej CHROME_PATH).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'test-results');
await mkdir(outDir, { recursive: true });

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}/GraWSlowa/`;
const PROGRESS_KEY = 'gra-w-slowa:progress:v1';
const SETTINGS_KEY = 'gra-w-slowa:settings:v1';
const VERY_HARD_PROGRESS_KEY = 'gra-w-slowa:progress-very-hard:v1';
const NEXT_CHAPTER_PROGRESS_KEY = 'gra-w-slowa:progress-next-chapter:v1';
const FIFTH_CHAPTER_PROGRESS_KEY = 'gra-w-slowa:progress-fifth-chapter:v1';
const TOTAL_LEVELS = 30;
const HARD_START_LEVEL = 20;
const NORMAL_TOTAL_WORDS = 202;
const HARD_TOTAL_WORDS = 76;
const VERY_HARD_TOTAL_WORDS = 151;
const NEXT_CHAPTER_TOTAL_WORDS = 150;
const FIFTH_CHAPTER_TOTAL_WORDS = 152;

function wordCountLabel(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const noun =
    count === 1
      ? 'hasło'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'hasła'
        : 'haseł';
  return `${count} ${noun}`;
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!executablePath) {
  throw new Error('Nie znaleziono Chrome. Ustaw zmienną CHROME_PATH.');
}

/* -------------------------------------------------------------------------- */
/*  Dane poziomów i niezależne wyliczanie ścieżek (test nie ufa silnikowi w ciemno) */
/* -------------------------------------------------------------------------- */

const RAW_LEVEL_DEFS = JSON.parse(readFileSync(new URL('./level-data.json', import.meta.url), 'utf8'));
const RAW_VERY_HARD_LEVEL_DEFS = JSON.parse(
  readFileSync(new URL('./very-hard-level-data.json', import.meta.url), 'utf8'),
);
const RAW_NEXT_CHAPTER_LEVEL_DEFS = JSON.parse(
  readFileSync(new URL('./next-chapter-level-data.json', import.meta.url), 'utf8'),
);
const RAW_FIFTH_CHAPTER_LEVEL_DEFS = JSON.parse(
  readFileSync(new URL('./fifth-chapter-level-data.json', import.meta.url), 'utf8'),
);

function neighbors(columns, rows, index) {
  const row = Math.floor(index / columns);
  const col = index % columns;
  const out = [];
  if (row > 0) out.push(index - columns);
  if (row < rows - 1) out.push(index + columns);
  if (col > 0) out.push(index - 1);
  if (col < columns - 1) out.push(index + 1);
  return out;
}

function findAllPaths(letters, columns, rows, word) {
  const paths = [];
  const used = new Array(letters.length).fill(false);
  const path = [];
  const walk = (pos) => {
    if (pos === word.length) {
      paths.push([...path]);
      return;
    }
    const candidates = pos === 0 ? letters.map((_, i) => i) : neighbors(columns, rows, path[path.length - 1]);
    for (const index of candidates) {
      if (used[index] || letters[index] !== word[pos]) continue;
      used[index] = true;
      path.push(index);
      walk(pos + 1);
      path.pop();
      used[index] = false;
    }
  };
  walk(0);
  return paths;
}

function buildLevels() {
  assert.equal(RAW_LEVEL_DEFS.length, TOTAL_LEVELS, '30 poziomów w danych testowych');
  return RAW_LEVEL_DEFS.map((def, index) => {
    assert.equal(def.id, index + 1);
    const chars = [...def.letters];
    assert.equal(chars.length, def.columns * def.rows);
    const solverWords = def.words.map((word) => {
      const paths = findAllPaths(chars, def.columns, def.rows, word);
      assert.equal(paths.length, 1, `L${def.id}: hasło „${word}” musi mieć dokładnie 1 ścieżkę (ma ${paths.length})`);
      return { word, path: paths[0], display: word.toLocaleUpperCase('pl-PL') };
    });
    const counts = new Array(chars.length).fill(0);
    for (const w of solverWords) for (const tile of w.path) counts[tile] += 1;
    assert.deepEqual(counts, def.initialCounts, `L${def.id}: liczniki zgodne ze ścieżkami`);
    assert.ok(counts.every((c) => c >= 1), `L${def.id}: każdy kafelek użyty`);
    // kolejność jak w silniku: rosnąco po długości (stabilnie)
    solverWords.sort((a, b) => a.word.length - b.word.length);
    return { ...def, tiles: chars.map((ch) => ch.toLocaleUpperCase('pl-PL')), solverWords, counts };
  });
}

function buildVeryHardLevels() {
  assert.equal(RAW_VERY_HARD_LEVEL_DEFS.length, TOTAL_LEVELS, '30 poziomów bardzo trudnych w danych');
  return RAW_VERY_HARD_LEVEL_DEFS.map((def, index) => {
    assert.equal(def.id, index + 1);
    const expectedLetters = [9, 12, 16][index % 3];
    assert.equal(def.letters.length, expectedLetters, `VH L${def.id}: rozmiar planszy`);
    assert.equal(def.letters.length, def.columns * def.rows);
    const expectedDims =
      expectedLetters === 9
        ? { columns: 3, rows: 3 }
        : expectedLetters === 12
          ? { columns: 4, rows: 3 }
          : { columns: 4, rows: 4 };
    assert.deepEqual(
      { columns: def.columns, rows: def.rows },
      expectedDims,
      `VH L${def.id}: wymiary`,
    );
    assert.ok(def.words.length >= 5, `VH L${def.id}: min. 5 haseł`);
    assert.equal(new Set(def.words).size, def.words.length, `VH L${def.id}: brak duplikatów`);
    const chars = [...def.letters];
    const solverWords = def.words.map((word) => {
      assert.ok(word.length >= 5, `VH L${def.id}: „${word}” ma co najmniej 5 liter`);
      assert.ok(word.length <= chars.length, `VH L${def.id}: „${word}” nie dłuższe niż plansza`);
      const paths = findAllPaths(chars, def.columns, def.rows, word);
      assert.equal(
        paths.length,
        1,
        `VH L${def.id}: hasło „${word}” musi mieć dokładnie 1 ścieżkę (ma ${paths.length})`,
      );
      return { word, path: paths[0], display: word.toLocaleUpperCase('pl-PL') };
    });
    // Po posortowaniu rosnąco po długości (stabilnie) jak w silniku.
    const sortedWords = def.words.map((word) => ({ word })).sort((a, b) => a.word.length - b.word.length);
    assert.deepEqual(
      sortedWords.map((w) => w.word),
      def.words,
      `VH L${def.id}: lista haseł posortowana rosnąco wg długości`,
    );
    const counts = new Array(chars.length).fill(0);
    for (const w of solverWords) for (const tile of w.path) counts[tile] += 1;
    assert.deepEqual(counts, def.initialCounts, `VH L${def.id}: liczniki zgodne ze ścieżkami`);
    assert.ok(counts.every((c) => c >= 1), `VH L${def.id}: każdy kafelek użyty`);
    return { ...def, tiles: chars.map((ch) => ch.toLocaleUpperCase('pl-PL')), solverWords, counts };
  });
}

function buildNextChapterLevels() {
  assert.equal(RAW_NEXT_CHAPTER_LEVEL_DEFS.length, TOTAL_LEVELS, '30 poziomów nowego rozdziału w danych');
  return RAW_NEXT_CHAPTER_LEVEL_DEFS.map((def, index) => {
    assert.equal(def.id, index + 1);
    const expectedLetters = [9, 12, 16][index % 3];
    assert.equal(def.letters.length, expectedLetters, `R4 L${def.id}: rozmiar planszy`);
    assert.equal(def.letters.length, def.columns * def.rows);
    const expectedDims =
      expectedLetters === 9
        ? { columns: 3, rows: 3 }
        : expectedLetters === 12
          ? { columns: 4, rows: 3 }
          : { columns: 4, rows: 4 };
    assert.deepEqual({ columns: def.columns, rows: def.rows }, expectedDims, `R4 L${def.id}: wymiary`);
    assert.ok(def.words.length >= 5, `R4 L${def.id}: min. 5 haseł`);
    assert.equal(new Set(def.words).size, def.words.length, `R4 L${def.id}: brak duplikatów`);
    const chars = [...def.letters];
    const solverWords = def.words.map((word) => {
      assert.ok(word.length >= 5, `R4 L${def.id}: „${word}” ma co najmniej 5 liter`);
      assert.ok(word.length <= chars.length, `R4 L${def.id}: „${word}” nie dłuższe niż plansza`);
      const paths = findAllPaths(chars, def.columns, def.rows, word);
      assert.equal(
        paths.length,
        1,
        `R4 L${def.id}: hasło „${word}” musi mieć dokładnie 1 ścieżkę (ma ${paths.length})`,
      );
      return { word, path: paths[0], display: word.toLocaleUpperCase('pl-PL') };
    });
    const sortedWords = def.words.map((word) => ({ word })).sort((a, b) => a.word.length - b.word.length);
    assert.deepEqual(
      sortedWords.map((w) => w.word),
      def.words,
      `R4 L${def.id}: lista haseł posortowana rosnąco wg długości`,
    );
    const counts = new Array(chars.length).fill(0);
    for (const w of solverWords) for (const tile of w.path) counts[tile] += 1;
    assert.deepEqual(counts, def.initialCounts, `R4 L${def.id}: liczniki zgodne ze ścieżkami`);
    assert.ok(counts.every((c) => c >= 1), `R4 L${def.id}: każdy kafelek użyty`);
    return { ...def, tiles: chars.map((ch) => ch.toLocaleUpperCase('pl-PL')), solverWords, counts };
  });
}

function buildFifthChapterLevels() {
  assert.equal(RAW_FIFTH_CHAPTER_LEVEL_DEFS.length, TOTAL_LEVELS, '30 poziomów rozdziału 5 w danych');
  return RAW_FIFTH_CHAPTER_LEVEL_DEFS.map((def, index) => {
    assert.equal(def.id, index + 1);
    const expectedLetters = [9, 12, 16][index % 3];
    assert.equal(def.letters.length, expectedLetters, `R5 L${def.id}: rozmiar planszy`);
    assert.equal(def.letters.length, def.columns * def.rows);
    const expectedDims =
      expectedLetters === 9
        ? { columns: 3, rows: 3 }
        : expectedLetters === 12
          ? { columns: 4, rows: 3 }
          : { columns: 4, rows: 4 };
    assert.deepEqual({ columns: def.columns, rows: def.rows }, expectedDims, `R5 L${def.id}: wymiary`);
    assert.ok(def.words.length >= 5, `R5 L${def.id}: min. 5 haseł`);
    assert.equal(new Set(def.words).size, def.words.length, `R5 L${def.id}: brak duplikatów`);
    const chars = [...def.letters];
    const solverWords = def.words.map((word) => {
      assert.ok(word.length >= 5, `R5 L${def.id}: „${word}” ma co najmniej 5 liter`);
      assert.ok(word.length <= chars.length, `R5 L${def.id}: „${word}” nie dłuższe niż plansza`);
      const paths = findAllPaths(chars, def.columns, def.rows, word);
      assert.equal(
        paths.length,
        1,
        `R5 L${def.id}: hasło „${word}” musi mieć dokładnie 1 ścieżkę (ma ${paths.length})`,
      );
      return { word, path: paths[0], display: word.toLocaleUpperCase('pl-PL') };
    });
    const sortedWords = def.words.map((word) => ({ word })).sort((a, b) => a.word.length - b.word.length);
    assert.deepEqual(
      sortedWords.map((w) => w.word),
      def.words,
      `R5 L${def.id}: lista haseł posortowana rosnąco wg długości`,
    );
    const counts = new Array(chars.length).fill(0);
    for (const w of solverWords) for (const tile of w.path) counts[tile] += 1;
    assert.deepEqual(counts, def.initialCounts, `R5 L${def.id}: liczniki zgodne ze ścieżkami`);
    assert.ok(counts.every((c) => c >= 1), `R5 L${def.id}: każdy kafelek użyty`);
    return { ...def, tiles: chars.map((ch) => ch.toLocaleUpperCase('pl-PL')), solverWords, counts };
  });
}

const LEVELS = buildLevels();
const LEVEL = (id) => LEVELS[id - 1];
const allWords = LEVELS.flatMap((l) => l.solverWords.map((w) => w.word));
assert.equal(allWords.length, NORMAL_TOTAL_WORDS, 'łączna liczba haseł');
assert.equal(new Set(allWords).size, allWords.length, 'hasła unikalne między poziomami');
assert.equal(
  LEVELS.slice(HARD_START_LEVEL - 1).reduce((sum, l) => sum + l.solverWords.length, 0),
  HARD_TOTAL_WORDS,
  'liczba haseł w trybie trudnym',
);

const VERY_HARD_LEVELS = buildVeryHardLevels();
const VH_LEVEL = (id) => VERY_HARD_LEVELS[id - 1];
const vhAllWords = VERY_HARD_LEVELS.flatMap((l) => l.solverWords.map((w) => w.word));
assert.equal(vhAllWords.length, VERY_HARD_TOTAL_WORDS, 'łączna liczba haseł trybu bardzo trudnego');
assert.equal(
  VERY_HARD_LEVELS.filter((l) => l.letters.length === 9).length,
  10,
  '10 plansz 9-literowych',
);
assert.equal(
  VERY_HARD_LEVELS.filter((l) => l.letters.length === 12).length,
  10,
  '10 plansz 12-literowych',
);
assert.equal(
  VERY_HARD_LEVELS.filter((l) => l.letters.length === 16).length,
  10,
  '10 plansz 16-literowych',
);

const NEXT_CHAPTER_LEVELS = buildNextChapterLevels();
const R4_LEVEL = (id) => NEXT_CHAPTER_LEVELS[id - 1];
const nextChapterAllWords = NEXT_CHAPTER_LEVELS.flatMap((l) => l.solverWords.map((w) => w.word));
assert.equal(nextChapterAllWords.length, NEXT_CHAPTER_TOTAL_WORDS, 'łączna liczba haseł rozdziału 4');
assert.equal(NEXT_CHAPTER_LEVELS.filter((l) => l.letters.length === 9).length, 10, '10 plansz 9-literowych (rozdział 4)');
assert.equal(NEXT_CHAPTER_LEVELS.filter((l) => l.letters.length === 12).length, 10, '10 plansz 12-literowych (rozdział 4)');
assert.equal(NEXT_CHAPTER_LEVELS.filter((l) => l.letters.length === 16).length, 10, '10 plansz 16-literowych (rozdział 4)');

const FIFTH_CHAPTER_LEVELS = buildFifthChapterLevels();
const R5_LEVEL = (id) => FIFTH_CHAPTER_LEVELS[id - 1];
const fifthChapterAllWords = FIFTH_CHAPTER_LEVELS.flatMap((l) => l.solverWords.map((w) => w.word));
assert.equal(fifthChapterAllWords.length, FIFTH_CHAPTER_TOTAL_WORDS, 'łączna liczba haseł rozdziału 5');
assert.equal(FIFTH_CHAPTER_LEVELS.filter((l) => l.letters.length === 9).length, 10, '10 plansz 9-literowych (rozdział 5)');
assert.equal(FIFTH_CHAPTER_LEVELS.filter((l) => l.letters.length === 12).length, 10, '10 plansz 12-literowych (rozdział 5)');
assert.equal(FIFTH_CHAPTER_LEVELS.filter((l) => l.letters.length === 16).length, 10, '10 plansz 16-literowych (rozdział 5)');

const server = spawn(
  process.execPath,
  [path.join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
  { cwd: root, stdio: 'ignore' },
);

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // jeszcze nie wstał
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('Serwer podglądu nie wystartował');
}

/* -------------------------------------------------------------------------- */
/*  Pomocnicze funkcje testowe                                                */
/* -------------------------------------------------------------------------- */

const errors = [];
let browser;
let passed = 0;

function step(name) {
  passed += 1;
  console.log(`  ✓ ${passed}. ${name}`);
}

function attachErrorCollectors(page, label) {
  page.on('pageerror', (error) => errors.push(`[${label}] pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`[${label}] console.error: ${message.text()}`);
  });
}

async function newGamePage({
  width = 390,
  height = 844,
  levelIndex = 0,
  hasTouch = false,
  difficulty = undefined,
  sound = undefined,
  normalResumeIndex = undefined,
  veryHardLevelIndex = undefined,
  nextChapterLevelIndex = undefined,
  fifthChapterLevelIndex = undefined,
} = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: 'pl-PL', hasTouch, isMobile: hasTouch });
  const writes = [];
  if (difficulty !== undefined || sound !== undefined) {
    const settings = { sound: sound ?? true, difficulty: difficulty ?? 'normal' };
    writes.push([SETTINGS_KEY, JSON.stringify(settings)]);
  }
  if (levelIndex > 0 || normalResumeIndex !== undefined || difficulty === 'hard') {
    const progress = { levelIndex };
    if (normalResumeIndex !== undefined) progress.normalResumeIndex = normalResumeIndex;
    writes.push([PROGRESS_KEY, JSON.stringify(progress)]);
  }
  if (veryHardLevelIndex !== undefined) {
    writes.push([VERY_HARD_PROGRESS_KEY, JSON.stringify({ levelIndex: veryHardLevelIndex })]);
  }
  if (nextChapterLevelIndex !== undefined) {
    writes.push([NEXT_CHAPTER_PROGRESS_KEY, JSON.stringify({ levelIndex: nextChapterLevelIndex })]);
  }
  if (fifthChapterLevelIndex !== undefined) {
    writes.push([FIFTH_CHAPTER_PROGRESS_KEY, JSON.stringify({ levelIndex: fifthChapterLevelIndex })]);
  }
  if (writes.length) {
    await context.addInitScript((entries) => {
      for (const [key, value] of entries) localStorage.setItem(key, value);
    }, writes);
  }
  const page = await context.newPage();
  attachErrorCollectors(page, `${width}x${height}`);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  return { context, page };
}

async function tileCenter(page, index) {
  const box = await page.locator(`#board .tile[data-index="${index}"]`).boundingBox();
  assert.ok(box, `Kafelek ${index} powinien być widoczny`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragPath(page, tilePath, { steps = 3, release = true } = {}) {
  const first = await tileCenter(page, tilePath[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const index of tilePath.slice(1)) {
    const point = await tileCenter(page, index);
    await page.mouse.move(point.x, point.y, { steps });
  }
  if (release) await page.mouse.up();
}

async function swipe(page, tilePath) {
  await dragPath(page, tilePath);
  await page.waitForTimeout(30);
}

async function readState(page) {
  return page.evaluate(() => {
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x * 10) / 10,
        y: Math.round(r.y * 10) / 10,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        top: Math.round(r.top * 10) / 10,
        bottom: Math.round(r.bottom * 10) / 10,
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
      };
    };
    const answers = document.getElementById('answers');
    const rows = [...answers.querySelectorAll('.answer-row')].map((r) => ({
      kind: r.dataset.kind,
      length: Number(r.dataset.length),
      text: r.textContent.trim(),
      cells: [...r.querySelectorAll('.cell')].map((c) => (c.classList.contains('cell--blank') ? null : c.textContent)),
      blanks: r.querySelectorAll('.cell--blank').length,
      label: r.getAttribute('aria-label'),
      groupStart: r.dataset.groupStart === 'true',
      rect: rectOf(r),
    }));
    const groups = [];
    for (const row of rows) {
      let group = groups[groups.length - 1];
      if (!group || group.length !== row.length) {
        group = { length: row.length, rows: [] };
        groups.push(group);
      }
      group.rows.push(row);
    }
    const toastEl = document.getElementById('toast');
    return {
      pill: document.getElementById('level-pill').textContent,
      tiles: [...document.querySelectorAll('#board .tile')].map((el) => ({
        letter: el.querySelector('.tile__letter').textContent,
        count: Number(el.querySelector('.tile__count').textContent),
        gone: el.classList.contains('tile--gone'),
        selected: el.classList.contains('tile--selected'),
        wrong: el.classList.contains('tile--wrong'),
        hidden: el.getAttribute('aria-hidden'),
        rect: rectOf(el),
        layout: { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
      })),
      rows,
      groups,
      twoCols: answers.classList.contains('answers--two'),
      answersRect: rectOf(answers),
      toast: toastEl.textContent,
      toastClass: toastEl.className,
      toastVisible: toastEl.classList.contains('toast--show'),
      toastRect: rectOf(toastEl),
      resultHidden: document.getElementById('modal-result').hidden,
      settingsHidden: document.getElementById('modal-settings').hidden,
      appInert: document.getElementById('app').inert,
      hintDisabled: document.getElementById('btn-hint').disabled,
      progress: localStorage.getItem('gra-w-slowa:progress:v1'),
      settings: localStorage.getItem('gra-w-slowa:settings:v1'),
      veryHardProgress: localStorage.getItem('gra-w-slowa:progress-very-hard:v1'),
      nextChapterProgress: localStorage.getItem('gra-w-slowa:progress-next-chapter:v1'),
      fifthChapterProgress: localStorage.getItem('gra-w-slowa:progress-fifth-chapter:v1'),
    };
  });
}

function parseProgress(state) {
  return state.progress === null ? null : JSON.parse(state.progress);
}

function parseSettings(state) {
  return state.settings === null ? null : JSON.parse(state.settings);
}

function parseVeryHardProgress(state) {
  return state.veryHardProgress === null ? null : JSON.parse(state.veryHardProgress);
}

function parseNextChapterProgress(state) {
  return state.nextChapterProgress === null ? null : JSON.parse(state.nextChapterProgress);
}

function parseFifthChapterProgress(state) {
  return state.fifthChapterProgress === null ? null : JSON.parse(state.fifthChapterProgress);
}

function expectedShape(level) {
  const lengths = [];
  const rowsPerLength = [];
  for (const w of level.solverWords) {
    if (lengths[lengths.length - 1] !== w.word.length) {
      lengths.push(w.word.length);
      rowsPerLength.push(0);
    }
    rowsPerLength[rowsPerLength.length - 1] += 1;
  }
  return { lengths, rowsPerLength };
}

function assertLevelShape(state, level) {
  const shape = expectedShape(level);
  assert.equal(state.pill, `Poziom ${level.id} z ${TOTAL_LEVELS}`);
  assert.deepEqual(state.tiles.map((t) => t.letter), level.tiles, `L${level.id}: litery na planszy`);
  assert.deepEqual(state.tiles.map((t) => t.count), level.counts, `L${level.id}: liczniki kafelków`);
  assert.ok(state.tiles.every((t) => !t.gone && !t.selected), `L${level.id}: wszystkie kafelki widoczne na starcie`);
  assert.deepEqual(state.groups.map((g) => g.length), shape.lengths, 'grupy rosnąco wg długości');
  assert.deepEqual(state.groups.map((g) => g.rows.length), shape.rowsPerLength);
  for (const group of state.groups) {
    group.rows.forEach((row, rowIndex) => {
      assert.equal(row.kind, 'empty', 'puste pole na starcie');
      assert.equal(row.text, '', 'puste pole nie zawiera napisu');
      assert.equal(row.cells.length, group.length);
      assert.ok(row.cells.every((c) => c === null), 'wszystkie kratki puste');
      assert.equal(row.blanks, group.length, 'liczba placeholderów = długość hasła');
      assert.match(row.label, new RegExp(`^Ukryte hasło: ${group.length} `));
      assert.equal(row.groupStart, rowIndex === 0, 'pierwszy wiersz grupy ma znacznik grupy');
    });
  }
}

const displaySort = (arr) => [...arr].sort((a, b) => a.localeCompare(b, 'pl'));

function assertSolvedRows(state, length, words) {
  const rows = state.rows.filter((r) => r.length === length && r.kind === 'solved').map((r) => r.text);
  assert.deepEqual(rows, words, `odgadnięte wiersze o długości ${length}`);
}

async function waitForResult(page, settle = 120) {
  await page.waitForSelector('#modal-result:not([hidden])', { timeout: 6000 });
  if (settle > 0) await page.waitForTimeout(settle);
}

const rowCenterX = (row) => row.rect.x + row.rect.w / 2;

async function verifyResult(page, level, opts = {}) {
  const { hard = false, veryHard = false, nextChapter = false, fifthChapter = false, settle = 120, expectedProgress = undefined } = opts;
  await waitForResult(page, settle);
  const state = await readState(page);
  assert.equal(state.resultHidden, false);
  const isFinal = level.id === TOTAL_LEVELS;
  if (isFinal) {
    assert.equal(await page.locator('#result-title').textContent(), 'Mistrz słowa!');
    assert.equal(
      await page.locator('#result-kicker').textContent(),
      veryHard
        ? 'Ekran końcowy — 3: Twardy orzech'
        : nextChapter
          ? 'Ekran końcowy — 4: Nowe horyzonty'
          : fifthChapter
            ? 'Ekran końcowy — 5: Mistrzowska próba'
            : hard
              ? 'Ekran końcowy — 2: Trudny skrót'
              : 'Ekran końcowy',
    );
    if (!hard && !veryHard && !nextChapter && !fifthChapter) {
      assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), [
        '30 poziomów',
        `${NORMAL_TOTAL_WORDS} hasła`,
        'Bez podpowiedzi!',
      ]);
    }
  } else {
    assert.equal(await page.locator('#result-title').textContent(), 'Brawo!');
    assert.equal(await page.locator('#result-kicker').textContent(), `Poziom ${level.id} z ${TOTAL_LEVELS}`);
  }
  const solved = displaySort(state.rows.filter((r) => r.kind === 'solved').map((r) => r.text));
  const expected = displaySort(level.solverWords.map((w) => w.display));
  assert.deepEqual(solved, expected, `L${level.id}: wszystkie hasła w polach`);
  assert.ok(state.rows.every((r) => r.kind === 'solved'), `L${level.id}: brak pustych pól`);
  assert.ok(state.tiles.every((t) => t.gone && t.count === 0), `L${level.id}: wszystkie kafelki zużyte`);
  if (expectedProgress !== undefined) {
    assert.deepEqual(parseProgress(state), expectedProgress, `L${level.id}: zapis postępu`);
  } else if (!isFinal) {
    if (veryHard) {
      assert.deepEqual(
        parseVeryHardProgress(state),
        { levelIndex: level.id },
        `VH L${level.id}: zapis postępu bardzo trudnego`,
      );
    } else if (nextChapter) {
      assert.deepEqual(
        parseNextChapterProgress(state),
        { levelIndex: level.id },
        `R4 L${level.id}: zapis postępu rozdziału 4`,
      );
    } else if (fifthChapter) {
      assert.deepEqual(
        parseFifthChapterProgress(state),
        { levelIndex: level.id },
        `R5 L${level.id}: zapis postępu rozdziału 5`,
      );
    } else {
      assert.deepEqual(parseProgress(state), { levelIndex: level.id }, `L${level.id}: zapis postępu`);
    }
  }
  return state;
}

async function solveAndFinish(page, level, opts = {}) {
  const words = opts.words ?? level.solverWords;
  // 12-literowe hasło na końcu — sprawdzamy, że krótkie hasła nie odbierają mu ścieżki.
  // W rozdziałach z długimi hasłami najdłuższe hasło również układamy na końcu.
  const order = opts.veryHard || opts.nextChapter || opts.fifthChapter
    ? [...words].sort((a, b) => a.word.length - b.word.length)
    : [...words.filter((w) => w.word.length !== 12), ...words.filter((w) => w.word.length === 12)];
  for (const w of order) await swipe(page, w.path);
  return verifyResult(page, level, opts);
}

async function clickNext(page, nextId) {
  await page.click('#btn-result-primary');
  await page.waitForFunction((n) => document.getElementById('level-pill').textContent === `Poziom ${n} z 30`, nextId);
  await page.waitForTimeout(100);
}

function wordOf(level, word) {
  const w = level.solverWords.find((x) => x.word === word);
  assert.ok(w, `L${level.id}: brak hasła „${word}” w danych`);
  return w;
}

async function closeAll(list) {
  for (const context of list) await context.close().catch(() => undefined);
}

/* -------------------------------------------------------------------------- */
/*  Scenariusz                                                                */
/* -------------------------------------------------------------------------- */

const initial = LEVEL(1);
let contexts = [];
const extraContexts = [];

try {
  await waitForServer();
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });

  /* ---------------------------- 1. Start, PWA, offline ---------------------------- */
  const { context, page } = await newGamePage();
  contexts.push(context);

  console.log('\n[1] Start aplikacji (30 poziomów), manifest, service worker, offline');

  assert.equal(await page.title(), 'Gra w Słowa');
  assert.equal(await page.locator('html').getAttribute('lang'), 'pl');
  assert.match(await page.locator('meta[name="viewport"]').getAttribute('content'), /viewport-fit=cover/);

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const res = await fetch(link.href);
    return res.ok ? res.json() : null;
  });
  assert.ok(manifest, 'Manifest PWA powinien być dostępny');
  assert.equal(manifest.name, 'Gra w Słowa');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/GraWSlowa/');
  assert.equal(manifest.scope, '/GraWSlowa/');
  assert.equal(manifest.orientation, 'portrait');
  assert.deepEqual(manifest.icons.map((i) => `${i.sizes}:${i.purpose}`), ['192x192:any', '512x512:any', '512x512:maskable']);
  for (const icon of manifest.icons) {
    const status = await page.evaluate(async (src) => {
      const res = await fetch(new URL(src, document.querySelector('link[rel="manifest"]').href));
      return { ok: res.ok, type: res.headers.get('content-type') };
    }, icon.src);
    assert.equal(status.ok, true, `Ikona ${icon.src} powinna istnieć`);
    assert.match(status.type, /image\/png/);
  }
  assert.equal(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'), '/GraWSlowa/icons/apple-touch-icon.png');

  await page.evaluate(() => navigator.serviceWorker.ready);
  if (await page.evaluate(() => navigator.serviceWorker.controller === null)) {
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#board .tile');
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 });
  const swInfo = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((k) => k.includes('precache')) ?? keys[0]);
    return { state: reg.active?.state, cached: (await cache.keys()).map((req) => new URL(req.url).pathname) };
  });
  assert.equal(swInfo.state, 'activated');
  assert.ok(swInfo.cached.some((p) => p === '/GraWSlowa/index.html'));
  assert.ok(swInfo.cached.some((p) => p.endsWith('.js')));
  assert.ok(swInfo.cached.some((p) => p.endsWith('.css')));

  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  assert.equal(await page.title(), 'Gra w Słowa');
  assert.equal(await page.locator('#board .tile').count(), 6);
  assert.equal(await page.locator('#level-pill').textContent(), 'Poziom 1 z 30');
  await context.setOffline(false);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  step('strona główna (30 poziomów), manifest, ikony, service worker i pełny offline po przeładowaniu');

  /* ---------------------------- 2. Poziom 1: wygląd i układ ---------------------------- */
  console.log('\n[2] Poziom 1: układ, plansza, pola haseł');

  let state = await readState(page);
  assertLevelShape(state, initial);
  assert.equal(state.twoCols, false, 'na 390×844 pola haseł w jednej kolumnie');
  for (let i = 1; i < state.rows.length; i++) {
    const prev = state.rows[i - 1].rect;
    assert.ok(state.rows[i].rect.y >= prev.y + prev.h + 2, 'kolejne hasło pod poprzednim');
    assert.ok(Math.abs(rowCenterX(state.rows[i]) - rowCenterX(state.rows[0])) < 1.2, 'wiersze wyśrodkowane');
  }
  assert.equal(state.rows[0].blanks, 3);
  assert.equal(state.rows[3].blanks, 4);
  assert.equal(state.hintDisabled, false);
  assert.equal(state.resultHidden, true);
  assert.equal(state.appInert, false);
  assert.equal(state.progress, null);

  const layout = await page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const answers = document.getElementById('answers').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      hint: { top: hint.top, bottom: hint.bottom, left: hint.left, right: hint.right },
      answers: { top: answers.top, bottom: answers.bottom },
      tiles: tiles.map((r) => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height })),
    };
  });
  assert.ok(layout.scrollWidth <= layout.innerWidth, 'brak poziomego przewijania');
  assert.ok(layout.appScrollHeight <= layout.appClientHeight + 1, 'cała gra mieści się na jednym ekranie');
  assert.ok(layout.hint.bottom <= layout.innerHeight && layout.hint.left >= 0 && layout.hint.right <= layout.innerWidth);
  assert.ok(layout.answers.bottom <= layout.tiles[0].top);
  for (const tile of layout.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= layout.innerWidth);
    assert.ok(tile.top >= 0 && tile.bottom <= layout.hint.top);
    assert.ok(Math.abs(tile.w - tile.h) < 0.6);
  }
  const centers = await Promise.all([0, 1, 2].map((i) => tileCenter(page, i)));
  assert.ok(Math.abs(centers[0].y - centers[1].y) < 0.6 && Math.abs(centers[1].y - centers[2].y) < 0.6, '3 kolumny');
  assert.ok(Math.abs(centers[1].x - centers[0].x - (centers[2].x - centers[1].x)) < 0.8, 'równe kolumny');
  await page.screenshot({ path: path.join(outDir, '01-level1.png') });
  step('3 kolumny, 6 kafelków, liczniki, puste placeholdery (3 lub 4 kratki) jedno pod drugim, brak przewijania (390×844)');

  /* ---------------------------- 3. Sąsiedztwo, błędne słowo, pozycja toastu ---------------------------- */
  console.log('\n[3] Przeciąganie: tylko 4 kierunki, cofanie, neutralny komunikat, toast nad podpowiedzią');

  const p0 = await tileCenter(page, 0);
  const p4 = await tileCenter(page, 4);
  const p1 = await tileCenter(page, 1);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p4.x, p4.y, { steps: 5 });
  assert.deepEqual((await readState(page)).tiles.filter((t) => t.selected).map((t) => t.letter), ['S'], 'przekątna nie jest dopisywana');
  await page.mouse.move(p1.x, p1.y, { steps: 5 });
  assert.deepEqual((await readState(page)).tiles.filter((t) => t.selected).map((t) => t.letter), ['S', 'O'], 'sąsiad bokiem jest dopisywany');
  await page.mouse.up();
  await page.waitForTimeout(60);
  state = await readState(page);
  assert.equal(state.tiles.filter((t) => t.selected).length, 0, 'ścieżka wyczyszczona po puszczeniu');
  assert.deepEqual(state.tiles.map((t) => t.count), initial.counts, 'za krótkie słowo nie zmienia liczników');
  assert.ok(!state.toastClass.includes('toast--error'), 'za krótkie słowo nie jest błędem');
  step('przekątna ignorowana, sąsiad bokiem dopisywany, puszczenie <3 liter czyści ścieżkę bez błędu');

  // Cofanie ścieżki
  const selectedLetters = (s) => s.tiles.filter((t) => t.selected).map((t) => t.letter);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y, { steps: 4 });
  await page.mouse.move(p4.x, p4.y, { steps: 4 });
  assert.deepEqual(selectedLetters(await readState(page)), ['S', 'O', 'T']);
  await page.mouse.move(p0.x, p0.y, { steps: 4 });
  assert.deepEqual(selectedLetters(await readState(page)), ['S', 'O', 'T'], 'wejście na wcześniejszy kafelek nie skraca ścieżki');
  await page.mouse.move(p1.x, p1.y, { steps: 4 });
  assert.deepEqual(selectedLetters(await readState(page)), ['S', 'O'], 'powrót na poprzedni kafelek cofa ostatni kafelek');
  await page.mouse.up();
  await page.waitForTimeout(60);
  state = await readState(page);
  assert.equal(state.tiles.filter((t) => t.selected).length, 0);
  assert.equal(state.toast, '', 'puszczenie 2-literowej ścieżki bez komunikatu błędu');
  step('cofanie ścieżki: powrót na poprzedni kafelek cofa ostatni, muśnięcie wcześniejszego jest ignorowane');

  // Błędne słowo „sot” (0→1→4)
  await dragPath(page, [0, 1, 4]);
  const wrongState = await readState(page);
  assert.equal(wrongState.tiles.filter((t) => t.selected).length, 0);
  assert.deepEqual(wrongState.tiles.filter((t) => t.wrong).map((t) => t.letter), ['S', 'O', 'T']);
  assert.equal(wrongState.toast, 'Nie tego słowa szukaliśmy');
  assert.ok(wrongState.toastClass.includes('toast--error'));
  assert.equal(await page.locator('#board').evaluate((el) => el.classList.contains('board--shake')), false, 'brak trzęsienia całej planszy');
  const wrongAnimations = await page.evaluate(() =>
    [...document.querySelectorAll('#board .tile--wrong')].map((el) => {
      const style = getComputedStyle(el);
      return { name: style.animationName, duration: style.animationDuration };
    }),
  );
  assert.deepEqual(wrongAnimations, Array(3).fill({ name: 'tileWrong', duration: '0.36s' }));
  const keyframes = await page.evaluate(() => {
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (rule.type === CSSRule.KEYFRAMES_RULE && rule.name === 'tileWrong') {
          return [...rule.cssRules].map((frame) => frame.style.transform).filter(Boolean);
        }
      }
    }
    return [];
  });
  assert.ok(keyframes.length > 0 && keyframes.every((t) => !/translateX\(-?[3-9]/.test(t) && !/rotate\(-?[2-9]/.test(t)), 'amplituda bujnięcia ≤ 2px i ≤ 1°');
  assert.deepEqual(wrongState.tiles.map((t) => t.count), initial.counts, 'błędne słowo bez kary');
  assert.deepEqual(wrongState.groups, state.groups, 'pola haseł bez zmian');

  // Toast jest na poziomie przycisku podpowiedzi — nie zasłania kafelków.
  await page.waitForTimeout(200);
  const toastGeom = await page.evaluate(() => {
    const toast = document.getElementById('toast').getBoundingClientRect();
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    return {
      toast: { top: toast.top, bottom: toast.bottom, left: toast.left, right: toast.right },
      hint: { top: hint.top, bottom: hint.bottom },
      tileBottom: Math.max(...tiles.map((t) => t.bottom)),
      innerHeight: window.innerHeight,
    };
  });
  assert.ok(toastGeom.toast.bottom <= toastGeom.innerHeight, 'toast w widoku');
  assert.ok(Math.abs(toastGeom.toast.bottom - toastGeom.hint.bottom) < 16, 'toast na poziomie przycisku podpowiedzi');
  assert.ok(toastGeom.toast.top >= toastGeom.tileBottom + 4, 'toast nie zasłania kafelków');
  await page.screenshot({ path: path.join(outDir, '02-wrong-word.png') });
  await page.waitForTimeout(320);
  assert.equal((await readState(page)).tiles.filter((t) => t.wrong).length, 0, 'czerwony sygnał znika');
  await page.waitForTimeout(1250);
  assert.equal((await readState(page)).toastVisible, false, 'komunikat znika po chwili');
  step('błędne słowo: neutralny komunikat, delikatne bujnięcie (≤2px, ≤1°), toast przy przycisku podpowiedzi nie zasłania kafelków');

  /* ---------------------------- 4. Poziom 1: rozwiązywanie, podpowiedzi ---------------------------- */
  console.log('\n[4] Poziom 1: odgadywanie haseł, znikanie kafelków, podpowiedzi, brak toastów');

  const beforeStos = await readState(page);
  await swipe(page, wordOf(initial, 'stos').path);
  const afterStos = await readState(page);
  assert.deepEqual(afterStos.tiles.map((t) => t.count), [2, 4, 4, 1, 2, 0]);
  assert.equal(afterStos.tiles[5].gone, true);
  assert.equal(afterStos.tiles[5].hidden, 'true');
  for (let i = 0; i < 5; i++) {
    assert.equal(afterStos.tiles[i].gone, false);
    assert.deepEqual(afterStos.tiles[i].layout, beforeStos.tiles[i].layout, `kafelek ${i} nie zmienia pozycji`);
  }
  assert.deepEqual(afterStos.tiles.map((t) => t.layout), beforeStos.tiles.map((t) => t.layout), 'cała siatka kafelków bez zmian');
  assert.deepEqual(afterStos.groups.map((g) => g.rows.map((r) => r.kind)), [
    ['empty', 'empty', 'empty'],
    ['solved', 'empty'],
  ]);
  assert.equal(afterStos.groups[1].rows[0].text, 'STOS');
  assert.deepEqual(afterStos.groups[1].rows[0].cells, ['S', 'T', 'O', 'S']);
  assert.equal(afterStos.toastVisible, false, 'brak toastu „Odgadnięte: …” po odgadnięciu hasła');
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(outDir, '03-after-stos.png') });
  step('„stos” pierwsze: liczniki −1, kafelek z 0 znika, pozostałe kafelki i pola bez zmiany pozycji, bez toastu');

  await swipe(page, wordOf(initial, 'kot').path);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [2, 3, 3, 1, 1, 0]);
  assertSolvedRows(state, 3, ['KOT']);

  // Powtórne ułożenie odgadniętego hasła
  await dragPath(page, wordOf(initial, 'kot').path);
  const dupState = await readState(page);
  assert.equal(dupState.toast, 'To hasło już odgadłeś');
  assert.ok(dupState.toastClass.includes('toast--info'));
  assert.equal(dupState.tiles.filter((t) => t.wrong).length, 0);
  assert.equal(dupState.tiles.filter((t) => t.selected).length, 0);
  assert.deepEqual(dupState.tiles.map((t) => t.count), [2, 3, 3, 1, 1, 0]);
  step('powtórne ułożenie odgadniętego hasła: komunikat informacyjny, bez błędu i bez kary');

  await swipe(page, wordOf(initial, 'sok').path);
  await swipe(page, wordOf(initial, 'tok').path);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [1, 1, 1, 1, 0, 0]);
  assert.equal(state.tiles[4].gone, true);
  assertSolvedRows(state, 3, ['KOT', 'SOK', 'TOK']);
  assert.equal(state.resultHidden, true);

  // Podpowiedzi dla „kosz”: K, O, S, a 4. kliknięcie automatycznie zalicza całe hasło.
  await page.click('#btn-hint');
  state = await readState(page);
  let group4 = state.groups[1].rows;
  assert.equal(group4[1].kind, 'partial');
  assert.deepEqual(group4[1].cells, ['K', null, null, null]);
  assert.equal(group4[1].blanks, 3);
  assert.equal(group4[1].text, 'K');
  assert.equal(group4[1].label, 'Hasło częściowo odsłonięte: K · · ·');
  assert.deepEqual(state.tiles.filter((t) => !t.gone).map((t) => t.count), [1, 1, 1, 1]);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, '04-hint-partial.png') });
  await page.click('#btn-hint');
  assert.deepEqual((await readState(page)).groups[1].rows[1].cells, ['K', 'O', null, null]);
  await page.click('#btn-hint');
  state = await readState(page);
  assert.deepEqual(state.groups[1].rows[1].cells, ['K', 'O', 'S', null]);
  assert.deepEqual(state.tiles.map((t) => t.count), [1, 1, 1, 1, 0, 0], 'niepełna podpowiedź nie zmienia liczników');
  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[1].rows[1].kind, 'solved');
  assert.equal(state.groups[1].rows[1].text, 'KOSZ');
  assert.deepEqual(state.tiles.map((t) => t.count), [0, 0, 0, 0, 0, 0]);
  assert.ok(state.tiles.every((t) => t.gone));
  assert.ok(!state.toast.includes('Odgadnięte'), 'automatyczne zaliczenie przez podpowiedź też bez toastu „Odgadnięte…”');
  assert.equal(state.hintDisabled, true);
  step('podpowiedź odsłania K, O, S, a 4. kliknięcie automatycznie zalicza KOSZ (liczniki → 0, kafelki znikają)');

  state = await verifyResult(page, initial, { settle: 380 });
  assert.equal(state.appInert, true);
  assert.equal(await page.locator('#btn-result-primary').textContent(), 'Dalej');
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 5', 'Podpowiedzi: 4']);
  await page.screenshot({ path: path.join(outDir, '05-result-level1.png') });
  step('ekran gratulacji po poziomie 1 („Brawo!”, „Poziom 1 z 30”, statystyki, „Dalej”, zapis postępu)');

  /* ---------------------------- 5. Poziom 2: 6-literowy z polskimi znakami ---------------------------- */
  console.log('\n[5] Poziom 2 (6 kafelków, ó): „Dalej” i pełne przejście');

  await clickNext(page, 2);
  state = await readState(page);
  assertLevelShape(state, LEVEL(2));
  assert.equal(state.toastVisible, false, 'brak toastu po przejściu na kolejny poziom');
  assert.equal(state.resultHidden, true);
  assert.equal(state.appInert, false);
  await solveAndFinish(page, LEVEL(2));
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 6', 'Bez podpowiedzi!']);
  step('poziom 2: 6 haseł (m.in. „ogród”, „gród”, „ród”), polskie znaki, wynik „Brawo!”, zapis postępu');

  /* ---------------------------- 6. Poziom 3: trwałość po odświeżeniu, podpowiedź po odgadnięciu ---------------------------- */
  console.log('\n[6] Poziom 3 (9 kafelków, ć): powrót po odświeżeniu i przejście podpowiedzi');

  await clickNext(page, 3);
  const lvl3 = LEVEL(3);
  assertLevelShape(await readState(page), lvl3);
  await page.click('#btn-hint');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  state = await readState(page);
  assertLevelShape(state, lvl3);
  assert.deepEqual(parseProgress(state), { levelIndex: 2 });
  step('odświeżenie w trakcie poziomu 3 przywraca bieżący poziom z pełnymi licznikami');

  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[0].rows[0].kind, 'partial');
  assert.deepEqual(state.groups[0].rows[0].cells, ['D', null, null]);
  await swipe(page, wordOf(lvl3, 'dać').path);
  state = await readState(page);
  assertSolvedRows(state, 3, ['DAĆ']);
  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[0].rows[0].kind, 'solved');
  assert.equal(state.groups[0].rows[1].kind, 'partial');
  assert.deepEqual(state.groups[0].rows[1].cells, ['L', null, null]);
  await swipe(page, wordOf(lvl3, 'los').path);
  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[0].rows[2].kind, 'partial');
  assert.deepEqual(state.groups[0].rows[2].cells, ['L', null, null]);
  await solveAndFinish(page, lvl3, { words: ['lud', 'pić', 'opis', 'udać', 'opisać'].map((w) => wordOf(lvl3, w)) });
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 7', 'Podpowiedzi: 3']);
  step('podpowiedź: „D” dla dać, po ręcznym odgadnięciu przechodzi do „L” dla los, potem „L” dla lud; poziom 3 ukończony (7 haseł, 3 podpowiedzi)');

  /* ---------------------------- 7. Poziomy 4–10 (9-literowe) ---------------------------- */
  console.log('\n[7] Poziomy 4–10 (plansze 3×3)');

  await clickNext(page, 4);
  for (let id = 4; id <= 10; id++) {
    const lvl = LEVEL(id);
    const start = await readState(page);
    assertLevelShape(start, lvl);
    if (id === 4) assert.equal(start.twoCols, false, 'poziom 4 na 390×844 w jednej kolumnie');
    await solveAndFinish(page, lvl);
    await clickNext(page, id + 1);
  }
  state = await readState(page);
  assertLevelShape(state, LEVEL(11));
  step('poziomy 4–10 (7 plansz 9-literowych) ukończone w kolejności, z poprawnymi licznikami i zapisem postępu');

  /* ---------------------------- 8. Poziom 11: pierwsza plansza 4×3 z 12-literowym hasłem ---------------------------- */
  console.log('\n[8] Poziom 11: pierwsza plansza 4×3 i 12-literowe „pomarańczowy”');

  const lvl11 = LEVEL(11);
  state = await readState(page);
  assertLevelShape(state, lvl11);
  assert.equal(lvl11.columns, 4);
  assert.equal(lvl11.rows, 3);
  assert.equal(state.twoCols, false, 'na 390×844 poziom 11 mieści się w jednej kolumnie');
  const layout11 = await page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const board = document.getElementById('board');
    const boardRect = board.getBoundingClientRect();
    const tiles = [...board.querySelectorAll('.tile')].map((el) => el.getBoundingClientRect());
    const row12 = document.querySelector('#answers .answer-row[data-length="12"]').getBoundingClientRect();
    const row3 = document.querySelector('#answers .answer-row[data-length="3"]').getBoundingClientRect();
    const cells = [...document.querySelectorAll('#answers .answer-row .cell')].map((el) => el.getBoundingClientRect());
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      hintTop: hint.top,
      hintBottom: hint.bottom,
      board: { left: boardRect.left, right: boardRect.right, top: boardRect.top, bottom: boardRect.bottom, w: boardRect.width, h: boardRect.height },
      gridColumns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
      tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height })),
      row12W: row12.width,
      row3W: row3.width,
      cellSizes: [...new Set(cells.map((c) => Math.round(c.width * 10) / 10))],
    };
  });
  assert.ok(layout11.scrollWidth <= layout11.innerWidth);
  assert.ok(layout11.appScrollHeight <= layout11.appClientHeight + 1, 'poziom 11 mieści się na ekranie 390×844');
  assert.ok(layout11.hintBottom <= layout11.innerHeight);
  assert.equal(layout11.tiles.length, 12);
  assert.equal(layout11.gridColumns, 4, 'siatka CSS ma 4 kolumny');
  for (const tile of layout11.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= layout11.innerWidth);
    assert.ok(tile.top >= 0 && tile.bottom <= layout11.hintTop);
    assert.ok(Math.abs(tile.w - tile.h) < 0.6);
  }
  const tileCenters = await Promise.all([...Array(12).keys()].map((i) => tileCenter(page, i)));
  for (const rowStart of [0, 4, 8]) {
    const rowCenters = tileCenters.slice(rowStart, rowStart + 4);
    for (let c = 1; c < 4; c++) {
      assert.ok(Math.abs(rowCenters[c].y - rowCenters[0].y) < 0.6, '4 kafelki w jednym rzędzie');
      assert.ok(rowCenters[c].x > rowCenters[c - 1].x + 10, 'kafelki od lewej do prawej');
    }
    const spacing = rowCenters[1].x - rowCenters[0].x;
    assert.ok(Math.abs(rowCenters[3].x - rowCenters[0].x - spacing * 3) < 1.2, 'równe odstępy w 4 kolumnach');
  }
  assert.ok(tileCenters[4].y > tileCenters[0].y + 10 && tileCenters[8].y > tileCenters[4].y + 10, '3 rzędy kafelków');
  assert.ok(layout11.board.w > layout11.board.h, 'plansza 12 kafelków jest szersza niż wyższa (4×3)');
  assert.deepEqual(layout11.cellSizes, [...layout11.cellSizes], 'jednakowa wielkość kratek');
  assert.equal(layout11.cellSizes.length, 1, 'wszystkie kratki pól haseł mają ten sam rozmiar (także 12-literowe)');
  assert.ok(layout11.row12W <= layout11.innerWidth - 24, 'wiersz 12 kratek mieści się na szerokości');
  await page.screenshot({ path: path.join(outDir, '06-level11.png') });
  step('poziom 11: plansza 4 kolumny × 3 rzędy, 12 kratek 12-literowego hasła tej samej wielkości co pozostałe, wszystko mieści się na ekranie');

  // 7 krótkich haseł najpierw — każdy kafelek zachowuje 1 użycie dla „pomarańczowy”.
  for (const word of ['raz', 'mop', 'por', 'ramy', 'para', 'ropa', 'czar']) {
    await swipe(page, wordOf(lvl11, word).path);
    state = await readState(page);
    assert.equal(state.toastVisible, false, 'odgadywanie haseł nie pokazuje toastów');
  }
  assert.deepEqual(state.tiles.map((t) => t.count), new Array(12).fill(1), 'po 7 krótkich hasłach każdy kafelek ma dokładnie 1 użycie');
  assert.ok(state.tiles.every((t) => !t.gone), 'żaden kafelek nie zniknął przed 12-literowym hasłem');
  assert.equal(state.resultHidden, true);
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(outDir, '07-level11-before-long.png') });

  await dragPath(page, wordOf(lvl11, 'pomarańczowy').path);
  state = await readState(page);
  assert.ok(state.tiles.every((t) => t.gone && t.count === 0));
  assertSolvedRows(state, 12, ['POMARAŃCZOWY']);
  assert.equal(state.toastVisible, false, 'brak toastu po odgadnięciu 12-literowego hasła');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, '08-level11-complete-board.png') });
  await verifyResult(page, lvl11);
  step('poziom 11: 7 krótkich haseł zostawia po 1 użyciu każdego kafelka; „pomarańczowy” przechodzi przez wszystkie 12');

  /* ---------------------------- 9. Poziomy 12–30 ---------------------------- */
  console.log('\n[9] Poziomy 12–30 (przeplatanie, a od 20 same plansze 12-literowe)');

  await clickNext(page, 12);
  for (let id = 12; id <= 30; id++) {
    const lvl = LEVEL(id);
    const start = await readState(page);
    assertLevelShape(start, lvl);
    if (lvl.columns === 4) {
      const cols = await page.locator('#board').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 4, `L${id}: plansza 4 kolumn`);
      assert.equal(start.rows.reduce((sum, r) => sum + r.blanks, 0), lvl.counts.reduce((a, b) => a + b, 0), `L${id}: suma placeholderów = suma liter haseł`);
    } else {
      const cols = await page.locator('#board').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 3, `L${id}: plansza 3 kolumn`);
    }
    const resultState = await solveAndFinish(page, lvl, { settle: id === 30 ? 380 : 60 });
    if (id === 30) {
      assert.equal(resultState.toastVisible, false, 'brak toastu na ekranie końcowym');
      await page.screenshot({ path: path.join(outDir, '09-final-normal.png') });
    } else {
      await clickNext(page, id + 1);
    }
  }
  step('poziomy 12–30: 12,9,9,12,9,9,12,9,9, a od 20 wyłącznie 12-kafelkowe — wszystkie ukończone (30/30, 202 hasła)');

  /* ---------------------------- 10. Ekran końcowy, „Zagraj od nowa” ---------------------------- */
  console.log('\n[10] Ekran końcowy (tryb normalny), „Zagraj od nowa”');

  let finalState = await readState(page);
  assert.equal(finalState.resultHidden, false);
  assert.ok(await page.locator('#result-card').evaluate((el) => el.classList.contains('result-card--final')));
  assert.ok((await page.locator('#result-art svg').count()) === 1);
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['30 poziomów', '202 hasła', 'Bez podpowiedzi!']);
  assert.equal(await page.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
  assert.deepEqual(parseProgress(finalState), { levelIndex: 29 });
  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
  await page.waitForTimeout(140);
  finalState = await readState(page);
  assertLevelShape(finalState, LEVEL(1));
  assert.equal(finalState.progress, null, '„Zagraj od nowa” resetuje postęp do poziomu 1');
  step('ekran końcowy: „Mistrz słowa!”, 30 poziomów, 202 hasła, „Zagraj od nowa” wraca do poziomu 1 i czyści postęp');

  /* ---------------------------- 11. Ustawienia: dźwięk i wybór trudności ---------------------------- */
  console.log('\n[11] Ustawienia: dźwięk, tryb trudny (od razu poziom 20) i powrót do normalnego');

  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  await page.waitForTimeout(140);
  assert.equal(await page.locator('#app').evaluate((el) => el.inert), true);
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('#chapter-normal').getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('#chapter-hard').getAttribute('aria-checked'), 'false');
  assert.equal(await page.locator('#chapter-normal').getAttribute('role'), 'radio');
  assert.equal(await page.locator('#chapter-hard').getAttribute('role'), 'radio');
  assert.match(await page.locator('#chapter-hint').textContent(), /od poziomu 1, wszystkie 30 poziomów/);
  await page.screenshot({ path: path.join(outDir, '10-settings.png') });

  // Dźwięk: wyciszenie zapisuje się i przetrwa odświeżenie.
  await page.click('#toggle-sound');
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'false');
  assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)), { sound: false, difficulty: 'normal' });
  await page.click('#toggle-sound');
  assert.deepEqual(JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)), { sound: true, difficulty: 'normal' });
  await page.click('#btn-settings-close');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });

  // Zagraj poziom 1 szybko, aby być na poziomie 2 w trybie normalnym (punkt powrotu).
  await solveAndFinish(page, LEVEL(1));
  await clickNext(page, 2);
  assert.deepEqual(parseProgress(await readState(page)), { levelIndex: 1 });

  // Wybór „Trudny” przenosi od razu na poziom 20 (początek sekcji samych plansz 12-literowych).
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  await page.click('#chapter-hard');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 20 z 30');
  await page.waitForTimeout(160);
  state = await readState(page);
  assertLevelShape(state, LEVEL(20));
  assert.equal(LEVEL(20).columns, 4);
  assert.equal(state.tiles.length, 12);
  assert.equal(state.twoCols, false, 'na 390×844 poziom 20 w jednej kolumnie');
  assert.deepEqual(parseSettings(state), { sound: true, difficulty: 'hard' }, 'tryb trudny zapisany w ustawieniach');
  assert.deepEqual(parseProgress(state), { levelIndex: 19, normalResumeIndex: 1 }, 'skok na poziom 20 z zapamiętaniem poziomu 2');
  assert.equal(state.toast, '2: Trudny skrót — poziom 20 — same plansze 12-literowe');
  assert.ok(state.toastClass.includes('toast--show'));
  await page.screenshot({ path: path.join(outDir, '11-hard-mode-level20.png') });
  step('„Trudny” w ustawieniach przenosi od razu na poziom 20 (4×3), zapisuje tryb i poziom powrotu (2)');

  // Odświeżenie w trybie trudnym zostaje na poziomie 20.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  state = await readState(page);
  assertLevelShape(state, LEVEL(20));
  assert.equal(state.toastVisible, false, 'po odświeżeniu toast znika');
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  assert.equal(await page.locator('#chapter-hard').getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('#chapter-normal').getAttribute('aria-checked'), 'false');
  assert.match(await page.locator('#chapter-hint').textContent(), /2: Trudny skrót — od razu poziom 20, same plansze 12-literowe/);
  await page.click('#btn-settings-close');
  step('odświeżenie w trybie trudnym przywraca poziom 20, a w ustawieniach zaznaczony jest „Trudny”');

  // Ukończ poziom 20 w trybie trudnym (sen, ser, dno, ton, konto + korespondent).
  state = await solveAndFinish(page, LEVEL(20), { hard: true, expectedProgress: { levelIndex: 20, normalResumeIndex: 1 } });
  assert.equal(await page.locator('#result-kicker').textContent(), 'Poziom 20 z 30');
  await clickNext(page, 21);
  state = await readState(page);
  assertLevelShape(state, LEVEL(21));
  assert.deepEqual(parseProgress(state), { levelIndex: 20, normalResumeIndex: 1 });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  state = await readState(page);
  assertLevelShape(state, LEVEL(21));
  step('poziom 20 w trybie trudnym ukończony; „Dalej” → poziom 21, który zostaje po odświeżeniu (normalResumeIndex nadal 1)');

  // Powrót do trybu normalnego wraca na poziom 2 (tam, gdzie gracz skończył tryb normalny).
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  await page.click('#chapter-normal');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 2 z 30');
  await page.waitForTimeout(140);
  state = await readState(page);
  assertLevelShape(state, LEVEL(2));
  assert.deepEqual(parseSettings(state), { sound: true, difficulty: 'normal' });
  assert.deepEqual(parseProgress(state), { levelIndex: 1 }, 'powrót do poziomu 2 w trybie normalnym, bez wskaźnika powrotu');
  assert.equal(state.toast, '1: Łatwy start — powrót do poziomu 2');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(140);
  assertLevelShape(await readState(page), LEVEL(2));
  step('„Normalny” wraca na poziom 2 (zapamiętany poziom powrotu), czyści normalResumeIndex i zostaje po odświeżeniu');

  // Reset postępu w trybie normalnym: potwierdzenie, anulowanie, reset.
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  await page.click('#btn-ask-reset');
  await page.waitForSelector('#reset-view:not([hidden])');
  assert.match(await page.locator('#reset-text').textContent(), /Wrócisz do poziomu 1 i utracisz aktualne postępy/);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-reset-cancel');
  await page.screenshot({ path: path.join(outDir, '12-reset-confirm.png') });
  await page.click('#btn-reset-cancel');
  await page.waitForSelector('#settings-view:not([hidden])');
  assert.deepEqual(parseProgress(await readState(page)), { levelIndex: 1 }, 'anulowanie nie resetuje');
  await page.click('#btn-ask-reset');
  await page.waitForSelector('#reset-view:not([hidden])');
  await page.click('#btn-reset-confirm');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
  await page.waitForTimeout(140);
  state = await readState(page);
  assertLevelShape(state, LEVEL(1));
  assert.equal(state.progress, null, 'reset usuwa zapis postępu');
  assert.equal(state.toast, 'Postęp zresetowany. Zaczynasz od poziomu 1.');
  assert.deepEqual(parseSettings(state), { sound: true, difficulty: 'normal' }, 'reset nie zmienia ustawień');
  step('reset postępu w trybie normalnym: potwierdzenie („poziom 1”), anulowanie nic nie zmienia, reset wraca do poziomu 1');

  await context.close();
  contexts = contexts.filter((c) => c !== context);

  /* ---------------------------- 12. Tryb trudny: finał, „Zagraj od nowa”, reset ---------------------------- */
  console.log('\n[12] Tryb trudny: ekran końcowy (20–30), „Zagraj od nowa”, reset');

  {
    // Start: ostatni poziom (30) w trybie trudnym, z zapamiętanym poziomem powrotu 5 (indeks 4).
    const hard = await newGamePage({ levelIndex: 29, difficulty: 'hard', normalResumeIndex: 4 });
    extraContexts.push(hard.context);
    const hp = hard.page;
    let hState = await readState(hp);
    assertLevelShape(hState, LEVEL(30));
    hState = await solveAndFinish(hp, LEVEL(30), {
      hard: true,
      settle: 380,
      expectedProgress: { levelIndex: 29, normalResumeIndex: 4 },
    });
    assert.equal(await hp.locator('#result-kicker').textContent(), 'Ekran końcowy — 2: Trudny skrót');
    assert.match(await hp.locator('#result-text').textContent(), /rozdziału „2: Trudny skrót” \(20–30\)/);
    assert.deepEqual(await hp.locator('#result-stats .stat-chip').allTextContents(), ['11 poziomów', '76 haseł', 'Bez podpowiedzi!']);
    assert.equal(await hp.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
    await hp.screenshot({ path: path.join(outDir, '13-final-hard.png') });

    // „Zagraj od nowa” w trybie trudnym: od poziomu 20, z zachowanym powrotem do poziomu 5.
    await hp.click('#btn-result-primary');
    await hp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 20 z 30');
    await hp.waitForTimeout(140);
    hState = await readState(hp);
    assertLevelShape(hState, LEVEL(20));
    assert.deepEqual(parseProgress(hState), { levelIndex: 19, normalResumeIndex: 4 });
    step('tryb trudny: finał pokazuje 11 poziomów i 76 haseł; „Zagraj od nowa” zaczyna ponownie od poziomu 20');

    // Reset postępu w trybie trudnym: wraca do poziomu 20 i czyści wskaźnik powrotu.
    await hp.click('#btn-settings');
    await hp.waitForSelector('#modal-settings:not([hidden])');
    await hp.click('#btn-ask-reset');
    await hp.waitForSelector('#reset-view:not([hidden])');
    assert.match(await hp.locator('#reset-text').textContent(), /Wrócisz do poziomu 20 \(początek rozdziału „2: Trudny skrót”\)/);
    await hp.click('#btn-reset-confirm');
    await hp.waitForSelector('#modal-settings', { state: 'hidden' });
    await hp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 20 z 30');
    await hp.waitForTimeout(140);
    hState = await readState(hp);
    assertLevelShape(hState, LEVEL(20));
    assert.deepEqual(parseProgress(hState), { levelIndex: 19 }, 'reset w trybie trudnym czyści normalResumeIndex');
    assert.equal(hState.toast, 'Postęp zresetowany. Zaczynasz od poziomu 20 (2: Trudny skrót).');
    assert.deepEqual(parseSettings(hState), { sound: true, difficulty: 'hard' });

    // Po resecie powrót do trybu normalnego nie ma zapamiętanego poziomu → zaczyna od poziomu 1.
    await hp.click('#btn-settings');
    await hp.waitForSelector('#modal-settings:not([hidden])');
    await hp.click('#chapter-normal');
    await hp.waitForSelector('#modal-settings', { state: 'hidden' });
    await hp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await hp.waitForTimeout(140);
    hState = await readState(hp);
    assertLevelShape(hState, LEVEL(1));
    assert.deepEqual(parseSettings(hState), { sound: true, difficulty: 'normal' });
    assert.deepEqual(parseProgress(hState), { levelIndex: 0 });
    assert.equal(hState.toast, '1: Łatwy start — powrót do poziomu 1');
    step('reset postępu w trybie trudnym wraca do poziomu 20 i czyści wskaźnik powrotu; „Normalny” startuje wtedy od poziomu 1');
    await hard.context.close();
    extraContexts.pop();
  }

  /* ---------------------------- 13. Wąskie ekrany, 12-literowy wiersz, 2 kolumny, dotyk ---------------------------- */
  console.log('\n[13] Wąskie ekrany, najdłuższy wiersz odpowiedzi, 2 kolumny, przeciąganie dotykiem');

  // 320×568, poziom 30 (7 pól, w tym 12-literowe „postępowanie”): jedna kolumna, wszystko na ekranie.
  const narrow = await newGamePage({ width: 320, height: 568, levelIndex: 29 });
  extraContexts.push(narrow.context);
  await narrow.page.waitForTimeout(160);
  let narrowState = await readState(narrow.page);
  assertLevelShape(narrowState, LEVEL(30));
  assert.equal(narrowState.twoCols, false, '320×568: poziom 30 mieści się w jednej kolumnie dzięki planszy 4×3');
  // 6 krótkich haseł = 3+4+4+4+4+4 = 23 litery; 24. kliknięcie odsłania pierwszą literę „postępowanie”.
  for (let i = 0; i < 24; i++) await narrow.page.click('#btn-hint');
  await narrow.page.waitForTimeout(420);
  narrowState = await readState(narrow.page);
  assert.equal(narrowState.twoCols, false, 'nawet z częściowo odsłoniętym 12-literowym hasłem jedna kolumna');
  const partial12 = narrowState.groups[2].rows[0];
  assert.equal(partial12.kind, 'partial');
  assert.equal(partial12.cells.length, 12);
  assert.equal(partial12.blanks, 11);
  assert.equal(partial12.cells.filter((c) => c !== null).length, 1);
  const narrowLayout = await narrow.page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const partial = document.querySelector('.answer-row--partial[data-length="12"]');
    const rect = partial.getBoundingClientRect();
    const cells = [...partial.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
    const shortCell = document.querySelector('.answer-row--solved .cell').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    const board = document.getElementById('board').getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      partial: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      cells: cells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
      shortCell: { w: shortCell.width, h: shortCell.height },
      tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
      hint: { top: hint.top, bottom: hint.bottom },
      board: { w: board.width, h: board.height },
    };
  });
  assert.ok(narrowLayout.partial.left >= 0 && narrowLayout.partial.right <= narrowLayout.innerWidth, 'wiersz 12 kratek mieści się w 320px');
  assert.ok(narrowLayout.cells.every((c) => c.left >= 0 && c.right <= narrowLayout.innerWidth));
  assert.ok(narrowLayout.scrollWidth <= narrowLayout.innerWidth, 'brak poziomego przewijania na 320px');
  assert.ok(narrowLayout.appScrollHeight <= narrowLayout.appClientHeight + 1, '320×568: cała gra mieści się na ekranie');
  assert.ok(narrowLayout.hint.bottom <= narrowLayout.innerHeight);
  for (const cell of narrowLayout.cells) {
    assert.ok(
      Math.abs(cell.w - narrowLayout.shortCell.w) < 0.6 && Math.abs(cell.h - narrowLayout.shortCell.h) < 0.6,
      'kratki 12-literowego hasła są tej samej wielkości co pozostałe',
    );
  }
  assert.ok(narrowLayout.board.w > narrowLayout.board.h, 'plansza 4×3 (szersza niż wyższa)');
  for (const tile of narrowLayout.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= narrowLayout.innerWidth);
    assert.ok(tile.top >= 0 && tile.bottom <= narrowLayout.hint.top, 'kafelek nad przyciskiem');
  }
  await narrow.page.screenshot({ path: path.join(outDir, '14-narrow-320-level30-12cells.png') });
  await narrow.context.close();
  extraContexts.pop();
  step('320×568: poziom 30 (4×3) z odsłoniętą pierwszą literą 12-literowego hasła mieści się na jednym ekranie; wszystkie kratki tej samej wielkości');

  // 320×480 (bardzo niski ekran): 7 pól w jednej kolumnie nie zostawiłoby miejsca na planszę → 2 równe kolumny.
  const short = await newGamePage({ width: 320, height: 480, levelIndex: 29 });
  extraContexts.push(short.context);
  await short.page.waitForTimeout(200);
  let shortState = await readState(short.page);
  assertLevelShape(shortState, LEVEL(30));
  assert.equal(shortState.twoCols, true, '320×480: poziom 30 przechodzi na 2 równe kolumny');
  const answersCenter = shortState.answersRect.x + shortState.answersRect.w / 2;
  const shortRows = shortState.rows.filter((r) => r.length < 7);
  const leftColumn = shortRows.filter((r) => rowCenterX(r) < answersCenter - 1);
  const rightColumn = shortRows.filter((r) => rowCenterX(r) > answersCenter + 1);
  assert.equal(leftColumn.length + rightColumn.length, shortRows.length, 'każdy krótki wiersz w jednej z 2 kolumn');
  assert.ok(leftColumn.length >= 2 && rightColumn.length >= 2, 'obie kolumny zajęte');
  for (const r of leftColumn) assert.ok(Math.abs(rowCenterX(r) - rowCenterX(leftColumn[0])) < 1.2, 'lewa kolumna wyrównana');
  for (const r of rightColumn) assert.ok(Math.abs(rowCenterX(r) - rowCenterX(rightColumn[0])) < 1.2, 'prawa kolumna wyrównana');
  assert.ok(Math.abs(rowCenterX(leftColumn[0]) - answersCenter + (rowCenterX(rightColumn[0]) - answersCenter)) < 1.5, 'kolumny symetryczne');
  const longRow = shortState.rows.find((r) => r.length === 12);
  assert.ok(Math.abs(rowCenterX(longRow) - answersCenter) < 1.2, '12-literowy wiersz wyśrodkowany pod kolumnami');
  for (let i = 0; i < 24; i++) await short.page.click('#btn-hint');
  await short.page.waitForTimeout(420);
  shortState = await readState(short.page);
  assert.equal(shortState.twoCols, true);
  const shortPartial12 = shortState.groups[2].rows[0];
  assert.equal(shortPartial12.kind, 'partial');
  assert.equal(shortPartial12.blanks, 11);
  const shortLayout = await short.page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const answers = document.getElementById('answers').getBoundingClientRect();
    const partial = document.querySelector('.answer-row--partial[data-length="12"]');
    const rect = partial.getBoundingClientRect();
    const partialCells = [...partial.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
    const shortCell = document.querySelector('.answer-row--solved .cell').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      answers: { left: answers.left, right: answers.right },
      partial: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      partialCells: partialCells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
      shortCell: { w: shortCell.width, h: shortCell.height },
      tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
      hint: { top: hint.top, bottom: hint.bottom },
    };
  });
  assert.ok(shortLayout.partial.left >= shortLayout.answers.left - 0.5 && shortLayout.partial.right <= shortLayout.answers.right + 0.5, '12 kratek mieści się w polu haseł');
  assert.ok(shortLayout.partialCells.every((c) => c.left >= 0 && c.right <= shortLayout.innerWidth));
  for (const cell of shortLayout.partialCells) {
    assert.ok(Math.abs(cell.w - shortLayout.shortCell.w) < 0.6 && Math.abs(cell.h - shortLayout.shortCell.h) < 0.6, 'jednakowa wielkość kratek');
  }
  assert.ok(shortLayout.scrollWidth <= shortLayout.innerWidth, 'brak poziomego przewijania');
  assert.ok(shortLayout.appScrollHeight <= shortLayout.appClientHeight + 1, '320×480: cała gra mieści się na ekranie');
  assert.ok(shortLayout.hint.bottom <= shortLayout.innerHeight);
  for (const tile of shortLayout.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= shortLayout.innerWidth);
    assert.ok(tile.top >= 0 && tile.bottom <= shortLayout.hint.top, 'kafelek nad przyciskiem');
  }
  await short.page.screenshot({ path: path.join(outDir, '15-short-320x480-two-cols.png') });
  await short.context.close();
  extraContexts.pop();
  step('320×480: 7 pól haseł przechodzi na 2 równe kolumny jak w tabelce; 12 kratek jednakowej wielkości mieści się na ekranie');

  // 360×640 — typowy Android, poziom 3 w jednej kolumnie.
  const android = await newGamePage({ width: 360, height: 640, levelIndex: 2 });
  extraContexts.push(android.context);
  await android.page.waitForTimeout(160);
  const androidState = await readState(android.page);
  assertLevelShape(androidState, LEVEL(3));
  assert.equal(androidState.twoCols, false, '360×640: poziom 3 mieści się w jednej kolumnie');
  const androidLayout = await android.page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      fits: app.scrollHeight <= app.clientHeight + 1,
      hintBottom: hint.bottom,
    };
  });
  assert.ok(androidLayout.scrollWidth <= androidLayout.innerWidth);
  assert.equal(androidLayout.fits, true, 'poziom 3 mieści się na 360×640');
  assert.ok(androidLayout.hintBottom <= androidLayout.innerHeight);
  await android.page.screenshot({ path: path.join(outDir, '16-android-360-level3.png') });
  await android.context.close();
  extraContexts.pop();
  step('360×640: poziom 3 mieści się na jednym ekranie');

  // Dotyk (CDP Input.dispatchTouchEvent): przeciągnięcie „stos” na poziomie 1.
  const touch = await newGamePage({ width: 390, height: 844, hasTouch: true });
  extraContexts.push(touch.context);
  const cdp = await touch.context.newCDPSession(touch.page);
  const touchPoint = (point) => [{ x: point.x, y: point.y, id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  const touchPath = wordOf(initial, 'stos').path;
  let previousPoint = await tileCenter(touch.page, touchPath[0]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoint(previousPoint) });
  for (const index of touchPath.slice(1)) {
    const point = await tileCenter(touch.page, index);
    for (let s = 1; s <= 4; s++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: touchPoint({
          x: previousPoint.x + ((point.x - previousPoint.x) * s) / 4,
          y: previousPoint.y + ((point.y - previousPoint.y) * s) / 4,
        }),
      });
    }
    previousPoint = point;
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.page.waitForTimeout(140);
  const touchState = await readState(touch.page);
  assertSolvedRows(touchState, 4, ['STOS']);
  assert.deepEqual(touchState.tiles.map((t) => t.count), [2, 4, 4, 1, 2, 0]);
  assert.equal(touchState.tiles[5].gone, true);
  assert.equal(touchState.toastVisible, false, 'brak toastu po odgadnięciu hasła');
  await touch.context.close();
  extraContexts.pop();
  step('dotyk (pointerType=touch): przeciągnięcie „stos” po 4 sąsiednich kafelkach zalicza hasło');

  // Toast na małym ekranie również nie zasłania kafelków (siedzi na przycisku podpowiedzi).
  {
    const small = await newGamePage({ width: 320, height: 480, levelIndex: 0 });
    extraContexts.push(small.context);
    await small.page.waitForTimeout(140);
    // „sot” = kafelki 0>1>4 (błędne słowo na poziomie 1)
    await swipe(small.page, [0, 1, 4]);
    const sState = await readState(small.page);
    const geom = await small.page.evaluate(() => {
      const toast = document.getElementById('toast').getBoundingClientRect();
      const hint = document.getElementById('btn-hint').getBoundingClientRect();
      const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
      return {
        toast: { top: toast.top, bottom: toast.bottom },
        hint: { top: hint.top, bottom: hint.bottom },
        tileBottom: Math.max(...tiles.map((t) => t.bottom)),
        innerHeight: window.innerHeight,
      };
    });
    assert.equal(sState.toast, 'Nie tego słowa szukaliśmy');
    assert.ok(Math.abs(geom.toast.bottom - geom.hint.bottom) < 16, '320×480: toast na poziomie przycisku podpowiedzi');
    assert.ok(geom.toast.top >= geom.tileBottom + 2, '320×480: toast nie zasłania kafelków');
    assert.ok(geom.toast.bottom <= geom.innerHeight);
    await small.context.close();
    extraContexts.pop();
    step('320×480: komunikat o błędnym słowie pojawia się przy przycisku podpowiedzi i nie zasłania liter');
  }

  /* ---------------------------- 14. Tryb bardzo trudny: ustawienia, start, zapis/wznowienie ---------------------------- */
  console.log('\n[14] Tryb bardzo trudny: wybór w ustawieniach, start od L1, zapis/wznowienie, zachowanie normalnego postępu');

  {
    const vh = await newGamePage({ levelIndex: 4 }); // normalny postęp: poziom 5 (indeks 4)
    extraContexts.push(vh.context);
    const vp = vh.page;
    let vs = await readState(vp);
    assertLevelShape(vs, LEVEL(5));

    await vp.click('#btn-settings');
    await vp.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await vp.locator('#chapter-very-hard').getAttribute('role'), 'radio');
    assert.equal(await vp.locator('#chapter-very-hard').getAttribute('aria-checked'), 'false');
    await vp.click('#chapter-very-hard');
    await vp.waitForSelector('#modal-settings', { state: 'hidden' });
    await vp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await vp.waitForTimeout(160);
    vs = await readState(vp);
    assertLevelShape(vs, VH_LEVEL(1));
    assert.equal(VH_LEVEL(1).columns, 3);
    assert.equal(VH_LEVEL(1).rows, 3);
    assert.equal(vs.tiles.length, 9);
    assert.deepEqual(parseSettings(vs), { sound: true, difficulty: 'very-hard' });
    assert.deepEqual(parseProgress(vs), { levelIndex: 4 }, 'normalny postęp zachowany po wejściu do bardzo trudnego');
    assert.equal(parseVeryHardProgress(vs), null, 'brak zapisu bardzo trudnego przed ukończeniem poziomu');
    assert.equal(vs.toast, '3: Twardy orzech — poziom 1 — plansze 9, 12 i 16 liter');
    assert.ok(vs.toastClass.includes('toast--show'));
    await vp.screenshot({ path: path.join(outDir, '17-very-hard-level1.png') });

    await vp.click('#btn-settings');
    await vp.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await vp.locator('#chapter-very-hard').getAttribute('aria-checked'), 'true');
    assert.equal(await vp.locator('#chapter-normal').getAttribute('aria-checked'), 'false');
    assert.equal(await vp.locator('#chapter-hard').getAttribute('aria-checked'), 'false');
    const vhHint = await vp.locator('#chapter-hint').textContent();
    assert.match(vhHint, /30 poziomów/);
    assert.match(vhHint, /9\/12\/16/);
    assert.match(vhHint, /słowa 5–16 liter/);
    await vp.screenshot({ path: path.join(outDir, '18-very-hard-settings.png') });
    await vp.click('#btn-settings-close');
    await vp.waitForSelector('#modal-settings', { state: 'hidden' });

    // Ukończenie L1 (3×3): własny zapis postępu, normalny postęp nietknięty.
    vs = await solveAndFinish(vp, VH_LEVEL(1), { veryHard: true });
    assert.deepEqual(parseProgress(vs), { levelIndex: 4 }, 'normalny postęp nadal zachowany po L1 bardzo trudnego');
    assert.deepEqual(parseVeryHardProgress(vs), { levelIndex: 1 });
    assert.deepEqual(await vp.locator('#result-stats .stat-chip').allTextContents(), [
      'Hasła: 5',
      'Bez podpowiedzi!',
    ]);

    await clickNext(vp, 2);
    vs = await readState(vp);
    assertLevelShape(vs, VH_LEVEL(2));
    assert.equal(VH_LEVEL(2).columns, 4);
    assert.equal(VH_LEVEL(2).rows, 3);
    assert.equal(vs.twoCols, false);

    await vp.reload({ waitUntil: 'load' });
    await vp.waitForSelector('#board .tile');
    await vp.waitForTimeout(140);
    vs = await readState(vp);
    assertLevelShape(vs, VH_LEVEL(2));
    assert.deepEqual(parseSettings(vs), { sound: true, difficulty: 'very-hard' });
    assert.deepEqual(parseProgress(vs), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(vs), { levelIndex: 1 });
    step('ustawienia: „Bardzo trudny” z opisem (30 poziomów, 9/12/16, słowa 5–16 liter), start od poziomu 1, osobny zapis i zachowany normalny postęp');

    // L2 (4×3) → L3 (4×4, 16 kafelków, najdłuższe hasło na planszy).
    vs = await solveAndFinish(vp, VH_LEVEL(2), { veryHard: true });
    assert.deepEqual(parseVeryHardProgress(vs), { levelIndex: 2 });
    assert.deepEqual(parseProgress(vs), { levelIndex: 4 });
    await clickNext(vp, 3);
    vs = await readState(vp);
    assertLevelShape(vs, VH_LEVEL(3));
    assert.equal(VH_LEVEL(3).columns, 4);
    assert.equal(VH_LEVEL(3).rows, 4);
    assert.equal(vs.tiles.length, 16);
    const vh3MaxLen = Math.max(...VH_LEVEL(3).solverWords.map((w) => w.word.length));
    assert.ok(vs.groups.some((group) => group.length === vh3MaxLen), `jest pole ${vh3MaxLen}-literowego hasła`);
    const rowMax = vs.rows.find((row) => row.length === vh3MaxLen);
    assert.ok(rowMax, `wiersz ${vh3MaxLen}-literowego hasła`);
    assert.equal(rowMax.cells.length, vh3MaxLen);
    assert.equal(rowMax.blanks, vh3MaxLen);
    const vhLayout = await vp.evaluate((maxLen) => {
      const app = document.getElementById('app');
      const hint = document.getElementById('btn-hint').getBoundingClientRect();
      const answers = document.getElementById('answers').getBoundingClientRect();
      const board = document.getElementById('board');
      const boardRect = board.getBoundingClientRect();
      const tiles = [...board.querySelectorAll('.tile')].map((el) => el.getBoundingClientRect());
      const row = document.querySelector(`#answers .answer-row[data-length="${maxLen}"]`);
      const rowRect = row.getBoundingClientRect();
      const cells = [...row.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        appScrollHeight: app.scrollHeight,
        appClientHeight: app.clientHeight,
        gridColumns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
        board: { left: boardRect.left, right: boardRect.right, top: boardRect.top, bottom: boardRect.bottom, w: boardRect.width, h: boardRect.height },
        tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height })),
        answers: { top: answers.top, bottom: answers.bottom },
        rowMax: { left: rowRect.left, right: rowRect.right, w: rowRect.width },
        cells: cells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
        hint: { top: hint.top, bottom: hint.bottom },
      };
    }, vh3MaxLen);
    assert.equal(vhLayout.gridColumns, 4, 'plansza 4×4 ma 4 kolumny');
    assert.equal(vhLayout.tiles.length, 16);
    assert.ok(vhLayout.scrollWidth <= vhLayout.innerWidth, 'brak poziomego przewijania na 390×844');
    assert.ok(vhLayout.appScrollHeight <= vhLayout.appClientHeight + 1, 'L3 4×4 mieści się na 390×844');
    assert.ok(vhLayout.hint.bottom <= vhLayout.innerHeight);
    assert.ok(Math.abs(vhLayout.board.w - vhLayout.board.h) < 1.5, 'plansza 4×4 jest kwadratowa');
    for (const tile of vhLayout.tiles) {
      assert.ok(tile.left >= 0 && tile.right <= vhLayout.innerWidth);
      assert.ok(tile.top >= 0 && tile.bottom <= vhLayout.hint.top);
      assert.ok(Math.abs(tile.w - tile.h) < 0.6);
    }
    // 4 wiersze po 4 kafelki
    const rowTops = [...new Set(vhLayout.tiles.map((t) => Math.round(t.top)))];
    assert.equal(rowTops.length, 4, '4 wiersze kafelków');
    assert.ok(vhLayout.rowMax.left >= 0 && vhLayout.rowMax.right <= vhLayout.innerWidth);
    assert.ok(vhLayout.cells.every((c) => c.left >= 0 && c.right <= vhLayout.innerWidth));
    await vp.screenshot({ path: path.join(outDir, '19-very-hard-4x4.png') });

    // Ukończenie L3: najdłuższe hasło układane na końcu.
    vs = await solveAndFinish(vp, VH_LEVEL(3), { veryHard: true });
    assert.ok(vs.rows.some((row) => row.length === vh3MaxLen && row.kind === 'solved'), `${vh3MaxLen}-literowe hasło odgadnięte`);
    assert.deepEqual(parseVeryHardProgress(vs), { levelIndex: 3 });
    assert.deepEqual(parseProgress(vs), { levelIndex: 4 });
    await vp.screenshot({ path: path.join(outDir, '20-very-hard-level3-result.png') });
    step(`poziom 2 (4×3) i poziom 3 (4×4, 16 kafelków): 4 kolumny × 4 rzędy, 16 kratek mieści się w szerokości, najdłuższe ${vh3MaxLen}-literowe hasło ukończone`);
  }

  /* ---------------------------- 15. Wąskie ekrany (4×4, 320 px) ---------------------------- */
  console.log('\n[15] Tryb bardzo trudny: wąskie ekrany 320×568 i 320×480 z planszą 4×4 i polem najdłuższego hasła');

  const narrowMaxLen = Math.max(...VH_LEVEL(3).solverWords.map((w) => w.word.length));
  for (const [vhWidth, vhHeight, shot] of [
    [320, 568, '21-very-hard-narrow-320x568.png'],
    [320, 480, '22-very-hard-narrow-320x480.png'],
  ]) {
    const narrowVH = await newGamePage({
      width: vhWidth,
      height: vhHeight,
      difficulty: 'very-hard',
      veryHardLevelIndex: 2,
    });
    extraContexts.push(narrowVH.context);
    await narrowVH.page.waitForTimeout(180);
    const ns = await readState(narrowVH.page);
    assertLevelShape(ns, VH_LEVEL(3));
    assert.equal(ns.tiles.length, 16);
    const nLayout = await narrowVH.page.evaluate((maxLen) => {
      const app = document.getElementById('app');
      const hint = document.getElementById('btn-hint').getBoundingClientRect();
      const board = document.getElementById('board');
      const boardRect = board.getBoundingClientRect();
      const tiles = [...board.querySelectorAll('.tile')].map((el) => el.getBoundingClientRect());
      const row = document.querySelector(`#answers .answer-row[data-length="${maxLen}"]`);
      const rowRect = row.getBoundingClientRect();
      const cells = [...row.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        appScrollHeight: app.scrollHeight,
        appClientHeight: app.clientHeight,
        gridColumns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
        board: { left: boardRect.left, right: boardRect.right, top: boardRect.top, bottom: boardRect.bottom, w: boardRect.width, h: boardRect.height },
        tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height })),
        rowMax: { left: rowRect.left, right: rowRect.right, w: rowRect.width },
        cells: cells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
        hint: { top: hint.top, bottom: hint.bottom },
      };
    }, narrowMaxLen);
    assert.equal(nLayout.gridColumns, 4, `${vhWidth}×${vhHeight}: plansza 4 kolumny`);
    assert.equal(nLayout.tiles.length, 16);
    assert.ok(nLayout.scrollWidth <= nLayout.innerWidth, `${vhWidth}×${vhHeight}: brak poziomego przewijania`);
    assert.ok(nLayout.appScrollHeight <= nLayout.appClientHeight + 1, `${vhWidth}×${vhHeight}: cała gra mieści się na ekranie`);
    assert.ok(nLayout.hint.bottom <= nLayout.innerHeight, `${vhWidth}×${vhHeight}: przycisk podpowiedzi widoczny`);
    assert.ok(Math.abs(nLayout.board.w - nLayout.board.h) < 1.5, `${vhWidth}×${vhHeight}: plansza 4×4 kwadratowa`);
    assert.ok(nLayout.rowMax.left >= 0 && nLayout.rowMax.right <= nLayout.innerWidth, `${vhWidth}×${vhHeight}: wiersz najdłuższego hasła mieści się w szerokości`);
    assert.ok(nLayout.cells.every((c) => c.left >= 0 && c.right <= nLayout.innerWidth));
    for (const tile of nLayout.tiles) {
      assert.ok(tile.left >= 0 && tile.right <= nLayout.innerWidth);
      assert.ok(tile.top >= 0 && tile.bottom <= nLayout.hint.top, `${vhWidth}×${vhHeight}: kafelek nad przyciskiem`);
      assert.ok(Math.abs(tile.w - tile.h) < 0.6);
    }
    await narrowVH.page.screenshot({ path: path.join(outDir, shot) });
  }
  step(`320×568 i 320×480: plansza 4×4 z 16 kafelkami i pole ${narrowMaxLen}-literowego hasła mieszczą się bez poziomego przewijania i mieszczą grę na ekranie`);

  /* ---------------------------- 16. Tryb bardzo trudny: finał, „Zagraj od nowa”, reset, przełączanie ---------------------------- */
  console.log('\n[16] Tryb bardzo trudny: ekran końcowy, „Zagraj od nowa”, osobny reset, przełączanie trybów');

  {
    const vhFinal = await newGamePage({
      levelIndex: 3,
      difficulty: 'very-hard',
      veryHardLevelIndex: 29,
    });
    extraContexts.push(vhFinal.context);
    const fp = vhFinal.page;
    let fs = await readState(fp);
    assertLevelShape(fs, VH_LEVEL(30));
    fs = await solveAndFinish(fp, VH_LEVEL(30), { veryHard: true, settle: 380 });
    assert.deepEqual(parseProgress(fs), { levelIndex: 3 }, 'normalny postęp zachowany po finale bardzo trudnego');
    assert.deepEqual(parseVeryHardProgress(fs), { levelIndex: 29 });
    assert.equal(await fp.locator('#result-kicker').textContent(), 'Ekran końcowy — 3: Twardy orzech');
    assert.match(await fp.locator('#result-text').textContent(), /30 poziomów rozdziału „3: Twardy orzech”/);
    assert.deepEqual(await fp.locator('#result-stats .stat-chip').allTextContents(), [
      '30 poziomów',
      wordCountLabel(VERY_HARD_TOTAL_WORDS),
      'Bez podpowiedzi!',
    ]);
    assert.equal(await fp.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
    await fp.screenshot({ path: path.join(outDir, '23-very-hard-final.png') });

    await fp.click('#btn-result-primary');
    await fp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await fp.waitForTimeout(140);
    fs = await readState(fp);
    assertLevelShape(fs, VH_LEVEL(1));
    assert.deepEqual(parseProgress(fs), { levelIndex: 3 });
    assert.equal(fs.veryHardProgress, null, '„Zagraj od nowa” czyści tylko postęp bardzo trudny');
    assert.deepEqual(parseSettings(fs), { sound: true, difficulty: 'very-hard' });
    step(`ekran końcowy bardzo trudny: 30 poziomów i ${wordCountLabel(VERY_HARD_TOTAL_WORDS)}; „Zagraj od nowa” wraca do L1 i nie psuje postępu normalnego`);

    // Osobny reset w trybie bardzo trudnym.
    const vhReset = await newGamePage({
      levelIndex: 2,
      difficulty: 'very-hard',
      veryHardLevelIndex: 7,
    });
    extraContexts.push(vhReset.context);
    const rp = vhReset.page;
    let rs = await readState(rp);
    assertLevelShape(rs, VH_LEVEL(8));
    await rp.click('#btn-settings');
    await rp.waitForSelector('#modal-settings:not([hidden])');
    await rp.click('#btn-ask-reset');
    await rp.waitForSelector('#reset-view:not([hidden])');
    assert.match(
      await rp.locator('#reset-text').textContent(),
      /Wrócisz do poziomu 1 \(początek rozdziału „3: Twardy orzech”\)/,
    );
    await rp.screenshot({ path: path.join(outDir, '24-very-hard-reset-confirm.png') });
    await rp.click('#btn-reset-cancel');
    await rp.waitForSelector('#settings-view:not([hidden])');
    assert.deepEqual(parseVeryHardProgress(await readState(rp)), { levelIndex: 7 }, 'anulowanie resetu nic nie zmienia');
    await rp.click('#btn-ask-reset');
    await rp.waitForSelector('#reset-view:not([hidden])');
    await rp.click('#btn-reset-confirm');
    await rp.waitForSelector('#modal-settings', { state: 'hidden' });
    await rp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await rp.waitForTimeout(140);
    rs = await readState(rp);
    assertLevelShape(rs, VH_LEVEL(1));
    assert.deepEqual(parseProgress(rs), { levelIndex: 2 }, 'reset bardzo trudnego nie psuje postępu normalnego');
    assert.equal(rs.veryHardProgress, null, 'reset bardzo trudnego usuwa tylko jego własny zapis');
    assert.equal(rs.toast, 'Postęp zresetowany. Zaczynasz od poziomu 1 (3: Twardy orzech).');
    assert.deepEqual(parseSettings(rs), { sound: true, difficulty: 'very-hard' });

    // Powrót z bardzo trudnego do normalnego wraca na zapamiętany poziom normalny (indeks 2 → poziom 3).
    await rp.click('#btn-settings');
    await rp.waitForSelector('#modal-settings:not([hidden])');
    await rp.click('#chapter-normal');
    await rp.waitForSelector('#modal-settings', { state: 'hidden' });
    await rp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 3 z 30');
    await rp.waitForTimeout(140);
    rs = await readState(rp);
    assertLevelShape(rs, LEVEL(3));
    assert.deepEqual(parseSettings(rs), { sound: true, difficulty: 'normal' });
    assert.deepEqual(parseProgress(rs), { levelIndex: 2 });
    assert.equal(rs.toast, '1: Łatwy start — powrót do poziomu 3');
    step('reset bardzo trudnego: anulowanie nic nie zmienia, potwierdzenie wraca do L1, usuwa tylko własny zapis; powrót do normalnego wraca na poziom 3');

    // Przełączanie bardzo trudny ↔ trudny nie psuje postępów żadnego z trybów.
    const vhHard = await newGamePage({
      levelIndex: 19,
      normalResumeIndex: 1,
      difficulty: 'very-hard',
      veryHardLevelIndex: 5,
    });
    extraContexts.push(vhHard.context);
    const hp2 = vhHard.page;
    let hs = await readState(hp2);
    assertLevelShape(hs, VH_LEVEL(6));
    assert.deepEqual(parseProgress(hs), { levelIndex: 19, normalResumeIndex: 1 });
    assert.deepEqual(parseVeryHardProgress(hs), { levelIndex: 5 });
    await hp2.click('#btn-settings');
    await hp2.waitForSelector('#modal-settings:not([hidden])');
    await hp2.click('#chapter-hard');
    await hp2.waitForSelector('#modal-settings', { state: 'hidden' });
    await hp2.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 20 z 30');
    await hp2.waitForTimeout(140);
    hs = await readState(hp2);
    assertLevelShape(hs, LEVEL(20));
    assert.deepEqual(parseSettings(hs), { sound: true, difficulty: 'hard' });
    assert.deepEqual(parseProgress(hs), { levelIndex: 19, normalResumeIndex: 1 }, 'postęp trudnego zachowany po powrocie z bardzo trudnego');
    assert.deepEqual(parseVeryHardProgress(hs), { levelIndex: 5 }, 'postęp bardzo trudnego zachowany po przejściu do trudnego');
    assert.equal(hs.toast, '2: Trudny skrót — poziom 20 — same plansze 12-literowe');
    await hp2.click('#btn-settings');
    await hp2.waitForSelector('#modal-settings:not([hidden])');
    await hp2.click('#chapter-very-hard');
    await hp2.waitForSelector('#modal-settings', { state: 'hidden' });
    await hp2.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 6 z 30');
    await hp2.waitForTimeout(140);
    hs = await readState(hp2);
    assertLevelShape(hs, VH_LEVEL(6));
    assert.deepEqual(parseSettings(hs), { sound: true, difficulty: 'very-hard' });
    assert.deepEqual(parseProgress(hs), { levelIndex: 19, normalResumeIndex: 1 });
    assert.deepEqual(parseVeryHardProgress(hs), { levelIndex: 5 });
    assert.equal(hs.toast, '3: Twardy orzech — poziom 6 — plansze 9, 12 i 16 liter');
    step('przełączanie bardzo trudny → trudny → bardzo trudny zachowuje osobne postępy obu trybów i wraca na właściwe poziomy');
  }

  /* ---------------------------- 17. Rozdział 4: lista rozdziałów, nowe 30 poziomów, osobny zapis, finał, reset ---------------------------- */
  console.log('\n[17] Rozdział 4: lista rozdziałów w ustawieniach, nowe 30 poziomów, osobny zapis, finał, reset');

  {
    const r4 = await newGamePage({ levelIndex: 4 }); // normalny postęp: poziom 5 (indeks 4)
    extraContexts.push(r4.context);
    const p = r4.page;
    let s = await readState(p);
    assertLevelShape(s, LEVEL(5));

    await p.click('#btn-settings');
    await p.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await p.locator('#chapters-label').textContent(), 'Rozdziały');
    for (const id of ['chapter-normal', 'chapter-hard', 'chapter-very-hard', 'chapter-next', 'chapter-fifth']) {
      assert.equal(await p.locator(`#${id}`).getAttribute('role'), 'radio');
      assert.equal(await p.locator(`#${id} .chapter-item__kicker`).textContent(), 'Rozdział');
      assert.match(await p.locator(`#${id} .chapter-item__title`).textContent(), /^[1-5]: /);
    }
    assert.equal(await p.locator('#chapter-normal').getAttribute('aria-checked'), 'true');
    assert.equal(await p.locator('#chapter-next').getAttribute('aria-checked'), 'false');
    assert.equal(await p.locator('#chapter-fifth').getAttribute('aria-checked'), 'false');
    await p.screenshot({ path: path.join(outDir, '25-chapters-settings.png') });
    await p.click('#chapter-next');
    await p.waitForSelector('#modal-settings', { state: 'hidden' });
    await p.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await p.waitForTimeout(160);
    s = await readState(p);
    assertLevelShape(s, R4_LEVEL(1));
    assert.equal(R4_LEVEL(1).columns, 3);
    assert.equal(R4_LEVEL(1).rows, 3);
    assert.equal(s.tiles.length, 9);
    assert.deepEqual(parseSettings(s), { sound: true, difficulty: 'next' });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 }, 'normalny postęp zachowany po przejściu do rozdziału 4');
    assert.equal(parseNextChapterProgress(s), null, 'brak zapisu rozdziału 4 przed ukończeniem poziomu');
    assert.equal(parseVeryHardProgress(s), null, 'postęp rozdziału 3 nietknięty');
    assert.equal(s.toast, '4: Nowe horyzonty — poziom 1 — plansze 9, 12 i 16 liter');
    assert.ok(s.toastClass.includes('toast--show'));
    await p.screenshot({ path: path.join(outDir, '26-next-chapter-level1.png') });

    await p.click('#btn-settings');
    await p.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await p.locator('#chapter-next').getAttribute('aria-checked'), 'true');
    assert.equal(await p.locator('#chapter-normal').getAttribute('aria-checked'), 'false');
    assert.equal(await p.locator('#chapter-hard').getAttribute('aria-checked'), 'false');
    assert.equal(await p.locator('#chapter-very-hard').getAttribute('aria-checked'), 'false');
    const nextHint = await p.locator('#chapter-hint').textContent();
    assert.match(nextHint, /30 nowych poziomów/);
    assert.match(nextHint, /9\/12\/16/);
    assert.match(nextHint, /słowa 5–16 liter/);
    await p.screenshot({ path: path.join(outDir, '27-next-chapter-settings.png') });
    await p.click('#btn-settings-close');
    await p.waitForSelector('#modal-settings', { state: 'hidden' });

    s = await solveAndFinish(p, R4_LEVEL(1), { nextChapter: true });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.deepEqual(parseNextChapterProgress(s), { levelIndex: 1 });
    assert.deepEqual(parseVeryHardProgress(s), null);
    assert.deepEqual(await p.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 5', 'Bez podpowiedzi!']);

    await clickNext(p, 2);
    s = await readState(p);
    assertLevelShape(s, R4_LEVEL(2));
    assert.equal(R4_LEVEL(2).columns, 4);
    assert.equal(R4_LEVEL(2).rows, 3);
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('#board .tile');
    await p.waitForTimeout(140);
    s = await readState(p);
    assertLevelShape(s, R4_LEVEL(2));
    assert.deepEqual(parseSettings(s), { sound: true, difficulty: 'next' });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.deepEqual(parseNextChapterProgress(s), { levelIndex: 1 });
    step('ustawienia: lista rozdziałów, „4: Nowe horyzonty” startuje od L1 z osobnym zapisem i zachowuje normalny postęp');

    s = await solveAndFinish(p, R4_LEVEL(2), { nextChapter: true });
    assert.deepEqual(parseNextChapterProgress(s), { levelIndex: 2 });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    await clickNext(p, 3);
    s = await readState(p);
    assertLevelShape(s, R4_LEVEL(3));
    assert.equal(R4_LEVEL(3).columns, 4);
    assert.equal(R4_LEVEL(3).rows, 4);
    assert.equal(s.tiles.length, 16);
    const r4MaxLen = Math.max(...R4_LEVEL(3).solverWords.map((w) => w.word.length));
    assert.ok(s.groups.some((group) => group.length === r4MaxLen), `jest pole ${r4MaxLen}-literowego hasła`);
    const r4RowMax = s.rows.find((row) => row.length === r4MaxLen);
    assert.ok(r4RowMax, `wiersz ${r4MaxLen}-literowego hasła`);
    assert.equal(r4RowMax.cells.length, r4MaxLen);
    assert.equal(r4RowMax.blanks, r4MaxLen);
    s = await solveAndFinish(p, R4_LEVEL(3), { nextChapter: true });
    assert.deepEqual(parseNextChapterProgress(s), { levelIndex: 3 });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.ok(s.rows.some((row) => row.length === r4MaxLen && row.kind === 'solved'), `${r4MaxLen}-literowe hasło odgadnięte`);
    step(`rozdział 4: poziom 2 (4×3) i poziom 3 (4×4, 16 kafelków) ukończone (najdłuższe ${r4MaxLen}-literowe hasło)`);

    // Finał rozdziału 4 + „Zagraj od nowa”.
    const finalPage = await newGamePage({ levelIndex: 3, difficulty: 'next', nextChapterLevelIndex: 29 });
    extraContexts.push(finalPage.context);
    const fp4 = finalPage.page;
    let fs4 = await readState(fp4);
    assertLevelShape(fs4, R4_LEVEL(30));
    fs4 = await solveAndFinish(fp4, R4_LEVEL(30), { nextChapter: true, settle: 380 });
    assert.deepEqual(parseProgress(fs4), { levelIndex: 3 });
    assert.deepEqual(parseNextChapterProgress(fs4), { levelIndex: 29 });
    assert.equal(await fp4.locator('#result-kicker').textContent(), 'Ekran końcowy — 4: Nowe horyzonty');
    assert.match(await fp4.locator('#result-text').textContent(), /30 poziomów rozdziału „4: Nowe horyzonty”/);
    assert.deepEqual(await fp4.locator('#result-stats .stat-chip').allTextContents(), [
      '30 poziomów',
      wordCountLabel(NEXT_CHAPTER_TOTAL_WORDS),
      'Bez podpowiedzi!',
    ]);
    assert.equal(await fp4.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
    await fp4.screenshot({ path: path.join(outDir, '28-next-chapter-final.png') });
    await fp4.click('#btn-result-primary');
    await fp4.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await fp4.waitForTimeout(140);
    fs4 = await readState(fp4);
    assertLevelShape(fs4, R4_LEVEL(1));
    assert.deepEqual(parseProgress(fs4), { levelIndex: 3 });
    assert.equal(fs4.nextChapterProgress, null, '„Zagraj od nowa” czyści tylko postęp rozdziału 4');
    assert.deepEqual(parseSettings(fs4), { sound: true, difficulty: 'next' });
    step(`ekran końcowy rozdziału 4: 30 poziomów i ${wordCountLabel(NEXT_CHAPTER_TOTAL_WORDS)}; „Zagraj od nowa” wraca do L1 i nie psuje postępu normalnego`);

    // Reset rozdziału 4 i przełączanie rozdziałów: osobne postępy.
    const resetPage = await newGamePage({ levelIndex: 2, difficulty: 'next', nextChapterLevelIndex: 7 });
    extraContexts.push(resetPage.context);
    const rp4 = resetPage.page;
    let rs4 = await readState(rp4);
    assertLevelShape(rs4, R4_LEVEL(8));
    await rp4.click('#btn-settings');
    await rp4.waitForSelector('#modal-settings:not([hidden])');
    await rp4.click('#btn-ask-reset');
    await rp4.waitForSelector('#reset-view:not([hidden])');
    assert.match(
      await rp4.locator('#reset-text').textContent(),
      /Wrócisz do poziomu 1 \(początek rozdziału „4: Nowe horyzonty”\)/,
    );
    await rp4.click('#btn-reset-confirm');
    await rp4.waitForSelector('#modal-settings', { state: 'hidden' });
    await rp4.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await rp4.waitForTimeout(140);
    rs4 = await readState(rp4);
    assertLevelShape(rs4, R4_LEVEL(1));
    assert.deepEqual(parseProgress(rs4), { levelIndex: 2 }, 'reset rozdziału 4 nie psuje postępu normalnego');
    assert.equal(rs4.nextChapterProgress, null, 'reset rozdziału 4 usuwa tylko jego własny zapis');
    assert.equal(rs4.toast, 'Postęp zresetowany. Zaczynasz od poziomu 1 (4: Nowe horyzonty).');
    assert.deepEqual(parseSettings(rs4), { sound: true, difficulty: 'next' });
    step('reset rozdziału 4: osobny zapis, powrót do L1 nowego rozdziału, normalny postęp nietknięty');

    // Przełączanie rozdział 4 ↔ rozdział 3 i 2 nie psuje postępów któregokolwiek rozdziału.
    const switchPage = await newGamePage({
      levelIndex: 4,
      difficulty: 'next',
      veryHardLevelIndex: 5,
      nextChapterLevelIndex: 9,
    });
    extraContexts.push(switchPage.context);
    const sp = switchPage.page;
    let ss = await readState(sp);
    assertLevelShape(ss, R4_LEVEL(10));
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-very-hard');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 6 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, VH_LEVEL(6));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'very-hard' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.equal(ss.toast, '3: Twardy orzech — poziom 6 — plansze 9, 12 i 16 liter');
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-next');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 10 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, R4_LEVEL(10));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'next' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.equal(ss.toast, '4: Nowe horyzonty — poziom 10 — plansze 9, 12 i 16 liter');
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-hard');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 20 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, LEVEL(20));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'hard' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 19, normalResumeIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.equal(ss.toast, '2: Trudny skrót — poziom 20 — same plansze 12-literowe');
    step('przełączanie rozdział 4 → 3 → 4 → 2 zachowuje osobne postępy wszystkich rozdziałów i wraca na właściwe poziomy');
  }

  /* ---------------------------- 18. Rozdział 5: następne 30 poziomów, lista rozdziałów, osobny zapis, finał, reset ---------------------------- */
  console.log('\n[18] Rozdział 5: następne 30 poziomów, lista rozdziałów, osobny zapis, finał, reset');

  {
    const r5 = await newGamePage({ levelIndex: 4 }); // normalny postęp: poziom 5 (indeks 4)
    extraContexts.push(r5.context);
    const p = r5.page;
    let s = await readState(p);
    assertLevelShape(s, LEVEL(5));

    await p.click('#btn-settings');
    await p.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await p.locator('#chapter-fifth').getAttribute('role'), 'radio');
    assert.equal(await p.locator('#chapter-fifth .chapter-item__kicker').textContent(), 'Rozdział');
    assert.match(await p.locator('#chapter-fifth .chapter-item__title').textContent(), /^5: Mistrzowska próba$/);
    assert.equal(await p.locator('#chapter-fifth').getAttribute('aria-checked'), 'false');
    await p.click('#chapter-fifth');
    await p.waitForSelector('#modal-settings', { state: 'hidden' });
    await p.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await p.waitForTimeout(160);
    s = await readState(p);
    assertLevelShape(s, R5_LEVEL(1));
    assert.equal(R5_LEVEL(1).columns, 3);
    assert.equal(R5_LEVEL(1).rows, 3);
    assert.equal(s.tiles.length, 9);
    assert.deepEqual(parseSettings(s), { sound: true, difficulty: 'fifth' });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 }, 'normalny postęp zachowany po przejściu do rozdziału 5');
    assert.equal(parseFifthChapterProgress(s), null, 'brak zapisu rozdziału 5 przed ukończeniem poziomu');
    assert.equal(parseNextChapterProgress(s), null, 'postęp rozdziału 4 nietknięty');
    assert.equal(s.toast, '5: Mistrzowska próba — poziom 1 — plansze 9, 12 i 16 liter');
    assert.ok(s.toastClass.includes('toast--show'));
    await p.screenshot({ path: path.join(outDir, '29-fifth-chapter-level1.png') });

    await p.click('#btn-settings');
    await p.waitForSelector('#modal-settings:not([hidden])');
    assert.equal(await p.locator('#chapter-fifth').getAttribute('aria-checked'), 'true');
    assert.equal(await p.locator('#chapter-next').getAttribute('aria-checked'), 'false');
    assert.equal(await p.locator('#chapter-very-hard').getAttribute('aria-checked'), 'false');
    const fifthHint = await p.locator('#chapter-hint').textContent();
    assert.match(fifthHint, /30 nowych poziomów/);
    assert.match(fifthHint, /9\/12\/16/);
    assert.match(fifthHint, /słowa 5–16 liter/);
    await p.click('#btn-settings-close');
    await p.waitForSelector('#modal-settings', { state: 'hidden' });

    s = await solveAndFinish(p, R5_LEVEL(1), { fifthChapter: true });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.deepEqual(parseFifthChapterProgress(s), { levelIndex: 1 });
    assert.deepEqual(parseNextChapterProgress(s), null);
    assert.deepEqual(await p.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 5', 'Bez podpowiedzi!']);

    await clickNext(p, 2);
    s = await readState(p);
    assertLevelShape(s, R5_LEVEL(2));
    assert.equal(R5_LEVEL(2).columns, 4);
    assert.equal(R5_LEVEL(2).rows, 3);
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('#board .tile');
    await p.waitForTimeout(140);
    s = await readState(p);
    assertLevelShape(s, R5_LEVEL(2));
    assert.deepEqual(parseSettings(s), { sound: true, difficulty: 'fifth' });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.deepEqual(parseFifthChapterProgress(s), { levelIndex: 1 });
    step('ustawienia: lista 5 rozdziałów, „5: Mistrzowska próba” startuje od L1 z osobnym zapisem i zachowuje normalny postęp');

    s = await solveAndFinish(p, R5_LEVEL(2), { fifthChapter: true });
    assert.deepEqual(parseFifthChapterProgress(s), { levelIndex: 2 });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    await clickNext(p, 3);
    s = await readState(p);
    assertLevelShape(s, R5_LEVEL(3));
    assert.equal(R5_LEVEL(3).columns, 4);
    assert.equal(R5_LEVEL(3).rows, 4);
    assert.equal(s.tiles.length, 16);
    const r5MaxLen = Math.max(...R5_LEVEL(3).solverWords.map((w) => w.word.length));
    assert.ok(s.groups.some((group) => group.length === r5MaxLen), `jest pole ${r5MaxLen}-literowego hasła`);
    const r5RowMax = s.rows.find((row) => row.length === r5MaxLen);
    assert.ok(r5RowMax, `wiersz ${r5MaxLen}-literowego hasła`);
    assert.equal(r5RowMax.cells.length, r5MaxLen);
    assert.equal(r5RowMax.blanks, r5MaxLen);
    const r5Layout = await p.evaluate((maxLen) => {
      const app = document.getElementById('app');
      const board = document.getElementById('board');
      const row = document.querySelector(`#answers .answer-row[data-length="${maxLen}"]`);
      const rowRect = row.getBoundingClientRect();
      const cells = [...row.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        appScrollHeight: app.scrollHeight,
        appClientHeight: app.clientHeight,
        gridColumns: getComputedStyle(board).gridTemplateColumns.split(' ').length,
        rowMax: { left: rowRect.left, right: rowRect.right, w: rowRect.width },
        cells: cells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
      };
    }, r5MaxLen);
    assert.equal(r5Layout.gridColumns, 4, 'plansza 4×4 ma 4 kolumny');
    assert.ok(r5Layout.scrollWidth <= r5Layout.innerWidth, 'brak poziomego przewijania na 390×844');
    assert.ok(r5Layout.appScrollHeight <= r5Layout.appClientHeight + 1, 'L3 rozdziału 5 mieści się na 390×844');
    assert.ok(r5Layout.rowMax.left >= 0 && r5Layout.rowMax.right <= r5Layout.innerWidth);
    assert.ok(r5Layout.cells.every((c) => c.left >= 0 && c.right <= r5Layout.innerWidth));
    await p.screenshot({ path: path.join(outDir, '30-fifth-chapter-4x4.png') });
    s = await solveAndFinish(p, R5_LEVEL(3), { fifthChapter: true });
    assert.deepEqual(parseFifthChapterProgress(s), { levelIndex: 3 });
    assert.deepEqual(parseProgress(s), { levelIndex: 4 });
    assert.ok(s.rows.some((row) => row.length === r5MaxLen && row.kind === 'solved'), `${r5MaxLen}-literowe hasło odgadnięte`);
    step(`rozdział 5: poziom 2 (4×3) i poziom 3 (4×4, 16 kafelków, hasło ${r5MaxLen}-literowe) ukończone`);

    // Finał rozdziału 5 + „Zagraj od nowa”.
    const finalPage = await newGamePage({ levelIndex: 3, difficulty: 'fifth', fifthChapterLevelIndex: 29 });
    extraContexts.push(finalPage.context);
    const fp5 = finalPage.page;
    let fs5 = await readState(fp5);
    assertLevelShape(fs5, R5_LEVEL(30));
    fs5 = await solveAndFinish(fp5, R5_LEVEL(30), { fifthChapter: true, settle: 380 });
    assert.deepEqual(parseProgress(fs5), { levelIndex: 3 });
    assert.deepEqual(parseFifthChapterProgress(fs5), { levelIndex: 29 });
    assert.equal(await fp5.locator('#result-kicker').textContent(), 'Ekran końcowy — 5: Mistrzowska próba');
    assert.match(await fp5.locator('#result-text').textContent(), /30 poziomów rozdziału „5: Mistrzowska próba”/);
    assert.deepEqual(await fp5.locator('#result-stats .stat-chip').allTextContents(), [
      '30 poziomów',
      wordCountLabel(FIFTH_CHAPTER_TOTAL_WORDS),
      'Bez podpowiedzi!',
    ]);
    assert.equal(await fp5.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
    await fp5.screenshot({ path: path.join(outDir, '31-fifth-chapter-final.png') });
    await fp5.click('#btn-result-primary');
    await fp5.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await fp5.waitForTimeout(140);
    fs5 = await readState(fp5);
    assertLevelShape(fs5, R5_LEVEL(1));
    assert.deepEqual(parseProgress(fs5), { levelIndex: 3 });
    assert.equal(fs5.fifthChapterProgress, null, '„Zagraj od nowa” czyści tylko postęp rozdziału 5');
    assert.deepEqual(parseSettings(fs5), { sound: true, difficulty: 'fifth' });
    step(`ekran końcowy rozdziału 5: 30 poziomów i ${wordCountLabel(FIFTH_CHAPTER_TOTAL_WORDS)}; „Zagraj od nowa” wraca do L1 i nie psuje postępu normalnego`);

    // Reset rozdziału 5.
    const resetPage = await newGamePage({ levelIndex: 2, difficulty: 'fifth', fifthChapterLevelIndex: 7 });
    extraContexts.push(resetPage.context);
    const rp5 = resetPage.page;
    let rs5 = await readState(rp5);
    assertLevelShape(rs5, R5_LEVEL(8));
    await rp5.click('#btn-settings');
    await rp5.waitForSelector('#modal-settings:not([hidden])');
    await rp5.click('#btn-ask-reset');
    await rp5.waitForSelector('#reset-view:not([hidden])');
    assert.match(
      await rp5.locator('#reset-text').textContent(),
      /Wrócisz do poziomu 1 \(początek rozdziału „5: Mistrzowska próba”\)/,
    );
    await rp5.click('#btn-reset-confirm');
    await rp5.waitForSelector('#modal-settings', { state: 'hidden' });
    await rp5.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 30');
    await rp5.waitForTimeout(140);
    rs5 = await readState(rp5);
    assertLevelShape(rs5, R5_LEVEL(1));
    assert.deepEqual(parseProgress(rs5), { levelIndex: 2 }, 'reset rozdziału 5 nie psuje postępu normalnego');
    assert.equal(rs5.fifthChapterProgress, null, 'reset rozdziału 5 usuwa tylko jego własny zapis');
    assert.equal(rs5.toast, 'Postęp zresetowany. Zaczynasz od poziomu 1 (5: Mistrzowska próba).');
    assert.deepEqual(parseSettings(rs5), { sound: true, difficulty: 'fifth' });
    step('reset rozdziału 5: osobny zapis, powrót do L1 nowego rozdziału, normalny postęp nietknięty');

    // Przełączanie rozdział 5 ↔ 4 ↔ 3 nie psuje postępów któregokolwiek rozdziału.
    const switchPage = await newGamePage({
      levelIndex: 4,
      difficulty: 'fifth',
      veryHardLevelIndex: 5,
      nextChapterLevelIndex: 9,
      fifthChapterLevelIndex: 3,
    });
    extraContexts.push(switchPage.context);
    const sp = switchPage.page;
    let ss = await readState(sp);
    assertLevelShape(ss, R5_LEVEL(4));
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.deepEqual(parseFifthChapterProgress(ss), { levelIndex: 3 });
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-next');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 10 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, R4_LEVEL(10));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'next' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.deepEqual(parseFifthChapterProgress(ss), { levelIndex: 3 });
    assert.equal(ss.toast, '4: Nowe horyzonty — poziom 10 — plansze 9, 12 i 16 liter');
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-very-hard');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 6 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, VH_LEVEL(6));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'very-hard' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.deepEqual(parseFifthChapterProgress(ss), { levelIndex: 3 });
    assert.equal(ss.toast, '3: Twardy orzech — poziom 6 — plansze 9, 12 i 16 liter');
    await sp.click('#btn-settings');
    await sp.waitForSelector('#modal-settings:not([hidden])');
    await sp.click('#chapter-fifth');
    await sp.waitForSelector('#modal-settings', { state: 'hidden' });
    await sp.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 4 z 30');
    await sp.waitForTimeout(140);
    ss = await readState(sp);
    assertLevelShape(ss, R5_LEVEL(4));
    assert.deepEqual(parseSettings(ss), { sound: true, difficulty: 'fifth' });
    assert.deepEqual(parseProgress(ss), { levelIndex: 4 });
    assert.deepEqual(parseVeryHardProgress(ss), { levelIndex: 5 });
    assert.deepEqual(parseNextChapterProgress(ss), { levelIndex: 9 });
    assert.deepEqual(parseFifthChapterProgress(ss), { levelIndex: 3 });
    assert.equal(ss.toast, '5: Mistrzowska próba — poziom 4 — plansze 9, 12 i 16 liter');
    step('przełączanie rozdział 5 → 4 → 3 → 5 zachowuje osobne postępy wszystkich rozdziałów i wraca na właściwe poziomy');
  }

  // Brak błędów w konsoli przez cały scenariusz
  await closeAll(contexts);
  contexts = [];
  await closeAll(extraContexts);
  extraContexts.length = 0;
  assert.deepEqual(errors, [], `Błędy w konsoli/przeglądarce:\n${errors.join('\n')}`);
  step('brak błędów JavaScript w konsoli podczas całego scenariusza');

  console.log(`\nWszystkie ${passed} kroków testu E2E przeszło pomyślnie. Zrzuty ekranu: test-results/`);
} catch (error) {
  console.error('\n✗ TEST E2E NIE PRZESZEDŁ:');
  console.error(error);
  if (errors.length) console.error('Błędy z przeglądarki:\n' + errors.join('\n'));
  process.exitCode = 1;
} finally {
  await closeAll(contexts);
  await closeAll(extraContexts);
  if (browser) await browser.close().catch(() => undefined);
  server.kill();
}
