import { Pressable, ScrollView, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Category } from '@/types';
import { CategoryIcon } from './CategoryIcon';
import { ThemedText } from './themed-text';

/** Horizontal, tappable list of category chips (line icon + name). */
export function CategoryPicker({
  categories,
  selectedId,
  onSelect,
}: {
  categories: Category[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: Spacing.two, paddingVertical: 2 }}>
      {categories.map((cat) => {
        const selected = cat.id === selectedId;
        return (
          <Pressable
            key={cat.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(selected ? null : cat.id)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.one + 2,
              paddingHorizontal: Spacing.three,
              paddingVertical: Spacing.two,
              borderRadius: Radius.md,
              borderWidth: 1,
              borderColor: selected ? theme.text : theme.border,
              backgroundColor: selected ? theme.backgroundElement : 'transparent',
            }}>
            <CategoryIcon
              name={cat.name}
              size={16}
              color={selected ? theme.text : theme.textSecondary}
            />
            <ThemedText type="small" themeColor={selected ? 'text' : 'textSecondary'}>
              {cat.name}
            </ThemedText>
          </Pressable>
        );
      })}
      {categories.length === 0 && (
        <View style={{ paddingVertical: Spacing.two }}>
          <ThemedText type="small" themeColor="textSecondary">
            No categories yet — add some in Settings.
          </ThemedText>
        </View>
      )}
    </ScrollView>
  );
}
