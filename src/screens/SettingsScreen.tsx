import { useRef } from 'react';
import { BellRing, Check, Clock, Palette, Type } from 'lucide-react';
import { ThemeMode } from '../data/models';
import { hexToRgba, YouPaletteSpec } from '../theme/palettes';
import { YouUiState } from '../types/uiState';

interface SettingsScreenProps {
  state: YouUiState;
  palette: YouPaletteSpec;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSetMessageFontSize: (sizeSp: number) => void;
  onUpdateReminders: (enabled: boolean, hour: number, minute: number) => void;
  onMessageToast: (msg: string) => void;
  onOpenHiddenRemote: () => void;
}

export function SettingsScreen({
  state,
  palette,
  onSetThemeMode,
  onSetMessageFontSize,
  onUpdateReminders,
  onMessageToast,
  onOpenHiddenRemote,
}: SettingsScreenProps) {
  const tapCountRef = useRef(0);
  const lastTapMsRef = useRef(0);

  const handleSettingsTitleTap = () => {
    const now = Date.now();
    if (now - lastTapMsRef.current > 2000) {
      tapCountRef.current = 1;
    } else {
      tapCountRef.current += 1;
    }
    lastTapMsRef.current = now;
    if (tapCountRef.current >= 6) {
      tapCountRef.current = 0;
      onOpenHiddenRemote();
    }
  };
  const { themeMode, messageFontSizeSp, reminderEnabled, reminderHour, reminderMinute } =
    state.prefs;

  const formattedTime = `${String(reminderHour).padStart(2, '0')}:${String(reminderMinute).padStart(2, '0')}`;

  const sliderPct = ((messageFontSizeSp - 18) / (34 - 18)) * 100;

  const handleToggleReminder = async () => {
    const nextEnabled = !reminderEnabled;
    if (nextEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          onUpdateReminders(true, reminderHour, reminderMinute);
          onMessageToast('Rappels activés');
        } else {
          onUpdateReminders(false, reminderHour, reminderMinute);
          onMessageToast('Permission refusée');
        }
        return;
      } catch {
        // Fallback if Notification API throws inside iframe
      }
    }
    onUpdateReminders(nextEnabled, reminderHour, reminderMinute);
  };

  return (
    <div
      className="flex-1 w-full h-full overflow-y-auto"
      style={{ backgroundColor: palette.background }}
    >
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-4 px-5 py-4">
        <div className="h-1" />

        <h1
          onClick={handleSettingsTitleTap}
          className="font-display select-none text-[36px] font-medium leading-[42px] tracking-[-0.25px] cursor-default"
          style={{ color: palette.onBackground }}
        >
          Réglages
        </h1>

        {/* 1. Minimal ambiance selector */}
        <div
          className="flex w-full flex-col gap-3 rounded-[24px] p-5"
          style={{ backgroundColor: palette.surface }}
        >
          <div className="flex items-center gap-2.5">
            <Palette size={20} style={{ color: palette.primary }} />
            <span
              className="text-[15px] font-semibold tracking-[0.1px]"
              style={{ color: palette.onBackground }}
            >
              Ambiance
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <AmbianceChip
              selected={themeMode === ThemeMode.AUTO_DAY}
              label="Auto"
              palette={palette}
              onClick={() => onSetThemeMode(ThemeMode.AUTO_DAY)}
            />
            <AmbianceChip
              selected={themeMode === ThemeMode.LIGHT_CLASSIC}
              label="Clair"
              palette={palette}
              onClick={() => onSetThemeMode(ThemeMode.LIGHT_CLASSIC)}
            />
            <AmbianceChip
              selected={themeMode === ThemeMode.DARK_CLASSIC}
              label="Sombre"
              palette={palette}
              onClick={() => onSetThemeMode(ThemeMode.DARK_CLASSIC)}
            />
          </div>
        </div>

        {/* 2. Message font size slider with live preview */}
        <div
          className="flex w-full flex-col gap-2.5 rounded-[24px] p-5"
          style={{ backgroundColor: palette.surface }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Type size={20} style={{ color: palette.primary }} />
              <span
                className="text-[15px] font-semibold tracking-[0.1px]"
                style={{ color: palette.onBackground }}
              >
                Taille du message
              </span>
            </div>
            <span
              className="text-[13px] font-medium tracking-[0.4px]"
              style={{ color: palette.primary }}
            >
              {messageFontSizeSp} sp
            </span>
          </div>

          <input
            type="range"
            min={18}
            max={34}
            value={messageFontSizeSp}
            onChange={(e) => onSetMessageFontSize(Number(e.target.value))}
            className="you-slider my-1"
            style={{
              background: `linear-gradient(to right, ${palette.primary} 0%, ${palette.primary} ${sliderPct}%, ${hexToRgba(palette.outline, 0.45)} ${sliderPct}%, ${hexToRgba(palette.outline, 0.45)} 100%)`,
            }}
          />

          <p
            className="font-display pt-1 text-center"
            style={{
              color: palette.onSurfaceMuted,
              fontSize: `${messageFontSizeSp}px`,
              lineHeight: `${Math.round(messageFontSizeSp * 1.35)}px`,
            }}
          >
            Un mot doux pour toi.
          </p>
        </div>

        {/* 3. Daily reminder */}
        <div
          className="flex w-full flex-col gap-3 rounded-[24px] p-5"
          style={{ backgroundColor: palette.surface }}
        >
          <div className="flex items-center gap-2.5">
            <BellRing size={20} style={{ color: palette.primary }} />
            <span
              className="text-[15px] font-semibold tracking-[0.1px]"
              style={{ color: palette.onBackground }}
            >
              Rappel
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[14px]" style={{ color: palette.onBackground }}>
              Rappel quotidien
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              onClick={handleToggleReminder}
              className="relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors cursor-pointer"
              style={{
                backgroundColor: reminderEnabled ? palette.primary : palette.surfaceVariant,
                borderColor: reminderEnabled ? palette.primary : palette.outline,
              }}
            >
              <span
                className="inline-block rounded-full transition-all duration-150"
                style={{
                  width: reminderEnabled ? '22px' : '16px',
                  height: reminderEnabled ? '22px' : '16px',
                  backgroundColor: reminderEnabled ? palette.onPrimary : palette.outline,
                  transform: reminderEnabled ? 'translateX(23px)' : 'translateX(5px)',
                }}
              />
            </button>
          </div>

          {reminderEnabled && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Clock size={16} style={{ color: palette.onSurfaceMuted }} />
                <span className="text-[14px]" style={{ color: palette.onBackground }}>
                  Heure
                </span>
              </div>

              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => onUpdateReminders(true, (reminderHour + 23) % 24, reminderMinute)}
                  aria-label="Heure précédente"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[22px] leading-none transition-colors hover:bg-black/5 cursor-pointer"
                  style={{ color: palette.onBackground }}
                >
                  −
                </button>
                <span
                  className="min-w-[52px] text-center text-[15px] font-semibold"
                  style={{ color: palette.onBackground }}
                >
                  {formattedTime}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateReminders(true, (reminderHour + 1) % 24, reminderMinute)}
                  aria-label="Heure suivante"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[22px] leading-none transition-colors hover:bg-black/5 cursor-pointer"
                  style={{ color: palette.onBackground }}
                >
                  +
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="h-5" />
      </div>
    </div>
  );
}

function AmbianceChip({
  selected,
  label,
  palette,
  onClick,
}: {
  selected: boolean;
  label: string;
  palette: YouPaletteSpec;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors cursor-pointer"
      style={{
        backgroundColor: selected ? palette.surfaceVariant : 'transparent',
        borderColor: selected ? 'transparent' : hexToRgba(palette.outline, 0.7),
        color: palette.onBackground,
      }}
    >
      {selected && <Check size={14} strokeWidth={2.5} />}
      <span>{label}</span>
    </button>
  );
}
