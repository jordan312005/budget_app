import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ConfidenceChip } from '@/components/ConfidenceChip';
import { Input } from '@/components/Input';
import { ModeBadge } from '@/components/ModeBadge';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Font, MaxContentWidth, Spacing, TabularNums } from '@/constants/theme';
import { clearOverride, setOverrideAmount, setSelfSetAmount } from '@/data/budgets';
import { updateSettings } from '@/data/settings';
import {
  resolveActiveBudget,
  WEEKS_PER_MONTH,
  type CategorySuggestion,
} from '@/domain/budgetEngine';
import { useTheme } from '@/hooks/use-theme';
import { useBudgetView } from '@/hooks/useData';
import { formatCents, parseAmountToCents } from '@/money';
import type { BudgetMode, Category, CategoryBudget, Tightness } from '@/types';

export default function BudgetScreen() {
  const { data: view } = useBudgetView();

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: Spacing.four,
            paddingTop: Spacing.three,
            paddingBottom: Spacing.six,
            gap: Spacing.four,
            maxWidth: MaxContentWidth,
            width: '100%',
            alignSelf: 'center',
          }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <ThemedText type="subtitle">Budget</ThemedText>
            {view && <ModeBadge mode={view.settings.budgetMode} />}
          </View>

          {!view ? null : (
            <>
              {/* Global mode toggle */}
              <Section title="Mode" first>
                <Segmented<BudgetMode>
                  value={view.settings.budgetMode}
                  onChange={(mode) => updateSettings({ budgetMode: mode })}
                  options={[
                    { label: 'Help Me Budget', value: 'help_me_budget' },
                    { label: 'Self-Set', value: 'self_set' },
                  ]}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  {view.settings.budgetMode === 'help_me_budget'
                    ? 'The app suggests budgets from your spending. Accept them or set your own.'
                    : 'You set a monthly budget per category.'}
                </ThemedText>
              </Section>

              {view.settings.budgetMode === 'help_me_budget' ? (
                <HelpMeBudget view={view} />
              ) : (
                <SelfSet view={view} />
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

// ---------------------------------------------------------------------------
// Help Me Budget mode
// ---------------------------------------------------------------------------

function HelpMeBudget({ view }: { view: NonNullable<ReturnType<typeof useBudgetView>['data']> }) {
  const { settings, categories, budgets, suggestions } = view;
  const currency = settings.currency;
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const ids = buildHmbCategoryIds(view);

  return (
    <>
      {/* Slider */}
      <Section title="Tightness">
        <Segmented<Tightness>
          value={settings.suggestionTightness}
          onChange={(t) => updateSettings({ suggestionTightness: t })}
          options={[
            { label: 'Tight', value: 'tight' },
            { label: 'Balanced', value: 'balanced' },
            { label: 'Loose', value: 'loose' },
          ]}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {settings.suggestionTightness === 'tight'
            ? 'Budgets to your typical week.'
            : settings.suggestionTightness === 'balanced'
              ? 'Your average plus a 15% cushion.'
              : 'Budgets to your highest spending week.'}
        </ThemedText>
      </Section>

      {suggestions.status === 'gathering' ? (
        <Section title="Gathering data" style={{ paddingBottom: Spacing.four }}>
          <ThemedText type="small" themeColor="textSecondary">
            {suggestions.daysOfData > 0
              ? `You've logged ${suggestions.daysOfData} day${suggestions.daysOfData === 1 ? '' : 's'}. `
              : ''}
            Your first draft budget appears after about a week of spending — keep adding expenses.
          </ThemedText>
        </Section>
      ) : (
        <Section
          title="Suggested budgets"
          right={
            <ThemedText type="caption" themeColor="textTertiary">
              {suggestions.completedWeeks} week{suggestions.completedWeeks === 1 ? '' : 's'} of data
            </ThemedText>
          }>
          {ids.map((catId, i) => {
            const cat = categoryMap.get(catId);
            if (!cat) return null;
            return (
              <HmbCategoryRow
                key={catId}
                first={i === 0}
                category={cat}
                suggestion={suggestions.suggestions.find((s) => s.categoryId === catId)}
                budget={budgets.get(catId)}
                currency={currency}
              />
            );
          })}

          {ids.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              No category suggestions yet — assign categories to your expenses and check back after
              a full week.
            </ThemedText>
          )}
        </Section>
      )}
    </>
  );
}

/** Categories to show: anything with a suggestion, plus anything locked. */
function buildHmbCategoryIds(
  view: NonNullable<ReturnType<typeof useBudgetView>['data']>,
): string[] {
  const ids: string[] = view.suggestions.suggestions.map((s) => s.categoryId);
  const seen = new Set(ids);
  view.budgets.forEach((b, catId) => {
    if (b.overrideAmount != null && !seen.has(catId)) {
      ids.push(catId);
      seen.add(catId);
    }
  });
  return ids;
}

function monthlyToWeekly(monthlyCents: number): number {
  return Math.round(monthlyCents / WEEKS_PER_MONTH);
}

function HmbCategoryRow({
  category,
  suggestion,
  budget,
  currency,
  first,
}: {
  category: Category;
  suggestion: CategorySuggestion | undefined;
  budget: CategoryBudget | undefined;
  currency: string;
  first: boolean;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');

  const active = resolveActiveBudget(
    'help_me_budget',
    budget,
    suggestion?.monthlySuggestedCents ?? null,
  );

  function startEdit() {
    setText(active.monthlyCents != null ? String(active.monthlyCents / 100) : '');
    setEditing(true);
  }

  async function saveOverride() {
    const cents = parseAmountToCents(text);
    if (cents == null || cents < 0) return;
    await setOverrideAmount(category.id, cents);
    setEditing(false);
  }

  return (
    <View
      style={{
        borderTopWidth: first ? 0 : 1,
        borderTopColor: theme.divider,
        paddingTop: first ? 0 : Spacing.three,
        gap: Spacing.two,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <CategoryIcon name={category.name} size={18} />
        <ThemedText style={{ flex: 1 }}>{category.name}</ThemedText>
        {suggestion && <ConfidenceChip level={suggestion.confidence} />}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
        <ThemedText style={{ fontFamily: Font.bold, fontSize: 26, ...TabularNums }}>
          {active.monthlyCents != null ? formatCents(active.monthlyCents, { currency }) : '—'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          / month
          {active.monthlyCents != null
            ? ` · ${formatCents(monthlyToWeekly(active.monthlyCents), { currency })}/wk`
            : ''}
        </ThemedText>
      </View>

      {active.state === 'following' && (
        <ThemedText type="eyebrow">Following suggestion</ThemedText>
      )}
      {active.state === 'locked' && (
        <ThemedText type="small" themeColor="textSecondary">
          You set this
          {active.suggestionMonthlyCents != null
            ? ` · suggested ${formatCents(active.suggestionMonthlyCents, { currency })}`
            : ''}
        </ThemedText>
      )}

      {suggestion && (
        <ThemedText type="small" themeColor="textSecondary">
          {suggestion.reasoning}
        </ThemedText>
      )}

      {editing ? (
        <View style={{ gap: Spacing.two, marginTop: Spacing.one }}>
          <Input
            label="Your monthly budget"
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="0.00"
            autoFocus
          />
          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <View style={{ flex: 1 }}>
              <Button title="Save" onPress={saveOverride} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Cancel" variant="secondary" onPress={() => setEditing(false)} />
            </View>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one }}>
          {active.state === 'following' && active.monthlyCents != null && (
            <View style={{ flex: 1 }}>
              <Button
                title="Use this amount"
                variant="secondary"
                onPress={() => setOverrideAmount(category.id, active.monthlyCents!)}
              />
            </View>
          )}
          {active.state === 'locked' && suggestion && (
            <View style={{ flex: 1 }}>
              <Button
                title="Re-follow"
                variant="secondary"
                onPress={() => clearOverride(category.id)}
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Button
              title={active.state === 'locked' ? 'Edit' : 'Set my own'}
              variant="ghost"
              onPress={startEdit}
            />
          </View>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Self-Set mode
// ---------------------------------------------------------------------------

function SelfSet({ view }: { view: NonNullable<ReturnType<typeof useBudgetView>['data']> }) {
  const { categories, budgets, suggestions, settings } = view;
  const suggMap = new Map(suggestions.suggestions.map((s) => [s.categoryId, s]));

  return (
    <Section title="Monthly budgets">
      <ThemedText type="small" themeColor="textSecondary">
        Set a monthly budget for each category. Pre-filled from your spending where we have it —
        confirm or change each one.
      </ThemedText>
      {categories.map((cat, i) => {
        const b = budgets.get(cat.id);
        const derived = b?.overrideAmount ?? suggMap.get(cat.id)?.monthlySuggestedCents ?? null;
        return (
          <SelfSetRow
            key={cat.id}
            first={i === 0}
            category={cat}
            budget={b}
            derivedMonthlyCents={derived}
            currency={settings.currency}
          />
        );
      })}
    </Section>
  );
}

function SelfSetRow({
  category,
  budget,
  derivedMonthlyCents,
  currency,
  first,
}: {
  category: Category;
  budget: CategoryBudget | undefined;
  derivedMonthlyCents: number | null;
  currency: string;
  first: boolean;
}) {
  const theme = useTheme();
  const confirmed = budget?.selfSetAmount != null;
  const initial =
    budget?.selfSetAmount != null
      ? String(budget.selfSetAmount / 100)
      : derivedMonthlyCents != null
        ? String(derivedMonthlyCents / 100)
        : '';
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(false);

  const prefilledFromSpending = !confirmed && derivedMonthlyCents != null;

  async function save() {
    const cents = parseAmountToCents(text);
    await setSelfSetAmount(category.id, cents);
    setSaved(true);
  }

  return (
    <View
      style={{
        borderTopWidth: first ? 0 : 1,
        borderTopColor: theme.divider,
        paddingTop: first ? Spacing.one : Spacing.three,
        gap: Spacing.two,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <CategoryIcon name={category.name} size={18} />
        <ThemedText style={{ flex: 1 }}>{category.name}</ThemedText>
        {saved && (
          <ThemedText type="small" style={{ color: theme.positive }}>
            Saved
          </ThemedText>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Input
            value={text}
            onChangeText={(t) => {
              setText(t);
              setSaved(false);
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
        </View>
        <Button title="Save" onPress={save} style={{ paddingHorizontal: Spacing.four }} />
      </View>
      {prefilledFromSpending && !saved && (
        <ThemedText type="caption" themeColor="textTertiary">
          Pre-filled from your spending ({formatCents(derivedMonthlyCents!, { currency })}/mo) —
          confirm or edit.
        </ThemedText>
      )}
    </View>
  );
}
