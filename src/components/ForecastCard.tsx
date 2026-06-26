import { View } from 'react-native';

import { Radius, Spacing, TabularNums } from '@/constants/theme';
import type { Forecast } from '@/domain/forecasting';
import { useTheme } from '@/hooks/use-theme';
import { formatCents } from '@/money';
import { ThemedText } from './themed-text';

/**
 * Forecast block (rendered inside a Section). The projected position is the
 * hero number; green under / red over carries the money signal.
 */
export function ForecastCard({ forecast, currency }: { forecast: Forecast; currency: string }) {
  const theme = useTheme();

  if (forecast.status === 'no_budget') {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        {forecast.explanation}
      </ThemedText>
    );
  }

  const over = forecast.positionCents < 0;
  const accent = over ? theme.negative : theme.positive;
  const pct =
    forecast.totalBudgetCents > 0
      ? Math.min(1, forecast.projectedTotalCents / forecast.totalBudgetCents)
      : 0;

  return (
    <View style={{ gap: Spacing.two }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
        <ThemedText type="hero" style={{ color: accent, ...TabularNums }}>
          {formatCents(Math.abs(forecast.positionCents), { currency })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {over ? 'projected over' : 'projected to spare'}
        </ThemedText>
      </View>

      <View
        style={{
          height: 3,
          borderRadius: Radius.none,
          backgroundColor: theme.border,
          overflow: 'hidden',
        }}>
        <View
          style={{ width: `${Math.max(3, pct * 100)}%`, height: '100%', backgroundColor: accent }}
        />
      </View>

      <ThemedText type="caption" themeColor="textTertiary">
        Projecting {formatCents(forecast.projectedTotalCents, { currency })} of your{' '}
        {formatCents(forecast.totalBudgetCents, { currency })} budget.
      </ThemedText>

      <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: Spacing.one }}>
        {forecast.explanation}
      </ThemedText>

      {forecast.upcoming.length > 0 && (
        <View style={{ marginTop: Spacing.one, gap: 3 }}>
          {forecast.upcoming.slice(0, 4).map((u, i) => (
            <ThemedText key={`${u.ruleId}-${i}`} type="caption" themeColor="textTertiary">
              {u.label} · {formatCents(u.amountCents, { currency })}
            </ThemedText>
          ))}
        </View>
      )}
    </View>
  );
}
