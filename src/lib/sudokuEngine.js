// Pure sudoku engine for the kids sudoku game: seeded generator with a unique
// solution, solution counter, conflict detection and hints. No React here.
//
// A board is a flat array of length size*size; 0 = empty.

export const BOX_SHAPES = { 4: [2, 2], 6: [2, 3], 9: [3, 3] }; // [rows, cols] per box

// Small seeded PRNG (mulberry32) so a puzzle can be rebuilt from its seed.
export const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = (arr, rand) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Precomputed peer structure per size.
const geoCache = {};
export const geometry = (size) => {
  if (geoCache[size]) return geoCache[size];
  const [bh, bw] = BOX_SHAPES[size];
  if (!bh) throw new Error(`unsupported sudoku size ${size}`);
  const n = size * size;
  const row = (i) => Math.floor(i / size), col = (i) => i % size;
  const box = (i) => Math.floor(row(i) / bh) * (size / bw) + Math.floor(col(i) / bw);
  const peers = [];
  for (let i = 0; i < n; i++) {
    const p = [];
    for (let j = 0; j < n; j++) if (j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))) p.push(j);
    peers.push(p);
  }
  geoCache[size] = { size, n, bh, bw, row, col, box, peers, full: (1 << (size + 1)) - 2 };
  return geoCache[size];
};

// Bitmask of digits still allowed in cell i.
const allowed = (g, board, i) => {
  let used = 0;
  for (const p of g.peers[i]) used |= 1 << board[p];
  return g.full & ~used;
};

const bits = (m) => { const out = []; for (let d = 1; m >> d; d++) if (m & (1 << d)) out.push(d); return out; };
const popcount = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

// Count solutions up to `limit` (MRV backtracking).
export const countSolutions = (board, size, limit = 2) => {
  const g = geometry(size);
  const b = board.slice();
  let count = 0;
  const solve = () => {
    let best = -1, bestMask = 0, bestC = 99;
    for (let i = 0; i < g.n; i++) {
      if (b[i]) continue;
      const m = allowed(g, b, i), c = popcount(m);
      if (c === 0) return;
      if (c < bestC) { best = i; bestMask = m; bestC = c; if (c === 1) break; }
    }
    if (best < 0) { count++; return; }
    for (const d of bits(bestMask)) {
      b[best] = d; solve(); b[best] = 0;
      if (count >= limit) return;
    }
  };
  solve();
  return count;
};

export const solve = (board, size) => {
  const g = geometry(size);
  const b = board.slice();
  const go = () => {
    let best = -1, bestMask = 0, bestC = 99;
    for (let i = 0; i < g.n; i++) {
      if (b[i]) continue;
      const m = allowed(g, b, i), c = popcount(m);
      if (c === 0) return false;
      if (c < bestC) { best = i; bestMask = m; bestC = c; }
    }
    if (best < 0) return true;
    for (const d of bits(bestMask)) { b[best] = d; if (go()) return true; }
    b[best] = 0;
    return false;
  };
  return go() ? b : null;
};

const fullGrid = (size, rand) => {
  const g = geometry(size);
  const b = new Array(g.n).fill(0);
  const fill = (i) => {
    if (i === g.n) return true;
    for (const d of shuffle(bits(allowed(g, b, i)), rand)) {
      b[i] = d;
      if (fill(i + 1)) return true;
    }
    b[i] = 0;
    return false;
  };
  fill(0);
  return b;
};

// Generate { size, seed, puzzle, solution } with exactly one solution and
// as close to `clues` givens as uniqueness allows.
export const generate = (size, clues, seed = Math.floor(Math.random() * 2 ** 31)) => {
  const rand = rng(seed);
  const g = geometry(size);
  const solution = fullGrid(size, rand);
  const puzzle = solution.slice();
  let left = g.n;
  for (const i of shuffle([...Array(g.n).keys()], rand)) {
    if (left <= clues) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, size, 2) !== 1) puzzle[i] = keep;
    else left--;
  }
  return { size, seed, puzzle, solution };
};

// Indices of cells whose value clashes with a peer (same row/col/box).
export const conflicts = (board, size) => {
  const g = geometry(size);
  const bad = new Set();
  for (let i = 0; i < g.n; i++) {
    if (!board[i]) continue;
    for (const p of g.peers[i]) if (board[p] === board[i]) { bad.add(i); bad.add(p); }
  }
  return bad;
};

export const isSolved = (board, solution) => board.every((v, i) => v === solution[i]);

// Pick a hint: prefer the selected empty/wrong cell, otherwise the empty cell
// with the fewest candidates. Returns { i, value, reason } or null.
export const hint = (board, solution, size, selected = -1) => {
  const g = geometry(size);
  const wrong = (i) => board[i] && board[i] !== solution[i];
  if (selected >= 0 && (!board[selected] || wrong(selected))) return explain(g, board, solution, selected);
  for (let i = 0; i < g.n; i++) if (wrong(i)) return explain(g, board, solution, i);
  let best = -1, bestC = 99;
  for (let i = 0; i < g.n; i++) {
    if (board[i]) continue;
    const c = popcount(allowed(g, board, i));
    if (c < bestC) { best = i; bestC = c; }
  }
  return best < 0 ? null : explain(g, board, solution, best);
};

const explain = (g, board, solution, i) => {
  const value = solution[i];
  if (board[i] && board[i] !== value) return { i, value, reason: "wrong" };
  const clean = board.slice(); clean[i] = 0;
  const c = popcount(allowed(g, clean, i));
  return { i, value, reason: c === 1 ? "only" : "reveal" };
};
