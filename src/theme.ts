import { useColorScheme } from 'react-native';
import { Status } from './storage';
import { useAppearance } from './store';

/**
 * iOS system colours (as in UIKit's "grouped" style), with Calm Call's green as the app tint.
 * bg = systemGroupedBackground · card = secondarySystemGroupedBackground · muted = secondaryLabel
 * line = separator · fill = tertiarySystemFill (text fields, steppers, unselected pills)
 */
const light = {
  bg: '#F2F2F7',
  card: '#FFFFFF',
  text: '#000000',
  muted: '#8A8A8E',
  line: '#C6C6C8',
  fill: 'rgba(118,118,128,0.12)',
  bar: 'rgba(249,249,249,0.96)', // tab bar / navigation bar chrome
  good: '#34C759',
  warn: '#FF9500',
  bad: '#FF3B30',
  accent: '#2F8F5B',
  accentSoft: 'rgba(47,143,91,0.14)',
  chip: 'rgba(118,118,128,0.12)',
  onAccent: '#FFFFFF',
  dark: false,
};

const dark: typeof light = {
  bg: '#000000',
  card: '#1C1C1E',
  text: '#FFFFFF',
  muted: '#8D8D93',
  line: '#38383A',
  fill: 'rgba(118,118,128,0.24)',
  bar: 'rgba(22,22,23,0.96)',
  good: '#30D158',
  warn: '#FF9F0A',
  bad: '#FF453A',
  accent: '#4CC17E',
  accentSoft: 'rgba(76,193,126,0.18)',
  chip: 'rgba(118,118,128,0.24)',
  onAccent: '#04210F',
  dark: true,
};

export type Theme = typeof light;

export function useTheme(): Theme {
  const system = useColorScheme();
  const chosen = useAppearance();
  return (chosen ?? system) === 'dark' ? dark : light;
}

export function statusColor(t: Theme, s: Status): string {
  return s === 'good' ? t.good : s === 'soon' ? t.warn : s === 'overdue' ? t.bad : t.muted;
}
