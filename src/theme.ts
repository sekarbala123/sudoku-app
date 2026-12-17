export const COLORS = {
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#CBD5E1',
  gridThick: '#1E293B',
  gridThin: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primarySoft: '#DBEAFE',
  primarySofter: '#EFF6FF',
  sameDigit: '#BFDBFE',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
};

/** Soft pastel fills for adjacent Killer Sudoku cages (5-colored planar graph). */
export const CAGE_FILLS = [
  '#FEF9C3', // warm yellow
  '#E0F2FE', // sky blue
  '#DCFCE7', // mint green
  '#F3E8FF', // lavender
  '#FFE4E6', // rose
];

/** Crisp inset outline colors matching CAGE_FILLS. */
export const CAGE_BORDERS = [
  '#CA8A04',
  '#0284C7',
  '#16A34A',
  '#9333EA',
  '#E11D48',
];

export function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
