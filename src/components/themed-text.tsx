import { StyleSheet, Text, type TextProps } from 'react-native';

import { Font, Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextType =
  | 'hero'
  | 'title'
  | 'subtitle'
  | 'eyebrow'
  | 'default'
  | 'small'
  | 'smallBold'
  | 'caption'
  | 'link'
  | 'code';

export type ThemedTextProps = TextProps & {
  type?: ThemedTextType;
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const colorKey: ThemeColor = themeColor ?? (type === 'eyebrow' ? 'textSecondary' : 'text');

  return <Text style={[{ color: theme[colorKey] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  hero: { fontFamily: Font.bold, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  title: { fontFamily: Font.bold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  subtitle: { fontFamily: Font.bold, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  eyebrow: {
    fontFamily: Font.semibold,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  default: { fontFamily: Font.medium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: Font.regular, fontSize: 13, lineHeight: 18 },
  smallBold: { fontFamily: Font.semibold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: Font.regular, fontSize: 12, lineHeight: 17 },
  link: { fontFamily: Font.medium, fontSize: 14, lineHeight: 22 },
  code: { fontFamily: Fonts.mono, fontSize: 12 },
});
