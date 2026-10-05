import '@/global.css';

import { Platform, type ViewStyle } from 'react-native';

/**
 * Design system for the Lace ledger app.
 *
 * Everything visual funnels through here: screens should never hardcode a
 * hex value. Brand color is a deep indigo; neutrals are cool slate so
 * financial figures stay readable.
 */
export const Colors = {
  light: {
    /* Brand ---------------------------------------------------------- */
    primary: '#4338CA',
    primaryPressed: '#3730A3',
    primaryText: '#FFFFFF',
    primarySoft: '#EEF2FF',
    primaryBorder: '#C7D2FE',

    /* Accent --------------------------------------------------------- */
    accent: '#0F766E',
    accentSoft: '#CCFBF1',
    accentBorder: '#99F6E4',

    /* Surfaces ------------------------------------------------------- */
    background: '#F4F6FB',
    backgroundElement: '#FFFFFF',
    backgroundSunken: '#EDF1F8',
    backgroundSelected: '#EEF2FF',
    border: '#E5E9F2',
    borderStrong: '#D5DCEA',
    overlay: 'rgba(15, 23, 42, 0.45)',
    shadow: '#1E293B',

    /* Text ----------------------------------------------------------- */
    // Contrast against backgroundElement (#FFF): text 17.9:1,
    // textSecondary 7.5:1, muted 4.8:1 — all clear WCAG AA (4.5:1) for body
    // text, so the smallest labels stay readable instead of washing out.
    text: '#0F172A',
    textSecondary: '#475569',
    muted: '#64748B',

    /* Semantic ------------------------------------------------------- */
    positive: '#047857',
    positiveSoft: '#D1FAE5',
    negative: '#DC2626',
    negativeSoft: '#FEE2E2',
    warning: '#B45309',
    warningSoft: '#FEF3C7',

    /* Hero ----------------------------------------------------------- */
    hero: '#312E81',
    heroAlt: '#4338CA',
    heroText: '#FFFFFF',
    heroSubtle: 'rgba(255, 255, 255, 0.72)',
    heroBorder: 'rgba(255, 255, 255, 0.18)',

    /* Legacy aliases kept for existing call sites ------------------- */
    cardAccent: '#4338CA',
  },
  dark: {
    primary: '#818CF8',
    primaryPressed: '#6366F1',
    primaryText: '#0B1020',
    primarySoft: '#1E1B4B',
    primaryBorder: '#3730A3',

    accent: '#2DD4BF',
    accentSoft: '#134E4A',
    accentBorder: '#0F766E',

    background: '#0B1220',
    backgroundElement: '#111A2C',
    backgroundSunken: '#0E1626',
    backgroundSelected: '#1E293B',
    border: '#1F2937',
    borderStrong: '#334155',
    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: '#000000',

    // Contrast against backgroundElement (#111A2C): text 16.1:1,
    // textSecondary 9.9:1, muted 6.7:1. muted stays lighter than
    // textSecondary here — the old pair had that inverted, which made
    // de-emphasised text darker than the text it was meant to sit under.
    text: '#F8FAFC',
    textSecondary: '#CBD5E1',
    muted: '#94A3B8',

    positive: '#4ADE80',
    positiveSoft: '#052E1B',
    negative: '#F87171',
    negativeSoft: '#3F1414',
    warning: '#FBBF24',
    warningSoft: '#3B2A05',

    hero: '#1E1B4B',
    heroAlt: '#312E81',
    heroText: '#FFFFFF',
    heroSubtle: 'rgba(255, 255, 255, 0.72)',
    heroBorder: 'rgba(255, 255, 255, 0.18)',

    cardAccent: '#818CF8',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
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

/** Typography scale tuned for financial figures. */
export const TypeSize = {
  moneyLarge: 30,
  // Matches `moneyMedium` in components/ui.tsx so MoneyText and
  // ThemedText render the same figure at the same size.
  moneyMedium: 18,
  body: 15,
  small: 13,
  caption: 11,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** `#RRGGBB` + alpha -> `rgba(...)`, used to bake shadow opacity into a color. */
export const hexWithAlpha = (hex: string, alpha: number): string => {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const BorderRadius = {
  card: 16,
  button: 12,
  input: 12,
  chip: 999,
  pill: 999,
} as const;

/**
 * Soft, layered elevation. Apply to cards and floating elements.
 *
 * `shadow*` style props are deprecated in favour of the single `boxShadow`
 * shorthand (React Native 0.76+ / react-native-web 0.21), so we emit that on
 * web and keep the native props for older native renderers. `boxShadow` takes
 * CSS order — offsetX offsetY blur color — which lines up with the shadowOffset
 * and shadowRadius we already had.
 */
const shadow = (
  offsetY: number,
  blur: number,
  opacity: number,
  elevation: number,
): ViewStyle => {
  const color = hexWithAlpha(Colors.light.shadow, opacity);
  if (Platform.OS === 'web') {
    return { boxShadow: `0px ${offsetY}px ${blur}px ${color}` } as ViewStyle;
  }
  return {
    shadowColor: Colors.light.shadow,
    shadowOpacity: opacity,
    shadowRadius: blur,
    shadowOffset: { width: 0, height: offsetY },
    elevation,
  };
};

export const Shadows = {
  card: shadow(4, 12, 0.06, 2),
  raised: shadow(8, 16, 0.14, 6),
  fab: shadow(6, 12, 0.24, 8),
} as const;

/** Soft tinted metric tones for the dashboard grid. */
export const MetricTones = {
  blue: { background: '#EEF2FF', border: '#E0E7FF', accent: '#4338CA' },
  teal: { background: '#EFFCF9', border: '#CCFBF1', accent: '#0F766E' },
  rose: { background: '#FFF1F2', border: '#FFE4E6', accent: '#BE123C' },
  amber: { background: '#FFFBEB', border: '#FDE68A', accent: '#B45309' },
  violet: { background: '#F5F3FF', border: '#EDE9FE', accent: '#7C3AED' },
} as const;

/**
 * Fixed brand gradients for the logo mark. These are intentionally not part of
 * the light/dark theme palettes — the mark must stay identical everywhere.
 */
export const BrandColors = {
  tileFrom: '#6366F1',
  tileTo: '#312E81',
  coinFrom: '#67E8F9',
  coinTo: '#14B8A6',
  onDark: '#FFFFFF',
  tick: '#0B1020',
} as const;

/** Categorical palette for charts and metric accents. */
export const ChartColors = [
  '#4338CA',
  '#0F766E',
  '#B45309',
  '#BE123C',
  '#7C3AED',
  '#0369A1',
  '#4D7C0F',
  '#C2410C',
  '#0E7490',
  '#9333EA',
] as const;
