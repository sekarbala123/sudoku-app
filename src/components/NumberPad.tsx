import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme';

interface NumberPadProps {
  remainingCounts: Record<number, number>;
  notesMode: boolean;
  canUndo: boolean;
  disabled: boolean;
  layout?: 'row' | 'grid';
  onDigit: (digit: number) => void;
  onErase: () => void;
  onUndo: () => void;
  onToggleNotes: () => void;
  onHint: () => void;
  onNewGame: () => void;
}

export const NumberPad: React.FC<NumberPadProps> = ({
  remainingCounts,
  notesMode,
  canUndo,
  disabled,
  layout = 'row',
  onDigit,
  onErase,
  onUndo,
  onToggleNotes,
  onHint,
  onNewGame,
}) => {
  const isGrid = layout === 'grid';
  return (
    <View style={styles.container}>
      {/* Action Toolbar */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={onUndo}
          disabled={disabled || !canUndo}
          style={({ pressed }) => [
            styles.actionBtn,
            (!canUndo || disabled) && styles.actionDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.actionIcon}>↶</Text>
          <Text style={styles.actionLabel}>Undo</Text>
        </Pressable>

        <Pressable
          onPress={onErase}
          disabled={disabled}
          style={({ pressed }) => [
            styles.actionBtn,
            disabled && styles.actionDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.actionIcon}>⌫</Text>
          <Text style={styles.actionLabel}>Erase</Text>
        </Pressable>

        <Pressable
          onPress={onToggleNotes}
          disabled={disabled}
          style={({ pressed }) => [
            styles.actionBtn,
            notesMode && styles.actionActive,
            disabled && styles.actionDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.actionIcon, notesMode && styles.actionTextActive]}>✎</Text>
          <Text style={[styles.actionLabel, notesMode && styles.actionTextActive]}>
            Notes {notesMode ? 'ON' : 'OFF'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onHint}
          disabled={disabled}
          style={({ pressed }) => [
            styles.actionBtn,
            disabled && styles.actionDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.actionIcon}>✦</Text>
          <Text style={styles.actionLabel}>Hint</Text>
        </Pressable>

        <Pressable
          onPress={onNewGame}
          style={({ pressed }) => [styles.actionBtn, styles.newBtn, pressed && styles.pressed]}
        >
          <Text style={[styles.actionIcon, styles.newBtnText]}>＋</Text>
          <Text style={[styles.actionLabel, styles.newBtnText]}>New</Text>
        </Pressable>
      </View>

      {/* Digits 1..9 */}
      <View style={isGrid ? styles.digitsGrid : styles.digitsRow}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
          const left = remainingCounts[digit] ?? 0;
          const isComplete = left === 0;
          return (
            <Pressable
              key={digit}
              onPress={() => onDigit(digit)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Number ${digit}, ${left} remaining`}
              style={({ pressed }) => [
                isGrid ? styles.digitBtnGrid : styles.digitBtn,
                notesMode && styles.digitBtnNotes,
                isComplete && styles.digitBtnComplete,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  isGrid ? styles.digitTextGrid : styles.digitText,
                  notesMode && styles.digitTextNotes,
                  isComplete && styles.digitTextComplete,
                ]}
              >
                {digit}
              </Text>
              <Text style={[styles.countText, isComplete && styles.digitTextComplete]}>
                {left} left
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  newBtn: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  newBtnText: {
    color: COLORS.primaryDark,
  },
  actionDisabled: {
    opacity: 0.42,
  },
  actionIcon: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionTextActive: {
    color: '#FFFFFF',
  },
  digitsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  digitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  digitBtn: {
    flex: 1,
    height: 54,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  digitBtnGrid: {
    width: '31.5%',
    flexGrow: 1,
    height: 62,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  digitBtnNotes: {
    backgroundColor: COLORS.surfaceMuted,
    borderStyle: 'dashed',
  },
  digitBtnComplete: {
    opacity: 0.35,
  },
  digitText: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.primary,
    lineHeight: 25,
  },
  digitTextGrid: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.primary,
    lineHeight: 28,
  },
  digitTextNotes: {
    color: COLORS.textSecondary,
  },
  digitTextComplete: {
    color: COLORS.textMuted,
  },
  countText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 1,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
});
