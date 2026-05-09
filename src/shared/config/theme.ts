function rgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '');
  const value = normalized.length === 3
    ? normalized
        .split('')
        .map((character) => character + character)
        .join('')
    : normalized;

  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

const colors = {
  appCanvas: '#f4f4f7',
  background: '#ffffff',
  surface: '#f8f7ff',
  surfaceLow: '#f7f7fb',
  surfaceHigh: '#f0eff8',
  surfaceHighest: '#e7e4f6',
  card: '#ffffff',
  shellBorder: '#e6e4ee',
  text: '#171420',
  textMuted: '#5f5a6f',
  textSoft: '#9a95a8',
  muted: '#746f82',
  primary: '#6f5bd6',
  primaryContainer: '#f2efff',
  primaryDim: '#5a48b6',
  secondaryContainer: '#f8f6ff',
  border: '#e8e5f1',
  calendarAccent: '#615fe9',
  calendarAccentContainer: '#ebe9ff',
  calendarAccentSurface: '#f4f3ff',
  calendarAccentBorder: '#d6d1ff',
  onCalendarAccent: '#ffffff',
  onCalendarAccentContainer: '#2f2d84',
  calendarAccentText: '#4a49b9',
  adminHero: '#241f3f',
  adminText: '#2e2750',
  adminTextMuted: '#615985',
  adminTextSoft: '#8178a7',
  adminTextSubtle: '#a59cc7',
  adminTextInverseSoft: '#ddd7f4',
  adminSurface: '#f6f4ff',
  adminBorder: '#ddd6ff',
  adminMutedSurface: '#ece8ff',
  danger: '#d55278',
  dangerContainer: '#ffe7ef',
  dangerSurface: '#fff5f8',
  dangerBorder: '#f7cade',
  dangerText: '#aa335b',
  dangerTextStrong: '#852445',
  warning: '#cb8a30',
  warningContainer: '#fff0d9',
  warningText: '#915d10',
  success: '#2f9d84',
  successContainer: '#dcf5ee',
  successText: '#1f725f',
  info: '#347dc6',
  infoContainer: '#e1f0ff',
  infoText: '#215e9d',
  hidden: '#8c63d6',
  hiddenContainer: '#f0e8ff',
  hiddenText: '#6546aa',
  tertiary: '#d96093',
  tertiaryContainer: '#ffe7f0',
  onTertiaryContainer: '#9c3156',
  onTertiaryContainerOverlay: rgba('#ffffff', 0.16),
  outlineVariant: '#e7e1ff',
  errorContainer: '#b83d65',
  warningSurface: '#fff7ea',
  warningStrongText: '#9a6112',
  white: '#ffffff',
  overlay: rgba('#211b3a', 0.08),
  ghostBorder: rgba('#171420', 0.08),
  ghostShadow: rgba('#171420', 0.08),
  glass: 'rgba(255, 255, 255, 0.96)',
} as const;

export const theme = {
  colors,
  spacing: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 40,
  },
  radius: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
    pill: 999,
  },
  shadow: {
    ghost: {
      elevation: 2,
      shadowColor: colors.ghostShadow,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
    },
    lift: {
      elevation: 5,
      shadowColor: colors.ghostShadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.14,
      shadowRadius: 22,
    },
  },
} as const;
