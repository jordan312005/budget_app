/**
 * Centralized theme — the single source for color, type, spacing and shape.
 *
 * Design language: dark, modern, professional (SpaceX-inspired). Near-black base,
 * high-contrast text, grayscale-dominant with NO decorative color. The only
 * "accent" is high-contrast white, used for primary actions and active states.
 * Green/red are reserved strictly for money direction (under/over budget,
 * income/expense). The app is dark-only.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Single dark palette. Kept under both keys so any `Colors[scheme]` access is
// safe; `useTheme` always returns the dark palette (the app is dark-only).
const dark = {
  // surfaces
  background: '#0A0A0B', // near-black base
  backgroundElement: '#161618', // inputs, pressed states
  backgroundSelected: '#232327', // selected segment
  border: '#26262A', // hairline dividers
  divider: '#1E1E22', // faint in-list separators

  // text
  text: '#FAFAFA', // primary + big numbers
  textSecondary: '#8A8A8F', // labels, eyebrows
  textTertiary: '#636369', // hints, de-emphasized meta

  // accent = high-contrast white (monochrome). Primary buttons + active states.
  primary: '#FAFAFA',
  onPrimary: '#0A0A0B',

  // money direction only — never decorative
  positive: '#4FB477',
  negative: '#E5544B',
  // semantic aliases used by shared components
  success: '#4FB477',
  danger: '#E5544B',
  warning: '#C9A24B',
} as const;

export const Colors = { light: dark, dark } as const;

export type ThemeColor = keyof typeof dark;

/** Inter font families (loaded in the root layout). Weight comes from family. */
export const Font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/**
 * Type scale. Bold numbers anchor each screen; uppercase tracked "eyebrow"
 * labels echo the SpaceX headline treatment. Use these instead of inline
 * fontSize/fontWeight so type stays consistent.
 */
export const Type = {
  hero: { fontFamily: Font.bold, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  title: { fontFamily: Font.semibold, fontSize: 26, lineHeight: 30, letterSpacing: -0.3 },
  eyebrow: {
    fontFamily: Font.semibold,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
  },
  body: { fontFamily: Font.medium, fontSize: 15, lineHeight: 21 },
  bodyRegular: { fontFamily: Font.regular, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: Font.regular, fontSize: 12, lineHeight: 17 },
} as const;

/** Tabular figures so columns of amounts line up. */
export const TabularNums = { fontVariant: ['tabular-nums' as const] };

export const Fonts = Platform.select({
  ios: { sans: 'Inter_400Regular', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'Inter_400Regular', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'Inter_400Regular', serif: 'serif', rounded: 'normal', mono: 'monospace' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Sharp / very-subtle rounding — no soft cards. */
export const Radius = {
  none: 0,
  sm: 4,
  md: 6,
  lg: 8,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 760;
