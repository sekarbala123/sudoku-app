import { BoardPuzzle, Cage, Difficulty, GameMode } from './types';

export const GRID_SIZE = 9;
export const TOTAL_CELLS = 81;

export function rowOf(index: number): number {
  return Math.floor(index / GRID_SIZE);
}

export function colOf(index: number): number {
  return index % GRID_SIZE;
}

export function boxOf(index: number): number {
  return Math.floor(rowOf(index) / 3) * 3 + Math.floor(colOf(index) / 3);
}

export function indexOf(row: number, col: number): number {
  return row * GRID_SIZE + col;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Precomputed peer indices (same row, column, or 3x3 box) for every cell 0..80. */
export const PEERS: number[][] = Array.from({ length: TOTAL_CELLS }, (_, idx) => {
  const r = rowOf(idx);
  const c = colOf(idx);
  const b = boxOf(idx);
  const set = new Set<number>();
  for (let i = 0; i < TOTAL_CELLS; i++) {
    if (i !== idx && (rowOf(i) === r || colOf(i) === c || boxOf(i) === b)) {
      set.add(i);
    }
  }
  return Array.from(set);
});

/** Orthogonal neighbors (up, down, left, right) for cage generation and borders. */
export function orthogonalNeighbors(index: number): number[] {
  const r = rowOf(index);
  const c = colOf(index);
  const result: number[] = [];
  if (r > 0) result.push(indexOf(r - 1, c));
  if (r < 8) result.push(indexOf(r + 1, c));
  if (c > 0) result.push(indexOf(r, c - 1));
  if (c < 8) result.push(indexOf(r, c + 1));
  return result;
}

/** Bitmask of valid candidate digits (bits 1..9) for cell `idx`. */
function candidateMask(board: number[], idx: number): number {
  let used = 0;
  for (const peer of PEERS[idx]) {
    const val = board[peer];
    if (val !== 0) {
      used |= 1 << val;
    }
  }
  // Bits 1..9 set = 0b1111111110 = 0x3fe
  return 0x3fe & ~used;
}

function popcount(mask: number): number {
  let count = 0;
  let m = mask;
  while (m !== 0) {
    m &= m - 1;
    count++;
  }
  return count;
}

/** Generates a complete valid 9x9 Sudoku solution. */
export function generateCompleteBoard(): number[] {
  const board = new Array<number>(TOTAL_CELLS).fill(0);

  // Fill the three independent diagonal 3x3 boxes randomly for instant variety.
  for (let box = 0; box < 3; box++) {
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let k = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        board[indexOf(box * 3 + r, box * 3 + c)] = digits[k++];
      }
    }
  }

  function fill(): boolean {
    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (board[i] !== 0) continue;
      const mask = candidateMask(board, i);
      const count = popcount(mask);
      if (count === 0) return false;
      if (count < bestCount) {
        bestCount = count;
        bestIdx = i;
        bestMask = mask;
        if (count === 1) break;
      }
    }

    if (bestIdx === -1) return true;

    const candidates: number[] = [];
    for (let d = 1; d <= 9; d++) {
      if (bestMask & (1 << d)) candidates.push(d);
    }

    for (const digit of shuffle(candidates)) {
      board[bestIdx] = digit;
      if (fill()) return true;
      board[bestIdx] = 0;
    }
    return false;
  }

  fill();
  return board;
}

/** Counts solutions up to `limit` using MRV backtracking. */
export function countSolutions(inputBoard: number[], limit = 2): number {
  const board = [...inputBoard];
  let solutions = 0;

  function search(): void {
    if (solutions >= limit) return;

    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let i = 0; i < TOTAL_CELLS; i++) {
      if (board[i] !== 0) continue;
      const mask = candidateMask(board, i);
      const count = popcount(mask);
      if (count === 0) return;
      if (count < bestCount) {
        bestCount = count;
        bestIdx = i;
        bestMask = mask;
        if (count === 1) break;
      }
    }

    if (bestIdx === -1) {
      solutions++;
      return;
    }

    for (let d = 1; d <= 9; d++) {
      if (bestMask & (1 << d)) {
        board[bestIdx] = d;
        search();
        board[bestIdx] = 0;
        if (solutions >= limit) return;
      }
    }
  }

  search();
  return solutions;
}

const CLASSIC_TARGET_BLANKS: Record<Difficulty, number> = {
  easy: 36,
  medium: 45,
  hard: 51,
  expert: 56,
};

/** Generates a Classic Sudoku puzzle with a guaranteed unique solution. */
export function generateClassicPuzzle(difficulty: Difficulty): BoardPuzzle {
  const solution = generateCompleteBoard();
  const givens = [...solution];
  const targetBlanks = CLASSIC_TARGET_BLANKS[difficulty];
  const order = shuffle(Array.from({ length: TOTAL_CELLS }, (_, i) => i));

  let blanks = 0;
  for (const idx of order) {
    if (blanks >= targetBlanks) break;
    const backup = givens[idx];
    givens[idx] = 0;

    if (countSolutions(givens, 2) === 1) {
      blanks++;
    } else {
      givens[idx] = backup;
    }
  }

  return {
    mode: 'classic',
    difficulty,
    solution,
    givens,
    cages: [],
    cellToCage: new Array<number>(TOTAL_CELLS).fill(-1),
  };
}

const KILLER_SIZE_WEIGHTS: Record<Difficulty, number[]> = {
  easy: [2, 2, 2, 3, 3],
  medium: [2, 2, 3, 3, 4],
  hard: [2, 3, 3, 4, 4],
  expert: [2, 3, 4, 4, 5],
};

const KILLER_GIVENS_COUNT: Record<Difficulty, number> = {
  easy: 28,
  medium: 16,
  hard: 6,
  expert: 0,
};

/** Assigns colors 0..4 so no two orthogonally adjacent cages share the same color. */
function colorCages(cages: Cage[], cellToCage: number[]): void {
  const adjacency: Set<number>[] = cages.map(() => new Set<number>());

  for (let idx = 0; idx < TOTAL_CELLS; idx++) {
    const cId = cellToCage[idx];
    for (const neighbor of orthogonalNeighbors(idx)) {
      const nId = cellToCage[neighbor];
      if (nId !== cId) {
        adjacency[cId].add(nId);
      }
    }
  }

  // Order cages by descending degree for reliable 5-coloring on planar graphs.
  const order = cages
    .map((c) => c.id)
    .sort((a, b) => adjacency[b].size - adjacency[a].size);

  const colors = new Array<number>(cages.length).fill(-1);
  for (const id of order) {
    const used = new Set<number>();
    for (const neighborId of adjacency[id]) {
      if (colors[neighborId] !== -1) used.add(colors[neighborId]);
    }
    let chosen = 0;
    while (used.has(chosen) && chosen < 4) {
      chosen++;
    }
    colors[id] = chosen;
    cages[id].colorIndex = chosen;
  }
}

/** Generates a Math (Killer) Sudoku puzzle where contiguous cages sum to target values. */
export function generateKillerPuzzle(difficulty: Difficulty): BoardPuzzle {
  const solution = generateCompleteBoard();
  const cellToCage = new Array<number>(TOTAL_CELLS).fill(-1);
  const rawCages: number[][] = [];
  const sizePool = KILLER_SIZE_WEIGHTS[difficulty];
  const unvisitedOrder = shuffle(Array.from({ length: TOTAL_CELLS }, (_, i) => i));

  for (const startCell of unvisitedOrder) {
    if (cellToCage[startCell] !== -1) continue;

    const targetSize = sizePool[Math.floor(Math.random() * sizePool.length)];
    const cageCells: number[] = [startCell];
    const cageDigits = new Set<number>([solution[startCell]]);
    const cageId = rawCages.length;
    cellToCage[startCell] = cageId;

    while (cageCells.length < targetSize) {
      // Collect unassigned orthogonal neighbors whose digit does not duplicate inside this cage.
      const frontier = new Set<number>();
      for (const cell of cageCells) {
        for (const neighbor of orthogonalNeighbors(cell)) {
          if (cellToCage[neighbor] === -1 && !cageDigits.has(solution[neighbor])) {
            frontier.add(neighbor);
          }
        }
      }

      if (frontier.size === 0) break;
      const choices = Array.from(frontier);
      const next = choices[Math.floor(Math.random() * choices.length)];
      cageCells.push(next);
      cageDigits.add(solution[next]);
      cellToCage[next] = cageId;
    }

    rawCages.push(cageCells);
  }

  // Merge single-cell cages into an adjacent small cage when no duplicate digit conflict exists.
  for (let i = 0; i < rawCages.length; i++) {
    if (rawCages[i].length !== 1) continue;
    const loneCell = rawCages[i][0];
    const loneDigit = solution[loneCell];

    const neighborCageIds = shuffle(
      Array.from(
        new Set(
          orthogonalNeighbors(loneCell)
            .map((n) => cellToCage[n])
            .filter((cid) => cid !== i && rawCages[cid].length > 0 && rawCages[cid].length <= 4)
        )
      )
    );

    for (const targetId of neighborCageIds) {
      const targetDigits = new Set(rawCages[targetId].map((c) => solution[c]));
      if (!targetDigits.has(loneDigit)) {
        rawCages[targetId].push(loneCell);
        rawCages[i] = [];
        cellToCage[loneCell] = targetId;
        break;
      }
    }
  }

  // Compact cage IDs and sort each cage's cells ascending so cells[0] is top-left anchor.
  const cages: Cage[] = [];
  const compactCellToCage = new Array<number>(TOTAL_CELLS).fill(-1);

  for (const cells of rawCages) {
    if (cells.length === 0) continue;
    const id = cages.length;
    const sortedCells = [...cells].sort((a, b) => a - b);
    const targetSum = sortedCells.reduce((acc, idx) => acc + solution[idx], 0);
    cages.push({
      id,
      cells: sortedCells,
      targetSum,
      colorIndex: 0,
    });
    for (const idx of sortedCells) {
      compactCellToCage[idx] = id;
    }
  }

  colorCages(cages, compactCellToCage);

  // Pre-fill helpful givens for Easy/Medium/Hard while keeping at least 1 blank in every multi-cell cage.
  const givens = new Array<number>(TOTAL_CELLS).fill(0);
  const desiredGivens = KILLER_GIVENS_COUNT[difficulty];
  if (desiredGivens > 0) {
    const cageFilledCounts = new Array<number>(cages.length).fill(0);
    const candidateCells = shuffle(Array.from({ length: TOTAL_CELLS }, (_, i) => i));
    let placed = 0;

    for (const idx of candidateCells) {
      if (placed >= desiredGivens) break;
      const cage = cages[compactCellToCage[idx]];
      // Leave at least 1 cell empty in multi-cell cages so every cage remains an active sum puzzle.
      if (cage.cells.length > 1 && cageFilledCounts[cage.id] + 1 >= cage.cells.length) {
        continue;
      }
      givens[idx] = solution[idx];
      cageFilledCounts[cage.id]++;
      placed++;
    }
  }

  return {
    mode: 'killer',
    difficulty,
    solution,
    givens,
    cages,
    cellToCage: compactCellToCage,
  };
}

export function generatePuzzle(mode: GameMode, difficulty: Difficulty): BoardPuzzle {
  return mode === 'killer'
    ? generateKillerPuzzle(difficulty)
    : generateClassicPuzzle(difficulty);
}
