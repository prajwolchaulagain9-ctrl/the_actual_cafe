import type { CSSProperties } from 'react';

export type CustomerThemePreset = string;
export type CustomerThemeFont = 'fraunces-satoshi' | 'sora' | 'nunito' | 'dm-sans' | 'jakarta' | 'playfair' | 'devanagari';
export type CustomerThemeLayout = 'hero-grid' | 'compact-list' | 'visual-cards';
export type CustomerThemeRadius = 'soft' | 'rounded' | 'square';
export type CustomerThemeDensity = 'comfortable' | 'compact' | 'spacious';

export interface CustomerTheme {
  preset: CustomerThemePreset;
  font: CustomerThemeFont;
  layout: CustomerThemeLayout;
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  radius: CustomerThemeRadius;
  density: CustomerThemeDensity;
  hero_title: string;
  hero_subtitle: string;
  menu_label: string;
  specials_title: string;
  reviews_title: string;
  loyalty_title: string;
  checkout_label: string;
  show_specials: boolean;
  show_reviews: boolean;
  show_loyalty: boolean;
  show_coupons: boolean;
  show_streaks: boolean;
  show_category_tabs: boolean;
  show_item_descriptions: boolean;
  show_item_images: boolean;
  show_logo_badge: boolean;
  show_store_contact: boolean;
  show_order_cta: boolean;
}

export const DEFAULT_CUSTOMER_THEME: CustomerTheme = {
  preset: 'classic',
  font: 'fraunces-satoshi',
  layout: 'hero-grid',
  primary: '#92400E',
  accent: '#F59E0B',
  background: '#FFFBF3',
  surface: '#FFFFFF',
  text: '#1C1208',
  radius: 'rounded',
  density: 'comfortable',
  hero_title: 'Fresh cafe favourites, ready when you are',
  hero_subtitle: 'Browse the menu, order faster, and keep the experience branded to your cafe.',
  menu_label: 'Menu',
  specials_title: "Today's Special",
  reviews_title: 'Reviews',
  loyalty_title: 'Rewards',
  checkout_label: 'View order',
  show_specials: true,
  show_reviews: true,
  show_loyalty: true,
  show_coupons: true,
  show_streaks: true,
  show_category_tabs: true,
  show_item_descriptions: true,
  show_item_images: true,
  show_logo_badge: true,
  show_store_contact: true,
  show_order_cta: true,
};

type CustomerThemePresetOption = {
  value: CustomerThemePreset;
  label: string;
  description: string;
  theme: CustomerTheme;
};

function makePreset(
  value: string,
  label: string,
  description: string,
  theme: Partial<Omit<CustomerTheme, 'preset'>>,
): CustomerThemePresetOption {
  return { value, label, description, theme: { ...DEFAULT_CUSTOMER_THEME, ...theme, preset: value } };
}

export const CUSTOMER_THEME_PRESETS: CustomerThemePresetOption[] = [
  makePreset('classic', 'Classic', 'Warm cafe styling with a familiar menu layout.', { font: 'fraunces-satoshi', layout: 'hero-grid', primary: '#92400E', accent: '#F59E0B', background: '#FFFBF3', surface: '#FFFFFF', text: '#1C1208', radius: 'rounded', density: 'comfortable' }),
  makePreset('modern', 'Modern', 'Clean cards, crisp type, and a calmer palette.', { font: 'nunito', layout: 'compact-list', primary: '#14532D', accent: '#0EA5E9', background: '#F8FAFC', surface: '#FFFFFF', text: '#0F172A', radius: 'soft', density: 'compact' }),
  makePreset('bold', 'Bold', 'Larger imagery and stronger contrast for visual menus.', { font: 'sora', layout: 'visual-cards', primary: '#7C2D12', accent: '#DC2626', background: '#FFF7ED', surface: '#FFFFFF', text: '#1F130A', radius: 'rounded', density: 'spacious' }),
  makePreset('himalayan', 'Himalayan', 'Cool mountain blues with bright saffron actions.', { font: 'nunito', layout: 'hero-grid', primary: '#075985', accent: '#F59E0B', background: '#F0F9FF', surface: '#FFFFFF', text: '#0C2438', radius: 'rounded', density: 'comfortable' }),
  makePreset('newari', 'Newari', 'Brick, gold, and festival warmth.', { font: 'fraunces-satoshi', layout: 'visual-cards', primary: '#7F1D1D', accent: '#D97706', background: '#FFF7ED', surface: '#FFFBEB', text: '#2B1308', radius: 'rounded', density: 'comfortable' }),
  makePreset('matcha', 'Matcha', 'Fresh green tones for tea and bakery menus.', { font: 'sora', layout: 'compact-list', primary: '#3F6212', accent: '#84CC16', background: '#F7FEE7', surface: '#FFFFFF', text: '#1A2E05', radius: 'soft', density: 'compact' }),
  makePreset('espresso', 'Espresso', 'Dark roast styling with cream surfaces.', { font: 'fraunces-satoshi', layout: 'hero-grid', primary: '#3B1F12', accent: '#B45309', background: '#F5EFE7', surface: '#FFFCF7', text: '#1C1208', radius: 'rounded', density: 'comfortable' }),
  makePreset('midnight', 'Midnight', 'Premium dark mood for evening cafes.', { font: 'dm-sans', layout: 'visual-cards', primary: '#111827', accent: '#FBBF24', background: '#0F172A', surface: '#1F2937', text: '#F8FAFC', radius: 'soft', density: 'comfortable' }),
  makePreset('rose', 'Rose', 'Soft rose palette for dessert shops.', { font: 'fraunces-satoshi', layout: 'visual-cards', primary: '#9F1239', accent: '#FB7185', background: '#FFF1F2', surface: '#FFFFFF', text: '#3B0713', radius: 'rounded', density: 'spacious' }),
  makePreset('mint', 'Mint', 'Light mint and teal for fresh modern menus.', { font: 'nunito', layout: 'compact-list', primary: '#0F766E', accent: '#2DD4BF', background: '#ECFDF5', surface: '#FFFFFF', text: '#042F2E', radius: 'soft', density: 'compact' }),
  makePreset('sunset', 'Sunset', 'Orange and coral for casual food spots.', { font: 'sora', layout: 'hero-grid', primary: '#C2410C', accent: '#FB7185', background: '#FFF7ED', surface: '#FFFFFF', text: '#431407', radius: 'rounded', density: 'comfortable' }),
  makePreset('royal', 'Royal', 'Deep indigo with gold accents.', { font: 'fraunces-satoshi', layout: 'visual-cards', primary: '#3730A3', accent: '#F59E0B', background: '#EEF2FF', surface: '#FFFFFF', text: '#111827', radius: 'rounded', density: 'comfortable' }),
  makePreset('minimal', 'Minimal', 'Monochrome, quiet, and fast to scan.', { font: 'dm-sans', layout: 'compact-list', primary: '#18181B', accent: '#52525B', background: '#FAFAFA', surface: '#FFFFFF', text: '#18181B', radius: 'square', density: 'compact' }),
  makePreset('candy', 'Candy', 'Playful pink and sky blue.', { font: 'sora', layout: 'visual-cards', primary: '#BE185D', accent: '#38BDF8', background: '#FDF2F8', surface: '#FFFFFF', text: '#3B0764', radius: 'rounded', density: 'spacious' }),
  makePreset('forest', 'Forest', 'Grounded greens for organic cafes.', { font: 'fraunces-satoshi', layout: 'hero-grid', primary: '#166534', accent: '#CA8A04', background: '#F0FDF4', surface: '#FFFFFF', text: '#052E16', radius: 'soft', density: 'comfortable' }),
  makePreset('ocean', 'Ocean', 'Blue and aqua for a clean coastal feel.', { font: 'dm-sans', layout: 'hero-grid', primary: '#0369A1', accent: '#06B6D4', background: '#ECFEFF', surface: '#FFFFFF', text: '#082F49', radius: 'soft', density: 'comfortable' }),
  makePreset('lavender', 'Lavender', 'Calm violet tones for lounges.', { font: 'fraunces-satoshi', layout: 'visual-cards', primary: '#6D28D9', accent: '#A78BFA', background: '#F5F3FF', surface: '#FFFFFF', text: '#2E1065', radius: 'rounded', density: 'spacious' }),
  makePreset('copper', 'Copper', 'Copper and charcoal for artisan brands.', { font: 'sora', layout: 'hero-grid', primary: '#78350F', accent: '#EA580C', background: '#FFFBEB', surface: '#FFFFFF', text: '#1C1917', radius: 'soft', density: 'comfortable' }),
  makePreset('paper', 'Paper', 'Editorial cream surface with ink accents.', { font: 'fraunces-satoshi', layout: 'compact-list', primary: '#44403C', accent: '#D97706', background: '#FAF7F0', surface: '#FFFDF8', text: '#292524', radius: 'square', density: 'comfortable' }),
  makePreset('neon', 'Neon', 'High-energy dark style for late-night menus.', { font: 'sora', layout: 'visual-cards', primary: '#0F172A', accent: '#22D3EE', background: '#020617', surface: '#111827', text: '#F8FAFC', radius: 'soft', density: 'compact' }),
  makePreset('terracotta', 'Terracotta', 'Earthy warm palette for homestyle cafes.', { font: 'fraunces-satoshi', layout: 'hero-grid', primary: '#9A3412', accent: '#65A30D', background: '#FFF7ED', surface: '#FFFBEB', text: '#431407', radius: 'rounded', density: 'comfortable' }),
  makePreset('mono-luxe', 'Mono Luxe', 'Black, white, and gold for premium cafes.', { font: 'playfair', layout: 'visual-cards', primary: '#09090B', accent: '#D4AF37', background: '#F8F8F6', surface: '#FFFFFF', text: '#09090B', radius: 'soft', density: 'spacious' }),
  makePreset('bubble', 'Bubble Tea', 'Bright teal and purple for drink menus.', { font: 'sora', layout: 'visual-cards', primary: '#7E22CE', accent: '#14B8A6', background: '#F0FDFA', surface: '#FFFFFF', text: '#2E1065', radius: 'rounded', density: 'spacious' }),
];

export const CUSTOMER_THEME_FONTS: { value: CustomerThemeFont; label: string; description: string }[] = [
  { value: 'fraunces-satoshi', label: 'Fraunces + Satoshi', description: 'Editorial serif headlines with clean body text' },
  { value: 'playfair', label: 'Playfair Display', description: 'Elegant high-contrast serif for premium brands' },
  { value: 'sora', label: 'Sora', description: 'Geometric sans — crisp and modern' },
  { value: 'nunito', label: 'Nunito', description: 'Rounded friendly sans — warm and approachable' },
  { value: 'dm-sans', label: 'DM Sans', description: 'Neutral professional sans for clean layouts' },
  { value: 'jakarta', label: 'Plus Jakarta Sans', description: 'Contemporary sans with subtle character' },
  { value: 'devanagari', label: 'Devanagari', description: 'Noto Sans — full Nepali script support' },
];

export const CUSTOMER_THEME_LAYOUTS: { value: CustomerThemeLayout; label: string; description: string }[] = [
  { value: 'hero-grid', label: 'Hero Grid', description: 'Large cover image with two-column menu cards.' },
  { value: 'compact-list', label: 'Compact List', description: 'Dense single-column menu for quick scanning.' },
  { value: 'visual-cards', label: 'Visual Cards', description: 'Image-led cards for cafes with strong food photography.' },
];

export const CUSTOMER_THEME_RADII: { value: CustomerThemeRadius; label: string }[] = [
  { value: 'soft', label: 'Soft corners' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'square', label: 'Square' },
];

export const CUSTOMER_THEME_DENSITIES: { value: CustomerThemeDensity; label: string }[] = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
];

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const presetValues = new Set([...CUSTOMER_THEME_PRESETS.map((item) => item.value), 'custom']);
const fontValues = new Set(CUSTOMER_THEME_FONTS.map((item) => item.value));
const layoutValues = new Set(CUSTOMER_THEME_LAYOUTS.map((item) => item.value));
const radiusValues = new Set(CUSTOMER_THEME_RADII.map((item) => item.value));
const densityValues = new Set(CUSTOMER_THEME_DENSITIES.map((item) => item.value));

function validHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_RE.test(value) ? value.toUpperCase() : fallback;
}

function validText(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function validBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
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
    surface: validHex(raw.surface, DEFAULT_CUSTOMER_THEME.surface),
    text: validHex(raw.text, DEFAULT_CUSTOMER_THEME.text),
    radius: radiusValues.has(raw.radius as CustomerThemeRadius) ? raw.radius as CustomerThemeRadius : DEFAULT_CUSTOMER_THEME.radius,
    density: densityValues.has(raw.density as CustomerThemeDensity) ? raw.density as CustomerThemeDensity : DEFAULT_CUSTOMER_THEME.density,
    hero_title: validText(raw.hero_title, DEFAULT_CUSTOMER_THEME.hero_title),
    hero_subtitle: validText(raw.hero_subtitle, DEFAULT_CUSTOMER_THEME.hero_subtitle),
    menu_label: validText(raw.menu_label, DEFAULT_CUSTOMER_THEME.menu_label),
    specials_title: validText(raw.specials_title, DEFAULT_CUSTOMER_THEME.specials_title),
    reviews_title: validText(raw.reviews_title, DEFAULT_CUSTOMER_THEME.reviews_title),
    loyalty_title: validText(raw.loyalty_title, DEFAULT_CUSTOMER_THEME.loyalty_title),
    checkout_label: validText(raw.checkout_label, DEFAULT_CUSTOMER_THEME.checkout_label),
    show_specials: validBoolean(raw.show_specials, DEFAULT_CUSTOMER_THEME.show_specials),
    show_reviews: validBoolean(raw.show_reviews, DEFAULT_CUSTOMER_THEME.show_reviews),
    show_loyalty: validBoolean(raw.show_loyalty, DEFAULT_CUSTOMER_THEME.show_loyalty),
    show_coupons: validBoolean(raw.show_coupons, DEFAULT_CUSTOMER_THEME.show_coupons),
    show_streaks: validBoolean(raw.show_streaks, DEFAULT_CUSTOMER_THEME.show_streaks),
    show_category_tabs: validBoolean(raw.show_category_tabs, DEFAULT_CUSTOMER_THEME.show_category_tabs),
    show_item_descriptions: validBoolean(raw.show_item_descriptions, DEFAULT_CUSTOMER_THEME.show_item_descriptions),
    show_item_images: validBoolean(raw.show_item_images, DEFAULT_CUSTOMER_THEME.show_item_images),
    show_logo_badge: validBoolean(raw.show_logo_badge, DEFAULT_CUSTOMER_THEME.show_logo_badge),
    show_store_contact: validBoolean(raw.show_store_contact, DEFAULT_CUSTOMER_THEME.show_store_contact),
    show_order_cta: validBoolean(raw.show_order_cta, DEFAULT_CUSTOMER_THEME.show_order_cta),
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

function toLinearChannel(c: number): number {
  const n = c / 255;
  return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

export function hexToRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * toLinearChannel(r) + 0.7152 * toLinearChannel(g) + 0.0722 * toLinearChannel(b);
}

export function contrastRatio(hex1: string, hex2: string): number {
  const l1 = hexToRelativeLuminance(hex1);
  const l2 = hexToRelativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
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

export function customerThemeRadiusClass(radius: CustomerThemeRadius): string {
  if (radius === 'square') return 'rounded-none';
  if (radius === 'soft') return 'rounded-lg';
  return 'rounded-2xl';
}

export function customerThemeDensityClass(density: CustomerThemeDensity): string {
  if (density === 'compact') return 'gap-2';
  if (density === 'spacious') return 'gap-5';
  return 'gap-3';
}

export function customerThemeStyle(theme?: Partial<CustomerTheme> | null): CSSProperties {
  const value = normalizeCustomerTheme(theme);
  return {
    '--customer-primary': value.primary,
    '--customer-primary-soft': rgba(value.primary, 0.12),
    '--customer-accent': value.accent,
    '--customer-accent-soft': rgba(value.accent, 0.16),
    '--customer-background': value.background,
    '--customer-surface': value.surface,
    '--customer-text': value.text,
    '--customer-muted': rgba(value.text, 0.62),
    '--customer-border': rgba(value.text, 0.14),
    '--customer-on-primary': contrastText(value.primary),
    '--customer-on-accent': contrastText(value.accent),
  } as CSSProperties;
}

export function customerThemeFontClass(font: CustomerThemeFont): string {
  if (font === 'sora') return 'font-sora';
  if (font === 'nunito') return 'font-nunito';
  if (font === 'dm-sans') return 'font-dm-sans';
  if (font === 'jakarta') return 'font-jakarta';
  if (font === 'playfair') return 'font-playfair';
  if (font === 'devanagari') return 'font-devanagari';
  return 'font-satoshi';
}

export function presetTheme(preset: CustomerThemePreset): CustomerTheme {
  return CUSTOMER_THEME_PRESETS.find((item) => item.value === preset)?.theme ?? DEFAULT_CUSTOMER_THEME;
}
