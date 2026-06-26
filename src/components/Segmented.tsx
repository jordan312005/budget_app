import { Pressable, View } from 'react-native';

import { Font, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

export interface SegmentedOption<T extends string> {
  label: string;
  value: T;
}

/** Minimal dark segmented control. Selected = lifted surface + white text. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: theme.backgroundElement,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: Radius.md,
        padding: 3,
        gap: 3,
      }}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              paddingVertical: Spacing.two,
              borderRadius: Radius.sm,
              alignItems: 'center',
              backgroundColor: selected ? theme.backgroundSelected : 'transparent',
            }}>
            <ThemedText
              style={{
                fontFamily: selected ? Font.semibold : Font.medium,
                fontSize: 13,
              }}
              themeColor={selected ? 'text' : 'textSecondary'}>
              {opt.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}
