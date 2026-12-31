import { SpecialOccasion } from '../core/storyEngine';

export interface MessageItem {
  id: number;
  category: string;
  text: string;
}

export interface SpecialMessagesBundle {
  preGiftMessage: string;
  postLibraryMessage: string;
  invitations: string[];
  preGiftCountdownMessages: string[];
  dec30Title: string;
  dec30GiftLaunch: string;
  dec30Messages: string[];
  jan17Title: string;
  jan17Messages: string[];
  jul22Title: string;
  jul22Messages: string[];
}

export interface ResolvedDailyContent {
  dateKey: string;
  text: string;
  badgeLabel: string;
  occasion: SpecialOccasion;
  celebrationTitle?: string;
}

export interface StoryEventDisplay {
  id: string;
  title: string;
  category: string;
  month: number;
  day: number;
  year?: number;
  message?: string;
}

export enum ThemeMode {
  AUTO_DAY = 'AUTO_DAY',
  LIGHT_CLASSIC = 'LIGHT_CLASSIC',
  DARK_CLASSIC = 'DARK_CLASSIC',
}

export enum WidgetShape {
  ROUNDED = 'ROUNDED',
  PILL = 'PILL',
  SOFT_SQUARE = 'SOFT_SQUARE',
}

export enum WidgetOpenMode {
  FILLED = 'FILLED',
  BG_TRANSPARENT = 'BG_TRANSPARENT',
  ALL_TRANSPARENT = 'ALL_TRANSPARENT',
}

export interface WidgetStyle {
  alphaPercent: number;
  cornerRadiusDp: number;
  fontSizeSp: number;
  shape: WidgetShape;
  bgColorHex: string | null;
}

export interface AppPreferences {
  lastOpenedDateKey: string | null;
  lastRevealedDateKey: string | null;
  themeMode: ThemeMode;
  randomThemeIndex: number;
  randomThemeDateKey: string | null;
  messageFontSizeSp: number;
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  lastNotifiedDateKey: string | null;
  widgetStyle: WidgetStyle;
  widgetOpenMode: WidgetOpenMode;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  lastOpenedDateKey: null,
  lastRevealedDateKey: null,
  themeMode: ThemeMode.LIGHT_CLASSIC,
  randomThemeIndex: 0,
  randomThemeDateKey: null,
  messageFontSizeSp: 21,
  reminderEnabled: true,
  reminderHour: 20,
  reminderMinute: 0,
  lastNotifiedDateKey: null,
  widgetStyle: {
    alphaPercent: 96,
    cornerRadiusDp: 24,
    fontSizeSp: 16,
    shape: WidgetShape.ROUNDED,
    bgColorHex: null,
  },
  widgetOpenMode: WidgetOpenMode.ALL_TRANSPARENT,
};
