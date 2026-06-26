import { subDays } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Input } from '@/components/Input';
import { ModeBadge } from '@/components/ModeBadge';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Font, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { createTransaction } from '@/data/transactions';
import { fromISODate, todayISO, toISODate } from '@/dates';
import { parseQuickAdd } from '@/domain/quickAdd/parser';
import { useTheme } from '@/hooks/use-theme';
import { useCategories, useSettings } from '@/hooks/useData';
import { formatCents, parseAmountToCents } from '@/money';
import type { TransactionType } from '@/types';

export default function AddScreen() {
  const theme = useTheme();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories();
  const cats = categories ?? [];
  const currency = settings?.currency ?? 'USD';

  const [quickText, setQuickText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [dateISO, setDateISO] = useState(todayISO());
  const [type, setType] = useState<TransactionType>('expense');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  // Live preview of what the quick-add phrase parsed into.
  const parsedCents = parseAmountToCents(amountText);
  const previewCategory = categoryId ? cats.find((c) => c.id === categoryId) : undefined;

  // Quick-add: typing a phrase fills in the structured fields below, which stay editable.
  function handleQuickChange(text: string) {
    setQuickText(text);
    setJustAdded(false);
    if (text.trim() === '') return;
    const parsed = parseQuickAdd(text, cats);
    if (parsed.amount != null) setAmountText(String(parsed.amount / 100));
    if (parsed.categoryId) setCategoryId(parsed.categoryId);
    if (parsed.note) setNote(parsed.note);
  }

  const todayStr = todayISO();
  const yesterdayStr = useMemo(() => toISODate(subDays(fromISODate(todayStr), 1)), [todayStr]);

  function resetForNextEntry() {
    setQuickText('');
    setAmountText('');
    setNote('');
    // Keep category, type, and date — common to add several similar items in a row.
  }

  async function handleAdd() {
    const cents = parseAmountToCents(amountText);
    if (cents == null || cents <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await createTransaction({
        amount: cents,
        type,
        categoryId,
        date: dateISO,
        note: note.trim() || null,
        source: quickText.trim() ? 'quick_add' : 'manual',
      });
      resetForNextEntry();
      setJustAdded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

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
            <ThemedText type="subtitle">Add</ThemedText>
            {settings && <ModeBadge mode={settings.budgetMode} />}
          </View>

          {/* Quick-add — the fast path */}
          <Section title="Quick add" first>
            <Input
              value={quickText}
              onChangeText={handleQuickChange}
              placeholder="Try “coffee 12” or “spent $40 on gas”"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleAdd}
              style={{ fontSize: 17 }}
            />
            {quickText.trim() !== '' && (
              <ThemedText type="small" themeColor="textSecondary">
                {parsedCents != null
                  ? formatCents(parsedCents, { currency })
                  : 'No amount detected'}
                {previewCategory ? ` · ${previewCategory.name}` : ''}
              </ThemedText>
            )}
          </Section>

          {/* Structured fields (pre-filled by quick-add, fully editable) */}
          <Section title="Details">
            <Segmented<TransactionType>
              value={type}
              onChange={setType}
              options={[
                { label: 'Expense', value: 'expense' },
                { label: 'Income', value: 'income' },
              ]}
            />

            <Input
              label="Amount"
              value={amountText}
              onChangeText={(t) => {
                setAmountText(t);
                setJustAdded(false);
              }}
              placeholder="0.00"
              keyboardType="decimal-pad"
              style={{ fontSize: 26, fontFamily: Font.bold }}
            />

            <View style={{ gap: Spacing.two }}>
              <ThemedText type="eyebrow">Category</ThemedText>
              <CategoryPicker categories={cats} selectedId={categoryId} onSelect={setCategoryId} />
            </View>

            <View style={{ gap: Spacing.two }}>
              <ThemedText type="eyebrow">Date</ThemedText>
              <View style={{ flexDirection: 'row', gap: Spacing.two }}>
                <DateChip label="Today" active={dateISO === todayStr} onPress={() => setDateISO(todayStr)} />
                <DateChip
                  label="Yesterday"
                  active={dateISO === yesterdayStr}
                  onPress={() => setDateISO(yesterdayStr)}
                />
              </View>
            </View>

            <Input
              label="Note (optional)"
              value={note}
              onChangeText={setNote}
              placeholder="e.g. lunch with Sam"
            />
          </Section>

          {error && (
            <ThemedText type="small" style={{ color: theme.negative }}>
              {error}
            </ThemedText>
          )}
          {justAdded && !error && (
            <ThemedText type="small" style={{ color: theme.positive }}>
              Added. Ready for the next one.
            </ThemedText>
          )}

          <Button
            title={type === 'income' ? 'Add income' : 'Add expense'}
            onPress={handleAdd}
            loading={saving}
          />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function DateChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: Spacing.three,
        paddingVertical: Spacing.two,
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: active ? theme.text : theme.border,
        backgroundColor: active ? theme.backgroundElement : 'transparent',
      }}>
      <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}
