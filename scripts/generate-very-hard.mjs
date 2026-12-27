// Generator i weryfikator poziomów rozdziałów z długimi hasłami („Bardzo trudny”, „Kolejne 30 poziomów” i „Następne 30 poziomów”).
//
// Uruchomienie:
//   node scripts/generate-very-hard.mjs --verify     # sprawdza bardzo-hard, next-chapter i fifth-chapter level-data.json
//   node scripts/generate-very-hard.mjs --generate   # szuka nowych plansz i zapisuje very-hard-generated.json
//
// Słownik zaakceptowanych słów (5–16 liter, podstawowe formy) leży w scripts/very-hard-words.txt.
// Wyszukiwanie haseł używa trie + DFS z przycinaniem po prefiksach (również dla planszy 4×4).
// Hasła w poziomie pochodzą z różnych rodzin słowotwórczych: żadne dwa nie mają wspólnego
// 4-literowego fragmentu, nie są anagramami i nie różnią się odległością Levenshteina ≤ 2.
import { readFileSync, writeFileSync } from 'node:fs';

const DICT_URL = new URL('./very-hard-words.txt', import.meta.url);
const DATA_URL = new URL('./very-hard-level-data.json', import.meta.url);
const NEXT_DATA_URL = new URL('./next-chapter-level-data.json', import.meta.url);
const FIFTH_DATA_URL = new URL('./fifth-chapter-level-data.json', import.meta.url);
const OUT_URL = new URL('./very-hard-generated.json', import.meta.url);

const ALPHABET = [...'aąbcćdeęfghijklłmnńoóprsśtuwyzźż'];
const MIN_WORD_LENGTH = 5;
const DICTIONARY = readFileSync(DICT_URL, 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((word) => word.trim())
  .filter((word) => word.length >= MIN_WORD_LENGTH && word.length <= 16);

function dimsFor(size) {
  if (size === 9) return { columns: 3, rows: 3 };
  if (size === 12) return { columns: 4, rows: 3 };
  if (size === 16) return { columns: 4, rows: 4 };
  throw new Error(`Nieobsługiwany rozmiar planszy: ${size}`);
}

function buildNeighbors(columns, rows) {
  const size = columns * rows;
  return Array.from({ length: size }, (_, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const out = [];
    if (row > 0) out.push(index - columns);
    if (row < rows - 1) out.push(index + columns);
    if (col > 0) out.push(index - 1);
    if (col < columns - 1) out.push(index + 1);
    return out;
  });
}

function makeTrie(words) {
  const root = {};
  for (const word of words) {
    let node = root;
    for (const ch of word) {
      node = node[ch] ?? (node[ch] = {});
    }
    node.$ = word;
  }
  return root;
}

const TRIE = makeTrie(DICTIONARY);

/** Zwraca wszystkie słowa ze słownika, które da się ułożyć DOKŁADNIE JEDNĄ prostą ścieżką. */
function evaluateBoard(letters, columns, rows, trie = TRIE) {
  const size = letters.length;
  const neighbors = buildNeighbors(columns, rows);
  const found = new Map();
  const used = new Array(size).fill(false);
  const path = [];

  function dfs(index, node) {
    used[index] = true;
    path.push(index);
    if (node.$) {
      const word = node.$;
      if (!found.has(word)) found.set(word, []);
      found.get(word).push([...path]);
    }
    for (const next of neighbors[index]) {
      if (used[next]) continue;
      const child = node[letters[next]];
      if (child) dfs(next, child);
    }
    used[index] = false;
    path.pop();
  }

  for (let i = 0; i < size; i++) {
    const node = trie[letters[i]];
    if (node) dfs(i, node);
  }

  const unique = [];
  for (const [word, paths] of found) {
    if (paths.length === 1) unique.push({ word, path: paths[0], length: word.length });
  }
  const covered = new Set();
  for (const entry of unique) for (const tile of entry.path) covered.add(tile);
  return { unique, coverage: covered.size };
}

function longestCommonSubstring(a, b) {
  let best = 0;
  const row = new Array(b.length + 1).fill(0);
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

function isAnagramPair(a, b) {
  return a.length === b.length && [...a].sort().join('') === [...b].sort().join('');
}

function levenshteinDistance(a, b) {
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

function isDiverseWordSet(words) {
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      if (
        longestCommonSubstring(words[i], words[j]) >= 4 ||
        isAnagramPair(words[i], words[j]) ||
        levenshteinDistance(words[i], words[j]) <= 2
      ) {
        return false;
      }
    }
  }
  return true;
}

function validateLevel(level, index) {
  const errors = [];
  const size = level.letters.length;
  const expectedSize = [9, 12, 16][index % 3];
  if (level.id !== index + 1) errors.push(`id ${level.id} zamiast ${index + 1}`);
  if (size !== expectedSize) errors.push(`rozmiar ${size} zamiast ${expectedSize}`);
  const expectedDims = dimsFor(expectedSize);
  if (level.columns !== expectedDims.columns || level.rows !== expectedDims.rows) {
    errors.push(`wymiary ${level.columns}×${level.rows}`);
  }
  if (level.words.length < 5) errors.push(`mniej niż 5 haseł (${level.words.length})`);
  if (level.words.length > 20) errors.push(`więcej niż ~20 haseł (${level.words.length})`);
  if (new Set(level.words).size !== level.words.length) errors.push('duplikat w poziomie');
  if (level.words.some((word) => word.length < MIN_WORD_LENGTH || word.length > size)) {
    errors.push(`hasło poza zakresem długości ${MIN_WORD_LENGTH}..liczba kafelków`);
  }
  for (let i = 0; i < level.words.length; i++) {
    for (let j = i + 1; j < level.words.length; j++) {
      const a = level.words[i];
      const b = level.words[j];
      const shared = longestCommonSubstring(a, b);
      if (shared >= 4) errors.push(`wspólny fragment ${shared} liter: ${a}/${b}`);
      if (isAnagramPair(a, b)) errors.push(`anagramy: ${a}/${b}`);
      else if (levenshteinDistance(a, b) <= 2) errors.push(`zbyt podobne hasła (odległość ${levenshteinDistance(a, b)}): ${a}/${b}`);
    }
  }
  const { unique, coverage } = evaluateBoard([...level.letters], level.columns, level.rows);
  const actualWords = unique.map((entry) => entry.word).sort();
  const expectedWords = [...level.words].sort();
  if (actualWords.join(',') !== expectedWords.join(',')) {
    errors.push(
      `lista haseł niezgodna ze słownikiem (oczekiwane: ${actualWords.join(',')}; jest: ${expectedWords.join(',')})`,
    );
  }
  if (coverage !== size) errors.push(`pokrycie kafelków ${coverage}/${size}`);
  const counts = new Array(size).fill(0);
  for (const entry of unique) for (const tile of entry.path) counts[tile] += 1;
  if (counts.some((count) => count < 1)) errors.push('nieużyty kafelek');
  if (counts.join(',') !== level.initialCounts.join(',')) {
    errors.push(`liczniki niezgodne (${counts.join(',')})`);
  }
  return errors;
}

function verifyDataFile(url, label) {
  const levels = JSON.parse(readFileSync(url, 'utf8'));
  let failures = 0;
  const totalWords = levels.reduce((sum, level) => sum + level.words.length, 0);
  const sizeCounts = { 9: 0, 12: 0, 16: 0 };
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    if (level.letters.length in sizeCounts) sizeCounts[level.letters.length] += 1;
    const errors = validateLevel(level, i);
    if (errors.length) {
      failures += 1;
      console.error(`${label} L${level.id}: ${errors.join('; ')}`);
    }
  }
  if (levels.length !== 30) {
    failures += 1;
    console.error(`${label}: oczekiwano 30 poziomów, jest ${levels.length}`);
  }
  for (const size of [9, 12, 16]) {
    if (sizeCounts[size] !== 10) {
      failures += 1;
      console.error(`${label}: oczekiwano 10 plansz ${size}-literowych, jest ${sizeCounts[size]}`);
    }
  }
  console.log(
    `${label}: ${levels.length} poziomów, ${totalWords} haseł, rozkład 9/12/16 = ${sizeCounts[9]}/${sizeCounts[12]}/${sizeCounts[16]}, błędów: ${failures}`,
  );
  return failures;
}

function verify() {
  const failures =
    verifyDataFile(DATA_URL, 'Bardzo trudny') +
    verifyDataFile(NEXT_DATA_URL, 'Kolejne 30 poziomów') +
    verifyDataFile(FIFTH_DATA_URL, 'Następne 30 poziomów');
  console.log(`Weryfikacja łącznie: błędów ${failures}`);
  if (failures) process.exitCode = 1;
}

/* -------------------------------------------------------------------------- */
/*  Generator (trie + DFS z przycinaniem; wstawianie słów + symulowane wyżarzanie) */
/* -------------------------------------------------------------------------- */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedAlphabet() {
  const counts = new Map();
  for (const word of DICTIONARY) for (const ch of word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  const out = [];
  for (const [ch, count] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
    for (let i = 0; i < Math.ceil(count / 300); i++) out.push(ch);
  }
  return out;
}

function findBoardsForSize(size, target, rng) {
  const { columns, rows } = dimsFor(size);
  const neighbors = buildNeighbors(columns, rows);
  const pool = DICTIONARY.filter((word) => word.length >= MIN_WORD_LENGTH && word.length <= size);
  const byLength = new Map();
  for (const word of pool) {
    if (!byLength.has(word.length)) byLength.set(word.length, []);
    byLength.get(word.length).push(word);
  }
  const shortLengths = [...byLength.keys()].filter((len) => len <= Math.min(size, 12));
  const alphabet = weightedAlphabet();
  const rnd = (n) => Math.floor(rng() * n);

  function randomPath(length) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const used = new Array(size).fill(false);
      const path = [];
      const start = rnd(size);
      const backtrack = (current) => {
        if (path.length === length) return true;
        const options = neighbors[current].filter((next) => !used[next]);
        for (let k = options.length - 1; k > 0; k--) {
          const j = rnd(k + 1);
          [options[k], options[j]] = [options[j], options[k]];
        }
        for (const next of options) {
          used[next] = true;
          path.push(next);
          if (backtrack(next)) return true;
          path.pop();
          used[next] = false;
        }
        return false;
      };
      used[start] = true;
      path.push(start);
      if (backtrack(start)) return path;
    }
    return null;
  }

  function score(evaluation) {
    const n = evaluation.unique.length;
    let value = evaluation.coverage * 2 + Math.min(n, 12) * 1.2;
    if (evaluation.coverage < size) value -= (size - evaluation.coverage) * 1.5;
    if (n > 20) value -= (n - 20) * 3;
    if (n >= 5 && n <= 20 && evaluation.coverage === size) value += 100;
    return value;
  }

  const results = [];
  const seen = new Set();
  for (let attempt = 0; attempt < 2500 && results.length < target; attempt++) {
    const letters = Array.from({ length: size }, () => alphabet[rnd(alphabet.length)]);
    let evaluation = evaluateBoard(letters, columns, rows);
    let currentScore = score(evaluation);
    let temperature = 4;
    for (let step = 0; step < 1200; step++) {
      const backup = letters.slice();
      const move = rng();
      if (move < 0.65) {
        const length = shortLengths[rnd(shortLengths.length)];
        const word = byLength.get(length)[rnd(byLength.get(length).length)];
        const path = randomPath(length);
        if (!path) continue;
        for (let i = 0; i < length; i++) letters[path[i]] = word[i];
      } else if (move < 0.85) {
        letters[rnd(size)] = alphabet[rnd(alphabet.length)];
      } else {
        const a = rnd(size);
        const b = rnd(size);
        [letters[a], letters[b]] = [letters[b], letters[a]];
      }
      const nextEvaluation = evaluateBoard(letters, columns, rows);
      const nextScore = score(nextEvaluation);
      if (nextScore >= currentScore || rng() < Math.exp((nextScore - currentScore) / temperature)) {
        evaluation = nextEvaluation;
        currentScore = nextScore;
      } else {
        for (let i = 0; i < size; i++) letters[i] = backup[i];
      }
      temperature *= 0.997;
      if (
        evaluation.unique.length >= 5 &&
        evaluation.unique.length <= 20 &&
        evaluation.coverage === size &&
        isDiverseWordSet(evaluation.unique.map((entry) => entry.word))
      ) {
        const key = letters.join('');
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            letters: key,
            columns,
            rows,
            words: evaluation.unique
              .map((entry) => entry.word)
              .sort((a, b) => a.length - b.length || a.localeCompare(b, 'pl')),
            initialCounts: null,
            paths: evaluation.unique
              .slice()
              .sort((a, b) => a.length - b.length || a.word.localeCompare(b.word, 'pl')),
          });
        }
        break;
      }
    }
  }
  return results;
}

function generate() {
  const rng = mulberry32(20261219);
  const picked = { 9: [], 12: [], 16: [] };
  for (const size of [9, 12, 16]) {
    picked[size] = findBoardsForSize(size, 10, rng);
    if (picked[size].length < 10) {
      throw new Error(`Znaleziono tylko ${picked[size].length} plansz ${size}-literowych.`);
    }
  }
  const levels = [];
  const cursor = { 9: 0, 12: 0, 16: 0 };
  for (let i = 0; i < 30; i++) {
    const size = [9, 12, 16][i % 3];
    const board = picked[size][cursor[size]++];
    const counts = new Array(size).fill(0);
    for (const entry of board.paths) for (const tile of entry.path) counts[tile] += 1;
    levels.push({
      id: i + 1,
      columns: board.columns,
      rows: board.rows,
      letters: board.letters,
      words: board.words,
      initialCounts: counts,
    });
  }
  writeFileSync(OUT_URL, `${JSON.stringify(levels, null, 1)}\n`, 'utf8');
  console.log(`Zapisano ${levels.length} wygenerowanych poziomów do scripts/very-hard-generated.json`);
}

if (process.argv.includes('--generate')) generate();
else verify();
