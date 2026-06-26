import { useLocalSearchParams, useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CategoryPicker } from '@/components/CategoryPicker';
import { confirmDestructive } from '@/components/confirm';
import { Input } from '@/components/Input';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Font, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  deleteTransaction,
  getTransaction,
  updateTransaction,
} from '@/data/transactions';
import { useTheme } from '@/hooks/use-theme';
import { useCategories } from '@/hooks/useData';
import { parseAmountToCents } from '@/money';
import type { TransactionType } from '@/types';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { data: categories } = useCategories(true);
  const cats = categories ?? [];

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [dateISO, setDateISO] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getTransaction(id).then((tx) => {
      if (!active) return;
      if (!tx) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setAmountText(String(tx.amount / 100));
      setCategoryId(tx.categoryId);
      setNote(tx.note ?? '');
      setDateISO(tx.date);
      setType(tx.type);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSave() {
    const cents = parseAmountToCents(amountText);
    if (cents == null || cents <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateTransaction(id, {
        amount: cents,
        type,
        categoryId,
        date: dateISO,
        note: note.trim() || null,
      });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      setSaving(false);
    }
  }

  async function handleDelete() {
    const ok = await confirmDestructive(
      'Delete transaction?',
      'This can’t be undone from the app.',
    );
    if (!ok) return;
    await deleteTransaction(id);
    router.back();
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: Spacing.four,
            paddingVertical: Spacing.three,
          }}>
          <ThemedText type="subtitle">Edit</ThemedText>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
            <X size={24} color={theme.textSecondary} strokeWidth={1.75} />
          </Pressable>
        </View>

        {loading ? (
          <View style={{ padding: Spacing.three }}>
            <ThemedText themeColor="textSecondary">Loading…</ThemedText>
          </View>
        ) : notFound ? (
          <View style={{ padding: Spacing.three }}>
            <ThemedText>This transaction no longer exists.</ThemedText>
          </View>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: Spacing.four,
              paddingTop: 0,
              paddingBottom: Spacing.six,
              gap: Spacing.four,
              maxWidth: MaxContentWidth,
              width: '100%',
              alignSelf: 'center',
            }}>
            <Section first>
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
                onChangeText={setAmountText}
                keyboardType="decimal-pad"
                style={{ fontSize: 26, fontFamily: Font.bold }}
              />
              <View style={{ gap: Spacing.two }}>
                <ThemedText type="eyebrow">Category</ThemedText>
                <CategoryPicker categories={cats} selectedId={categoryId} onSelect={setCategoryId} />
              </View>
              <Input
                label="Date"
                value={dateISO}
                onChangeText={setDateISO}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
              />
              <Input
                label="Note (optional)"
                value={note}
                onChangeText={setNote}
                placeholder="Note"
              />
            </Section>

            {error && (
              <ThemedText type="small" style={{ color: theme.negative }}>
                {error}
              </ThemedText>
            )}

            <View style={{ gap: Spacing.two }}>
              <Button title="Save changes" onPress={handleSave} loading={saving} />
              <Button title="Delete" variant="danger" onPress={handleDelete} />
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}
