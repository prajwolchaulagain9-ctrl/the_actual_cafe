import type { CSSProperties } from 'react';

export type CustomerThemePreset = 'classic' | 'modern' | 'bold';
export type CustomerThemeFont = 'fraunces-satoshi' | 'sora' | 'inter';
export type CustomerThemeLayout = 'hero-grid' | 'compact-list' | 'visual-cards';

export interface CustomerTheme {
  preset: CustomerThemePreset;
  font: CustomerThemeFont;
  layout: CustomerThemeLayout;
  primary: string;
  accent: string;
  background: string;
}

export const DEFAULT_CUSTOMER_THEME: CustomerTheme = {
  preset: 'classic',
  font: 'fraunces-satoshi',
  layout: 'hero-grid',
  primary: '#92400E',
  accent: '#F59E0B',
  background: '#FFFBF3',
};

export const CUSTOMER_THEME_PRESETS: { value: CustomerThemePreset; label: string; description: string; theme: CustomerTheme }[] = [
  {
    value: 'classic',
    label: 'Classic',
    description: 'Warm cafe styling with a familiar menu layout.',
    theme: DEFAULT_CUSTOMER_THEME,
  },
  {
    value: 'modern',
    label: 'Modern',
    description: 'Clean cards, crisp type, and a calmer palette.',
    theme: { preset: 'modern', font: 'inter', layout: 'compact-list', primary: '#14532D', accent: '#0EA5E9', background: '#F8FAFC' },
  },
  {
    value: 'bold',
    label: 'Bold',
    description: 'Larger imagery and stronger contrast for visual menus.',
    theme: { preset: 'bold', font: 'sora', layout: 'visual-cards', primary: '#7C2D12', accent: '#DC2626', background: '#FFF7ED' },
  },
];

export const CUSTOMER_THEME_FONTS: { value: CustomerThemeFont; label: string }[] = [
  { value: 'fraunces-satoshi', label: 'Fraunces + Satoshi' },
  { value: 'sora', label: 'Sora' },
  { value: 'inter', label: 'Inter' },
];

export const CUSTOMER_THEME_LAYOUTS: { value: CustomerThemeLayout; label: string; description: string }[] = [
  { value: 'hero-grid', label: 'Hero Grid', description: 'Large cover image with two-column menu cards.' },
  { value: 'compact-list', label: 'Compact List', description: 'Dense single-column menu for quick scanning.' },
  { value: 'visual-cards', label: 'Visual Cards', description: 'Image-led cards for cafes with strong food photography.' },
];

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const presetValues = new Set(CUSTOMER_THEME_PRESETS.map((item) => item.value));
const fontValues = new Set(CUSTOMER_THEME_FONTS.map((item) => item.value));
const layoutValues = new Set(CUSTOMER_THEME_LAYOUTS.map((item) => item.value));

function validHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_RE.test(value) ? value.toUpperCase() : fallback;
}

export function normalizeCustomerTheme(theme?: Partial<CustomerTheme> | null): CustomerTheme {
  const raw = theme ?? {};
  return {
    preset: presetValues.has(raw.preset as CustomerThemePreset) ? raw.preset as CustomerThemePreset : DEFAULT_CUSTOMER_THEME.preset,
    font: fontValues.has(raw.font as CustomerThemeFont) ? raw.font as CustomerThemeFont : DEFAULT_CUSTOMER_THEME.font,
    layout: layoutValues.has(raw.layout as CustomerThemeLayout) ? raw.layout as CustomerThemeLayout : DEFAULT_CUSTOMER_THEME.layout,
    primary: validHex(raw.primary, DEFAULT_CUSTOMER_THEME.primary),
    accent: validHex(raw.accent, DEFAULT_CUSTOMER_THEME.accent),
    background: validHex(raw.background, DEFAULT_CUSTOMER_THEME.background),
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '');
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function contrastText(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#1C1208' : '#FFFFFF';
}

export function customerThemeStyle(theme?: Partial<CustomerTheme> | null): CSSProperties {
  const value = normalizeCustomerTheme(theme);
  return {
    '--customer-primary': value.primary,
    '--customer-primary-soft': rgba(value.primary, 0.12),
    '--customer-accent': value.accent,
    '--customer-accent-soft': rgba(value.accent, 0.16),
    '--customer-background': value.background,
    '--customer-on-primary': contrastText(value.primary),
  } as CSSProperties;
}

export function customerThemeFontClass(font: CustomerThemeFont): string {
  if (font === 'sora') return 'font-sora';
  if (font === 'inter') return 'font-sans';
  return 'font-satoshi';
}

export function presetTheme(preset: CustomerThemePreset): CustomerTheme {
  return CUSTOMER_THEME_PRESETS.find((item) => item.value === preset)?.theme ?? DEFAULT_CUSTOMER_THEME;
}