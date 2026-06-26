import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Confidence } from '@/domain/budgetEngine';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

const LABELS: Record<Confidence, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

/** Minimal confidence indicator: a signal dot + uppercase label. */
export function ConfidenceChip({ level }: { level: Confidence }) {
  const theme = useTheme();
  const color = level === 'high' ? theme.positive : level === 'medium' ? theme.warning : theme.textTertiary;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 10 }}>
        {LABELS[level]} confidence
      </ThemedText>
    </View>
  );
}
