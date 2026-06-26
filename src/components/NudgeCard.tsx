import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Nudge } from '@/domain/nudges';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

/** A single behavioral nudge — minimal row with a signal dot, no tinted box. */
export function NudgeCard({ nudge }: { nudge: Nudge }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' }}>
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: theme.negative,
          marginTop: 6,
        }}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <ThemedText>{nudge.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {nudge.detail}
        </ThemedText>
      </View>
    </View>
  );
}
