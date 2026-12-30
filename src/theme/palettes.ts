import { HeartMood } from '../core/heartMood';
import { ThemeMode } from '../data/models';

export const YOU_HEART_RED = '#E11D48';

export interface YouPaletteSpec {
  id: string;
  label: string;
  background: string;
  surface: string;
  surfaceVariant: string;
  primary: string;
  onPrimary: string;
  secondary: string;
  onBackground: string;
  onSurfaceMuted: string;
  outline: string;
  isDark: boolean;
}

export function paletteForDayOfWeek(dayIso: number): YouPaletteSpec {
  switch (dayIso) {
    case 1:
      return {
        id: 'monday',
        label: 'Lundi • Crème',
        background: '#EADFD5',
        surface: '#F7F1EC',
        surfaceVariant: '#E2D4C7',
        primary: '#8C4A4F',
        onPrimary: '#FFFFFF',
        secondary: '#C08E7D',
        onBackground: '#332622',
        onSurfaceMuted: '#6B5952',
        outline: '#CBB9AA',
        isDark: false,
      };
    case 2:
      return {
        id: 'tuesday',
        label: 'Mardi • Rose poudré',
        background: '#E9C9C9',
        surface: '#F7EAEA',
        surfaceVariant: '#DFBBBB',
        primary: '#7D3342',
        onPrimary: '#FFFFFF',
        secondary: '#B36D79',
        onBackground: '#352025',
        onSurfaceMuted: '#6E4E55',
        outline: '#CCA8AA',
        isDark: false,
      };
    case 3:
      return {
        id: 'wednesday',
        label: 'Mercredi • Vert sauge',
        background: '#D8DDD2',
        surface: '#EEF1EB',
        surfaceVariant: '#CBD2C3',
        primary: '#3F5949',
        onPrimary: '#FFFFFF',
        secondary: '#768C79',
        onBackground: '#232E26',
        onSurfaceMuted: '#556357',
        outline: '#B5BEAC',
        isDark: false,
      };
    case 4:
      return {
        id: 'thursday',
        label: 'Jeudi • Champagne',
        background: '#E9DDBE',
        surface: '#F7F1E2',
        surfaceVariant: '#DDD0AE',
        primary: '#765B32',
        onPrimary: '#FFFFFF',
        secondary: '#A88959',
        onBackground: '#302619',
        onSurfaceMuted: '#685B46',
        outline: '#C9BA97',
        isDark: false,
      };
    case 5:
      return {
        id: 'friday',
        label: 'Vendredi • Bordeaux',
        background: '#542D38',
        surface: '#653845',
        surfaceVariant: '#43212B',
        primary: '#E9DDBE',
        onPrimary: '#3A1E26',
        secondary: '#E9C9C9',
        onBackground: '#F7EDE6',
        onSurfaceMuted: '#D9C0C2',
        outline: '#814E5C',
        isDark: true,
      };
    case 6:
      return {
        id: 'saturday',
        label: 'Samedi • Bleu brume',
        background: '#D8DCE5',
        surface: '#EDF0F5',
        surfaceVariant: '#C9CFDC',
        primary: '#3E4E68',
        onPrimary: '#FFFFFF',
        secondary: '#7484A0',
        onBackground: '#1F2735',
        onSurfaceMuted: '#525E73',
        outline: '#B4BCCB',
        isDark: false,
      };
    default:
      return {
        id: 'sunday',
        label: 'Dimanche • Lavande',
        background: '#DCD4E8',
        surface: '#F0ECF6',
        surfaceVariant: '#CDC3DC',
        primary: '#5A4573',
        onPrimary: '#FFFFFF',
        secondary: '#8E7AA8',
        onBackground: '#282034',
        onSurfaceMuted: '#5F5272',
        outline: '#B9AECB',
        isDark: false,
      };
  }
}

export function paletteLightClassic(): YouPaletteSpec {
  return {
    id: 'light_classic',
    label: 'Clair • Crème & rose poudré',
    background: '#F6EFE9',
    surface: '#FFFCF9',
    surfaceVariant: '#EEDDD9',
    primary: '#9C4B5A',
    onPrimary: '#FFFFFF',
    secondary: '#D7A5A8',
    onBackground: '#332425',
    onSurfaceMuted: '#725A5D',
    outline: '#D9C6C2',
    isDark: false,
  };
}

export function paletteDarkClassic(): YouPaletteSpec {
  return {
    id: 'dark_classic',
    label: 'Sombre • Champagne',
    background: '#24242C',
    surface: '#30303B',
    surfaceVariant: '#3B3B48',
    primary: '#E9DDBE',
    onPrimary: '#24242C',
    secondary: '#D8B8B8',
    onBackground: '#F6EFE7',
    onSurfaceMuted: '#C2B9AF',
    outline: '#4D4D5C',
    isDark: true,
  };
}

export function paletteNightSpecial(): YouPaletteSpec {
  return {
    id: 'night_special',
    label: 'Gris nuit',
    background: '#292B35',
    surface: '#383B47',
    surfaceVariant: '#454854',
    primary: '#E9DDBE',
    onPrimary: '#24242C',
    secondary: '#CBB6B4',
    onBackground: '#F6F1EA',
    onSurfaceMuted: '#BFC0CA',
    outline: '#474A5A',
    isDark: true,
  };
}

function floorMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function resolveYouPalette(themeMode: ThemeMode, randomThemeIndex: number): YouPaletteSpec {
  switch (themeMode) {
    case ThemeMode.AUTO_DAY: {
      const idx = floorMod(randomThemeIndex, 8);
      if (idx < 7) return paletteForDayOfWeek(idx + 1);
      return paletteNightSpecial();
    }
    case ThemeMode.LIGHT_CLASSIC:
      return paletteLightClassic();
    case ThemeMode.DARK_CLASSIC:
      return paletteDarkClassic();
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface WidgetColorPreset {
  id: string;
  label: string;
  bgHex: string | null;
}

export const WIDGET_COLOR_PRESETS: WidgetColorPreset[] = [
  { id: 'auto', label: 'Auto', bgHex: null },
  { id: 'cream', label: 'Crème', bgHex: '#F5ECE4' },
  { id: 'blush', label: 'Rose poudré', bgHex: '#F6E4E6' },
  { id: 'sage', label: 'Sauge', bgHex: '#E1E9DD' },
  { id: 'champagne', label: 'Champagne', bgHex: '#F4E8CC' },
  { id: 'lavender', label: 'Lavande', bgHex: '#E9E2F4' },
  { id: 'mist', label: 'Bleu brume', bgHex: '#E0E7F0' },
  { id: 'bordeaux', label: 'Bordeaux', bgHex: '#542D38' },
  { id: 'night', label: 'Nuit', bgHex: '#242632' },
];

export function contrastInkForHex(bgHex: string): string {
  const cleaned = bgHex.replace('#', '');
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance < 0.52 ? '#F7F1EC' : '#2C211E';
}

/**
 * Garantit un contraste net entre le fond et le texte pour le widget.
 */
export function autoContrastColorsFor(
  mood: HeartMood,
  randomThemeIndex: number,
): { bg: string; ink: string } {
  if (mood === HeartMood.SLEEP) {
    return { bg: '#232533', ink: '#F4EAD3' };
  }
  if (mood === HeartMood.SAD_RED_ALERT) {
    return { bg: '#FBE8EC', ink: '#471722' };
  }
  const idx = floorMod(randomThemeIndex, 8);
  const paletteHex = [
    '#F5ECE4',
    '#F6E4E6',
    '#E6ECE1',
    '#F5EBD4',
    '#4B2631',
    '#E4E8F0',
    '#EAE4F2',
    '#292B35',
  ];
  const bg = paletteHex[idx];
  return { bg, ink: contrastInkForHex(bg) };
}

export function resolveWidgetColors(
  mood: HeartMood,
  randomThemeIndex: number,
  customBgHex: string | null,
): { bg: string; ink: string } {
  if (mood === HeartMood.SAD_RED_ALERT) {
    return { bg: '#FBE8EC', ink: '#471722' };
  }
  if (customBgHex && /^#[0-9a-fA-F]{6}$/.test(customBgHex)) {
    return { bg: customBgHex.toUpperCase(), ink: contrastInkForHex(customBgHex) };
  }
  return autoContrastColorsFor(mood, randomThemeIndex);
}

