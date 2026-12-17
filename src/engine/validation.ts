import { boxOf, colOf, indexOf, PEERS, rowOf, TOTAL_CELLS } from './sudoku';
import { BoardPuzzle, Cage, CageStatus } from './types';

/** Computes live math progress and validity for a Killer Sudoku cage. */
export function getCageStatus(cage: Cage, values: number[]): CageStatus {
  let currentSum = 0;
  let filledCount = 0;
  const seen = new Set<number>();
  let hasDuplicate = false;

  for (const idx of cage.cells) {
    const v = values[idx];
    if (v !== 0) {
      currentSum += v;
      filledCount++;
      if (seen.has(v)) {
        hasDuplicate = true;
      }
      seen.add(v);
    }
  }

  const totalCount = cage.cells.length;
  const isComplete = filledCount === totalCount;
  const isOver = currentSum > cage.targetSum;
  const isSatisfied = isComplete && currentSum === cage.targetSum && !hasDuplicate;

  return {
    cageId: cage.id,
    targetSum: cage.targetSum,
    currentSum,
    remaining: cage.targetSum - currentSum,
    filledCount,
    totalCount,
    hasDuplicate,
    isOver,
    isComplete,
    isSatisfied,
  };
}

/**
 * Returns indices of all cells that currently violate rules.
 * When `checkAgainstSolution` is true (default), also flags any user-entered digit
 * that does not match `puzzle.solution[i]` immediately so bad assumptions are caught early.
 */
export function getCellConflicts(
  puzzle: BoardPuzzle,
  values: number[],
  checkAgainstSolution = true
): Set<number> {
  const conflicts = new Set<number>();

  // 0. Instant check against known solution for user-entered cells
  if (checkAgainstSolution) {
    for (let i = 0; i < TOTAL_CELLS; i++) {
      const val = values[i];
      if (val !== 0 && puzzle.givens[i] === 0 && val !== puzzle.solution[i]) {
        conflicts.add(i);
      }
    }
  }

  // 1. Classic row / column / 3x3 box duplicate check
  for (let i = 0; i < TOTAL_CELLS; i++) {
    const val = values[i];
    if (val === 0) continue;
    for (const peer of PEERS[i]) {
      if (values[peer] === val) {
        conflicts.add(i);
        conflicts.add(peer);
      }
    }
  }

  // 2. Killer Sudoku cage rules: no duplicates within a cage + sum must match target
  if (puzzle.mode === 'killer') {
    for (const cage of puzzle.cages) {
      const status = getCageStatus(cage, values);
      const sumBroken = status.isOver || (status.isComplete && status.currentSum !== status.targetSum);

      if (sumBroken) {
        for (const idx of cage.cells) {
          if (values[idx] !== 0) conflicts.add(idx);
        }
      }

      if (status.hasDuplicate) {
        const counts = new Map<number, number[]>();
        for (const idx of cage.cells) {
          const v = values[idx];
          if (v === 0) continue;
          const list = counts.get(v) ?? [];
          list.push(idx);
          counts.set(v, list);
        }
        for (const indices of counts.values()) {
          if (indices.length > 1) {
            for (const idx of indices) conflicts.add(idx);
          }
        }
      }
    }
  }

  return conflicts;
}

/** True when all 81 cells are filled and zero rule conflicts exist (allows alternate valid killer solutions). */
export function isBoardSolved(puzzle: BoardPuzzle, values: number[]): boolean {
  for (let i = 0; i < TOTAL_CELLS; i++) {
    if (values[i] < 1 || values[i] > 9) return false;
  }
  return getCellConflicts(puzzle, values, false).size === 0;
}

/** Counts how many placements remain for each digit 1..9 (index 1..9). */
export function getRemainingDigitCounts(values: number[]): Record<number, number> {
  const counts: Record<number, number> = {
    1: 9,
    2: 9,
    3: 9,
    4: 9,
    5: 9,
    6: 9,
    7: 9,
    8: 9,
    9: 9,
  };
  for (const val of values) {
    if (val >= 1 && val <= 9) {
      counts[val] = Math.max(0, counts[val] - 1);
    }
  }
  return counts;
}

/** Removes `digit` from notes in peer cells (row, col, box, and same cage in killer mode). */
export function prunePeerNotes(
  notes: number[][],
  cellIndex: number,
  digit: number,
  puzzle: BoardPuzzle
): number[][] {
  const affected = new Set<number>(PEERS[cellIndex]);
  if (puzzle.mode === 'killer') {
    const cageId = puzzle.cellToCage[cellIndex];
    if (cageId >= 0) {
      for (const idx of puzzle.cages[cageId].cells) {
        affected.add(idx);
      }
    }
  }
  affected.add(cellIndex);

  return notes.map((cellNotes, idx) => {
    if (idx === cellIndex) return [];
    if (!affected.has(idx) || cellNotes.length === 0) return cellNotes;
    return cellNotes.filter((n) => n !== digit);
  });
}

/** Picks a safe cell to reveal for a Hint (prioritizes selected cell if empty/wrong). */
export function pickHintCell(
  puzzle: BoardPuzzle,
  values: number[],
  selectedCell: number | null
): number | null {
  if (
    selectedCell !== null &&
    puzzle.givens[selectedCell] === 0 &&
    values[selectedCell] !== puzzle.solution[selectedCell]
  ) {
    return selectedCell;
  }

  // Next prioritize any cell with an incorrect entry
  for (let i = 0; i < TOTAL_CELLS; i++) {
    if (puzzle.givens[i] === 0 && values[i] !== 0 && values[i] !== puzzle.solution[i]) {
      return i;
    }
  }

  // Otherwise pick the first empty cell
  const empties: number[] = [];
  for (let i = 0; i < TOTAL_CELLS; i++) {
    if (values[i] === 0) empties.push(i);
  }
  if (empties.length === 0) return null;
  return empties[Math.floor(Math.random() * empties.length)];
}

export interface CompletedUnits {
  rows: number[];
  cols: number[];
  boxes: number[];
}

/**
 * Returns row (0..8), column (0..8), and 3x3 box (0..8) indices that are completely
 * filled with zero rule conflicts (and matching solution when `checkAgainstSolution` is true).
 */
export function getCompletedUnits(
  puzzle: BoardPuzzle,
  values: number[],
  checkAgainstSolution = true
): CompletedUnits {
  const conflicts = getCellConflicts(puzzle, values, checkAgainstSolution);
  const rows: number[] = [];
  const cols: number[] = [];
  const boxes: number[] = [];

  for (let u = 0; u < 9; u++) {
    let rowOk = true;
    let colOk = true;
    let boxOk = true;
    const br = Math.floor(u / 3) * 3;
    const bc = (u % 3) * 3;

    for (let k = 0; k < 9; k++) {
      const rIdx = indexOf(u, k);
      if (values[rIdx] === 0 || conflicts.has(rIdx)) rowOk = false;

      const cIdx = indexOf(k, u);
      if (values[cIdx] === 0 || conflicts.has(cIdx)) colOk = false;

      const bIdx = indexOf(br + Math.floor(k / 3), bc + (k % 3));
      if (values[bIdx] === 0 || conflicts.has(bIdx)) boxOk = false;
    }

    if (rowOk) rows.push(u);
    if (colOk) cols.push(u);
    if (boxOk) boxes.push(u);
  }

  return { rows, cols, boxes };
}

/** Returns all 9 cell indices belonging to a given row, col, or 3x3 box. */
export function getUnitCells(type: 'row' | 'col' | 'box', unitIndex: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < TOTAL_CELLS; i++) {
    if (type === 'row' && rowOf(i) === unitIndex) result.push(i);
    else if (type === 'col' && colOf(i) === unitIndex) result.push(i);
    else if (type === 'box' && boxOf(i) === unitIndex) result.push(i);
  }
  return result;
}
