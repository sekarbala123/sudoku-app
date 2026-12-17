export type GameMode = 'classic' | 'killer';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
};

export const MODE_LABELS: Record<GameMode, string> = {
  classic: 'Classic',
  killer: 'Math Sudoku',
};

export interface Cage {
  id: number;
  /** Flat indices (0..80) sorted ascending; cells[0] is the top-most, left-most anchor cell. */
  cells: number[];
  targetSum: number;
  /** Palette index (0..4), graph-colored so adjacent cages use distinct tints. */
  colorIndex: number;
}

export interface BoardPuzzle {
  mode: GameMode;
  difficulty: Difficulty;
  /** Full valid 9x9 solution (length 81, digits 1..9). */
  solution: number[];
  /** Starting clues (length 81, 0 = empty, 1..9 = fixed given). */
  givens: number[];
  /** Killer Sudoku cages (empty in classic mode). */
  cages: Cage[];
  /** Length-81 lookup from cell index to cage id (-1 in classic mode). */
  cellToCage: number[];
}

export interface CageStatus {
  cageId: number;
  targetSum: number;
  currentSum: number;
  remaining: number;
  filledCount: number;
  totalCount: number;
  hasDuplicate: boolean;
  isOver: boolean;
  isComplete: boolean;
  isSatisfied: boolean;
}

export interface MoveSnapshot {
  values: number[];
  notes: number[][];
}

export type BadgeId =
  | 'first_win'
  | 'flawless'
  | 'speed_demon'
  | 'math_whiz'
  | 'math_master'
  | 'expert_conqueror'
  | 'streak_3'
  | 'combo_15'
  | 'ten_wins'
  | 'high_scorer';

export interface BadgeDefinition {
  id: BadgeId;
  icon: string;
  title: string;
  description: string;
}

export interface RankInfo {
  title: string;
  icon: string;
  minPoints: number;
  nextPoints: number | null;
  progress: number; // 0..1
}

export interface ScoreRecord {
  id: string;
  mode: GameMode;
  difficulty: Difficulty;
  score: number;
  stars: number; // 1..3
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  playedAt: string; // ISO timestamp
}

export interface VictorySummary {
  baseScore: number;
  speedBonus: number;
  flawlessBonus: number;
  finalScore: number;
  stars: number;
  isNewBestTime: boolean;
  isNewHighScore: boolean;
  newlyUnlockedBadges: BadgeId[];
}

export interface SavedGame {
  puzzle: BoardPuzzle;
  values: number[];
  notes: number[][];
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  completed: boolean;
  score?: number;
  combo?: number;
  maxCombo?: number;
  scoredCells?: number[];
  scoredCages?: number[];
  instantCheck?: boolean;
}

export interface GameStats {
  bestTimes: Record<string, number>;
  highScores: Record<string, number>;
  gamesWon: Record<string, number>;
  totalPoints: number;
  totalStars: number;
  currentStreak: number;
  bestStreak: number;
  unlockedBadges: BadgeId[];
  topRuns: ScoreRecord[];
}

export function statsKey(mode: GameMode, difficulty: Difficulty): string {
  return `${mode}_${difficulty}`;
}
