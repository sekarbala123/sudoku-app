import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  calculateCompletionBonus,
  calculateStars,
  evaluateNewBadges,
  getTotalWins,
} from '../engine/scoring';
import {
  Difficulty,
  GameMode,
  GameStats,
  SavedGame,
  ScoreRecord,
  statsKey,
  VictorySummary,
} from '../engine/types';

const ACTIVE_GAME_KEY = 'sudoku_active_game_v1';
const STATS_KEY = 'sudoku_stats_v1';

export const EMPTY_STATS: GameStats = {
  bestTimes: {},
  highScores: {},
  gamesWon: {},
  totalPoints: 0,
  totalStars: 0,
  currentStreak: 0,
  bestStreak: 0,
  unlockedBadges: [],
  topRuns: [],
};

export async function loadSavedGame(): Promise<SavedGame | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGame;
    if (!parsed?.puzzle?.solution || parsed.puzzle.solution.length !== 81) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveActiveGame(game: SavedGame): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(game));
  } catch {
    // Non-fatal: ignore storage quota or private-mode failures.
  }
}

export async function loadStats(): Promise<GameStats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    if (!raw) return EMPTY_STATS;
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      bestTimes: parsed.bestTimes ?? {},
      highScores: parsed.highScores ?? {},
      gamesWon: parsed.gamesWon ?? {},
      totalPoints: parsed.totalPoints ?? 0,
      totalStars: parsed.totalStars ?? 0,
      currentStreak: parsed.currentStreak ?? 0,
      bestStreak: parsed.bestStreak ?? 0,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      topRuns: Array.isArray(parsed.topRuns) ? parsed.topRuns : [],
    };
  } catch {
    return EMPTY_STATS;
  }
}

export async function recordWin(params: {
  mode: GameMode;
  difficulty: Difficulty;
  baseScore: number;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  maxCombo: number;
}): Promise<{ stats: GameStats; summary: VictorySummary }> {
  const { mode, difficulty, baseScore, elapsedSeconds, mistakes, hintsUsed, maxCombo } = params;
  const current = await loadStats();
  const key = statsKey(mode, difficulty);

  const { speedBonus, flawlessBonus } = calculateCompletionBonus(
    mode,
    difficulty,
    elapsedSeconds,
    mistakes,
    hintsUsed
  );
  const finalScore = Math.max(50, baseScore + speedBonus + flawlessBonus);
  const stars = calculateStars(mistakes, hintsUsed);

  const prevBestTime = current.bestTimes[key];
  const isNewBestTime = prevBestTime === undefined || elapsedSeconds < prevBestTime;

  const prevHighScore = current.highScores[key];
  const isNewHighScore = prevHighScore === undefined || finalScore > prevHighScore;

  const nextStreak = current.currentStreak + 1;
  const nextBestStreak = Math.max(current.bestStreak, nextStreak);
  const totalWinsAfter = getTotalWins(current) + 1;

  const newlyUnlockedBadges = evaluateNewBadges(current.unlockedBadges, {
    mode,
    difficulty,
    finalScore,
    elapsedSeconds,
    mistakes,
    hintsUsed,
    maxCombo,
    totalWinsAfter,
    currentStreakAfter: nextStreak,
  });

  const newRun: ScoreRecord = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    mode,
    difficulty,
    score: finalScore,
    stars,
    elapsedSeconds,
    mistakes,
    hintsUsed,
    playedAt: new Date().toISOString(),
  };

  const nextTopRuns = [...current.topRuns, newRun]
    .sort((a, b) => b.score - a.score || a.elapsedSeconds - b.elapsedSeconds)
    .slice(0, 10);

  const updated: GameStats = {
    bestTimes: {
      ...current.bestTimes,
      [key]: isNewBestTime ? elapsedSeconds : prevBestTime,
    },
    highScores: {
      ...current.highScores,
      [key]: isNewHighScore ? finalScore : prevHighScore,
    },
    gamesWon: {
      ...current.gamesWon,
      [key]: (current.gamesWon[key] ?? 0) + 1,
    },
    totalPoints: current.totalPoints + finalScore,
    totalStars: current.totalStars + stars,
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    unlockedBadges: [...current.unlockedBadges, ...newlyUnlockedBadges],
    topRuns: nextTopRuns,
  };

  try {
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal
  }

  return {
    stats: updated,
    summary: {
      baseScore,
      speedBonus,
      flawlessBonus,
      finalScore,
      stars,
      isNewBestTime,
      isNewHighScore,
      newlyUnlockedBadges,
    },
  };
}
