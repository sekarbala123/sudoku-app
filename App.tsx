import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CelebrationEvent, CelebrationOverlay } from './src/components/CelebrationOverlay';
import { NewGameModal } from './src/components/NewGameModal';
import { NumberPad } from './src/components/NumberPad';
import { ScoreboardModal } from './src/components/ScoreboardModal';
import { SudokuBoard } from './src/components/SudokuBoard';
import { VictoryModal } from './src/components/VictoryModal';
import {
  CAGE_COMPLETE_BONUS,
  calculateCellScore,
  HINT_PENALTY,
  MISTAKE_PENALTY,
} from './src/engine/scoring';
import { colOf, generatePuzzle, indexOf, rowOf, TOTAL_CELLS } from './src/engine/sudoku';
import {
  BoardPuzzle,
  DIFFICULTY_LABELS,
  Difficulty,
  GameMode,
  GameStats,
  MODE_LABELS,
  MoveSnapshot,
  VictorySummary,
} from './src/engine/types';
import {
  getCageStatus,
  getCellConflicts,
  getCompletedUnits,
  getRemainingDigitCounts,
  getUnitCells,
  isBoardSolved,
  pickHintCell,
  prunePeerNotes,
} from './src/engine/validation';
import {
  EMPTY_STATS,
  loadSavedGame,
  loadStats,
  recordWin,
  saveActiveGame,
} from './src/storage/gameStorage';
import { COLORS, formatTime } from './src/theme';

function emptyNotes(): number[][] {
  return Array.from({ length: TOTAL_CELLS }, () => []);
}

function triggerHaptic(type: 'light' | 'error' | 'success'): void {
  if (Platform.OS === 'web') return;
  if (type === 'light') {
    Haptics.selectionAsync().catch(() => {});
  } else if (type === 'error') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  } else {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
}

function SudokuScreen() {
  const [puzzle, setPuzzle] = useState<BoardPuzzle>(() => generatePuzzle('classic', 'easy'));
  const [values, setValues] = useState<number[]>(() => [...puzzle.givens]);
  const [notes, setNotes] = useState<number[][]>(() => emptyNotes());
  const [history, setHistory] = useState<MoveSnapshot[]>([]);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [instantCheck, setInstantCheck] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [scoredCells, setScoredCells] = useState<number[]>([]);
  const [scoredCages, setScoredCages] = useState<number[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [victorySummary, setVictorySummary] = useState<VictorySummary | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showScoreboardModal, setShowScoreboardModal] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const { width, height } = useWindowDimensions();
  const isWide = width >= 780 && height >= 520;
  const boardSize = isWide
    ? Math.min(width * 0.55, height - 40, 684)
    : Math.min(width - 24, height * 0.54, 540);

  const [lastPlacedCell, setLastPlacedCell] = useState<number | null>(null);
  const [lastMoveId, setLastMoveId] = useState(0);
  const [lastWrongCell, setLastWrongCell] = useState<number | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [flashCells, setFlashCells] = useState<Set<number>>(new Set());
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEvent | null>(null);
  const completedRowsRef = useRef<Set<number>>(new Set());
  const completedColsRef = useRef<Set<number>>(new Set());
  const completedBoxesRef = useRef<Set<number>>(new Set());
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scorePopupText, setScorePopupText] = useState<string | null>(null);
  const popupOpacity = useRef(new Animated.Value(0)).current;
  const popupY = useRef(new Animated.Value(0)).current;

  const triggerScorePopup = useCallback(
    (delta: number) => {
      if (delta === 0) return;
      setScorePopupText(delta > 0 ? `+${delta}` : `${delta}`);
      popupOpacity.setValue(1);
      popupY.setValue(0);
      Animated.parallel([
        Animated.timing(popupY, { toValue: -20, duration: 750, useNativeDriver: true }),
        Animated.timing(popupOpacity, { toValue: 0, duration: 750, useNativeDriver: true }),
      ]).start();
    },
    [popupOpacity, popupY]
  );

  const [stats, setStats] = useState<GameStats>(EMPTY_STATS);
  const [hydrated, setHydrated] = useState(false);

  // Register offline PWA service worker on web builds
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore in dev server mode where sw.js is not generated.
      });
    };
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register);
      return () => window.removeEventListener('load', register);
    }
  }, []);

  // Restore saved game & stats on app startup
  useEffect(() => {
    let active = true;
    (async () => {
      const [saved, savedStats] = await Promise.all([loadSavedGame(), loadStats()]);
      if (!active) return;
      setStats(savedStats);
      if (saved && !saved.completed) {
        setPuzzle(saved.puzzle);
        setValues(saved.values);
        setNotes(saved.notes.length === TOTAL_CELLS ? saved.notes : emptyNotes());
        setElapsedSeconds(saved.elapsedSeconds);
        setMistakes(saved.mistakes);
        setHintsUsed(saved.hintsUsed);
        setScore(saved.score ?? 0);
        setCombo(saved.combo ?? 0);
        setMaxCombo(saved.maxCombo ?? 0);
        setScoredCells(saved.scoredCells ?? []);
        setScoredCages(saved.scoredCages ?? []);
        setInstantCheck(saved.instantCheck ?? true);
        setCompleted(false);
        const initialUnits = getCompletedUnits(saved.puzzle, saved.values, saved.instantCheck ?? true);
        completedRowsRef.current = new Set(initialUnits.rows);
        completedColsRef.current = new Set(initialUnits.cols);
        completedBoxesRef.current = new Set(initialUnits.boxes);
      }
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auto-save active game state whenever board or timer updates
  useEffect(() => {
    if (!hydrated) return;
    saveActiveGame({
      puzzle,
      values,
      notes,
      elapsedSeconds,
      mistakes,
      hintsUsed,
      completed,
      score,
      combo,
      maxCombo,
      scoredCells,
      scoredCages,
      instantCheck,
    });
  }, [
    hydrated,
    puzzle,
    values,
    notes,
    elapsedSeconds,
    mistakes,
    hintsUsed,
    completed,
    score,
    combo,
    maxCombo,
    scoredCells,
    scoredCages,
    instantCheck,
  ]);

  // Game clock
  useEffect(() => {
    if (isPaused || completed || showNewModal || showScoreboardModal) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused, completed, showNewModal, showScoreboardModal]);

  const conflicts = useMemo(
    () => getCellConflicts(puzzle, values, instantCheck),
    [puzzle, values, instantCheck]
  );
  const remainingCounts = useMemo(() => getRemainingDigitCounts(values), [values]);

  const selectedCageStatus = useMemo(() => {
    if (puzzle.mode !== 'killer' || selectedCell === null) return null;
    const cageId = puzzle.cellToCage[selectedCell];
    if (cageId < 0) return null;
    return getCageStatus(puzzle.cages[cageId], values);
  }, [puzzle, selectedCell, values]);

  const startNewGame = useCallback((mode: GameMode, difficulty: Difficulty) => {
    const next = generatePuzzle(mode, difficulty);
    setPuzzle(next);
    setValues([...next.givens]);
    setNotes(emptyNotes());
    setHistory([]);
    setSelectedCell(null);
    setNotesMode(false);
    setElapsedSeconds(0);
    setMistakes(0);
    setHintsUsed(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setScoredCells([]);
    setScoredCages([]);
    setIsPaused(false);
    setCompleted(false);
    setVictorySummary(null);
    setShowNewModal(false);
    setShowVictoryModal(false);
    setCelebrationEvent(null);
    setFlashCells(new Set());
    completedRowsRef.current = new Set();
    completedColsRef.current = new Set();
    completedBoxesRef.current = new Set();
    triggerHaptic('light');
  }, []);

  const triggerFlash = useCallback((cells: number[]) => {
    if (cells.length === 0) return;
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashCells(new Set(cells));
    flashTimerRef.current = setTimeout(() => {
      setFlashCells(new Set());
    }, 950);
  }, []);

  const celebrateUnits = useCallback(
    (nextValues: number[], solved: boolean, cageJustCompleted: boolean) => {
      if (solved) {
        triggerFlash(Array.from({ length: TOTAL_CELLS }, (_, i) => i));
        setCelebrationEvent({
          id: Date.now(),
          kind: 'fireworks',
          message: '🎆 All Boxes Complete! Awesome Job!',
        });
        return;
      }

      const units = getCompletedUnits(puzzle, nextValues, instantCheck);
      const newRows = units.rows.filter((r) => !completedRowsRef.current.has(r));
      const newCols = units.cols.filter((c) => !completedColsRef.current.has(c));
      const newBoxes = units.boxes.filter((b) => !completedBoxesRef.current.has(b));

      newRows.forEach((r) => completedRowsRef.current.add(r));
      newCols.forEach((c) => completedColsRef.current.add(c));
      newBoxes.forEach((b) => completedBoxesRef.current.add(b));

      const cellsToFlash: number[] = [];
      newRows.forEach((r) => cellsToFlash.push(...getUnitCells('row', r)));
      newCols.forEach((c) => cellsToFlash.push(...getUnitCells('col', c)));
      newBoxes.forEach((b) => cellsToFlash.push(...getUnitCells('box', b)));

      if (cellsToFlash.length > 0) {
        triggerFlash(cellsToFlash);
      }

      if (newBoxes.length > 0) {
        setCelebrationEvent({
          id: Date.now(),
          kind: 'sparkle',
          message: newBoxes.length > 1 ? '🎉 Double Box! Amazing!' : '🌟 Great Box!',
        });
      } else if (newRows.length > 0 && newCols.length > 0) {
        setCelebrationEvent({
          id: Date.now(),
          kind: 'sparkle',
          message: '✨ Row & Column Combo!',
        });
      } else if (newRows.length > 0) {
        setCelebrationEvent({
          id: Date.now(),
          kind: 'sparkle',
          message: '✨ Super Row!',
        });
      } else if (newCols.length > 0) {
        setCelebrationEvent({
          id: Date.now(),
          kind: 'sparkle',
          message: '🎉 Awesome Column!',
        });
      } else if (cageJustCompleted) {
        setCelebrationEvent({
          id: Date.now(),
          kind: 'sparkle',
          message: '🧮 Nice Sum! +50',
        });
      }
    },
    [puzzle, instantCheck, triggerFlash]
  );

  const handleCompletionCheck = useCallback(
    async (
      nextValues: number[],
      nextScore: number,
      nextMistakes: number,
      nextHints: number,
      nextMaxCombo: number,
      cageJustCompleted = false
    ) => {
      const solved = isBoardSolved(puzzle, nextValues);
      celebrateUnits(nextValues, solved, cageJustCompleted);
      if (!solved) return;
      setCompleted(true);
      triggerHaptic('success');
      const result = await recordWin({
        mode: puzzle.mode,
        difficulty: puzzle.difficulty,
        baseScore: nextScore,
        elapsedSeconds,
        mistakes: nextMistakes,
        hintsUsed: nextHints,
        maxCombo: nextMaxCombo,
      });
      setStats(result.stats);
      setVictorySummary(result.summary);
      setShowVictoryModal(true);
    },
    [puzzle, elapsedSeconds, celebrateUnits]
  );

  const handleDigit = useCallback(
    (digit: number) => {
      if (isPaused || completed || selectedCell === null) return;
      if (puzzle.givens[selectedCell] !== 0) return;

      if (notesMode) {
        if (values[selectedCell] !== 0) return;
        setHistory((prev) => [...prev.slice(-49), { values, notes }]);
        setNotes((prev) => {
          const next = prev.map((arr) => [...arr]);
          const cur = next[selectedCell];
          next[selectedCell] = cur.includes(digit)
            ? cur.filter((d) => d !== digit)
            : [...cur, digit].sort((a, b) => a - b);
          return next;
        });
        triggerHaptic('light');
        return;
      }

      if (values[selectedCell] === digit) return;

      const nextValues = [...values];
      nextValues[selectedCell] = digit;
      const nextNotes = prunePeerNotes(notes, selectedCell, digit, puzzle);

      setHistory((prev) => [...prev.slice(-49), { values, notes }]);
      setValues(nextValues);
      setNotes(nextNotes);

      const nextConflicts = getCellConflicts(puzzle, nextValues, instantCheck);
      const isWrong = nextConflicts.has(selectedCell);

      if (isWrong) {
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        setCombo(0);
        setScore((prev) => Math.max(0, prev - MISTAKE_PENALTY));
        setLastWrongCell(selectedCell);
        setShakeTick((t) => t + 1);
        triggerScorePopup(-MISTAKE_PENALTY);
        triggerHaptic('error');
        return;
      }

      setLastPlacedCell(selectedCell);
      setLastMoveId((id) => id + 1);

      // Award placement points once per cell when matching the solution (or valid in rules-only)
      let nextScore = score;
      let nextCombo = combo;
      let nextMaxCombo = maxCombo;
      const isExact = digit === puzzle.solution[selectedCell];

      if (isExact && !scoredCells.includes(selectedCell)) {
        nextCombo = combo + 1;
        nextMaxCombo = Math.max(maxCombo, nextCombo);
        nextScore += calculateCellScore(puzzle.mode, puzzle.difficulty, nextCombo);
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setScoredCells((prev) => [...prev, selectedCell]);
      }

      // Killer Sudoku bonus when completing a cage accurately for the first time
      let cageJustCompleted = false;
      if (puzzle.mode === 'killer') {
        const cageId = puzzle.cellToCage[selectedCell];
        if (cageId >= 0 && !scoredCages.includes(cageId)) {
          const status = getCageStatus(puzzle.cages[cageId], nextValues);
          if (status.isSatisfied) {
            nextScore += CAGE_COMPLETE_BONUS;
            cageJustCompleted = true;
            setScoredCages((prev) => [...prev, cageId]);
          }
        }
      }

      if (nextScore !== score) {
        triggerScorePopup(nextScore - score);
        setScore(nextScore);
      }

      triggerHaptic('light');
      handleCompletionCheck(
        nextValues,
        nextScore,
        mistakes,
        hintsUsed,
        nextMaxCombo,
        cageJustCompleted
      );
    },
    [
      isPaused,
      completed,
      selectedCell,
      puzzle,
      notesMode,
      values,
      notes,
      instantCheck,
      mistakes,
      score,
      combo,
      maxCombo,
      scoredCells,
      scoredCages,
      hintsUsed,
      handleCompletionCheck,
      triggerScorePopup,
    ]
  );

  const handleErase = useCallback(() => {
    if (isPaused || completed || selectedCell === null) return;
    if (puzzle.givens[selectedCell] !== 0) return;
    if (values[selectedCell] === 0 && notes[selectedCell].length === 0) return;

    setHistory((prev) => [...prev.slice(-49), { values, notes }]);
    const nextValues = [...values];
    nextValues[selectedCell] = 0;
    const nextNotes = notes.map((arr, idx) => (idx === selectedCell ? [] : arr));
    setValues(nextValues);
    setNotes(nextNotes);
    triggerHaptic('light');
  }, [isPaused, completed, selectedCell, puzzle, values, notes]);

  const handleUndo = useCallback(() => {
    if (isPaused || completed || history.length === 0) return;
    const last = history[history.length - 1];
    setValues(last.values);
    setNotes(last.notes);
    setHistory((prev) => prev.slice(0, -1));
    triggerHaptic('light');
  }, [isPaused, completed, history]);

  const handleHint = useCallback(() => {
    if (isPaused || completed) return;
    const target = pickHintCell(puzzle, values, selectedCell);
    if (target === null) return;

    const correctDigit = puzzle.solution[target];
    const nextValues = [...values];
    nextValues[target] = correctDigit;
    const nextNotes = prunePeerNotes(notes, target, correctDigit, puzzle);
    const nextScore = Math.max(0, score - HINT_PENALTY);
    const nextHints = hintsUsed + 1;

    setHistory((prev) => [...prev.slice(-49), { values, notes }]);
    setSelectedCell(target);
    setValues(nextValues);
    setNotes(nextNotes);
    setHintsUsed(nextHints);
    setScore(nextScore);
    setCombo(0);
    // Mark hinted cell as already scored so erasing/re-entering doesn't grant points
    if (!scoredCells.includes(target)) {
      setScoredCells((prev) => [...prev, target]);
    }
    triggerHaptic('light');
    handleCompletionCheck(nextValues, nextScore, mistakes, nextHints, maxCombo);
  }, [
    isPaused,
    completed,
    puzzle,
    values,
    selectedCell,
    notes,
    score,
    hintsUsed,
    scoredCells,
    mistakes,
    maxCombo,
    handleCompletionCheck,
  ]);

  // Convenient keyboard navigation & input on Web / macOS app
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (showNewModal || showVictoryModal || showScoreboardModal) return;
      if (e.key >= '1' && e.key <= '9') {
        handleDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        handleErase();
      } else if (e.key.toLowerCase() === 'n') {
        setNotesMode((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        setSelectedCell((prev) => {
          const cur = prev ?? 0;
          let r = rowOf(cur);
          let c = colOf(cur);
          if (e.key === 'ArrowUp') r = (r + 8) % 9;
          if (e.key === 'ArrowDown') r = (r + 1) % 9;
          if (e.key === 'ArrowLeft') c = (c + 8) % 9;
          if (e.key === 'ArrowRight') c = (c + 1) % 9;
          return indexOf(r, c);
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewModal, showVictoryModal, showScoreboardModal, handleDigit, handleErase, handleUndo]);

  const topHeader = (
    <View style={[styles.topBar, !isWide && styles.narrowBlock]}>
      <View>
        <Text style={styles.appTitle}>Sudoku &amp; Math</Text>
        <View style={styles.badgeRow}>
          <Pressable onPress={() => setShowNewModal(true)} style={styles.levelPill}>
            <Text style={styles.levelPillText}>
              {DIFFICULTY_LABELS[puzzle.difficulty]} ▾
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setInstantCheck((v) => !v)}
            style={[styles.checkPill, instantCheck && styles.checkPillActive]}
          >
            <Text style={[styles.checkPillText, instantCheck && styles.checkPillTextActive]}>
              {instantCheck ? '✓ Instant Check' : 'Rules Only'}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.metaRight}>
        <Pressable
          onPress={() => setShowScoreboardModal(true)}
          style={styles.trophyBtn}
          accessibilityLabel="Open Scoreboard and Rewards"
        >
          <Text style={styles.trophyIcon}>🏆</Text>
          <Text style={styles.trophyLabel}>Board</Text>
        </Pressable>
        <Pressable
          onPress={() => !completed && setIsPaused((p) => !p)}
          style={styles.timerBtn}
        >
          <Text style={styles.metaLabel}>{isPaused ? 'Resume' : 'Time'}</Text>
          <Text style={styles.metaValue}>
            {isPaused ? '▶' : '⏸'} {formatTime(elapsedSeconds)}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const scoreStripView = (
    <View style={[styles.scoreStrip, !isWide && styles.narrowBlock]}>
      <View style={styles.scoreStat}>
        <Text style={styles.scoreStatLabel}>SCORE</Text>
        <Text style={styles.scoreStatVal}>{score.toLocaleString()}</Text>
        {scorePopupText && (
          <Animated.Text
            pointerEvents="none"
            style={[
              styles.scorePopup,
              {
                color: scorePopupText.startsWith('+') ? COLORS.success : COLORS.error,
                opacity: popupOpacity,
                transform: [{ translateY: popupY }],
              },
            ]}
          >
            {scorePopupText}
          </Animated.Text>
        )}
      </View>
      <View style={styles.scoreDivider} />
      <View style={styles.scoreStat}>
        <Text style={styles.scoreStatLabel}>COMBO</Text>
        <Text style={[styles.scoreStatVal, combo >= 3 && { color: COLORS.warning }]}>
          {combo >= 3 ? `🔥 ${combo}x` : `${combo}x`}
        </Text>
      </View>
      <View style={styles.scoreDivider} />
      <View style={styles.scoreStat}>
        <Text style={styles.scoreStatLabel}>MISTAKES</Text>
        <Text style={[styles.scoreStatVal, mistakes > 0 && { color: COLORS.error }]}>
          {mistakes}
        </Text>
      </View>
      <View style={styles.scoreDivider} />
      <Pressable onPress={() => setShowScoreboardModal(true)} style={styles.scoreStat}>
        <Text style={styles.scoreStatLabel}>STREAK</Text>
        <Text style={styles.scoreStatVal}>🏆 {stats.currentStreak}</Text>
      </Pressable>
    </View>
  );

  const modeSwitcherView = (
    <View style={[styles.quickModeBar, !isWide && styles.narrowBlock]}>
      {(['classic', 'killer'] as GameMode[]).map((mode) => {
        const active = puzzle.mode === mode;
        return (
          <Pressable
            key={mode}
            onPress={() => {
              if (!active) startNewGame(mode, puzzle.difficulty);
            }}
            style={[styles.quickModeBtn, active && styles.quickModeBtnActive]}
          >
            <Text style={[styles.quickModeText, active && styles.quickModeTextActive]}>
              {mode === 'classic' ? 'Classic Sudoku' : 'Math Sudoku (Sums)'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const mathBannerView =
    puzzle.mode === 'killer' ? (
      <View
        style={[
          styles.mathBanner,
          !isWide && styles.narrowBlock,
          selectedCageStatus?.isSatisfied && styles.mathBannerSuccess,
          (selectedCageStatus?.isOver ||
            selectedCageStatus?.hasDuplicate ||
            (selectedCageStatus?.isComplete && !selectedCageStatus?.isSatisfied)) &&
            styles.mathBannerError,
        ]}
      >
        {selectedCageStatus ? (
          <Text style={styles.mathBannerText}>
            Cage Target: <Text style={styles.bold}>{selectedCageStatus.targetSum}</Text>
            {'  ·  '}Sum: <Text style={styles.bold}>{selectedCageStatus.currentSum}</Text>
            {'  ·  '}
            {selectedCageStatus.hasDuplicate
              ? 'Duplicate digit in cage!'
              : selectedCageStatus.isOver
                ? `Over by ${Math.abs(selectedCageStatus.remaining)}`
                : selectedCageStatus.isSatisfied
                  ? '✓ Cage Complete! (+50)'
                  : selectedCageStatus.isComplete
                    ? `Short by ${selectedCageStatus.remaining}`
                    : `Need ${selectedCageStatus.remaining} (${
                        selectedCageStatus.totalCount - selectedCageStatus.filledCount
                      } left)`}
          </Text>
        ) : (
          <Text style={styles.mathBannerText}>
            Add numbers in each colored cage to match its corner sum (no repeats in a cage).
          </Text>
        )}
      </View>
    ) : null;

  const boardView = (
    <SudokuBoard
      puzzle={puzzle}
      values={values}
      notes={notes}
      selectedCell={selectedCell}
      conflicts={conflicts}
      isPaused={isPaused}
      boardSize={boardSize}
      lastPlacedCell={lastPlacedCell}
      lastMoveId={lastMoveId}
      lastWrongCell={lastWrongCell}
      shakeTick={shakeTick}
      flashCells={flashCells}
      onSelectCell={(idx) => {
        if (!isPaused) setSelectedCell(idx);
      }}
    />
  );

  const padView = (
    <NumberPad
      remainingCounts={remainingCounts}
      notesMode={notesMode}
      canUndo={history.length > 0}
      disabled={isPaused || completed}
      layout={isWide ? 'grid' : 'row'}
      onDigit={handleDigit}
      onErase={handleErase}
      onUndo={handleUndo}
      onToggleNotes={() => setNotesMode((m) => !m)}
      onHint={handleHint}
      onNewGame={() => setShowNewModal(true)}
    />
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {isWide ? (
        <View style={styles.wideLayout}>
          <View style={styles.wideLeft}>{boardView}</View>
          <View style={styles.wideRight}>
            {topHeader}
            {scoreStripView}
            {modeSwitcherView}
            {mathBannerView}
            {padView}
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {topHeader}
          {scoreStripView}
          {modeSwitcherView}
          {mathBannerView}
          {boardView}
          {padView}
        </ScrollView>
      )}

      <NewGameModal
        visible={showNewModal}
        currentMode={puzzle.mode}
        currentDifficulty={puzzle.difficulty}
        stats={stats}
        onStart={startNewGame}
        onClose={() => setShowNewModal(false)}
      />

      <ScoreboardModal
        visible={showScoreboardModal}
        stats={stats}
        onClose={() => setShowScoreboardModal(false)}
      />

      <VictoryModal
        visible={showVictoryModal}
        mode={puzzle.mode}
        difficulty={puzzle.difficulty}
        elapsedSeconds={elapsedSeconds}
        mistakes={mistakes}
        hintsUsed={hintsUsed}
        summary={victorySummary}
        onPlayAgain={() => startNewGame(puzzle.mode, puzzle.difficulty)}
        onOpenScoreboard={() => {
          setShowVictoryModal(false);
          setShowScoreboardModal(true);
        }}
        onChooseAnother={() => {
          setShowVictoryModal(false);
          setShowNewModal(true);
        }}
        onClose={() => setShowVictoryModal(false)}
      />

      <CelebrationOverlay event={celebrationEvent} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SudokuScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    justifyContent: 'center',
  },
  wideLayout: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 28,
  },
  wideLeft: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideRight: {
    flex: 1,
    maxWidth: 420,
    minWidth: 320,
    gap: 12,
    justifyContent: 'center',
  },
  narrowBlock: {
    maxWidth: 560,
    alignSelf: 'center',
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  levelPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  levelPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  checkPill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkPillActive: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.success,
  },
  checkPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  checkPillTextActive: {
    color: COLORS.success,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  trophyBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  trophyIcon: {
    fontSize: 14,
    lineHeight: 16,
  },
  trophyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  timerBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scoreStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 6,
  },
  scoreStat: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  scorePopup: {
    position: 'absolute',
    top: -10,
    fontSize: 13,
    fontWeight: '800',
  },
  scoreStatLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.4,
  },
  scoreStatVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  scoreDivider: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.surfaceMuted,
  },
  quickModeBar: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  quickModeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  quickModeBtnActive: {
    backgroundColor: COLORS.surface,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  quickModeText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  quickModeTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  mathBanner: {
    width: '100%',
    backgroundColor: COLORS.warningSoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  mathBannerSuccess: {
    backgroundColor: COLORS.successSoft,
  },
  mathBannerError: {
    backgroundColor: COLORS.errorSoft,
  },
  mathBannerText: {
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: 'center',
    fontWeight: '500',
  },
  bold: {
    fontWeight: '800',
  },
});
