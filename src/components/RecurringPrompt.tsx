import { View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { formatDateLabel } from '@/dates';
import type { RecurringCandidate } from '@/domain/recurringDetection';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/money';
import { Button } from './Button';
import { ThemedText } from './themed-text';

/** Prompt to confirm/dismiss a detected recurring charge. */
export function RecurringPrompt({
  candidate,
  currency,
  onConfirm,
  onDismiss,
}: {
  candidate: RecurringCandidate;
  currency: string;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  const cadence = candidate.cadence === 'weekly' ? 'weekly' : 'monthly';
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: Radius.lg,
        padding: Spacing.three,
        gap: Spacing.two,
      }}>
      <ThemedText type="eyebrow">Looks recurring</ThemedText>
      <ThemedText style={{ fontSize: 16 }}>{candidate.label}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {formatCents(candidate.expectedAmountCents, { currency })} · {cadence} · seen{' '}
        {candidate.occurrences} times · next ~{formatDateLabel(candidate.nextExpectedDate)}
      </ThemedText>
      <View style={{ flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one }}>
        <View style={{ flex: 1 }}>
          <Button title="Confirm" onPress={onConfirm} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Dismiss" variant="secondary" onPress={onDismiss} />
        </View>
      </View>
    </View>
  );
}
