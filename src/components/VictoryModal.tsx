import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { getBadgeById } from '../engine/scoring';
import {
  DIFFICULTY_LABELS,
  Difficulty,
  GameMode,
  MODE_LABELS,
  VictorySummary,
} from '../engine/types';
import { COLORS, formatTime } from '../theme';

interface VictoryModalProps {
  visible: boolean;
  mode: GameMode;
  difficulty: Difficulty;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  summary: VictorySummary | null;
  onPlayAgain: () => void;
  onOpenScoreboard: () => void;
  onChooseAnother: () => void;
  onClose: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  visible,
  mode,
  difficulty,
  elapsedSeconds,
  mistakes,
  hintsUsed,
  summary,
  onPlayAgain,
  onOpenScoreboard,
  onChooseAnother,
  onClose,
}) => {
  const stars = summary?.stars ?? 3;
  const starStr = '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
  const unlockedBadges = (summary?.newlyUnlockedBadges ?? [])
    .map((id) => getBadgeById(id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const cardScale = useRef(new Animated.Value(0.85)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    cardScale.setValue(0.85);
    cardOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(cardScale, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
      Animated.timing(cardOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [visible, cardScale, cardOpacity]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.card,
            { opacity: cardOpacity, transform: [{ scale: cardScale }] },
          ]}
        >
          <Text style={styles.stars}>{starStr}</Text>
          <Text style={styles.title}>Puzzle Solved!</Text>
          <Text style={styles.subtitle}>
            {MODE_LABELS[mode]} · {DIFFICULTY_LABELS[difficulty]}
          </Text>

          {summary && (
            <View style={styles.scoreHero}>
              <Text style={styles.scoreHeroVal}>+{summary.finalScore.toLocaleString()} pts</Text>
              <Text style={styles.scoreBreakdown}>
                Base {summary.baseScore}
                {summary.speedBonus > 0 ? ` + Speed ${summary.speedBonus}` : ''}
                {summary.flawlessBonus > 0 ? ` + Flawless ${summary.flawlessBonus}` : ''}
              </Text>
            </View>
          )}

          <View style={styles.recordRow}>
            {summary?.isNewHighScore && (
              <View style={styles.bestBadge}>
                <Text style={styles.bestBadgeText}>★ New High Score!</Text>
              </View>
            )}
            {summary?.isNewBestTime && (
              <View style={styles.bestBadge}>
                <Text style={styles.bestBadgeText}>⚡ New Best Time!</Text>
              </View>
            )}
          </View>

          {unlockedBadges.length > 0 && (
            <View style={styles.rewardBox}>
              <Text style={styles.rewardHeader}>🎁 New Reward{unlockedBadges.length > 1 ? 's' : ''} Unlocked!</Text>
              {unlockedBadges.map((badge) => (
                <Text key={badge.id} style={styles.rewardItem}>
                  {badge.icon} {badge.title} — {badge.description}
                </Text>
              ))}
            </View>
          )}

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{formatTime(elapsedSeconds)}</Text>
              <Text style={styles.statLabel}>Time</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{mistakes}</Text>
              <Text style={styles.statLabel}>Mistakes</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{hintsUsed}</Text>
              <Text style={styles.statLabel}>Hints</Text>
            </View>
          </View>

          <Pressable
            onPress={onPlayAgain}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Play Again</Text>
          </Pressable>

          <View style={styles.bottomActions}>
            <Pressable
              onPress={onOpenScoreboard}
              style={({ pressed }) => [styles.secondaryBtn, styles.halfBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>🏆 Scoreboard</Text>
            </Pressable>

            <Pressable
              onPress={onChooseAnother}
              style={({ pressed }) => [styles.secondaryBtn, styles.halfBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Change Level</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 9,
  },
  stars: {
    fontSize: 34,
    color: '#F59E0B',
    letterSpacing: 4,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  scoreHero: {
    alignItems: 'center',
    backgroundColor: COLORS.primarySofter,
    width: '100%',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  scoreHeroVal: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
  },
  scoreBreakdown: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  recordRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  bestBadge: {
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  bestBadgeText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '700',
  },
  rewardBox: {
    width: '100%',
    backgroundColor: COLORS.warningSoft,
    borderRadius: 12,
    padding: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  rewardHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  rewardItem: {
    fontSize: 11,
    color: '#78350F',
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginVertical: 4,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 2,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  bottomActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  halfBtn: {
    flex: 1,
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceMuted,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
