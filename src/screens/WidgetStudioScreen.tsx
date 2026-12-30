import { useEffect, useState } from 'react';
import { Check, Smartphone } from 'lucide-react';
import { HEART_MOOD_META, HeartMood, resolveMoodInvitation } from '../core/heartMood';
import { WidgetShape, WidgetStyle } from '../data/models';
import { autoContrastColorsFor, hexToRgba, YouPaletteSpec } from '../theme/palettes';
import { YouUiState } from '../types/uiState';
import { HeartMoodIcon } from '../components/HeartMoodIcon';

interface WidgetStudioScreenProps {
  state: YouUiState;
  palette: YouPaletteSpec;
  onSaveStyle: (style: WidgetStyle) => void;
  onMessageToast: (msg: string) => void;
}

export function WidgetStudioScreen({
  state,
  palette,
  onSaveStyle,
  onMessageToast,
}: WidgetStudioScreenProps) {
  const [draft, setDraft] = useState<WidgetStyle>(state.prefs.widgetStyle);
  const [previewRevealed, setPreviewRevealed] = useState(false);

  useEffect(() => {
    setDraft(state.prefs.widgetStyle);
  }, [state.prefs.widgetStyle]);

  const previewMood = previewRevealed
    ? HeartMood.OPENED
    : state.currentMood === HeartMood.OPENED
      ? HeartMood.SMILE
      : state.currentMood;

  const { bg, ink } = autoContrastColorsFor(previewMood, state.prefs.randomThemeIndex);
  const previewBg = hexToRgba(bg, draft.alphaPercent / 100);
  const borderRadiusPx =
    draft.shape === WidgetShape.PILL
      ? 48
      : draft.shape === WidgetShape.SOFT_SQUARE
        ? 10
        : draft.cornerRadiusDp;

  const previewText = previewRevealed
    ? (state.dailyContent?.text ?? state.currentInvitation)
    : resolveMoodInvitation(previewMood, state.currentInvitation);

  const sliderTrack = (value: number, min: number, max: number) => {
    const pct = ((value - min) / (max - min)) * 100;
    return {
      background: `linear-gradient(to right, ${palette.primary} 0%, ${palette.primary} ${pct}%, ${hexToRgba(palette.outline, 0.45)} ${pct}%, ${hexToRgba(palette.outline, 0.45)} 100%)`,
    };
  };

  return (
    <div
      className="flex-1 w-full h-full overflow-y-auto"
      style={{ backgroundColor: palette.background }}
    >
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-4 px-5 py-4">
        <div className="h-1" />

        <h1
          className="font-display text-[36px] font-medium leading-[42px] tracking-[-0.25px]"
          style={{ color: palette.onBackground }}
        >
          Widget
        </h1>

        {/* Preview toggle chips */}
        <div className="flex flex-wrap gap-2">
          <FilterChip
            selected={!previewRevealed}
            label="Avant ouverture"
            palette={palette}
            onClick={() => setPreviewRevealed(false)}
          />
          <FilterChip
            selected={previewRevealed}
            label="Message du jour"
            palette={palette}
            onClick={() => setPreviewRevealed(true)}
          />
        </div>

        {/* Live simulated home screen widget preview */}
        <div
          className="flex w-full items-center justify-center rounded-[24px] px-[18px] py-[26px]"
          style={{ backgroundColor: hexToRgba(palette.surfaceVariant, 0.45) }}
        >
          <div
            className="relative flex h-[148px] w-full flex-col items-center justify-center overflow-hidden px-5 py-4 transition-all duration-200"
            style={{
              backgroundColor: previewBg,
              borderRadius: `${borderRadiusPx}px`,
            }}
          >
            {HEART_MOOD_META[previewMood].usesRedAlertPulse && (
              <div
                className="pointer-events-none absolute inset-0 animate-red-pulse"
                style={{ backgroundColor: '#DC2626' }}
              />
            )}

            <div className="relative z-10 flex w-full flex-col items-center justify-center">
              <div className="flex items-center gap-1.5">
                <HeartMoodIcon mood={previewMood} size={20} />
                <span
                  className="text-[10px] font-medium uppercase tracking-[1.6px]"
                  style={{ color: hexToRgba(ink, 0.72) }}
                >
                  YOU
                </span>
              </div>

              <div className="h-2.5" />

              <p
                className="font-display line-clamp-3 text-center"
                style={{
                  color: ink,
                  fontSize: `${draft.fontSizeSp}px`,
                  lineHeight: `${draft.fontSizeSp + 6}px`,
                }}
              >
                {previewText}
              </p>

              <div className="h-2" />

              <span
                className="text-[10px] font-medium tracking-[0.8px]"
                style={{ color: hexToRgba(ink, 0.65) }}
              >
                Chapitre {state.storyPosition.chapter} • Page {state.storyPosition.page}
              </span>
            </div>
          </div>
        </div>

        {/* Customization card */}
        <div
          className="flex w-full flex-col gap-[18px] rounded-[24px] p-5"
          style={{ backgroundColor: palette.surface }}
        >
          {/* Shape chips */}
          <div className="flex flex-col gap-2">
            <span
              className="text-[13px] font-medium leading-[18px] tracking-[0.2px]"
              style={{ color: palette.onBackground }}
            >
              Forme
            </span>
            <div className="flex flex-wrap gap-2">
              <FilterChip
                selected={draft.shape === WidgetShape.ROUNDED}
                label="Arrondie"
                palette={palette}
                onClick={() => setDraft((d) => ({ ...d, shape: WidgetShape.ROUNDED }))}
              />
              <FilterChip
                selected={draft.shape === WidgetShape.PILL}
                label="Pilule"
                palette={palette}
                onClick={() => setDraft((d) => ({ ...d, shape: WidgetShape.PILL }))}
              />
              <FilterChip
                selected={draft.shape === WidgetShape.SOFT_SQUARE}
                label="Douce"
                palette={palette}
                onClick={() => setDraft((d) => ({ ...d, shape: WidgetShape.SOFT_SQUARE }))}
              />
            </div>
          </div>

          {/* Opacity slider */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span
                className="text-[13px] font-medium tracking-[0.2px]"
                style={{ color: palette.onBackground }}
              >
                Opacité
              </span>
              <span className="text-[12px]" style={{ color: palette.onSurfaceMuted }}>
                {draft.alphaPercent} %
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={100}
              value={draft.alphaPercent}
              onChange={(e) => setDraft((d) => ({ ...d, alphaPercent: Number(e.target.value) }))}
              className="you-slider"
              style={sliderTrack(draft.alphaPercent, 75, 100)}
            />
          </div>

          {/* Corner radius slider */}
          {draft.shape === WidgetShape.ROUNDED && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span
                  className="text-[13px] font-medium tracking-[0.2px]"
                  style={{ color: palette.onBackground }}
                >
                  Arrondi des angles
                </span>
                <span className="text-[12px]" style={{ color: palette.onSurfaceMuted }}>
                  {draft.cornerRadiusDp} dp
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={44}
                value={draft.cornerRadiusDp}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, cornerRadiusDp: Number(e.target.value) }))
                }
                className="you-slider"
                style={sliderTrack(draft.cornerRadiusDp, 8, 44)}
              />
            </div>
          )}

          {/* Font size slider */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span
                className="text-[13px] font-medium tracking-[0.2px]"
                style={{ color: palette.onBackground }}
              >
                Taille du texte
              </span>
              <span className="text-[12px]" style={{ color: palette.onSurfaceMuted }}>
                {draft.fontSizeSp} sp
              </span>
            </div>
            <input
              type="range"
              min={12}
              max={22}
              value={draft.fontSizeSp}
              onChange={(e) => setDraft((d) => ({ ...d, fontSizeSp: Number(e.target.value) }))}
              className="you-slider"
              style={sliderTrack(draft.fontSizeSp, 12, 22)}
            />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex w-full gap-3">
          <button
            type="button"
            onClick={() => {
              onSaveStyle(draft);
              onMessageToast("Ajoute le widget depuis l'écran d'accueil.");
            }}
            className="flex h-[50px] flex-1 items-center justify-center gap-1.5 rounded-full border text-[13px] font-medium tracking-[0.4px] transition-opacity hover:opacity-85 active:scale-[0.99] cursor-pointer"
            style={{
              borderColor: palette.outline,
              color: palette.primary,
              backgroundColor: 'transparent',
            }}
          >
            <Smartphone size={18} />
            <span>Ajouter</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveStyle(draft)}
            className="flex h-[50px] flex-1 items-center justify-center rounded-full text-[13px] font-medium tracking-[0.4px] transition-opacity hover:opacity-90 active:scale-[0.99] cursor-pointer"
            style={{
              backgroundColor: palette.primary,
              color: palette.onPrimary,
            }}
          >
            Appliquer
          </button>
        </div>

        <div className="h-5" />
      </div>
    </div>
  );
}

function FilterChip({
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
