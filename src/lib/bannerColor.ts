import { Colors } from './theme';

export const DEFAULT_BANNER_BACKGROUND = '#FFFFFF';

export const BANNER_COLOR_PRESETS = [
  '#FFFFFF',
  '#F4E4C8',
  '#BF994E',
  '#8C2F2F',
  '#161616',
] as const;

const HEX6 = /^#([0-9A-Fa-f]{6})$/;
const HEX3 = /^#([0-9A-Fa-f]{3})$/;

export type BannerInk = {
  title: string;
  tag: string;
  hint: string;
};

export function normalizeBannerBackground(value: string | null | undefined): string {
  const raw = value?.trim() ?? '';
  const six = raw.match(HEX6);
  if (six) return `#${six[1].toUpperCase()}`;
  const three = raw.match(HEX3);
  if (!three) return DEFAULT_BANNER_BACKGROUND;
  const [r, g, b] = three[1].split('');
  return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
}

export function isBannerColorToken(value: string): boolean {
  return HEX6.test(value.trim());
}

export function bannerInk(background: string): BannerInk {
  const bg = normalizeBannerBackground(background);
  const light = relativeLuminance(bg) >= 0.55;
  const gold = Colors.gold;
  if (light && contrast(gold, bg) >= 2.1) {
    return { title: gold, tag: 'rgba(60,60,60,0.78)', hint: '#757575' };
  }
  if (light) {
    return { title: '#2A2418', tag: 'rgba(42,36,24,0.72)', hint: 'rgba(42,36,24,0.55)' };
  }
  if (contrast('#F6E7C1', bg) >= 3) {
    return { title: '#F6E7C1', tag: 'rgba(255,255,255,0.86)', hint: 'rgba(255,255,255,0.75)' };
  }
  return { title: '#FFFFFF', tag: 'rgba(255,255,255,0.86)', hint: 'rgba(255,255,255,0.75)' };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}
