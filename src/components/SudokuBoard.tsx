import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { boxOf, colOf, indexOf, rowOf } from '../engine/sudoku';
import { BoardPuzzle, CageStatus } from '../engine/types';
import { getCageStatus } from '../engine/validation';
import { CAGE_BORDERS, CAGE_FILLS, COLORS } from '../theme';

interface SudokuBoardProps {
  puzzle: BoardPuzzle;
  values: number[];
  notes: number[][];
  selectedCell: number | null;
  conflicts: Set<number>;
  isPaused: boolean;
  boardSize?: number;
  lastPlacedCell?: number | null;
  lastMoveId?: number;
  lastWrongCell?: number | null;
  shakeTick?: number;
  flashCells?: Set<number>;
  onSelectCell: (index: number) => void;
}

export const SudokuBoard: React.FC<SudokuBoardProps> = ({
  puzzle,
  values,
  notes,
  selectedCell,
  conflicts,
  isPaused,
  boardSize: explicitBoardSize,
  lastPlacedCell = null,
  lastMoveId = 0,
  lastWrongCell = null,
  shakeTick = 0,
  flashCells,
  onSelectCell,
}) => {
  const { width, height } = useWindowDimensions();

  // Scale generously to fill the screen across phones, tablets, macOS, and web.
  const maxBoardSize = explicitBoardSize ?? Math.min(width - 24, height * 0.56, 560);
  const cellSize = Math.max(32, Math.floor(maxBoardSize / 9));
  const boardSize = cellSize * 9;

  const popScale = useRef(new Animated.Value(1)).current;
  const shakeX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (lastMoveId === 0 || lastPlacedCell === null) return;
    popScale.setValue(0.45);
    Animated.spring(popScale, {
      toValue: 1,
      friction: 5,
      tension: 190,
      useNativeDriver: true,
    }).start();
  }, [lastMoveId, lastPlacedCell, popScale]);

  useEffect(() => {
    if (shakeTick === 0 || lastWrongCell === null) return;
    shakeX.setValue(0);
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -6, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 6, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 4, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shakeTick, lastWrongCell, shakeX]);

  const isKiller = puzzle.mode === 'killer';

  const cageStatuses = useMemo(() => {
    const map = new Map<number, CageStatus>();
    if (!isKiller) return map;
    for (const cage of puzzle.cages) {
      map.set(cage.id, getCageStatus(cage, values));
    }
    return map;
  }, [isKiller, puzzle.cages, values]);

  const selectedValue = selectedCell !== null ? values[selectedCell] : 0;
  const selectedRow = selectedCell !== null ? rowOf(selectedCell) : -1;
  const selectedCol = selectedCell !== null ? colOf(selectedCell) : -1;
  const selectedBox = selectedCell !== null ? boxOf(selectedCell) : -1;
  const selectedCage =
    selectedCell !== null && isKiller ? puzzle.cellToCage[selectedCell] : -1;

  return (
    <View style={[styles.boardOuter, { width: boardSize + 4, height: boardSize + 4 }]}>
      {Array.from({ length: 9 }, (_, r) => (
        <View key={r} style={styles.row}>
          {Array.from({ length: 9 }, (_, c) => {
            const idx = indexOf(r, c);
            const value = values[idx];
            const isGiven = puzzle.givens[idx] !== 0;
            const isSelected = selectedCell === idx;
            const isConflict = conflicts.has(idx);
            const isSameDigit = selectedValue !== 0 && value === selectedValue && !isSelected;

            const cageId = isKiller ? puzzle.cellToCage[idx] : -1;
            const cage = cageId >= 0 ? puzzle.cages[cageId] : null;
            const cageStatus = cageId >= 0 ? cageStatuses.get(cageId) : undefined;
            const isCageAnchor = cage !== null && cage.cells[0] === idx;

            const isPeer =
              !isSelected &&
              selectedCell !== null &&
              (r === selectedRow ||
                c === selectedCol ||
                boxOf(idx) === selectedBox ||
                (isKiller && cageId !== -1 && cageId === selectedCage));

            // Determine cell background priority
            let bgColor = COLORS.surface;
            if (isKiller && cage) {
              bgColor = CAGE_FILLS[cage.colorIndex % CAGE_FILLS.length];
            }
            if (isPeer && !isKiller) {
              bgColor = COLORS.primarySofter;
            }
            if (isSameDigit) {
              bgColor = COLORS.sameDigit;
            }
            if (isConflict) {
              bgColor = COLORS.errorSoft;
            }
            if (flashCells?.has(idx)) {
              bgColor = COLORS.successSoft;
            }
            if (isSelected) {
              bgColor = COLORS.primarySoft;
            }

            // Thick 3x3 box dividers
            const borderRightWidth = c === 8 ? 0 : c % 3 === 2 ? 2 : 0.75;
            const borderBottomWidth = r === 8 ? 0 : r % 3 === 2 ? 2 : 0.75;
            const borderRightColor = c % 3 === 2 ? COLORS.gridThick : COLORS.gridThin;
            const borderBottomColor = r % 3 === 2 ? COLORS.gridThick : COLORS.gridThin;

            // Killer cage outer perimeter edges (only draw edge when neighbor is in a different cage)
            const edgeTop =
              isKiller && (r === 0 || puzzle.cellToCage[indexOf(r - 1, c)] !== cageId);
            const edgeBottom =
              isKiller && (r === 8 || puzzle.cellToCage[indexOf(r + 1, c)] !== cageId);
            const edgeLeft =
              isKiller && (c === 0 || puzzle.cellToCage[indexOf(r, c - 1)] !== cageId);
            const edgeRight =
              isKiller && (c === 8 || puzzle.cellToCage[indexOf(r, c + 1)] !== cageId);

            const cageBorderColor =
              cage !== null ? CAGE_BORDERS[cage.colorIndex % CAGE_BORDERS.length] : 'transparent';

            let sumTextColor = COLORS.textPrimary;
            if (cageStatus?.isOver || (cageStatus?.isComplete && !cageStatus.isSatisfied)) {
              sumTextColor = COLORS.error;
            } else if (cageStatus?.isSatisfied) {
              sumTextColor = COLORS.success;
            }

            const cellNotes = notes[idx] ?? [];
            const valueFontSize = Math.round(cellSize * (isKiller ? 0.48 : 0.54));
            const noteFontSize = Math.max(8, Math.round(cellSize * 0.22));
            const sumFontSize = Math.max(9, Math.round(cellSize * 0.24));

            return (
              <Pressable
                key={idx}
                onPress={() => onSelectCell(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Row ${r + 1} Column ${c + 1}${value ? ` value ${value}` : ' empty'}`}
                style={[
                  styles.cell,
                  {
                    width: cellSize,
                    height: cellSize,
                    backgroundColor: bgColor,
                    borderRightWidth,
                    borderBottomWidth,
                    borderRightColor,
                    borderBottomColor,
                  },
                ]}
              >
                {/* Subtle peer tint overlay in Killer mode so cage colors remain visible */}
                {isKiller && isPeer && !isConflict && !isSameDigit && (
                  <View pointerEvents="none" style={styles.killerPeerOverlay} />
                )}

                {/* Selected cell crisp inner ring */}
                {isSelected && <View pointerEvents="none" style={styles.selectedRing} />}

                {/* Inset Killer cage borders */}
                {isKiller && edgeTop && (
                  <View
                    pointerEvents="none"
                    style={[styles.cageEdgeTop, { backgroundColor: cageBorderColor }]}
                  />
                )}
                {isKiller && edgeBottom && (
                  <View
                    pointerEvents="none"
                    style={[styles.cageEdgeBottom, { backgroundColor: cageBorderColor }]}
                  />
                )}
                {isKiller && edgeLeft && (
                  <View
                    pointerEvents="none"
                    style={[styles.cageEdgeLeft, { backgroundColor: cageBorderColor }]}
                  />
                )}
                {isKiller && edgeRight && (
                  <View
                    pointerEvents="none"
                    style={[styles.cageEdgeRight, { backgroundColor: cageBorderColor }]}
                  />
                )}

                {/* Killer cage target sum badge in top-left anchor cell */}
                {!isPaused && isKiller && isCageAnchor && cage && (
                  <Text
                    pointerEvents="none"
                    style={[
                      styles.cageSum,
                      {
                        fontSize: sumFontSize,
                        color: sumTextColor,
                      },
                    ]}
                  >
                    {cage.targetSum}
                  </Text>
                )}

                {/* Cell digit or pencil notes */}
                {isPaused ? null : value !== 0 ? (
                  <Animated.Text
                    style={[
                      styles.cellValue,
                      {
                        fontSize: valueFontSize,
                        marginTop: isKiller && isCageAnchor ? 5 : 0,
                        color: isConflict
                          ? COLORS.error
                          : isGiven
                            ? COLORS.textPrimary
                            : COLORS.primary,
                        fontWeight: isGiven ? '700' : '600',
                        transform: [
                          ...(lastPlacedCell === idx ? [{ scale: popScale }] : []),
                          ...(lastWrongCell === idx ? [{ translateX: shakeX }] : []),
                        ],
                      },
                    ]}
                  >
                    {value}
                  </Animated.Text>
                ) : cellNotes.length > 0 ? (
                  <View style={[styles.notesGrid, { paddingTop: isKiller && isCageAnchor ? 8 : 2 }]}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <View key={n} style={styles.noteSlot}>
                        <Text
                          style={[
                            styles.noteText,
                            {
                              fontSize: noteFontSize,
                              color:
                                selectedValue === n ? COLORS.primary : COLORS.textSecondary,
                              fontWeight: selectedValue === n ? '700' : '500',
                            },
                          ]}
                        >
                          {cellNotes.includes(n) ? n : ''}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      {isPaused && (
        <View style={styles.pausedOverlay}>
          <Text style={styles.pausedTitle}>Game Paused</Text>
          <Text style={styles.pausedSub}>Tap Resume to continue</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  boardOuter: {
    borderWidth: 2,
    borderColor: COLORS.gridThick,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    alignSelf: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  killerPeerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
  },
  selectedRing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  cageEdgeTop: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    height: 1.5,
    opacity: 0.7,
  },
  cageEdgeBottom: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    right: 2,
    height: 1.5,
    opacity: 0.7,
  },
  cageEdgeLeft: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    width: 1.5,
    opacity: 0.7,
  },
  cageEdgeRight: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    right: 2,
    width: 1.5,
    opacity: 0.7,
  },
  cageSum: {
    position: 'absolute',
    top: 2,
    left: 4,
    fontWeight: '800',
    lineHeight: 11,
  },
  cellValue: {
    textAlign: 'center',
  },
  notesGrid: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  noteSlot: {
    width: '33.33%',
    height: '33.33%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteText: {
    lineHeight: 10,
  },
  pausedOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pausedTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pausedSub: {
    marginTop: 6,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
