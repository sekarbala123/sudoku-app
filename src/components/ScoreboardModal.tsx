import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BADGES, getPlayerRank, getTotalWins } from '../engine/scoring';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  GameMode,
  GameStats,
  MODE_LABELS,
  statsKey,
} from '../engine/types';
import { COLORS, formatTime } from '../theme';

interface ScoreboardModalProps {
  visible: boolean;
  stats: GameStats;
  onClose: () => void;
}

function renderStars(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, 3 - count));
}

export const ScoreboardModal: React.FC<ScoreboardModalProps> = ({
  visible,
  stats,
  onClose,
}) => {
  const [tab, setTab] = useState<'scoreboard' | 'rewards'>('scoreboard');
  const [modeFilter, setModeFilter] = useState<GameMode>('classic');

  const rank = getPlayerRank(stats.totalPoints);
  const totalWins = getTotalWins(stats);
  const unlockedSet = new Set(stats.unlockedBadges);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>🏆 Scoreboard &amp; Rewards</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          {/* Rank & Lifetime Progress Banner */}
          <View style={styles.rankCard}>
            <View style={styles.rankTopRow}>
              <View style={styles.rankLeft}>
                <Text style={styles.rankIcon}>{rank.icon}</Text>
                <View>
                  <Text style={styles.rankTitle}>{rank.title}</Text>
                  <Text style={styles.rankSub}>
                    {stats.totalPoints.toLocaleString()} pts
                    {rank.nextPoints ? ` / ${rank.nextPoints.toLocaleString()} next rank` : ' · Max Rank!'}
                  </Text>
                </View>
              </View>
              <View style={styles.streakPill}>
                <Text style={styles.streakText}>🔥 {stats.currentStreak}</Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(rank.progress * 100)}%` }]} />
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{totalWins}</Text>
                <Text style={styles.kpiLbl}>Wins</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>★ {stats.totalStars}</Text>
                <Text style={styles.kpiLbl}>Stars</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{stats.bestStreak}</Text>
                <Text style={styles.kpiLbl}>Best Streak</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>
                  {stats.unlockedBadges.length}/{BADGES.length}
                </Text>
                <Text style={styles.kpiLbl}>Badges</Text>
              </View>
            </View>
          </View>

          {/* Tab Switcher */}
          <View style={styles.tabs}>
            <Pressable
              onPress={() => setTab('scoreboard')}
              style={[styles.tabBtn, tab === 'scoreboard' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === 'scoreboard' && styles.tabTextActive]}>
                Scoreboard
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('rewards')}
              style={[styles.tabBtn, tab === 'rewards' && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === 'rewards' && styles.tabTextActive]}>
                Rewards ({stats.unlockedBadges.length}/{BADGES.length})
              </Text>
            </Pressable>
          </View>

          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
            {tab === 'scoreboard' ? (
              <View style={styles.sectionStack}>
                {/* Per-Mode Level Records */}
                <View style={styles.modeRow}>
                  {(['classic', 'killer'] as GameMode[]).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setModeFilter(m)}
                      style={[styles.modeChip, modeFilter === m && styles.modeChipActive]}
                    >
                      <Text
                        style={[styles.modeChipText, modeFilter === m && styles.modeChipTextActive]}
                      >
                        {MODE_LABELS[m]}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.table}>
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { flex: 1.2 }]}>Level</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>High Score</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>Best Time</Text>
                    <Text style={[styles.th, { flex: 0.7, textAlign: 'right' }]}>Wins</Text>
                  </View>
                  {DIFFICULTIES.map((diff) => {
                    const key = statsKey(modeFilter, diff);
                    const high = stats.highScores[key];
                    const best = stats.bestTimes[key];
                    const wins = stats.gamesWon[key] ?? 0;
                    return (
                      <View key={diff} style={styles.tableRow}>
                        <Text style={[styles.tdBold, { flex: 1.2 }]}>
                          {DIFFICULTY_LABELS[diff]}
                        </Text>
                        <Text style={[styles.tdPrimary, { flex: 1, textAlign: 'right' }]}>
                          {high !== undefined ? high.toLocaleString() : '—'}
                        </Text>
                        <Text style={[styles.td, { flex: 1, textAlign: 'right' }]}>
                          {best !== undefined ? formatTime(best) : '—'}
                        </Text>
                        <Text style={[styles.td, { flex: 0.7, textAlign: 'right' }]}>{wins}</Text>
                      </View>
                    );
                  })}
                </View>

                {/* Top 10 Personal High Score Runs */}
                <Text style={styles.subHeading}>Top Scores</Text>
                {stats.topRuns.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                      Solve your first puzzle to appear on the scoreboard!
                    </Text>
                  </View>
                ) : (
                  <View style={styles.runsList}>
                    {stats.topRuns.map((run, idx) => (
                      <View key={run.id} style={styles.runRow}>
                        <Text style={styles.runRank}>#{idx + 1}</Text>
                        <View style={styles.runInfo}>
                          <Text style={styles.runTitle}>
                            {MODE_LABELS[run.mode]} · {DIFFICULTY_LABELS[run.difficulty]}
                          </Text>
                          <Text style={styles.runMeta}>
                            {formatTime(run.elapsedSeconds)} · {run.mistakes}{' '}
                            {run.mistakes === 1 ? 'mistake' : 'mistakes'} ·{' '}
                            <Text style={styles.runStars}>{renderStars(run.stars)}</Text>
                          </Text>
                        </View>
                        <Text style={styles.runScore}>{run.score.toLocaleString()}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.badgeGrid}>
                {BADGES.map((badge) => {
                  const unlocked = unlockedSet.has(badge.id);
                  return (
                    <View
                      key={badge.id}
                      style={[
                        styles.badgeCard,
                        unlocked ? styles.badgeUnlocked : styles.badgeLocked,
                      ]}
                    >
                      <Text style={[styles.badgeIcon, !unlocked && styles.badgeIconLocked]}>
                        {unlocked ? badge.icon : '🔒'}
                      </Text>
                      <Text
                        style={[styles.badgeTitle, !unlocked && styles.badgeTextLocked]}
                        numberOfLines={1}
                      >
                        {badge.title}
                      </Text>
                      <Text style={styles.badgeDesc}>{badge.description}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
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
    padding: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  rankCard: {
    backgroundColor: COLORS.primarySofter,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    gap: 10,
  },
  rankTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rankIcon: {
    fontSize: 28,
  },
  rankTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  rankSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  streakPill: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#BFDBFE',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 999,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 6,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  kpiLbl: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.surface,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  scrollArea: {
    flexGrow: 0,
  },
  sectionStack: {
    gap: 10,
    paddingBottom: 6,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  modeChipActive: {
    backgroundColor: COLORS.primary,
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  th: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    backgroundColor: COLORS.surface,
  },
  tdBold: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tdPrimary: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  td: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  subHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  emptyBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  runsList: {
    gap: 6,
  },
  runRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  runRank: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textMuted,
    width: 24,
  },
  runInfo: {
    flex: 1,
  },
  runTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  runMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  runStars: {
    color: '#D97706',
    fontWeight: '700',
  },
  runScore: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 6,
  },
  badgeCard: {
    width: '48.5%',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    gap: 3,
  },
  badgeUnlocked: {
    backgroundColor: COLORS.warningSoft,
    borderColor: '#F59E0B',
  },
  badgeLocked: {
    backgroundColor: COLORS.bg,
    borderColor: COLORS.border,
    opacity: 0.72,
  },
  badgeIcon: {
    fontSize: 22,
  },
  badgeIconLocked: {
    opacity: 0.55,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  badgeTextLocked: {
    color: COLORS.textSecondary,
  },
  badgeDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 15,
  },
});
