import { Platform } from 'react-native';

export const ZenPalette = {
  bg: '#14141b',
  bgWell: '#101016',
  card: '#1c1c26',
  surface: '#242430',
  active: '#2c2c3a',
  border: 'rgba(255,255,255,0.08)',
  borderSubtle: 'rgba(255,255,255,0.05)',
  railLine: 'rgba(255,255,255,0.06)',
  fabBorder: 'rgba(255,255,255,0.12)',
  checkboxBorder: 'rgba(255,255,255,0.24)',
  fg: '#e8e8e2',
  fgMuted: '#a2a5b2',
  fgSubtle: '#9095a6',
  fgGhost: 'rgba(144,149,166,0.44)',
  pigment: '#506384',
  pigmentFg: '#f2f4f8',
  signal: '#93add4',
  signalFg: '#0f1016',
  signalSoft: 'rgba(147,173,212,0.14)',
  signalLine: 'rgba(147,173,212,0.36)',
  stone: '#e8e8e2',
  stoneFg: '#14141b',
  ok: '#86bf96',
  warn: '#ddb978',
  err: '#e28d82',
  errSoft: 'rgba(226,141,130,0.14)',
  warnSoft: 'rgba(221,185,120,0.14)',
  backdrop: 'rgba(10,10,14,0.72)',
} as const;

const darkTokens = {
  ...ZenPalette,
  text: ZenPalette.fg,
  background: ZenPalette.bg,
  card: ZenPalette.card,
  cardBorder: ZenPalette.border,
  backgroundElement: ZenPalette.surface,
  backgroundSelected: ZenPalette.active,
  surfaceInset: ZenPalette.bgWell,
  textSecondary: ZenPalette.fgMuted,
  textSubtle: ZenPalette.fgSubtle,
  primary: ZenPalette.stone,
  primaryForeground: ZenPalette.stoneFg,
  destructive: ZenPalette.err,
  border: ZenPalette.border,
  borderSubtle: ZenPalette.borderSubtle,
  star: ZenPalette.warn,
  emerald: ZenPalette.ok,
  crimson: ZenPalette.err,
  crimsonBg: ZenPalette.errSoft,
  amber: ZenPalette.warn,
  amberBg: ZenPalette.warnSoft,
  blue: ZenPalette.signal,
} as const;

export const Colors = {
  light: darkTokens,
  dark: darkTokens,
} as const;

export type ThemeColors = typeof Colors.dark;

export const Radii = {
  micro: 2,
  control: 6,
  card: 8,
  overlay: 10,
  circle: 9999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MonoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const MaxContentWidth = 800;
