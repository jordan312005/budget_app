import { type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedView } from './themed-view';

/** A quiet bordered group — sharp corners, hairline border, no fill. */
export function Card({ style, children, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <ThemedView
      type="background"
      style={[
        {
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: Radius.lg,
          padding: Spacing.three,
          gap: Spacing.three,
        },
        style,
      ]}
      {...rest}>
      {children}
    </ThemedView>
  );
}
