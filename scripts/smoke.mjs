// Test end-to-end w prawdziwej przeglądarce (Chrome + playwright-core).
// Uruchomienie: npm run build && npm run test:e2e
// Wymaga zainstalowanego Google Chrome (lub zmiennej CHROME_PATH).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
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

/** Ścieżki haseł na planszach — odpowiednik danych z src/game/levels.ts. */
const PATHS = {
  1: { kot: [2, 1, 4], sok: [0, 1, 2], tok: [4, 1, 2], kosz: [2, 1, 0, 3], stos: [5, 4, 1, 0] },
  2: {
    dar: [2, 5, 4],
    gra: [3, 4, 5],
    'ród': [4, 1, 2],
    grad: [3, 4, 5, 2],
    'gród': [3, 4, 1, 2],
    'ogród': [0, 3, 4, 1, 2],
  },
  3: {
    'dać': [2, 5, 8],
    los: [0, 3, 4],
    lud: [0, 1, 2],
    'pić': [6, 7, 8],
    opis: [3, 6, 7, 4],
    'udać': [1, 2, 5, 8],
    'opisać': [3, 6, 7, 4, 5, 8],
  },
  4: {
    'żal': [2, 5, 8],
    'żar': [2, 5, 4],
    'sól': [6, 7, 8],
    'róg': [4, 1, 0],
    'góra': [0, 1, 4, 5],
    'róża': [4, 1, 2, 5],
    'żart': [2, 5, 4, 3],
    'straż': [6, 3, 4, 5, 2],
  },
  5: {
    raz: [4, 7, 8],
    mop: [6, 3, 0],
    por: [0, 3, 4],
    ramy: [4, 7, 6, 9],
    para: [0, 1, 4, 7],
    ropa: [4, 3, 0, 1],
    czar: [5, 8, 7, 4],
    'pomarańczowy': [0, 3, 6, 7, 4, 1, 2, 5, 8, 11, 10, 9],
  },
};

const EXPECTED = {
  1: { letters: ['S', 'O', 'K', 'Z', 'T', 'S'], counts: [3, 5, 4, 1, 3, 1], lengths: [3, 4], rows: [3, 2] },
  2: { letters: ['O', 'Ó', 'D', 'G', 'R', 'A'], counts: [1, 3, 5, 4, 6, 3], lengths: [3, 4, 5], rows: [3, 2, 1] },
  3: {
    letters: ['L', 'U', 'D', 'O', 'S', 'A', 'P', 'I', 'Ć'],
    counts: [2, 2, 3, 3, 3, 3, 3, 3, 4],
    lengths: [3, 4, 6],
    rows: [4, 2, 1],
  },
  4: {
    letters: ['G', 'Ó', 'Ż', 'T', 'R', 'A', 'S', 'Ó', 'L'],
    counts: [2, 3, 5, 2, 6, 6, 2, 1, 2],
    lengths: [3, 4, 5],
    rows: [4, 3, 1],
  },
  5: {
    letters: ['P', 'A', 'Ń', 'O', 'R', 'C', 'M', 'A', 'Z', 'Y', 'W', 'O'],
    counts: [5, 3, 1, 4, 7, 2, 3, 5, 3, 2, 1, 1],
    lengths: [3, 4, 12],
    rows: [3, 4, 1],
  },
};

const server = spawn(
  process.execPath,
  [
    path.join(root, 'node_modules/vite/bin/vite.js'),
    'preview',
    '--port',
    String(PORT),
    '--strictPort',
    '--host',
    '127.0.0.1',
  ],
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

async function newGamePage({ width = 390, height = 844, levelIndex = 0, hasTouch = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: 'pl-PL',
    hasTouch,
    isMobile: hasTouch,
  });
  if (levelIndex > 0) {
    await context.addInitScript(
      ([key, idx]) => {
        localStorage.setItem(key, JSON.stringify({ levelIndex: idx }));
      },
      [PROGRESS_KEY, levelIndex],
    );
  }
  const page = await context.newPage();
  attachErrorCollectors(page, `${width}x${height}`);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(120);
  return { context, page };
}

async function tileCenter(page, index) {
  const box = await page.locator(`#board .tile[data-index="${index}"]`).boundingBox();
  assert.ok(box, `Kafelek ${index} powinien być widoczny`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragPath(page, path, { steps = 4, release = true } = {}) {
  const first = await tileCenter(page, path[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const index of path.slice(1)) {
    const point = await tileCenter(page, index);
    await page.mouse.move(point.x, point.y, { steps });
  }
  if (release) await page.mouse.up();
}

async function swipe(page, path) {
  await dragPath(page, path);
  await page.waitForTimeout(60);
}

async function readState(page) {
  return page.evaluate(() => {
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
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
      wordIndex: r.dataset.wordIndex ?? null,
      rect: rectOf(r),
    }));
    // Grupy wyłącznie do asercji: kolejne wiersze o tej samej długości (w DOM są już posortowane rosnąco).
    const groups = [];
    for (const row of rows) {
      let group = groups[groups.length - 1];
      if (!group || group.length !== row.length) {
        group = { length: row.length, rows: [] };
        groups.push(group);
      }
      group.rows.push(row);
    }
    return {
      pill: document.getElementById('level-pill').textContent,
      tiles: [...document.querySelectorAll('#board .tile')].map((el) => ({
        letter: el.querySelector('.tile__letter').textContent,
        count: Number(el.querySelector('.tile__count').textContent),
        gone: el.classList.contains('tile--gone'),
        selected: el.classList.contains('tile--selected'),
        wrong: el.classList.contains('tile--wrong'),
        hidden: el.getAttribute('aria-hidden'),
        // rect uwzględnia transformacje (animacje), layout to stała pozycja w siatce
        rect: rectOf(el),
        layout: { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
      })),
      rows,
      groups,
      twoCols: answers.classList.contains('answers--two'),
      answersRect: rectOf(answers),
      toast: document.getElementById('toast').textContent,
      toastClass: document.getElementById('toast').className,
      resultHidden: document.getElementById('modal-result').hidden,
      settingsHidden: document.getElementById('modal-settings').hidden,
      appInert: document.getElementById('app').inert,
      hintDisabled: document.getElementById('btn-hint').disabled,
      progress: localStorage.getItem('gra-w-slowa:progress:v1'),
      settings: localStorage.getItem('gra-w-slowa:settings:v1'),
    };
  });
}

function assertLevelShape(state, level) {
  const expected = EXPECTED[level];
  assert.equal(state.pill, `Poziom ${level} z 5`);
  assert.deepEqual(state.tiles.map((t) => t.letter), expected.letters);
  assert.deepEqual(state.tiles.map((t) => t.count), expected.counts);
  assert.deepEqual(state.groups.map((g) => g.length), expected.lengths, 'grupy rosnąco wg długości');
  assert.deepEqual(state.groups.map((g) => g.rows.length), expected.rows);
  for (const group of state.groups) {
    group.rows.forEach((row, rowIndex) => {
      assert.equal(row.kind, 'empty');
      // Puste pole = wyłącznie placeholdery: dokładnie tyle kratek, ile liter (bez żadnego napisu).
      assert.equal(row.text, '', 'puste pole nie zawiera napisu');
      assert.equal(row.cells.length, group.length);
      assert.ok(row.cells.every((c) => c === null), 'wszystkie kratki puste');
      assert.equal(row.blanks, group.length, 'liczba placeholderów = długość hasła');
      assert.match(row.label, new RegExp(`^Ukryte hasło: ${group.length} `));
      assert.equal(row.groupStart, rowIndex === 0, 'pierwszy wiersz grupy ma znacznik grupy');
    });
  }
}

function assertSolvedRows(state, length, words) {
  const group = state.groups.find((g) => g.length === length);
  assert.ok(group, `Brak grupy o długości ${length}`);
  const solved = group.rows.filter((r) => r.kind === 'solved').map((r) => r.text);
  assert.deepEqual(solved, words);
}

async function waitForResult(page) {
  await page.waitForSelector('#modal-result:not([hidden])', { timeout: 5000 });
  await page.waitForTimeout(380);
}

async function closeAll(list) {
  for (const context of list) await context.close().catch(() => undefined);
}

/* -------------------------------------------------------------------------- */
/*  Scenariusz                                                                */
/* -------------------------------------------------------------------------- */

let contexts = [];

try {
  await waitForServer();
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });

  /* ---------------------------- 1. Start, PWA, offline ---------------------------- */
  const { context, page } = await newGamePage();
  contexts.push(context);

  console.log('\n[1] Start aplikacji, manifest, service worker, offline');

  assert.equal(await page.title(), 'Gra w Słowa');
  assert.equal(await page.locator('html').getAttribute('lang'), 'pl');
  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  assert.match(viewportMeta, /viewport-fit=cover/);

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const res = await fetch(link.href);
    return res.ok ? res.json() : null;
  });
  assert.ok(manifest, 'Manifest PWA powinien być dostępny');
  assert.equal(manifest.name, 'Gra w Słowa');
  assert.equal(manifest.short_name, 'Gra w Słowa');
  assert.equal(manifest.lang, 'pl');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/GraWSlowa/');
  assert.equal(manifest.scope, '/GraWSlowa/');
  assert.equal(manifest.orientation, 'portrait');
  assert.deepEqual(manifest.icons.map((i) => `${i.sizes}:${i.purpose}`), [
    '192x192:any',
    '512x512:any',
    '512x512:maskable',
  ]);

  for (const icon of manifest.icons) {
    const status = await page.evaluate(async (src) => {
      const res = await fetch(new URL(src, document.querySelector('link[rel="manifest"]').href));
      return { ok: res.ok, type: res.headers.get('content-type') };
    }, icon.src);
    assert.equal(status.ok, true, `Ikona ${icon.src} powinna istnieć`);
    assert.match(status.type, /image\/png/);
  }
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  assert.equal(appleIcon, '/GraWSlowa/icons/apple-touch-icon.png');
  const appleCapable = await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content');
  assert.equal(appleCapable, 'yes');

  // Service worker: rejestracja, precache i działanie offline.
  await page.evaluate(() => navigator.serviceWorker.ready);
  if ((await page.evaluate(() => navigator.serviceWorker.controller === null))) {
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#board .tile');
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 });
  const swInfo = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((k) => k.includes('precache')) ?? keys[0]);
    const cached = (await cache.keys()).map((req) => new URL(req.url).pathname);
    return { state: reg.active?.state, keys, cached };
  });
  assert.equal(swInfo.state, 'activated');
  assert.ok(swInfo.cached.some((p) => p === '/GraWSlowa/index.html'), 'index.html w precache');
  assert.ok(swInfo.cached.some((p) => p.endsWith('.js')), 'JS w precache');
  assert.ok(swInfo.cached.some((p) => p.endsWith('.css')), 'CSS w precache');
  assert.ok(swInfo.cached.some((p) => p === '/GraWSlowa/icons/icon-512.png'), 'ikona w precache');

  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  assert.equal(await page.title(), 'Gra w Słowa');
  assert.equal(await page.locator('#board .tile').count(), 6);
  assert.equal(await page.locator('#level-pill').textContent(), 'Poziom 1 z 5');
  await context.setOffline(false);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  step('strona główna, manifest, ikony, service worker i pełny offline (przeładowanie bez sieci)');

  /* ---------------------------- 2. Poziom 1: wygląd i układ ---------------------------- */
  console.log('\n[2] Poziom 1: układ, plansza, pola haseł');

  let state = await readState(page);
  assertLevelShape(state, 1);
  assert.equal(state.twoCols, false, 'na 390×844 pola haseł w jednej kolumnie');
  // Hasła jedno pod drugim, wyśrodkowane, z zachowaniem odstępów.
  const rowCenterX = (row) => row.rect.x + row.rect.w / 2;
  for (let i = 1; i < state.rows.length; i++) {
    const prev = state.rows[i - 1].rect;
    assert.ok(state.rows[i].rect.y >= prev.y + prev.h + 2, 'kolejne hasło pod poprzednim');
    assert.ok(Math.abs(rowCenterX(state.rows[i]) - rowCenterX(state.rows[0])) < 1.2, 'wiersze wyśrodkowane');
  }
  assert.equal(state.rows[0].blanks, 3);
  assert.equal(state.rows[3].blanks, 4);
  assert.equal(state.hintDisabled, false);
  assert.equal(state.resultHidden, true);
  assert.equal(state.settingsHidden, true);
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
      bodyScrollWidth: document.body.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      hint: { top: hint.top, bottom: hint.bottom, left: hint.left, right: hint.right },
      answers: { top: answers.top, bottom: answers.bottom },
      tiles: tiles.map((r) => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height })),
    };
  });
  assert.ok(layout.scrollWidth <= layout.innerWidth, 'brak poziomego przewijania');
  assert.ok(layout.bodyScrollWidth <= layout.innerWidth, 'brak poziomego przewijania body');
  assert.ok(layout.appScrollHeight <= layout.appClientHeight + 1, 'cała gra mieści się na jednym ekranie');
  assert.ok(layout.hint.bottom <= layout.innerHeight && layout.hint.top > 0, 'przycisk podpowiedzi widoczny');
  assert.ok(layout.hint.left >= 0 && layout.hint.right <= layout.innerWidth);
  assert.ok(layout.answers.bottom <= layout.tiles[0].top, 'pola haseł nad planszą');
  for (const tile of layout.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= layout.innerWidth, 'kafelek w poziomie');
    assert.ok(tile.top >= 0 && tile.bottom <= layout.hint.top, 'kafelek nad przyciskiem');
    assert.ok(Math.abs(tile.w - tile.h) < 0.6, 'kafelek kwadratowy');
  }
  // 3 kolumny: środki kafelków 0,1,2 w jednej linii i równe odstępy
  const centers = await Promise.all([0, 1, 2].map((i) => tileCenter(page, i)));
  assert.ok(Math.abs(centers[0].y - centers[1].y) < 0.6 && Math.abs(centers[1].y - centers[2].y) < 0.6, '3 kolumny');
  assert.ok(Math.abs(centers[1].x - centers[0].x - (centers[2].x - centers[1].x)) < 0.8, 'równe kolumny');
  await page.screenshot({ path: path.join(outDir, '01-level1.png') });
  step('3 kolumny, 6 kafelków, liczniki, puste placeholdery (3 lub 4 kratki) jedno pod drugim, brak przewijania (390×844)');

  /* ---------------------------- 3. Sąsiedztwo, błędne słowo ---------------------------- */
  console.log('\n[3] Przeciąganie: tylko 4 kierunki, błędne słowo');

  // 3a. Przekątna 0→4 jest ignorowana; sąsiad 0→1 działa; puszczenie <3 liter czyści ścieżkę.
  const p0 = await tileCenter(page, 0);
  const p4 = await tileCenter(page, 4);
  const p1 = await tileCenter(page, 1);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p4.x, p4.y, { steps: 5 });
  let mid = await readState(page);
  assert.deepEqual(mid.tiles.filter((t) => t.selected).map((t) => t.letter), ['S'], 'przekątna nie jest dopisywana');
  await page.mouse.move(p1.x, p1.y, { steps: 5 });
  mid = await readState(page);
  assert.deepEqual(mid.tiles.filter((t) => t.selected).map((t) => t.letter), ['S', 'O'], 'sąsiad bokiem jest dopisywany');
  await page.mouse.up();
  await page.waitForTimeout(60);
  state = await readState(page);
  assert.equal(state.tiles.filter((t) => t.selected).length, 0, 'ścieżka wyczyszczona po puszczeniu');
  assert.deepEqual(state.tiles.map((t) => t.count), EXPECTED[1].counts, 'za krótkie słowo nie zmienia liczników');
  assert.ok(!state.toastClass.includes('toast--error'), 'za krótkie słowo nie jest błędem');
  step('przekątna ignorowana, sąsiad bokiem dopisywany, puszczenie <3 liter czyści ścieżkę bez błędu');

  // 3a2. Cofanie ścieżki: powrót na poprzedni kafelek zdejmuje ostatni; wejście na wcześniejszy jest ignorowane.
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
  assert.equal(state.tiles.filter((t) => t.selected).length, 0, 'ścieżka wyczyszczona');
  assert.equal(state.toast, '', 'puszczenie 2-literowej ścieżki bez komunikatu błędu');
  assert.deepEqual(state.tiles.map((t) => t.count), EXPECTED[1].counts);
  step('cofanie ścieżki: powrót na poprzedni kafelek cofa ostatni, muśnięcie wcześniejszego jest ignorowane');

  // 3b. Błędne słowo „sot” (0→1→4): czerwony sygnał, wstrząs, toast, wyczyszczenie, bez kary.
  await dragPath(page, [0, 1, 4]);
  const wrongState = await readState(page);
  assert.equal(wrongState.tiles.filter((t) => t.selected).length, 0);
  assert.deepEqual(wrongState.tiles.filter((t) => t.wrong).map((t) => t.letter), ['S', 'O', 'T']);
  assert.equal(wrongState.toast, 'Nie ma takiego słowa');
  assert.ok(wrongState.toastClass.includes('toast--error'));
  assert.ok(await page.locator('#board').evaluate((el) => el.classList.contains('board--shake')), 'wstrząs planszy');
  assert.deepEqual(wrongState.tiles.map((t) => t.count), EXPECTED[1].counts, 'błędne słowo bez kary');
  assert.deepEqual(wrongState.groups, state.groups, 'pola haseł bez zmian');
  await page.screenshot({ path: path.join(outDir, '02-wrong-word.png') });
  await page.waitForTimeout(560);
  const afterWrong = await readState(page);
  assert.equal(afterWrong.tiles.filter((t) => t.wrong).length, 0, 'czerwony sygnał znika');
  assert.equal(await page.locator('#board').evaluate((el) => el.classList.contains('board--shake')), false);
  step('błędne słowo: czerwone kafelki, wstrząs, komunikat, wyczyszczenie ścieżki, liczniki bez zmian');

  /* ---------------------------- 4. Rozwiązywanie, znikające kafelki ---------------------------- */
  console.log('\n[4] Poziom 1: odgadywanie haseł, liczniki, znikające kafelki');

  // 4a. „stos” (5→4→1→0) pierwsze — kafelek 5 (S) osiąga 0 i znika, zachowując miejsce.
  const beforeStos = await readState(page);
  await swipe(page, PATHS[1]['stos']);
  const afterStos = await readState(page);
  assert.deepEqual(afterStos.tiles.map((t) => t.count), [2, 4, 4, 1, 2, 0]);
  assert.equal(afterStos.tiles[5].gone, true);
  assert.equal(afterStos.tiles[5].hidden, 'true');
  for (let i = 0; i < 5; i++) {
    assert.equal(afterStos.tiles[i].gone, false);
    assert.deepEqual(afterStos.tiles[i].layout, beforeStos.tiles[i].layout, `kafelek ${i} nie zmienia pozycji`);
  }
  assert.deepEqual(afterStos.tiles[5].layout, beforeStos.tiles[5].layout, 'zniknięty kafelek zachowuje miejsce w siatce');
  assert.deepEqual(afterStos.tiles.map((t) => t.layout), beforeStos.tiles.map((t) => t.layout), 'cała siatka kafelków bez zmian');
  assert.deepEqual(afterStos.groups.map((g) => g.rows.map((r) => r.kind)), [
    ['empty', 'empty', 'empty'],
    ['solved', 'empty'],
  ]);
  assert.equal(afterStos.groups[1].rows[0].text, 'STOS');
  assert.deepEqual(afterStos.groups[1].rows[0].cells, ['S', 'T', 'O', 'S']);
  assert.equal(afterStos.toast, 'Odgadnięte: STOS');
  assert.ok(afterStos.toastClass.includes('toast--success'));
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(outDir, '03-after-stos.png') });
  step('„stos” pierwsze: liczniki −1, kafelek z 0 znika, pozostałe kafelki i pola bez zmiany pozycji');

  // 4b. „kot” — po nim próba powtórnego ułożenia tego samego hasła (kafelki k, o, t nadal mają użycia).
  await swipe(page, PATHS[1]['kot']);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [2, 3, 3, 1, 1, 0]);
  assertSolvedRows(state, 3, ['KOT']);
  assert.equal(state.groups[0].rows[0].text, 'KOT');

  // 4c. Powtórne ułożenie odgadniętego hasła: informacja, bez czerwonego błędu i bez kary.
  await dragPath(page, PATHS[1]['kot']);
  const dupState = await readState(page);
  assert.equal(dupState.toast, 'To hasło już odgadłeś');
  assert.ok(dupState.toastClass.includes('toast--info'));
  assert.equal(dupState.tiles.filter((t) => t.wrong).length, 0);
  assert.equal(dupState.tiles.filter((t) => t.selected).length, 0);
  assert.deepEqual(dupState.tiles.map((t) => t.count), [2, 3, 3, 1, 1, 0]);
  assertSolvedRows(dupState, 3, ['KOT']);
  step('powtórne ułożenie odgadniętego hasła: komunikat informacyjny, bez błędu i bez kary');

  // 4d. Pozostałe krótkie hasła: sok, tok (w tej kolejności).
  await swipe(page, PATHS[1]['sok']);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [1, 2, 2, 1, 1, 0]);
  assertSolvedRows(state, 3, ['KOT', 'SOK']);

  await swipe(page, PATHS[1]['tok']);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [1, 1, 1, 1, 0, 0]);
  assert.equal(state.tiles[4].gone, true);
  assertSolvedRows(state, 3, ['KOT', 'SOK', 'TOK']);
  assert.deepEqual(state.groups[0].rows[2].cells, ['T', 'O', 'K']);
  assert.equal(state.resultHidden, true, 'poziom jeszcze nieukończony');
  step('kolejne hasła trafiają do pól w grupach wg długości; kafelki T i S znikają');

  /* ---------------------------- 5. Podpowiedzi i automatyczne zaliczenie ---------------------------- */
  console.log('\n[5] Poziom 1: podpowiedzi (nielimitowane) i automatyczne zaliczenie');

  await page.click('#btn-hint');
  state = await readState(page);
  let group4 = state.groups[1].rows;
  assert.equal(group4[1].kind, 'partial');
  assert.deepEqual(group4[1].cells, ['K', null, null, null]);
  assert.equal(group4[1].blanks, 3, 'pozostałe 3 kratki to placeholdery');
  assert.equal(group4[1].text, 'K', 'brak napisu z długością — tylko litera i puste kratki');
  assert.equal(group4[1].label, 'Hasło częściowo odsłonięte: K · · ·');
  assert.deepEqual(state.tiles.filter((t) => !t.gone).map((t) => t.count), [1, 1, 1, 1]);
  await page.screenshot({ path: path.join(outDir, '04-hint-partial.png') });

  await page.click('#btn-hint');
  state = await readState(page);
  assert.deepEqual(state.groups[1].rows[1].cells, ['K', 'O', null, null]);
  assert.equal(state.groups[1].rows[1].kind, 'partial');

  await page.click('#btn-hint');
  state = await readState(page);
  assert.deepEqual(state.groups[1].rows[1].cells, ['K', 'O', 'S', null]);
  assert.equal(state.groups[1].rows[1].kind, 'partial');
  assert.deepEqual(state.tiles.map((t) => t.count), [1, 1, 1, 1, 0, 0], 'niepełna podpowiedź nie zmienia liczników');
  assert.equal(state.resultHidden, true);

  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[1].rows[1].kind, 'solved');
  assert.equal(state.groups[1].rows[1].text, 'KOSZ');
  assert.deepEqual(state.groups[1].rows[1].cells, ['K', 'O', 'S', 'Z']);
  assert.deepEqual(state.tiles.map((t) => t.count), [0, 0, 0, 0, 0, 0]);
  assert.ok(state.tiles.every((t) => t.gone), 'wszystkie kafelki znikają po zaliczeniu ostatniego hasła');
  assert.equal(state.toast, 'Odgadnięte: KOSZ');
  assert.equal(state.hintDisabled, true, 'przycisk podpowiedzi nieaktywny po ukończeniu poziomu');
  assert.deepEqual(state.groups[0].rows.map((r) => r.text), ['KOT', 'SOK', 'TOK']);
  assert.deepEqual(state.groups[1].rows.map((r) => r.text), ['STOS', 'KOSZ']);
  step('podpowiedź odsłania K, O, S, a 4. kliknięcie automatycznie zalicza KOSZ (liczniki → 0, kafelki znikają)');

  await waitForResult(page);
  state = await readState(page);
  assert.equal(state.resultHidden, false);
  assert.equal(state.appInert, true);
  assert.equal(await page.locator('#result-title').textContent(), 'Brawo!');
  assert.equal(await page.locator('#result-kicker').textContent(), 'Poziom 1 z 5');
  assert.equal(await page.locator('#btn-result-primary').textContent(), 'Dalej');
  const stats1 = await page.locator('#result-stats .stat-chip').allTextContents();
  assert.deepEqual(stats1, ['Hasła: 5', 'Podpowiedzi: 4']);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 1 }), 'postęp zapisany od razu po ukończeniu poziomu');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-result-primary');
  await page.screenshot({ path: path.join(outDir, '05-result-level1.png') });
  step('ekran gratulacji po poziomie 1: „Brawo!”, statystyki, przycisk „Dalej”, zapis postępu');

  /* ---------------------------- 6. Poziom 2 ---------------------------- */
  console.log('\n[6] Poziom 2 (6 kafelków, polskie znaki ó): „Dalej” i pełne przejście');

  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 2 z 5');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 2);
  assert.equal(state.resultHidden, true);
  assert.equal(state.appInert, false);
  assert.equal(state.hintDisabled, false);

  // Najpierw „ogród” (0→3→4→1→2): kafelek 0 (O) ma tylko jedno użycie i znika.
  await swipe(page, PATHS[2]['ogród']);
  state = await readState(page);
  assert.deepEqual(state.tiles.map((t) => t.count), [0, 2, 4, 3, 5, 3]);
  assert.equal(state.tiles[0].gone, true);
  assertSolvedRows(state, 5, ['OGRÓD']);
  assert.equal(state.groups[2].rows[0].text, 'OGRÓD');

  for (const word of ['dar', 'gra', 'ród', 'grad', 'gród']) {
    await swipe(page, PATHS[2][word]);
    state = await readState(page);
    assert.equal(state.toast, `Odgadnięte: ${word.toLocaleUpperCase('pl-PL')}`);
  }
  assert.deepEqual(state.tiles.map((t) => t.count), [0, 0, 0, 0, 0, 0]);
  assert.ok(state.tiles.every((t) => t.gone));
  assertSolvedRows(state, 3, ['DAR', 'GRA', 'RÓD']);
  assertSolvedRows(state, 4, ['GRAD', 'GRÓD']);
  assertSolvedRows(state, 5, ['OGRÓD']);
  assert.equal(state.groups[0].rows[2].text, 'RÓD');
  assert.equal(state.groups[1].rows[1].text, 'GRÓD');

  await waitForResult(page);
  state = await readState(page);
  assert.equal(await page.locator('#result-title').textContent(), 'Brawo!');
  assert.equal(await page.locator('#result-kicker').textContent(), 'Poziom 2 z 5');
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 6', 'Bez podpowiedzi!']);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 2 }));
  await page.screenshot({ path: path.join(outDir, '06-result-level2.png') });
  step('poziom 2: „ogród” pierwsze, potem pozostałe; polskie znaki (Ó) w hasłach i licznikach; wynik „Brawo!”');

  /* ---------------------------- 7. Poziom 3: trwałość po odświeżeniu, podpowiedź po odgadnięciu ---------------------------- */
  console.log('\n[7] Poziom 3 (9 kafelków, ć): powrót po odświeżeniu i przejście podpowiedzi');

  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 3 z 5');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 3);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 2 }));

  // Odświeżenie strony w trakcie poziomu → powrót do bieżącego poziomu (od początku).
  await page.click('#btn-hint');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 3);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 2 }));
  step('odświeżenie w trakcie poziomu 3 przywraca bieżący poziom z pełnymi licznikami');

  // Podpowiedź dla „dać” („D”), potem ręczne odgadnięcie „dać”.
  await page.click('#btn-hint');
  state = await readState(page);
  assert.deepEqual(state.groups[0].rows[0].cells, ['D', null, null]);
  assert.equal(state.groups[0].rows[0].kind, 'partial');
  assert.equal(state.groups[0].rows[1].kind, 'empty');
  await swipe(page, PATHS[3]['dać']);
  state = await readState(page);
  assertSolvedRows(state, 3, ['DAĆ']);
  assert.equal(state.groups[0].rows[0].text, 'DAĆ');
  assert.deepEqual(state.tiles.map((t) => t.count), [2, 2, 2, 3, 3, 2, 3, 3, 3]);

  // Kolejna podpowiedź przechodzi do następnego hasła („los” → „L”), a nie kolejnej litery „dać”.
  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[0].rows[0].kind, 'solved');
  assert.equal(state.groups[0].rows[1].kind, 'partial');
  assert.deepEqual(state.groups[0].rows[1].cells, ['L', null, null]);
  assert.deepEqual(state.tiles.map((t) => t.count), [2, 2, 2, 3, 3, 2, 3, 3, 3]);
  await page.screenshot({ path: path.join(outDir, '07-level3-hint-next.png') });

  await swipe(page, PATHS[3]['los']);
  state = await readState(page);
  assertSolvedRows(state, 3, ['DAĆ', 'LOS']);
  await page.click('#btn-hint');
  state = await readState(page);
  assert.equal(state.groups[0].rows[2].kind, 'partial');
  assert.deepEqual(state.groups[0].rows[2].cells, ['L', null, null]);

  for (const word of ['lud', 'pić', 'opis', 'udać', 'opisać']) {
    await swipe(page, PATHS[3][word]);
    state = await readState(page);
    assert.equal(state.toast, `Odgadnięte: ${word.toLocaleUpperCase('pl-PL')}`);
  }
  assert.deepEqual(state.tiles.map((t) => t.count), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assertSolvedRows(state, 3, ['DAĆ', 'LOS', 'LUD', 'PIĆ']);
  assertSolvedRows(state, 4, ['OPIS', 'UDAĆ']);
  assertSolvedRows(state, 6, ['OPISAĆ']);
  step('podpowiedź: „D” dla dać, po ręcznym odgadnięciu przechodzi do „L” dla los, potem „L” dla lud');

  await waitForResult(page);
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 7', 'Podpowiedzi: 3']);
  assert.equal((await readState(page)).progress, JSON.stringify({ levelIndex: 3 }));
  step('poziom 3 ukończony: 7 haseł, 3 podpowiedzi, zapis postępu');

  /* ---------------------------- 8. Poziom 4 ---------------------------- */
  console.log('\n[8] Poziom 4 (9 kafelków, ó i ż)');

  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 4 z 5');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 4);

  for (const word of ['żal', 'żar', 'sól', 'róg']) {
    await swipe(page, PATHS[4][word]);
    state = await readState(page);
    assert.equal(state.toast, `Odgadnięte: ${word.toLocaleUpperCase('pl-PL')}`);
  }
  assertSolvedRows(state, 3, ['ŻAL', 'ŻAR', 'SÓL', 'RÓG']);
  for (const word of ['góra', 'róża', 'żart']) await swipe(page, PATHS[4][word]);
  state = await readState(page);
  assertSolvedRows(state, 4, ['GÓRA', 'RÓŻA', 'ŻART']);
  await swipe(page, PATHS[4]['straż']);
  state = await readState(page);
  assertSolvedRows(state, 4, ['GÓRA', 'RÓŻA', 'ŻART']);
  assertSolvedRows(state, 5, ['STRAŻ']);
  assert.equal(state.groups[2].rows[0].text, 'STRAŻ');
  assert.ok(state.tiles.every((t) => t.gone && t.count === 0));
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(outDir, '08-level4-complete-board.png') });

  await waitForResult(page);
  state = await readState(page);
  assert.equal(await page.locator('#result-kicker').textContent(), 'Poziom 4 z 5');
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 8', 'Bez podpowiedzi!']);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 4 }));
  step('poziom 4: 8 haseł z Ó i Ż, wszystkie kafelki zużyte, wynik zapisany');

  /* ---------------------------- 9. Poziom 5 i ekran końcowy ---------------------------- */
  console.log('\n[9] Poziom 5 (12 kafelków, ń i ó): 12-literowe hasło i ekran końcowy');

  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 5 z 5');
  await page.waitForTimeout(180);
  state = await readState(page);
  assertLevelShape(state, 5);
  assert.equal(state.twoCols, false, 'na 390×844 poziom 5 mieści się w jednej kolumnie');
  assert.equal(state.rows[0].blanks, 3);
  assert.equal(state.rows[3].blanks, 4);
  assert.equal(state.rows[7].blanks, 12, '12-literowe hasło ma 12 pustych placeholderów');
  const layout5 = await page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      hintTop: hint.top,
      hintBottom: hint.bottom,
      innerHeight: window.innerHeight,
      tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height })),
    };
  });
  assert.ok(layout5.scrollWidth <= layout5.innerWidth);
  assert.ok(layout5.appScrollHeight <= layout5.appClientHeight + 1, 'poziom 5 mieści się na ekranie 390×844');
  assert.ok(layout5.hintBottom <= layout5.innerHeight);
  for (const tile of layout5.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= layout5.innerWidth);
    assert.ok(tile.top >= 0 && tile.bottom <= layout5.hintTop);
    assert.ok(Math.abs(tile.w - tile.h) < 0.6);
  }
  assert.equal(layout5.tiles.length, 12, '4 rzędy po 3 kafelki');
  await page.screenshot({ path: path.join(outDir, '09-level5.png') });

  // Najpierw 7 krótkich haseł — po każdym kafelek użyty w 12-literowym haśle ma nadal ≥ 1 użycie.
  for (const word of ['raz', 'mop', 'por', 'ramy', 'para', 'ropa', 'czar']) {
    await swipe(page, PATHS[5][word]);
    state = await readState(page);
    assert.equal(state.toast, `Odgadnięte: ${word.toLocaleUpperCase('pl-PL')}`);
  }
  assert.deepEqual(state.tiles.map((t) => t.count), new Array(12).fill(1), 'po 7 krótkich hasłach każdy kafelek ma dokładnie 1 użycie');
  assert.ok(state.tiles.every((t) => !t.gone), 'żaden kafelek nie zniknął przed 12-literowym hasłem');
  assert.equal(state.resultHidden, true);
  await page.screenshot({ path: path.join(outDir, '10-level5-before-long.png') });

  await dragPath(page, PATHS[5]['pomarańczowy']);
  const beforeLongResult = await page.waitForTimeout(120).then(() => readState(page));
  assert.equal(beforeLongResult.toast, 'Odgadnięte: POMARAŃCZOWY');
  assert.ok(beforeLongResult.tiles.every((t) => t.gone && t.count === 0));
  assertSolvedRows(beforeLongResult, 12, ['POMARAŃCZOWY']);
  assert.equal(beforeLongResult.groups[2].rows[0].cells.length, 12);
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, '11-level5-complete-board.png') });
  step('poziom 5: 7 krótkich haseł zostawia po 1 użyciu każdego kafelka; 12-literowe „pomarańczowy” przechodzi przez wszystkie 12');

  await waitForResult(page);
  state = await readState(page);
  assert.equal(await page.locator('#result-title').textContent(), 'Mistrz słowa!');
  assert.equal(await page.locator('#result-kicker').textContent(), 'Ekran końcowy');
  assert.equal(await page.locator('#btn-result-primary').textContent(), 'Zagraj od nowa');
  const finalStats = await page.locator('#result-stats .stat-chip').allTextContents();
  assert.deepEqual(finalStats, ['5 poziomów', '34 hasła', 'Bez podpowiedzi w ostatnim poziomie!'.replace('Bez podpowiedzi w ostatnim poziomie!', 'Bez podpowiedzi!')]);
  assert.ok(await page.locator('#result-card').evaluate((el) => el.classList.contains('result-card--final')));
  assert.ok((await page.locator('#result-art svg').count()) === 1);
  assert.equal(state.progress, JSON.stringify({ levelIndex: 4 }), 'po ostatnim poziomie postęp czeka na „Zagraj od nowa”');
  await page.screenshot({ path: path.join(outDir, '12-final.png') });
  step('ekran końcowy: „Mistrz słowa!”, 5 poziomów, 34 hasła, przycisk „Zagraj od nowa”');

  /* ---------------------------- 10. „Zagraj od nowa”, ustawienia, reset ---------------------------- */
  console.log('\n[10] „Zagraj od nowa”, ustawienia (dźwięk) i reset postępu');

  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 5');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 1);
  assert.equal(state.progress, null, '„Zagraj od nowa” resetuje postęp do poziomu 1');
  assert.equal(state.settings, null);
  assert.equal(state.resultHidden, true);
  step('„Zagraj od nowa” wraca do poziomu 1 i czyści zapis postępu');

  // Szybko ukończ poziom 1 (bez podpowiedzi), aby przejść do poziomu 2 i przetestować reset.
  for (const word of ['kot', 'sok', 'tok', 'kosz', 'stos']) await swipe(page, PATHS[1][word]);
  await waitForResult(page);
  assert.deepEqual(await page.locator('#result-stats .stat-chip').allTextContents(), ['Hasła: 5', 'Bez podpowiedzi!']);
  await page.click('#btn-result-primary');
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 2 z 5');
  await page.waitForTimeout(150);
  assert.equal((await readState(page)).progress, JSON.stringify({ levelIndex: 1 }));

  // Ustawienia
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  await page.waitForTimeout(120);
  assert.equal(await page.locator('#app').evaluate((el) => el.inert), true);
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('#toggle-sound').getAttribute('role'), 'switch');
  await page.screenshot({ path: path.join(outDir, '13-settings.png') });

  await page.click('#toggle-sound');
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'false');
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY), JSON.stringify({ sound: false }));

  // Wyciszenie przetrwa odświeżenie i nadal obowiązuje po resecie postępu.
  await page.click('#btn-settings-close');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#board .tile');
  await page.waitForTimeout(120);
  assert.equal(await page.locator('#level-pill').textContent(), 'Poziom 2 z 5');
  await page.click('#btn-settings');
  await page.waitForSelector('#modal-settings:not([hidden])');
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'false', 'wyciszenie zapisane w localStorage');
  await page.click('#toggle-sound');
  assert.equal(await page.locator('#toggle-sound').getAttribute('aria-checked'), 'true');
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY), JSON.stringify({ sound: true }));

  // Reset postępu: potwierdzenie
  await page.click('#btn-ask-reset');
  await page.waitForSelector('#reset-view:not([hidden])');
  assert.equal(await page.locator('#settings-view').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'btn-reset-cancel');
  await page.screenshot({ path: path.join(outDir, '14-reset-confirm.png') });
  await page.click('#btn-reset-cancel');
  await page.waitForSelector('#settings-view:not([hidden])');
  assert.equal(await page.locator('#reset-view').isHidden(), true);
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), PROGRESS_KEY), JSON.stringify({ levelIndex: 1 }), 'anulowanie nie resetuje');

  await page.click('#btn-ask-reset');
  await page.waitForSelector('#reset-view:not([hidden])');
  await page.click('#btn-reset-confirm');
  await page.waitForSelector('#modal-settings', { state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('level-pill').textContent === 'Poziom 1 z 5');
  await page.waitForTimeout(150);
  state = await readState(page);
  assertLevelShape(state, 1);
  assert.equal(state.progress, null, 'reset usuwa zapis postępu');
  assert.equal(await page.locator('#toast').textContent(), 'Postęp zresetowany. Zaczynasz od poziomu 1.');
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY), JSON.stringify({ sound: true }), 'reset nie zmienia ustawień dźwięku');
  assert.equal(state.appInert, false);
  step('ustawienia: przełącznik dźwięku zapisuje się; reset postępu z potwierdzeniem wraca do poziomu 1 (anulowanie nic nie zmienia)');

  await context.close();
  contexts = contexts.filter((c) => c !== context);

  /* ---------------------------- 11. Wąskie ekrany, 12-literowy wiersz, dotyk ---------------------------- */
  console.log('\n[11] Wąskie ekrany, najdłuższy wiersz odpowiedzi, przeciąganie dotykiem');

  // 320×568 z poziomem 5: 26 kliknięć podpowiedzi odsłania 7 krótkich haseł (25 liter)
  // i pierwszą literę „pomarańczowy” — sprawdzamy najszerszy możliwy wiersz (12 kratek).
  const narrow = await newGamePage({ width: 320, height: 568, levelIndex: 4 });
  contexts.push(narrow.context);
  await narrow.page.waitForTimeout(200);
  for (let i = 0; i < 25; i++) await narrow.page.click('#btn-hint');
  let narrowState = await readState(narrow.page);
  assert.deepEqual(narrowState.tiles.map((t) => t.count), new Array(12).fill(1), '7 krótkich haseł zaliczonych podpowiedziami');
  assert.ok(narrowState.tiles.every((t) => !t.gone));
  assert.equal(narrowState.resultHidden, true);
  narrowState = await readState(narrow.page);
  assert.equal(narrowState.pill, 'Poziom 5 z 5');
  assert.equal(narrowState.twoCols, true, '320×568: poziom 5 przechodzi na 2 równe kolumny');
  // Kolumny jak w tabelce: dwa wyrównane zestawy środków, symetryczne względem środka pola haseł.
  const answersCenter = narrowState.answersRect.x + narrowState.answersRect.w / 2;
  const shortRows = narrowState.rows.filter((r) => r.length < 7);
  const leftColumn = shortRows.filter((r) => rowCenterX(r) < answersCenter - 1);
  const rightColumn = shortRows.filter((r) => rowCenterX(r) > answersCenter + 1);
  assert.equal(leftColumn.length + rightColumn.length, shortRows.length, 'każdy krótki wiersz w jednej z 2 kolumn');
  assert.ok(leftColumn.length >= 3 && rightColumn.length >= 3, 'obie kolumny zajęte');
  for (const r of leftColumn) assert.ok(Math.abs(rowCenterX(r) - rowCenterX(leftColumn[0])) < 1.2, 'lewa kolumna wyrównana');
  for (const r of rightColumn) assert.ok(Math.abs(rowCenterX(r) - rowCenterX(rightColumn[0])) < 1.2, 'prawa kolumna wyrównana');
  assert.ok(Math.abs(rowCenterX(leftColumn[0]) - answersCenter + (rowCenterX(rightColumn[0]) - answersCenter)) < 1.5, 'kolumny symetryczne');
  const longRow = narrowState.rows.find((r) => r.length === 12);
  assert.ok(Math.abs(rowCenterX(longRow) - answersCenter) < 1.2, '12-literowy wiersz wyśrodkowany nad kolumnami');

  // 7 krótkich haseł zaliczonych podpowiedziami (25 liter) — zostaje pierwsza litera „pomarańczowy”.
  await narrow.page.click('#btn-hint');
  await narrow.page.waitForTimeout(450);
  narrowState = await readState(narrow.page);
  const partial12 = narrowState.groups[2].rows[0];
  assert.equal(partial12.kind, 'partial');
  assert.equal(partial12.cells.length, 12);
  assert.equal(partial12.blanks, 11, '11 pustych placeholderów obok odsłoniętej litery');
  assert.equal(partial12.cells.filter((c) => c !== null).length, 1);

  const narrowLayout = await narrow.page.evaluate(() => {
    const app = document.getElementById('app');
    const hint = document.getElementById('btn-hint').getBoundingClientRect();
    const partial = [...document.querySelectorAll('.answer-row--partial')].find((el) => el.dataset.length === '12');
    const rect = partial.getBoundingClientRect();
    const cells = [...partial.querySelectorAll('.cell')].map((el) => el.getBoundingClientRect());
    const tiles = [...document.querySelectorAll('#board .tile')].map((el) => el.getBoundingClientRect());
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      appScrollHeight: app.scrollHeight,
      appClientHeight: app.clientHeight,
      partial: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      cells: cells.map((r) => ({ left: r.left, right: r.right, w: r.width, h: r.height })),
      tiles: tiles.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
      hint: { top: hint.top, bottom: hint.bottom },
    };
  });
  assert.ok(narrowLayout.partial.left >= 0 && narrowLayout.partial.right <= narrowLayout.innerWidth, 'wiersz 12 kratek mieści się w 320px');
  assert.ok(narrowLayout.cells.length === 12 && narrowLayout.cells.every((c) => c.left >= 0 && c.right <= narrowLayout.innerWidth));
  assert.ok(narrowLayout.scrollWidth <= narrowLayout.innerWidth, 'brak poziomego przewijania na 320px');
  assert.ok(narrowLayout.hint.bottom <= narrowLayout.innerHeight, 'przycisk podpowiedzi widoczny na 320×568');
  for (const tile of narrowLayout.tiles) {
    assert.ok(tile.left >= 0 && tile.right <= narrowLayout.innerWidth, 'kafelek w poziomie na 320px');
    assert.ok(tile.top >= 0 && tile.bottom <= narrowLayout.hint.top, 'kafelek nad przyciskiem na 320×568');
  }
  await narrow.page.screenshot({ path: path.join(outDir, '15-narrow-320-level5-12cells.png') });
  await narrow.context.close();
  contexts = contexts.filter((c) => c !== narrow.context);
  step('320×568: poziom 5 z odsłoniętą pierwszą literą 12-literowego hasła mieści się bez przewijania');

  // 360×640 — typowy Android
  const android = await newGamePage({ width: 360, height: 640, levelIndex: 2 });
  contexts.push(android.context);
  await android.page.waitForTimeout(150);
  const androidState = await readState(android.page);
  assertLevelShape(androidState, 3);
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
  contexts = contexts.filter((c) => c !== android.context);
  step('360×640: poziom 3 mieści się na jednym ekranie');

  // Dotyk (CDP Input.dispatchTouchEvent): przeciągnięcie „stos” na poziomie 1.
  // Ruch palca interpolujemy między kolejnymi kafelkami (jak prawdziwe przeciągnięcie).
  const touch = await newGamePage({ width: 390, height: 844, hasTouch: true });
  contexts.push(touch.context);
  const cdp = await touch.context.newCDPSession(touch.page);
  const touchPoint = (point) => [{ x: point.x, y: point.y, id: 1, radiusX: 8, radiusY: 8, force: 1 }];
  const touchPath = PATHS[1]['stos'];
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
  await touch.page.waitForTimeout(120);
  const touchState = await readState(touch.page);
  assert.equal(touchState.toast, 'Odgadnięte: STOS');
  assert.deepEqual(touchState.tiles.map((t) => t.count), [2, 4, 4, 1, 2, 0]);
  assert.equal(touchState.tiles[5].gone, true);
  await touch.context.close();
  contexts = contexts.filter((c) => c !== touch.context);
  step('dotyk (pointerType=touch): przeciągnięcie „stos” po 4 sąsiednich kafelkach zalicza hasło');

  // Brak błędów w konsoli przez cały scenariusz
  await closeAll(contexts);
  contexts = [];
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
  if (browser) await browser.close().catch(() => undefined);
  server.kill();
}
