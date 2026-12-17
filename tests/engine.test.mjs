import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countSolutions,
  generateClassicPuzzle,
  generateCompleteBoard,
  generateKillerPuzzle,
  orthogonalNeighbors,
  TOTAL_CELLS,
} from '../.tmp-test/sudoku.js';
import { DIFFICULTIES } from '../.tmp-test/types.js';
import {
  getCageStatus,
  getCellConflicts,
  getCompletedUnits,
  getRemainingDigitCounts,
  getUnitCells,
  isBoardSolved,
  prunePeerNotes,
} from '../.tmp-test/validation.js';
import {
  calculateCellScore,
  calculateCompletionBonus,
  calculateStars,
  evaluateNewBadges,
  getPlayerRank,
} from '../.tmp-test/scoring.js';

function isValidCompleteSudoku(board) {
  if (board.length !== TOTAL_CELLS) return false;
  for (let i = 0; i < 9; i++) {
    const row = new Set();
    const col = new Set();
    const box = new Set();
    for (let j = 0; j < 9; j++) {
      row.add(board[i * 9 + j]);
      col.add(board[j * 9 + i]);
      const br = Math.floor(i / 3) * 3 + Math.floor(j / 3);
      const bc = (i % 3) * 3 + (j % 3);
      box.add(board[br * 9 + bc]);
    }
    if (row.size !== 9 || col.size !== 9 || box.size !== 9) return false;
  }
  return board.every((d) => d >= 1 && d <= 9);
}

test('generateCompleteBoard produces valid 9x9 Sudoku solutions', () => {
  for (let i = 0; i < 5; i++) {
    const board = generateCompleteBoard();
    assert.equal(isValidCompleteSudoku(board), true);
  }
});

test('generateClassicPuzzle produces unique-solution puzzles for all 4 levels', () => {
  const minBlanks = { easy: 30, medium: 40, hard: 46, expert: 50 };
  for (const difficulty of DIFFICULTIES) {
    const puzzle = generateClassicPuzzle(difficulty);
    assert.equal(puzzle.mode, 'classic');
    assert.equal(puzzle.difficulty, difficulty);
    assert.equal(isValidCompleteSudoku(puzzle.solution), true);
    assert.equal(countSolutions(puzzle.givens, 2), 1);

    const blanks = puzzle.givens.filter((v) => v === 0).length;
    assert.ok(
      blanks >= minBlanks[difficulty],
      `Expected >= ${minBlanks[difficulty]} blanks for ${difficulty}, got ${blanks}`
    );
    assert.equal(isBoardSolved(puzzle, puzzle.solution), true);
    assert.equal(isBoardSolved(puzzle, puzzle.givens), false);
  }
});

test('generateKillerPuzzle partitions all 81 cells into valid contiguous no-duplicate cages', () => {
  for (const difficulty of DIFFICULTIES) {
    const puzzle = generateKillerPuzzle(difficulty);
    assert.equal(puzzle.mode, 'killer');
    assert.equal(isValidCompleteSudoku(puzzle.solution), true);

    const covered = new Set();
    let totalSum = 0;

    for (const cage of puzzle.cages) {
      assert.ok(cage.cells.length >= 1 && cage.cells.length <= 5);
      for (let i = 1; i < cage.cells.length; i++) {
        assert.ok(cage.cells[i] > cage.cells[i - 1]);
      }

      // Verify connectivity via BFS
      const cageSet = new Set(cage.cells);
      const visited = new Set([cage.cells[0]]);
      const queue = [cage.cells[0]];
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const n of orthogonalNeighbors(cur)) {
          if (cageSet.has(n) && !visited.has(n)) {
            visited.add(n);
            queue.push(n);
          }
        }
      }
      assert.equal(visited.size, cage.cells.length, 'Cage cells must be orthogonally contiguous');

      // Verify no duplicate solution digits inside a cage and accurate targetSum
      const digits = new Set();
      let sum = 0;
      for (const idx of cage.cells) {
        covered.add(idx);
        assert.equal(puzzle.cellToCage[idx], cage.id);
        digits.add(puzzle.solution[idx]);
        sum += puzzle.solution[idx];
      }
      assert.equal(digits.size, cage.cells.length, 'Killer cage must not contain duplicate digits');
      assert.equal(sum, cage.targetSum);
      totalSum += cage.targetSum;
    }

    assert.equal(covered.size, TOTAL_CELLS);
    assert.equal(totalSum, 405);
    assert.equal(isBoardSolved(puzzle, puzzle.solution), true);

    const givensCount = puzzle.givens.filter((v) => v !== 0).length;
    if (difficulty === 'expert') {
      assert.equal(givensCount, 0);
    } else {
      assert.ok(givensCount > 0);
    }
  }
});

test('Killer validation detects over-sum, wrong final sum, and duplicate digits in cage', () => {
  const puzzle = generateKillerPuzzle('medium');
  const multiCage = puzzle.cages.find((c) => c.cells.length >= 2);
  assert.ok(multiCage);

  // Duplicate digit inside cage
  const dupBoard = new Array(TOTAL_CELLS).fill(0);
  dupBoard[multiCage.cells[0]] = 5;
  dupBoard[multiCage.cells[1]] = 5;
  const dupStatus = getCageStatus(multiCage, dupBoard);
  assert.equal(dupStatus.hasDuplicate, true);
  const dupConflicts = getCellConflicts(puzzle, dupBoard);
  assert.equal(dupConflicts.has(multiCage.cells[0]), true);
  assert.equal(dupConflicts.has(multiCage.cells[1]), true);

  // Wrong completed sum
  const wrongBoard = [...puzzle.solution];
  const cell0 = multiCage.cells[0];
  wrongBoard[cell0] = (wrongBoard[cell0] % 9) + 1;
  const wrongStatus = getCageStatus(multiCage, wrongBoard);
  assert.equal(wrongStatus.isComplete, true);
  assert.equal(wrongStatus.isSatisfied, false);
  assert.equal(getCellConflicts(puzzle, wrongBoard).has(cell0), true);
  assert.equal(isBoardSolved(puzzle, wrongBoard), false);
});

test('prunePeerNotes and getRemainingDigitCounts behave accurately', () => {
  const puzzle = generateClassicPuzzle('easy');
  const notes = Array.from({ length: TOTAL_CELLS }, () => [1, 2, 3]);
  const pruned = prunePeerNotes(notes, 0, 2, puzzle);

  assert.deepEqual(pruned[0], []);
  assert.deepEqual(pruned[1], [1, 3]);
  assert.deepEqual(pruned[9], [1, 3]);
  assert.deepEqual(pruned[10], [1, 3]);
  assert.deepEqual(pruned[80], [1, 2, 3]);

  const counts = getRemainingDigitCounts(puzzle.solution);
  for (let d = 1; d <= 9; d++) {
    assert.equal(counts[d], 0);
  }
});

test('Instant check immediately flags wrong guesses even without peer collisions', () => {
  const puzzle = generateClassicPuzzle('expert');
  const emptyIdx = puzzle.givens.findIndex((v) => v === 0);
  assert.ok(emptyIdx >= 0);

  // Pick a digit that is NOT the solution and NOT currently in any peer of emptyIdx
  const board = [...puzzle.givens];
  const solutionDigit = puzzle.solution[emptyIdx];
  let sneakyWrongDigit = 0;
  for (let d = 1; d <= 9; d++) {
    if (d === solutionDigit) continue;
    board[emptyIdx] = d;
    if (getCellConflicts(puzzle, board, false).size === 0) {
      sneakyWrongDigit = d;
      break;
    }
  }

  // Even if no peer conflict exists, Instant Check (true) catches the wrong guess immediately
  if (sneakyWrongDigit !== 0) {
    board[emptyIdx] = sneakyWrongDigit;
    assert.equal(getCellConflicts(puzzle, board, false).has(emptyIdx), false);
    assert.equal(getCellConflicts(puzzle, board, true).has(emptyIdx), true);
  }

  // Entering the true solution digit never triggers a conflict
  board[emptyIdx] = solutionDigit;
  assert.equal(getCellConflicts(puzzle, board, true).has(emptyIdx), false);
});

test('Scoring, star ratings, player ranks, and reward badges compute accurately', () => {
  assert.ok(calculateCellScore('killer', 'expert', 5) > calculateCellScore('classic', 'expert', 5));
  assert.ok(calculateCellScore('classic', 'medium', 6) > calculateCellScore('classic', 'medium', 1));

  assert.equal(calculateStars(0, 0), 3);
  assert.equal(calculateStars(1, 0), 3);
  assert.equal(calculateStars(2, 1), 2);
  assert.equal(calculateStars(5, 3), 1);

  const bonus = calculateCompletionBonus('killer', 'hard', 300, 0, 0);
  assert.ok(bonus.speedBonus > 0);
  assert.ok(bonus.flawlessBonus > 0);

  assert.equal(getPlayerRank(0).title, 'Novice');
  assert.equal(getPlayerRank(1500).title, 'Solver');
  assert.equal(getPlayerRank(35000).title, 'Grandmaster');

  const badges = evaluateNewBadges([], {
    mode: 'killer',
    difficulty: 'expert',
    finalScore: 3400,
    elapsedSeconds: 320,
    mistakes: 0,
    hintsUsed: 0,
    maxCombo: 18,
    totalWinsAfter: 1,
    currentStreakAfter: 3,
  });
  for (const expected of [
    'first_win',
    'flawless',
    'speed_demon',
    'math_whiz',
    'math_master',
    'expert_conqueror',
    'streak_3',
    'combo_15',
    'high_scorer',
  ]) {
    assert.ok(badges.includes(expected), `Expected badge ${expected}`);
  }
});

test('getCompletedUnits detects completed rows, columns, and 3x3 boxes accurately', () => {
  const puzzle = generateClassicPuzzle('easy');
  const board = new Array(TOTAL_CELLS).fill(0);

  // Fill row 0 and box 0 with solution digits
  for (const idx of getUnitCells('row', 0)) board[idx] = puzzle.solution[idx];
  for (const idx of getUnitCells('box', 0)) board[idx] = puzzle.solution[idx];

  const units = getCompletedUnits(puzzle, board, true);
  assert.deepEqual(units.rows, [0]);
  assert.deepEqual(units.boxes, [0]);
  assert.deepEqual(units.cols, []);

  // All 9 rows, cols, boxes detected on solved board
  const fullUnits = getCompletedUnits(puzzle, puzzle.solution, true);
  assert.equal(fullUnits.rows.length, 9);
  assert.equal(fullUnits.cols.length, 9);
  assert.equal(fullUnits.boxes.length, 9);
});
