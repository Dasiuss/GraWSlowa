import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { SoundEngine } from './audio';
import {
  applyHint,
  createGameState,
  displayLetter,
  displayWord,
  getAnswerGroups,
  isLevelComplete,
  submitSwipe,
  type GameState,
} from './game/engine';
import { LEVELS } from './game/levels';
import {
  loadProgress,
  loadSettings,
  resetProgress,
  saveProgress,
  saveSettings,
  type Settings,
} from './storage';

/* -------------------------------------------------------------------------- */
/*  Pomocnicze                                                                */
/* -------------------------------------------------------------------------- */

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Nie znaleziono elementu #${id}`);
  return el as T;
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function formatLengthLabel(length: number): string {
  return `${length} ${plural(length, 'litera', 'litery', 'liter')}`;
}

function formatWordCount(count: number): string {
  return `${count} ${plural(count, 'hasło', 'hasła', 'haseł')}`;
}

function formatLevelCount(count: number): string {
  return `${count} ${plural(count, 'poziom', 'poziomy', 'poziomów')}`;
}

/* -------------------------------------------------------------------------- */
/*  Elementy DOM                                                              */
/* -------------------------------------------------------------------------- */

const appEl = byId('app');
const answersEl = byId('answers');
const playAreaEl = byId('play-area');
const boardEl = byId('board');
const levelPillEl = byId('level-pill');
const btnSettings = byId<HTMLButtonElement>('btn-settings');
const btnHint = byId<HTMLButtonElement>('btn-hint');
const toastEl = byId('toast');

const modalSettings = byId('modal-settings');
const settingsCard = byId('settings-card');
const btnSettingsClose = byId<HTMLButtonElement>('btn-settings-close');
const settingsView = byId('settings-view');
const resetView = byId('reset-view');
const toggleSound = byId<HTMLButtonElement>('toggle-sound');
const btnAskReset = byId<HTMLButtonElement>('btn-ask-reset');
const btnResetCancel = byId<HTMLButtonElement>('btn-reset-cancel');
const btnResetConfirm = byId<HTMLButtonElement>('btn-reset-confirm');

const modalResult = byId('modal-result');
const resultCard = byId('result-card');
const resultArt = byId('result-art');
const resultKicker = byId('result-kicker');
const resultTitle = byId('result-title');
const resultText = byId('result-text');
const resultStats = byId('result-stats');
const btnResultPrimary = byId<HTMLButtonElement>('btn-result-primary');

/* -------------------------------------------------------------------------- */
/*  Stan gry                                                                  */
/* -------------------------------------------------------------------------- */

type Phase = 'playing' | 'complete' | 'final';
type ModalKind = 'settings' | 'result';
type ToastTone = 'info' | 'error';

const sound = new SoundEngine();
let settings: Settings = loadSettings();
sound.enabled = settings.sound;

const startingLevel = loadProgress(LEVELS.length).levelIndex;
let levelIndex = startingLevel;
let game: GameState = createGameState(LEVELS[startingLevel]);
let phase: Phase = 'playing';
let hintsUsed = 0;

let currentPath: number[] = [];
let activePointerId: number | null = null;
let wrongTiles: number[] = [];

let tileEls: HTMLElement[] = [];
let tileCountEls: HTMLElement[] = [];
let pathPolyline: SVGPolylineElement | null = null;

let modalOpen: ModalKind | null = null;
let lastFocusBeforeModal: HTMLElement | null = null;

let resultTimer: number | null = null;
let wrongTimer: number | null = null;
let toastTimer: number | null = null;

/* -------------------------------------------------------------------------- */
/*  Toast                                                                     */
/* -------------------------------------------------------------------------- */

function showToast(message: string, tone: ToastTone = 'info'): void {
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.className = 'toast';
  void toastEl.offsetWidth;
  toastEl.className = `toast toast--show toast--${tone}`;
  toastTimer = window.setTimeout(() => {
    toastEl.className = 'toast';
    toastTimer = null;
  }, 1600);
}

/* -------------------------------------------------------------------------- */
/*  Plansza                                                                   */
/* -------------------------------------------------------------------------- */

function buildBoard(): void {
  boardEl.replaceChildren();
  tileEls = [];
  tileCountEls = [];
  pathPolyline = null;
  boardEl.style.setProperty('--cols', String(game.level.columns));
  boardEl.style.setProperty('--rows', String(game.level.rows));

  const fragment = document.createDocumentFragment();

  game.level.letters.forEach((letter, index) => {
    const tileEl = document.createElement('div');
    tileEl.className = 'tile';
    tileEl.dataset.index = String(index);

    const letterEl = document.createElement('span');
    letterEl.className = 'tile__letter';
    letterEl.setAttribute('aria-hidden', 'true');
    letterEl.textContent = displayLetter(letter);

    const countEl = document.createElement('span');
    countEl.className = 'tile__count';
    countEl.setAttribute('aria-hidden', 'true');

    tileEl.append(letterEl, countEl);
    tileEls.push(tileEl);
    tileCountEls.push(countEl);
    fragment.appendChild(tileEl);
  });

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'path-line');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  pathPolyline = document.createElementNS(svgNS, 'polyline');
  svg.appendChild(pathPolyline);
  fragment.appendChild(svg);

  boardEl.appendChild(fragment);
  syncBoard();
}

/** Aktualizuje liczniki, dostępność i wygląd kafelków na podstawie stanu gry. */
function syncBoard(): void {
  game.tiles.forEach((tile, index) => {
    const el = tileEls[index];
    const countEl = tileCountEls[index];
    if (!el || !countEl) return;

    const gone = tile.remaining <= 0;
    countEl.textContent = String(Math.max(0, tile.remaining));
    el.dataset.count = String(tile.remaining);
    el.classList.toggle('tile--gone', gone);
    el.setAttribute('aria-hidden', gone ? 'true' : 'false');
    el.setAttribute(
      'aria-label',
      gone
        ? `Kafelek ${index + 1}: zużyty`
        : `Kafelek ${index + 1}: litera ${displayLetter(tile.letter)}, pozostało użyć: ${tile.remaining}`,
    );
  });
  updateSelection();
  updatePathLine();
}

/** Podświetla kafelki należące do aktualnie przeciąganej ścieżki. */
function updateSelection(): void {
  game.tiles.forEach((tile, index) => {
    const el = tileEls[index];
    if (!el) return;
    const pos = currentPath.indexOf(index);
    const active = tile.remaining > 0 && pos >= 0;
    el.classList.toggle('tile--selected', active);
    el.classList.toggle('tile--last', active && pos === currentPath.length - 1);
  });
}

/** Rysuje linię łączącą środki zaznaczonych kafelków. */
function updatePathLine(): void {
  if (!pathPolyline) return;
  if (currentPath.length < 2) {
    pathPolyline.setAttribute('points', '');
    return;
  }
  const points = currentPath
    .map((index) => {
      const el = tileEls[index];
      if (!el) return null;
      const x = el.offsetLeft + el.offsetWidth / 2;
      const y = el.offsetTop + el.offsetHeight / 2;
      return `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
    })
    .filter((point): point is string => point !== null);
  pathPolyline.setAttribute('points', points.join(' '));
}

const GAP_RATIO = 0.13;
const MIN_TILE_FOR_SINGLE_COLUMN = 62;

/** Wylicza rozmiar kafelka i odstęp możliwe jak największe w danym obszarze. */
function computeTileSize(
  rect: { width: number; height: number },
  columns: number,
  rows: number,
): { size: number; gap: number; rawSize: number } {
  const availW = Math.max(0, rect.width - 12);
  const availH = Math.max(0, rect.height - 12);
  const maxByW = availW / (columns + (columns - 1) * GAP_RATIO);
  const maxByH = availH / (rows + (rows - 1) * GAP_RATIO);
  const rawSize = Math.min(maxByW, maxByH);
  const size = Math.max(46, Math.min(120, Math.floor(rawSize)));
  const gap = Math.max(7, Math.round(size * GAP_RATIO));
  return { size, gap, rawSize };
}

/** Dobiera rozmiar kafelków tak, aby plansza mieściła się w dostępnym obszarze. */
function fitBoard(): void {
  if (tileEls.length === 0) return;
  const rect = playAreaEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const { columns, rows } = game.level;
  const { size, gap } = computeTileSize(rect, columns, rows);
  boardEl.style.setProperty('--tile', `${size}px`);
  boardEl.style.setProperty('--gap', `${gap}px`);
  updatePathLine();
}

/**
 * Pola haseł układamy jedno pod drugim w jednej kolumnie.
 * Gdy w jednej kolumnie plansza zrobiłaby się zbyt mała (krótki ekran, dużo haseł),
 * przechodzimy na dwie równe kolumny — równo jak w tabelce.
 */
function updateAnswersLayout(): void {
  if (tileEls.length === 0) return;
  const { columns, rows } = game.level;
  answersEl.classList.remove('answers--two');

  const rect = playAreaEl.getBoundingClientRect();
  const availW = Math.max(0, rect.width - 12);
  const availH = Math.max(0, rect.height - 12);
  const widthBound = availW / (columns + (columns - 1) * GAP_RATIO);
  const heightBound = availH / (rows + (rows - 1) * GAP_RATIO);

  if (heightBound < MIN_TILE_FOR_SINGLE_COLUMN && widthBound > heightBound) {
    answersEl.classList.add('answers--two');
  }
  fitBoard();
}

function tileIndexFromTarget(target: EventTarget | Element | null): number | null {
  if (!(target instanceof Element)) return null;
  const tile = target.closest<HTMLElement>('.tile');
  if (!tile || !boardEl.contains(tile)) return null;
  const raw = tile.dataset.index;
  if (raw === undefined) return null;
  const index = Number(raw);
  return Number.isInteger(index) ? index : null;
}

function canUseTile(index: number): boolean {
  const tile = game.tiles[index];
  return !!tile && tile.remaining > 0;
}

function areOrthogonalNeighbors(a: number, b: number): boolean {
  const columns = game.level.columns;
  const colA = a % columns;
  const colB = b % columns;
  const rowA = Math.floor(a / columns);
  const rowB = Math.floor(b / columns);
  return Math.abs(colA - colB) + Math.abs(rowA - rowB) === 1;
}

function clearSelection(): void {
  currentPath = [];
  updateSelection();
  updatePathLine();
}

/* -------------------------------------------------------------------------- */
/*  Obsługa przeciągania (pointer events: dotyk + mysz)                       */
/* -------------------------------------------------------------------------- */

function onPointerDown(event: PointerEvent): void {
  if (phase !== 'playing' || modalOpen !== null || activePointerId !== null) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;

  const index = tileIndexFromTarget(event.target);
  if (index === null || !canUseTile(index)) return;

  event.preventDefault();
  sound.unlock();
  activePointerId = event.pointerId;
  try {
    boardEl.setPointerCapture(event.pointerId);
  } catch {
    // Niektóre przeglądarki mogą odmówić przechwycenia — działamy dalej.
  }

  currentPath = [index];
  updateSelection();
  updatePathLine();
  sound.play('select', 0);
}

function onPointerMove(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  if (phase !== 'playing') return;
  event.preventDefault();

  const under = document.elementFromPoint(event.clientX, event.clientY);
  const index = tileIndexFromTarget(under);
  if (index === null) return;

  const last = currentPath[currentPath.length - 1];
  if (last === undefined || index === last) return;

  const existingPos = currentPath.indexOf(index);
  if (existingPos >= 0) {
    // Cofanie: powrót na poprzedni kafelek ściąga ostatnio dodany kafelek ze ścieżki.
    // Wejście na wcześniejszy kafelek (np. przypadkowe muśnięcie przy skręcaniu palcem) jest ignorowane.
    if (existingPos === currentPath.length - 2) {
      currentPath = currentPath.slice(0, -1);
      updateSelection();
      updatePathLine();
      sound.play('back');
    }
    return;
  }

  if (!canUseTile(index)) return;
  if (!areOrthogonalNeighbors(last, index)) return;

  currentPath.push(index);
  updateSelection();
  updatePathLine();
  sound.play('select', currentPath.length - 1);
}

function onPointerEnd(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  activePointerId = null;
  if (boardEl.hasPointerCapture(event.pointerId)) {
    try {
      boardEl.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  }
  if (event.type === 'pointercancel') {
    clearSelection();
    return;
  }
  finalizeSwipe();
}

function onLostPointerCapture(event: PointerEvent): void {
  if (activePointerId !== event.pointerId) return;
  activePointerId = null;
  clearSelection();
}

/** Zatwierdza ścieżkę po puszczeniu palca/przycisku myszy. */
function finalizeSwipe(): void {
  const path = currentPath;
  if (path.length === 0) return;

  const outcome = submitSwipe(game, path);
  const result = outcome.result;

  if (result.status === 'valid') {
    currentPath = [];
    game = outcome.state;
    sound.play('solve');
    afterSolve(result.wordIndex);
    return;
  }

  if (result.status === 'too-short') {
    clearSelection();
    return;
  }

  if (result.status === 'already-solved') {
    clearSelection();
    sound.play('info');
    showToast('To hasło już odgadłeś', 'info');
    return;
  }

  // Błędne słowo: delikatny czerwony sygnał, neutralny komunikat, wyczyszczenie ścieżki, bez kary.
  clearSelection();
  flashWrong(path);
  sound.play('error');
  showToast('Nie tego słowa szukaliśmy', 'error');
}

function flashWrong(tiles: number[]): void {
  wrongTiles = [...tiles];
  wrongTiles.forEach((index) => tileEls[index]?.classList.remove('tile--wrong'));
  void boardEl.offsetWidth;
  wrongTiles.forEach((index) => tileEls[index]?.classList.add('tile--wrong'));

  if (wrongTimer !== null) window.clearTimeout(wrongTimer);
  const flashed = wrongTiles;
  wrongTimer = window.setTimeout(() => {
    wrongTimer = null;
    flashed.forEach((index) => tileEls[index]?.classList.remove('tile--wrong'));
    if (wrongTiles === flashed) wrongTiles = [];
  }, 400);
}

/* -------------------------------------------------------------------------- */
/*  Pola haseł                                                                */
/* -------------------------------------------------------------------------- */

interface RenderAnswersOptions {
  justSolved?: number | null;
  popCell?: { wordIndex: number; position: number } | null;
}

function renderAnswers(options: RenderAnswersOptions = {}): void {
  const groups = getAnswerGroups(game);
  const fragment = document.createDocumentFragment();

  for (const group of groups) {
    group.rows.forEach((row, rowIndexInGroup) => {
      const rowEl = document.createElement('div');
      rowEl.className = `answer-row answer-row--${row.kind}`;
      rowEl.dataset.kind = row.kind;
      rowEl.dataset.length = String(row.length);
      if (rowIndexInGroup === 0) rowEl.dataset.groupStart = 'true';
      if (row.wordIndex !== null && row.kind !== 'empty') {
        rowEl.dataset.wordIndex = String(row.wordIndex);
      }

      const cellsEl = document.createElement('div');
      cellsEl.className = 'answer-cells';

      // Każde pole ma dokładnie tyle komórek, ile liter ma hasło:
      // puste komórki to placeholdery, odsłonięte i odgadnięte pokazują litery.
      row.cells.forEach((ch, i) => {
        const cell = document.createElement('span');
        if (ch === null) {
          cell.className = 'cell cell--blank';
          cell.setAttribute('aria-hidden', 'true');
        } else {
          cell.className = row.kind === 'solved' ? 'cell cell--solved' : 'cell cell--revealed';
          cell.textContent = displayLetter(ch);
          cell.style.setProperty('--i', String(i));
        }
        cellsEl.appendChild(cell);
      });

      rowEl.appendChild(cellsEl);

      if (row.kind === 'solved') {
        rowEl.setAttribute('aria-label', `Odgadnięte hasło: ${displayWord(row.word ?? '')}`);
        if (options.justSolved === row.wordIndex) rowEl.classList.add('answer-row--new');
      } else if (row.kind === 'partial') {
        const shown = row.cells.map((ch) => (ch === null ? '·' : displayLetter(ch))).join(' ');
        rowEl.setAttribute('aria-label', `Hasło częściowo odsłonięte: ${shown}`);
        if (options.popCell && options.popCell.wordIndex === row.wordIndex) {
          const target = cellsEl.children[options.popCell.position];
          if (target) target.classList.add('cell--pop');
        }
      } else {
        rowEl.setAttribute('aria-label', `Ukryte hasło: ${formatLengthLabel(row.length)}`);
      }

      fragment.appendChild(rowEl);
    });
  }

  answersEl.replaceChildren(fragment);
}

/* -------------------------------------------------------------------------- */
/*  Rozwiązywanie haseł, podpowiedzi, ukończenie poziomu                      */
/* -------------------------------------------------------------------------- */

function updateControls(): void {
  btnHint.disabled = phase !== 'playing' || modalOpen !== null;
}

/** Wywoływane po poprawnym odgadnięciu hasła (ręcznie lub przez podpowiedź). */
function afterSolve(wordIndex: number): void {
  // Bez toastu „Odgadnięte: …” — pola u góry i znikające kafelki pokazują wynik, a gracz widzi całą planszę.
  syncBoard();
  renderAnswers({ justSolved: wordIndex });

  if (isLevelComplete(game)) {
    handleLevelComplete();
  } else {
    updateControls();
  }
  window.requestAnimationFrame(() => fitBoard());
}

function handleHint(): void {
  if (phase !== 'playing' || modalOpen !== null) return;
  sound.unlock();

  const outcome = applyHint(game);
  if (!outcome.changed || outcome.wordIndex === null) {
    updateControls();
    return;
  }

  game = outcome.state;
  hintsUsed += 1;

  if (outcome.completed) {
    clearSelection();
    sound.play('solve');
    afterSolve(outcome.wordIndex);
    return;
  }

  const revealedNow = game.words[outcome.wordIndex].revealed;
  sound.play('hint');
  renderAnswers({
    popCell: { wordIndex: outcome.wordIndex, position: revealedNow - 1 },
  });
  updateControls();
}

function handleLevelComplete(): void {
  clearSelection();
  const isFinal = levelIndex >= LEVELS.length - 1;
  phase = isFinal ? 'final' : 'complete';
  updateControls();

  if (!isFinal) {
    // Zapisujemy od razu następny poziom — po zamknięciu karty gracz wróci do kolejnego etapu.
    saveProgress({ levelIndex: levelIndex + 1 });
  }

  const finishedLevel = levelIndex;
  if (resultTimer !== null) window.clearTimeout(resultTimer);
  resultTimer = window.setTimeout(() => {
    resultTimer = null;
    if (levelIndex === finishedLevel && (phase === 'complete' || phase === 'final')) {
      showResult();
    }
  }, 900);
}

const STAR_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <polygon fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round" points="32,6 40,22 58,24.5 45,37 48.2,55 32,46.5 15.8,55 19,37 6,24.5 24,22"/>
</svg>`;

const TROPHY_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <path fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" d="M18.5 15c-8 0-8 12.5 1.2 15M45.5 15c8 0 8 12.5-1.2 15"/>
  <path fill="currentColor" d="M18 9h28v13c0 8.2-5.8 14.5-13 15.7V45h8.5a3.5 3.5 0 0 1 0 7h-19a3.5 3.5 0 0 1 0-7H31v-7.3C23.8 36.5 18 30.2 18 22V9Z"/>
  <rect x="13.5" y="4.5" width="37" height="7" rx="3.5" fill="currentColor"/>
</svg>`;

function statChip(text: string): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'stat-chip';
  chip.textContent = text;
  return chip;
}

function addConfetti(): void {
  resultCard.querySelector('.confetti')?.remove();
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');

  const colors = ['#ffb23f', '#ff8a3c', '#43a4f2', '#7ed957', '#ff6b8b', '#ffd84d', '#9b7bff'];
  for (let i = 0; i < 26; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti__piece';
    const size = 6 + Math.random() * 7;
    const round = Math.random() > 0.5;
    piece.style.left = `${6 + Math.random() * 88}%`;
    piece.style.width = `${size}px`;
    piece.style.height = `${round ? size : size * 0.55}px`;
    piece.style.background = colors[i % colors.length];
    piece.style.borderRadius = round ? '50%' : '2px';
    piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 90}px`);
    piece.style.setProperty('--spin', `${360 + Math.random() * 720}deg`);
    piece.style.setProperty('--dur', `${1.5 + Math.random() * 0.9}s`);
    piece.style.setProperty('--delay', `${Math.random() * 0.35}s`);
    layer.appendChild(piece);
  }
  resultCard.prepend(layer);
}

function showResult(): void {
  if (phase !== 'complete' && phase !== 'final') return;
  const isFinal = phase === 'final';
  resultCard.classList.toggle('result-card--final', isFinal);

  if (isFinal) {
    const totalWords = LEVELS.reduce((sum, level) => sum + level.words.length, 0);
    resultArt.innerHTML = TROPHY_SVG;
    resultKicker.textContent = 'Ekran końcowy';
    resultTitle.textContent = 'Mistrz słowa!';
    resultText.textContent = 'Ukończyłeś wszystkie poziomy „Gry w Słowa”. Świetna robota!';
    resultStats.replaceChildren(
      statChip(formatLevelCount(LEVELS.length)),
      statChip(formatWordCount(totalWords)),
      statChip(hintsUsed === 0 ? 'Bez podpowiedzi!' : `Podpowiedzi: ${hintsUsed}`),
    );
    btnResultPrimary.textContent = 'Zagraj od nowa';
  } else {
    resultArt.innerHTML = STAR_SVG;
    resultKicker.textContent = `Poziom ${levelIndex + 1} z ${LEVELS.length}`;
    resultTitle.textContent = 'Brawo!';
    resultText.textContent = 'Wszystkie hasła odgadnięte! Przed Tobą kolejny poziom.';
    resultStats.replaceChildren(
      statChip(`Hasła: ${game.words.length}`),
      statChip(hintsUsed === 0 ? 'Bez podpowiedzi!' : `Podpowiedzi: ${hintsUsed}`),
    );
    btnResultPrimary.textContent = 'Dalej';
  }

  addConfetti();
  openModal('result');
  if (isFinal) sound.play('final');
  else sound.play('level');
}

/* -------------------------------------------------------------------------- */
/*  Modale (ustawienia, reset, wynik)                                         */
/* -------------------------------------------------------------------------- */

function openModal(kind: ModalKind): void {
  modalOpen = kind;
  if (document.activeElement instanceof HTMLElement) {
    lastFocusBeforeModal = document.activeElement;
  }
  appEl.inert = true;

  if (kind === 'settings') {
    modalResult.hidden = true;
    modalSettings.hidden = false;
    showSettingsView();
    window.requestAnimationFrame(() => btnSettingsClose.focus({ preventScroll: true }));
  } else {
    modalSettings.hidden = true;
    modalResult.hidden = false;
    window.requestAnimationFrame(() => btnResultPrimary.focus({ preventScroll: true }));
  }
  updateControls();
}

function closeModal(): void {
  if (modalOpen === null) return;
  modalSettings.hidden = true;
  modalResult.hidden = true;
  modalOpen = null;
  appEl.inert = false;
  updateControls();

  const target = lastFocusBeforeModal;
  lastFocusBeforeModal = null;
  if (target && document.contains(target)) {
    target.focus({ preventScroll: true });
  }
}

function showSettingsView(): void {
  settingsView.hidden = false;
  resetView.hidden = true;
}

function showResetConfirm(): void {
  settingsView.hidden = true;
  resetView.hidden = false;
  btnResetCancel.focus({ preventScroll: true });
}

function syncSoundToggle(): void {
  toggleSound.setAttribute('aria-checked', String(settings.sound));
}

function closeSettingsModal(): void {
  if (modalOpen !== 'settings') return;
  closeModal();
  sound.play('click');
}

/* -------------------------------------------------------------------------- */
/*  Start / zmiana poziomu                                                    */
/* -------------------------------------------------------------------------- */

function startLevel(index: number): void {
  if (resultTimer !== null) {
    window.clearTimeout(resultTimer);
    resultTimer = null;
  }
  if (wrongTimer !== null) {
    window.clearTimeout(wrongTimer);
    wrongTimer = null;
  }
  wrongTiles = [];

  levelIndex = Math.max(0, Math.min(LEVELS.length - 1, Math.trunc(index)));
  game = createGameState(LEVELS[levelIndex]);
  phase = 'playing';
  hintsUsed = 0;
  currentPath = [];
  activePointerId = null;

  levelPillEl.textContent = `Poziom ${levelIndex + 1} z ${LEVELS.length}`;

  buildBoard();
  renderAnswers();
  updateAnswersLayout();
  syncSoundToggle();
  updateControls();
  window.requestAnimationFrame(() => {
    updateAnswersLayout();
  });
}

/* -------------------------------------------------------------------------- */
/*  Zdarzenia                                                                 */
/* -------------------------------------------------------------------------- */

function bindEvents(): void {
  // Dźwięk odblokowujemy przy pierwszym geście użytkownika (wymóg iOS/Chrome).
  window.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
  window.addEventListener('keydown', () => sound.unlock());

  boardEl.addEventListener('pointerdown', onPointerDown);
  boardEl.addEventListener('pointermove', onPointerMove);
  boardEl.addEventListener('pointerup', onPointerEnd);
  boardEl.addEventListener('pointercancel', onPointerEnd);
  boardEl.addEventListener('lostpointercapture', onLostPointerCapture);
  boardEl.addEventListener('contextmenu', (event) => event.preventDefault());
  boardEl.addEventListener('dragstart', (event) => event.preventDefault());

  btnHint.addEventListener('click', () => handleHint());

  btnSettings.addEventListener('click', () => {
    sound.unlock();
    sound.play('click');
    openModal('settings');
  });
  btnSettingsClose.addEventListener('click', () => closeSettingsModal());
  modalSettings
    .querySelector<HTMLElement>('[data-close-settings]')
    ?.addEventListener('click', () => closeSettingsModal());

  toggleSound.addEventListener('click', () => {
    sound.unlock();
    settings = { ...settings, sound: !settings.sound };
    sound.enabled = settings.sound;
    saveSettings(settings);
    syncSoundToggle();
    sound.play('click');
  });

  btnAskReset.addEventListener('click', () => {
    sound.play('click');
    showResetConfirm();
  });
  btnResetCancel.addEventListener('click', () => {
    sound.play('click');
    showSettingsView();
    btnAskReset.focus({ preventScroll: true });
  });
  btnResetConfirm.addEventListener('click', () => {
    resetProgress();
    closeModal();
    startLevel(0);
    sound.unlock();
    sound.play('click');
    showToast('Postęp zresetowany. Zaczynasz od poziomu 1.', 'info');
  });

  btnResultPrimary.addEventListener('click', () => {
    sound.unlock();
    if (phase === 'complete') {
      sound.play('click');
      const next = Math.min(LEVELS.length - 1, levelIndex + 1);
      closeModal();
      startLevel(next);
    } else if (phase === 'final') {
      resetProgress();
      closeModal();
      startLevel(0);
      sound.play('level');
      showToast('Nowa gra! Powodzenia!', 'info');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (modalOpen === null) return;

    if (event.key === 'Escape' && modalOpen === 'settings') {
      event.preventDefault();
      closeSettingsModal();
      return;
    }
    if (event.key !== 'Tab') return;

    const container = modalOpen === 'settings' ? settingsCard : resultCard;
    const focusable = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);

    if (focusable.length === 0) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    const inside = active instanceof Node && container.contains(active);

    if (event.shiftKey) {
      if (!inside || active === first || active === container) {
        event.preventDefault();
        last.focus();
      }
    } else if (!inside || active === last) {
      event.preventDefault();
      first.focus();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => fitBoard());
    observer.observe(playAreaEl);
  }
  window.addEventListener('resize', () => updateAnswersLayout());
  window.addEventListener('orientationchange', () => {
    window.setTimeout(() => updateAnswersLayout(), 150);
  });
}

/* -------------------------------------------------------------------------- */
/*  Inicjalizacja                                                             */
/* -------------------------------------------------------------------------- */

try {
  registerSW({ immediate: true });
} catch {
  // PWA jest dodatkiem — gra działa także bez service workera.
}

bindEvents();
startLevel(startingLevel);
