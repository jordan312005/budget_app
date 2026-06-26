import { type ViewProps, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

/**
 * A content block separated by a hairline instead of a card box. The SpaceX-ish
 * layout primitive: an uppercase eyebrow label over generous whitespace.
 */
export function Section({
  title,
  first,
  right,
  children,
  style,
  ...rest
}: ViewProps & {
  title?: string;
  /** Skip the top divider for the first section on a screen. */
  first?: boolean;
  /** Optional element rendered to the right of the title. */
  right?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          borderTopWidth: first ? 0 : 1,
          borderTopColor: theme.divider,
          paddingTop: first ? 0 : Spacing.four,
          gap: Spacing.three,
        },
        style,
      ]}
      {...rest}>
      {title != null && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <ThemedText type="eyebrow">{title}</ThemedText>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}
