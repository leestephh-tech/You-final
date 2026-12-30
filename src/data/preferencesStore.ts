import {
  AppPreferences,
  DEFAULT_PREFERENCES,
  ThemeMode,
  WidgetShape,
  WidgetStyle,
} from './models';

const STORAGE_KEY = 'you_app_preferences_v1';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizePreferences(raw: Partial<AppPreferences> | null): AppPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES, widgetStyle: { ...DEFAULT_PREFERENCES.widgetStyle } };

  const themeMode = Object.values(ThemeMode).includes(raw.themeMode as ThemeMode)
    ? (raw.themeMode as ThemeMode)
    : ThemeMode.AUTO_DAY;

  const rawWidget = raw.widgetStyle;
  const shape = rawWidget && Object.values(WidgetShape).includes(rawWidget.shape as WidgetShape)
    ? (rawWidget.shape as WidgetShape)
    : WidgetShape.ROUNDED;

  return {
    lastOpenedDateKey: typeof raw.lastOpenedDateKey === 'string' ? raw.lastOpenedDateKey : null,
    lastRevealedDateKey: typeof raw.lastRevealedDateKey === 'string' ? raw.lastRevealedDateKey : null,
    themeMode,
    randomThemeIndex: clamp(Number(raw.randomThemeIndex ?? 0) || 0, 0, 7),
    randomThemeDateKey: typeof raw.randomThemeDateKey === 'string' ? raw.randomThemeDateKey : null,
    messageFontSizeSp: clamp(Number(raw.messageFontSizeSp ?? 26) || 26, 18, 34),
    reminderEnabled: typeof raw.reminderEnabled === 'boolean' ? raw.reminderEnabled : true,
    reminderHour: clamp(Number(raw.reminderHour ?? 20), 0, 23),
    reminderMinute: clamp(Number(raw.reminderMinute ?? 0), 0, 59),
    lastNotifiedDateKey: typeof raw.lastNotifiedDateKey === 'string' ? raw.lastNotifiedDateKey : null,
    widgetStyle: {
      alphaPercent: clamp(Number(rawWidget?.alphaPercent ?? 96) || 96, 75, 100),
      cornerRadiusDp: clamp(Number(rawWidget?.cornerRadiusDp ?? 24) || 24, 0, 48),
      fontSizeSp: clamp(Number(rawWidget?.fontSizeSp ?? 16) || 16, 12, 22),
      shape,
    },
  };
}

export const preferencesStore = {
  load(): AppPreferences {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizePreferences(null);
      return normalizePreferences(JSON.parse(raw) as Partial<AppPreferences>);
    } catch {
      return normalizePreferences(null);
    }
  },

  save(prefs: AppPreferences): AppPreferences {
    const normalized = normalizePreferences(prefs);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
    return normalized;
  },

  ensureRandomThemeAndRecordOpen(todayKey: string): AppPreferences {
    const prefs = this.load();
    let randomThemeIndex = prefs.randomThemeIndex;
    let randomThemeDateKey = prefs.randomThemeDateKey;

    if (randomThemeDateKey !== todayKey || randomThemeIndex < 0 || randomThemeIndex > 7) {
      const candidates = [0, 1, 2, 3, 4, 5, 6, 7].filter((idx) => idx !== randomThemeIndex);
      randomThemeIndex = candidates[Math.floor(Math.random() * candidates.length)];
      randomThemeDateKey = todayKey;
    }

    const updated: AppPreferences = {
      ...prefs,
      randomThemeIndex,
      randomThemeDateKey,
      lastOpenedDateKey: prefs.lastOpenedDateKey !== todayKey ? todayKey : prefs.lastOpenedDateKey,
      lastRevealedDateKey: todayKey,
    };

    return this.save(updated);
  },

  updateThemeMode(mode: ThemeMode): AppPreferences {
    return this.save({ ...this.load(), themeMode: mode });
  },

  updateMessageFontSize(sizeSp: number): AppPreferences {
    return this.save({ ...this.load(), messageFontSizeSp: clamp(sizeSp, 18, 34) });
  },

  updateReminderSettings(enabled: boolean, hour: number, minute: number): AppPreferences {
    return this.save({
      ...this.load(),
      reminderEnabled: enabled,
      reminderHour: clamp(hour, 0, 23),
      reminderMinute: clamp(minute, 0, 59),
    });
  },

  saveWidgetStyle(style: WidgetStyle): AppPreferences {
    return this.save({
      ...this.load(),
      widgetStyle: {
        alphaPercent: clamp(style.alphaPercent, 75, 100),
        cornerRadiusDp: clamp(style.cornerRadiusDp, 0, 48),
        fontSizeSp: clamp(style.fontSizeSp, 12, 22),
        shape: style.shape,
      },
    });
  },
};
