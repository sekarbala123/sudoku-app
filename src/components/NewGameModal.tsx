import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  Difficulty,
  GameMode,
  GameStats,
  MODE_LABELS,
  statsKey,
} from '../engine/types';
import { COLORS, formatTime } from '../theme';

interface NewGameModalProps {
  visible: boolean;
  currentMode: GameMode;
  currentDifficulty: Difficulty;
  stats: GameStats;
  onStart: (mode: GameMode, difficulty: Difficulty) => void;
  onClose: () => void;
}

const DIFFICULTY_DESCRIPTIONS: Record<GameMode, Record<Difficulty, string>> = {
  classic: {
    easy: 'Great warm-up · ~45 clues',
    medium: 'Balanced logic · ~36 clues',
    hard: 'Challenging deductions · ~30 clues',
    expert: 'Deep strategy · ~25 clues',
  },
  killer: {
    easy: 'Small sum cages (2–3 cells) + starter clues',
    medium: 'Medium cages (2–4 cells) + fewer clues',
    hard: 'Larger cages (2–4 cells) + minimal clues',
    expert: 'Pure Math Sudoku · 0 starter clues, sums only',
  },
};

export const NewGameModal: React.FC<NewGameModalProps> = ({
  visible,
  currentMode,
  currentDifficulty,
  stats,
  onStart,
  onClose,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>(currentMode);

  useEffect(() => {
    if (visible) {
      setSelectedMode(currentMode);
    }
  }, [visible, currentMode]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>New Game</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          {/* Mode Toggle */}
          <View style={styles.modeToggle}>
            {(['classic', 'killer'] as GameMode[]).map((mode) => {
              const active = selectedMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setSelectedMode(mode)}
                  style={[styles.modeBtn, active && styles.modeBtnActive]}
                >
                  <Text style={[styles.modeBtnText, active && styles.modeBtnTextActive]}>
                    {MODE_LABELS[mode]}
                  </Text>
                  <Text style={[styles.modeSub, active && styles.modeSubActive]}>
                    {mode === 'classic' ? 'Standard 9×9' : 'Add cells to sum'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {selectedMode === 'killer' && (
            <View style={styles.ruleBox}>
              <Text style={styles.ruleText}>
                Fill 1–9 in every row, column &amp; 3×3 box. Digits inside each colored cage must
                add up to its corner number with no repeats.
              </Text>
            </View>
          )}

          {/* Difficulty Cards */}
          <View style={styles.levelList}>
            {DIFFICULTIES.map((diff) => {
              const key = statsKey(selectedMode, diff);
              const best = stats.bestTimes[key];
              const high = stats.highScores[key];
              const wins = stats.gamesWon[key] ?? 0;
              const isCurrent = selectedMode === currentMode && diff === currentDifficulty;

              return (
                <Pressable
                  key={diff}
                  onPress={() => onStart(selectedMode, diff)}
                  style={({ pressed }) => [
                    styles.levelCard,
                    isCurrent && styles.levelCardCurrent,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.levelMain}>
                    <Text style={styles.levelTitle}>{DIFFICULTY_LABELS[diff]}</Text>
                    <Text style={styles.levelDesc}>
                      {DIFFICULTY_DESCRIPTIONS[selectedMode][diff]}
                    </Text>
                  </View>
                  <View style={styles.levelStats}>
                    {best !== undefined ? (
                      <>
                        <Text style={styles.bestTime}>
                          {high !== undefined ? `🏆 ${high.toLocaleString()}` : `★ ${formatTime(best)}`}
                        </Text>
                        <Text style={styles.winsText}>
                          {formatTime(best)} · {wins} {wins === 1 ? 'win' : 'wins'}
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.playArrow}>Play →</Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primary,
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  modeSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modeSubActive: {
    color: '#DBEAFE',
  },
  ruleBox: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: 10,
    padding: 10,
  },
  ruleText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#78350F',
    fontWeight: '500',
  },
  levelList: {
    gap: 8,
  },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  levelCardCurrent: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySofter,
  },
  levelMain: {
    flex: 1,
    paddingRight: 8,
  },
  levelTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  levelDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  levelStats: {
    alignItems: 'flex-end',
  },
  bestTime: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  winsText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  playArrow: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  pressed: {
    opacity: 0.78,
  },
});
