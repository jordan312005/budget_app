import { Pressable, View } from 'react-native';

import { Font, Spacing, TabularNums } from '@/constants/theme';
import { formatDateLabel } from '@/dates';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/money';
import type { Category, Transaction } from '@/types';
import { CategoryIcon } from './CategoryIcon';
import { ThemedText } from './themed-text';

export function TransactionRow({
  tx,
  category,
  currency,
  onPress,
}: {
  tx: Transaction;
  category: Category | undefined;
  currency: string;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const isIncome = tx.type === 'income';
  const title = category?.name ?? 'Uncategorized';
  const subtitle = tx.note && tx.note !== title ? tx.note : formatDateLabel(tx.date);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
        paddingVertical: Spacing.two + 2,
        opacity: pressed ? 0.6 : 1,
      })}>
      <CategoryIcon name={category?.name} size={20} />
      <View style={{ flex: 1 }}>
        <ThemedText>{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>
      <ThemedText
        style={{
          fontFamily: Font.medium,
          ...TabularNums,
          color: isIncome ? theme.positive : theme.text,
        }}>
        {isIncome ? '+' : '–'}
        {formatCents(tx.amount, { currency })}
      </ThemedText>
    </Pressable>
  );
}
