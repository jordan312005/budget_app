import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pencil, Trash2 } from 'lucide-react-native';

import { AccountCard } from '@/components/AccountCard';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { confirmDestructive } from '@/components/confirm';
import { Input } from '@/components/Input';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { createCategory, deleteCategory, updateCategory } from '@/data/categories';
import { updateSettings } from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';
import { useCategories, useSettings } from '@/hooks/useData';
import type { BudgetMode } from '@/types';

export default function SettingsScreen() {
  const theme = useTheme();
  const { data: settings } = useSettings();
  const { data: categories } = useCategories();
  const cats = categories ?? [];

  // Category add/edit form state.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');

  function startAdd() {
    setEditingId(null);
    setName('');
  }

  function startEdit(id: string) {
    const c = cats.find((x) => x.id === id);
    if (!c) return;
    setEditingId(id);
    setName(c.name);
  }

  async function saveCategory() {
    if (name.trim() === '') return;
    if (editingId) {
      await updateCategory(editingId, { name });
    } else {
      await createCategory({ name });
    }
    startAdd();
  }

  async function confirmDelete(id: string, label: string) {
    const ok = await confirmDestructive(
      `Delete “${label}”?`,
      'Existing transactions keep their data, but this category is removed from the list.',
    );
    if (!ok) return;
    await deleteCategory(id);
    if (editingId === id) startAdd();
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
          <ThemedText type="subtitle">Settings</ThemedText>

          {/* Account / sync */}
          <AccountCard />

          {/* Budget mode */}
          <Section title="Budget mode">
            <Segmented<BudgetMode>
              value={settings?.budgetMode ?? 'help_me_budget'}
              onChange={(mode) => updateSettings({ budgetMode: mode })}
              options={[
                { label: 'Help Me Budget', value: 'help_me_budget' },
                { label: 'Self-Set', value: 'self_set' },
              ]}
            />
            <ThemedText type="small" themeColor="textSecondary">
              This switches the whole budget at once. Set amounts, see suggestions, and adjust the
              tightness slider over in the Budget tab.
            </ThemedText>
          </Section>

          {/* Categories */}
          <Section title="Categories">
            <View>
              {cats.map((c) => (
                <View
                  key={c.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Spacing.three,
                    paddingVertical: Spacing.two,
                  }}>
                  <CategoryIcon name={c.name} size={18} />
                  <ThemedText style={{ flex: 1 }}>{c.name}</ThemedText>
                  <Pressable onPress={() => startEdit(c.id)} hitSlop={8}>
                    <Pencil size={17} color={theme.textSecondary} strokeWidth={1.75} />
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(c.id, c.name)} hitSlop={8}>
                    <Trash2 size={17} color={theme.textSecondary} strokeWidth={1.75} />
                  </Pressable>
                </View>
              ))}
            </View>
          </Section>

          {/* Add / edit a category */}
          <Section title={editingId ? 'Edit category' : 'New category'}>
            <Input value={name} onChangeText={setName} placeholder="Category name" />
            <View style={{ flexDirection: 'row', gap: Spacing.two }}>
              <View style={{ flex: 1 }}>
                <Button
                  title={editingId ? 'Save' : 'Add category'}
                  onPress={saveCategory}
                  disabled={name.trim() === ''}
                />
              </View>
              {editingId && (
                <View style={{ flex: 1 }}>
                  <Button title="Cancel" variant="secondary" onPress={startAdd} />
                </View>
              )}
            </View>
          </Section>

          {/* Preferences */}
          <Section title="Currency">
            <Input
              value={settings?.currency ?? 'USD'}
              onChangeText={(t) => updateSettings({ currency: t.toUpperCase().slice(0, 3) })}
              autoCapitalize="characters"
              maxLength={3}
              placeholder="USD"
              style={{ width: 120 }}
            />
            <ThemedText type="small" themeColor="textSecondary">
              ISO code (e.g. USD, EUR, GBP). Affects how amounts are formatted.
            </ThemedText>
          </Section>

          <ThemedText type="caption" themeColor="textTertiary" style={{ textAlign: 'center' }}>
            All data is stored on this device.
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}
