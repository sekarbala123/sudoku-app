import {
  BadgeDefinition,
  BadgeId,
  Difficulty,
  GameMode,
  GameStats,
  RankInfo,
} from './types';

export const CELL_BASE_POINTS: Record<Difficulty, number> = {
  easy: 20,
  medium: 35,
  hard: 55,
  expert: 80,
};

export const FLAWLESS_BONUS: Record<Difficulty, number> = {
  easy: 300,
  medium: 500,
  hard: 800,
  expert: 1200,
};

/** Target par times (in seconds) for earning a speed bonus. */
export const PAR_SECONDS: Record<Difficulty, number> = {
  easy: 300,    // 5 min
  medium: 600,  // 10 min
  hard: 1080,   // 18 min
  expert: 1500, // 25 min
};

export const MISTAKE_PENALTY = 25;
export const HINT_PENALTY = 30;
export const CAGE_COMPLETE_BONUS = 50;

export const BADGES: BadgeDefinition[] = [
  {
    id: 'first_win',
    icon: '🎉',
    title: 'First Victory',
    description: 'Solve your very first Sudoku puzzle',
  },
  {
    id: 'flawless',
    icon: '💎',
    title: 'Flawless Mind',
    description: 'Win a game with 0 mistakes and 0 hints',
  },
  {
    id: 'speed_demon',
    icon: '⚡',
    title: 'Speed Demon',
    description: 'Solve Easy under 3:00 or Medium+ under 6:00',
  },
  {
    id: 'math_whiz',
    icon: '➕',
    title: 'Math Whiz',
    description: 'Complete your first Math Sudoku puzzle',
  },
  {
    id: 'math_master',
    icon: '🧮',
    title: 'Cage Master',
    description: 'Solve a Hard or Expert Math Sudoku',
  },
  {
    id: 'expert_conqueror',
    icon: '👑',
    title: 'Expert Conqueror',
    description: 'Beat Expert difficulty in any mode',
  },
  {
    id: 'streak_3',
    icon: '🔥',
    title: 'On Fire',
    description: 'Build a 3-game win streak',
  },
  {
    id: 'combo_15',
    icon: '🎯',
    title: 'Sharp Focus',
    description: 'Place 15 correct digits in a row without a mistake',
  },
  {
    id: 'ten_wins',
    icon: '🏅',
    title: 'Dedicated',
    description: 'Win 10 total puzzles',
  },
  {
    id: 'high_scorer',
    icon: '🌟',
    title: 'High Roller',
    description: 'Score 3,000+ points in a single game',
  },
];

const RANKS: Array<{ title: string; icon: string; minPoints: number }> = [
  { title: 'Novice', icon: '🌱', minPoints: 0 },
  { title: 'Solver', icon: '🧩', minPoints: 1000 },
  { title: 'Strategist', icon: '🎯', minPoints: 3500 },
  { title: 'Math Ace', icon: '🧮', minPoints: 8000 },
  { title: 'Master', icon: '🏅', minPoints: 15000 },
  { title: 'Grandmaster', icon: '👑', minPoints: 30000 },
];

/** Points earned for placing a single correct digit (including combo & killer multiplier). */
export function calculateCellScore(
  mode: GameMode,
  difficulty: Difficulty,
  comboAfterMove: number
): number {
  const base = CELL_BASE_POINTS[difficulty];
  const comboBonus = Math.min(Math.max(0, comboAfterMove - 1), 10) * 5;
  const raw = base + comboBonus;
  return mode === 'killer' ? Math.round(raw * 1.25) : raw;
}

/** End-of-game bonuses awarded on completion. */
export function calculateCompletionBonus(
  mode: GameMode,
  difficulty: Difficulty,
  elapsedSeconds: number,
  mistakes: number,
  hintsUsed: number
): { speedBonus: number; flawlessBonus: number } {
  const modeMult = mode === 'killer' ? 1.25 : 1;
  const par = PAR_SECONDS[difficulty];
  const savedSeconds = Math.max(0, par - elapsedSeconds);
  const speedBonus = Math.round((savedSeconds / par) * 400 * modeMult);

  const flawlessBonus =
    mistakes === 0 && hintsUsed === 0
      ? Math.round(FLAWLESS_BONUS[difficulty] * modeMult)
      : 0;

  return { speedBonus, flawlessBonus };
}

/** 1–3 star rating based on accuracy and hints. */
export function calculateStars(mistakes: number, hintsUsed: number): number {
  if (mistakes <= 1 && hintsUsed === 0) return 3;
  if (mistakes <= 3 && hintsUsed <= 2) return 2;
  return 1;
}

/** Computes player rank & progress bar toward next rank. */
export function getPlayerRank(totalPoints: number): RankInfo {
  let idx = 0;
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (totalPoints >= RANKS[i].minPoints) {
      idx = i;
      break;
    }
  }
  const current = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const progress = next
    ? Math.min(1, Math.max(0, (totalPoints - current.minPoints) / (next.minPoints - current.minPoints)))
    : 1;

  return {
    title: current.title,
    icon: current.icon,
    minPoints: current.minPoints,
    nextPoints: next ? next.minPoints : null,
    progress,
  };
}

export interface CompletedRunContext {
  mode: GameMode;
  difficulty: Difficulty;
  finalScore: number;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  maxCombo: number;
  totalWinsAfter: number;
  currentStreakAfter: number;
}

/** Returns any newly earned badge IDs for a completed run. */
export function evaluateNewBadges(
  existingBadges: BadgeId[],
  run: CompletedRunContext
): BadgeId[] {
  const already = new Set<BadgeId>(existingBadges);
  const earned: BadgeId[] = [];
  const grant = (id: BadgeId) => {
    if (!already.has(id)) {
      already.add(id);
      earned.push(id);
    }
  };

  grant('first_win');
  if (run.mistakes === 0 && run.hintsUsed === 0) grant('flawless');
  if (
    (run.difficulty === 'easy' && run.elapsedSeconds <= 180) ||
    (run.difficulty !== 'easy' && run.elapsedSeconds <= 360)
  ) {
    grant('speed_demon');
  }
  if (run.mode === 'killer') grant('math_whiz');
  if (run.mode === 'killer' && (run.difficulty === 'hard' || run.difficulty === 'expert')) {
    grant('math_master');
  }
  if (run.difficulty === 'expert') grant('expert_conqueror');
  if (run.currentStreakAfter >= 3) grant('streak_3');
  if (run.maxCombo >= 15) grant('combo_15');
  if (run.totalWinsAfter >= 10) grant('ten_wins');
  if (run.finalScore >= 3000) grant('high_scorer');

  return earned;
}

export function getBadgeById(id: BadgeId): BadgeDefinition | undefined {
  return BADGES.find((b) => b.id === id);
}

export function getTotalWins(stats: GameStats): number {
  return Object.values(stats.gamesWon).reduce((sum, n) => sum + n, 0);
}
