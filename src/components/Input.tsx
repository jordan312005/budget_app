import { TextInput, type TextInputProps, View } from 'react-native';

import { Font, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

interface InputProps extends TextInputProps {
  label?: string;
}

export function Input({ label, style, ...rest }: InputProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: Spacing.one }}>
      {label && <ThemedText type="eyebrow">{label}</ThemedText>}
      <TextInput
        placeholderTextColor={theme.textTertiary}
        style={[
          {
            color: theme.text,
            fontFamily: Font.medium,
            backgroundColor: theme.backgroundElement,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: Radius.md,
            paddingHorizontal: Spacing.three,
            paddingVertical: Spacing.two + 2,
            fontSize: 16,
            minHeight: 50,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}
