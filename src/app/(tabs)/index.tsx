import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ForecastCard } from '@/components/ForecastCard';
import { ModeBadge } from '@/components/ModeBadge';
import { NudgeCard } from '@/components/NudgeCard';
import { RecurringPrompt } from '@/components/RecurringPrompt';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TransactionRow } from '@/components/TransactionRow';
import { MaxContentWidth, Spacing, TabularNums } from '@/constants/theme';
import { confirmCandidate, dismissCandidate } from '@/data/recurring';
import { monthRange, weekRange, type DateRange } from '@/dates';
import { useTheme } from '@/hooks/use-theme';
import {
  useCategoryMap,
  useDashboard,
  useInsights,
  useSettings,
  useTransactions,
} from '@/hooks/useData';
import { formatCents } from '@/money';

type Period = 'week' | 'month';

export default function DashboardScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [period, setPeriod] = useState<Period>('month');

  const range: DateRange = useMemo(
    () => (period === 'week' ? weekRange() : monthRange()),
    [period],
  );

  const { data: settings } = useSettings();
  const { data: dashboard } = useDashboard(range);
  const { data: insights } = useInsights();
  const categoryMap = useCategoryMap();
  const { data: recent } = useTransactions({ range, limit: 10 });

  const currency = settings?.currency ?? 'USD';
  const total = dashboard?.total ?? 0;
  const byCategory = dashboard?.byCategory ?? [];
  const trend = dashboard?.trend ?? [];
  const maxCategory = byCategory[0]?.total ?? 0;
  const maxDay = Math.max(1, ...trend.map((d) => d.total));

  const isEmpty = (recent?.length ?? 0) === 0 && total === 0;

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: Spacing.four,
            paddingTop: Spacing.three,
            paddingBottom: Spacing.six,
            gap: Spacing.four,
            maxWidth: MaxContentWidth,
            width: '100%',
            alignSelf: 'center',
          }}>
          {/* Header */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <ThemedText type="subtitle">Dashboard</ThemedText>
            {settings && <ModeBadge mode={settings.budgetMode} />}
          </View>

          {isEmpty ? (
            <Section first style={{ alignItems: 'flex-start', gap: Spacing.three, paddingTop: Spacing.five }}>
              <ThemedText type="hero">No spending yet</ThemedText>
              <ThemedText themeColor="textSecondary">
                Add your first expense — it takes a few seconds.
              </ThemedText>
              <Button title="Add an expense" onPress={() => router.push('/add')} />
            </Section>
          ) : (
            <>
              {/* Nudges */}
              {insights && insights.nudges.length > 0 && (
                <Section first style={{ gap: Spacing.three }}>
                  {insights.nudges.map((n) => (
                    <NudgeCard key={n.id} nudge={n} />
                  ))}
                </Section>
              )}

              {/* Forecast */}
              {insights && (
                <Section
                  title="This month’s forecast"
                  first={insights.nudges.length === 0}>
                  <ForecastCard forecast={insights.forecast} currency={currency} />
                </Section>
              )}

              {/* Recurring prompts */}
              {insights && insights.recurringCandidates.length > 0 && (
                <Section style={{ gap: Spacing.three }}>
                  {insights.recurringCandidates.slice(0, 3).map((c) => (
                    <RecurringPrompt
                      key={`${c.key}-${c.expectedAmountCents}`}
                      candidate={c}
                      currency={currency}
                      onConfirm={() => confirmCandidate(c)}
                      onDismiss={() => dismissCandidate(c)}
                    />
                  ))}
                </Section>
              )}

              {/* Spending */}
              <Section style={{ gap: Spacing.three }}>
                <Segmented<Period>
                  value={period}
                  onChange={setPeriod}
                  options={[
                    { label: 'This Week', value: 'week' },
                    { label: 'This Month', value: 'month' },
                  ]}
                />
                <View style={{ gap: Spacing.one }}>
                  <ThemedText type="eyebrow">
                    Spent {period === 'week' ? 'this week' : 'this month'}
                  </ThemedText>
                  <ThemedText type="hero" style={TabularNums}>
                    {formatCents(total, { currency })}
                  </ThemedText>
                </View>
              </Section>

              {/* By category */}
              {byCategory.length > 0 && (
                <Section title="By category" style={{ gap: Spacing.two }}>
                  {byCategory.map((c) => {
                    const cat = c.categoryId ? categoryMap.get(c.categoryId) : undefined;
                    const pct = maxCategory > 0 ? c.total / maxCategory : 0;
                    return (
                      <View key={c.categoryId ?? 'uncategorized'} style={{ gap: 6, paddingVertical: 4 }}>
                        <View
                          style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
                          <CategoryIcon name={cat?.name} size={18} />
                          <ThemedText style={{ flex: 1 }}>{cat?.name ?? 'Uncategorized'}</ThemedText>
                          <ThemedText style={TabularNums}>
                            {formatCents(c.total, { currency })}
                          </ThemedText>
                        </View>
                        <View style={{ height: 2, backgroundColor: theme.divider, marginLeft: 34 }}>
                          <View
                            style={{
                              width: `${Math.max(2, pct * 100)}%`,
                              height: '100%',
                              backgroundColor: theme.textTertiary,
                            }}
                          />
                        </View>
                      </View>
                    );
                  })}
                </Section>
              )}

              {/* Daily trend */}
              {trend.length > 0 && (
                <Section title="Daily trend">
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-end',
                      gap: 3,
                      height: 72,
                    }}>
                    {trend.map((d) => (
                      <View
                        key={d.date}
                        style={{
                          flex: 1,
                          height: `${Math.max(4, (d.total / maxDay) * 100)}%`,
                          backgroundColor: theme.textTertiary,
                          minWidth: 2,
                        }}
                      />
                    ))}
                  </View>
                  <ThemedText type="caption" themeColor="textTertiary">
                    {trend.length} day{trend.length === 1 ? '' : 's'} with spending
                  </ThemedText>
                </Section>
              )}

              {/* Recent */}
              <Section title="Recent">
                <View>
                  {(recent ?? []).map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      category={tx.categoryId ? categoryMap.get(tx.categoryId) : undefined}
                      currency={currency}
                      onPress={() => router.push(`/transaction/${tx.id}`)}
                    />
                  ))}
                </View>
              </Section>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
