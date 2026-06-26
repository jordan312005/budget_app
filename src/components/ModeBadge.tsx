import { View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BudgetMode } from '@/types';
import { ThemedText } from './themed-text';

/**
 * Always-visible indicator of the active budget mode. The dot uses the
 * high-contrast accent (white) so "which mode" is never ambiguous.
 */
export function ModeBadge({ mode }: { mode: BudgetMode }) {
  const theme = useTheme();
  const label = mode === 'self_set' ? 'Self-Set' : 'Help Me Budget';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.one + 2,
        paddingHorizontal: Spacing.two,
        paddingVertical: Spacing.half + 2,
        borderRadius: Radius.pill,
        borderWidth: 1,
        borderColor: theme.border,
      }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.text }} />
      <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 10 }}>
        {label}
      </ThemedText>
    </View>
  );
}
