import { useEffect, useState } from 'react';
import { Check, Plus, Smartphone } from 'lucide-react';
import { HEART_MOOD_META, HeartMood, resolveMoodInvitation } from '../core/heartMood';
import { WidgetOpenMode, WidgetShape, WidgetStyle } from '../data/models';
import {
  autoContrastColorsFor,
  contrastInkForHex,
  hexToRgba,
  resolveWidgetColors,
  WIDGET_COLOR_PRESETS,
  YouPaletteSpec,
} from '../theme/palettes';
import { YouUiState } from '../types/uiState';
import { HeartMoodIcon } from '../components/HeartMoodIcon';
import { pinNativeWidget } from '../native/widgetBridge';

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

  useEffect(() => {
    setDraft(state.prefs.widgetStyle);
  }, [state.prefs.widgetStyle]);

  const previewMood = state.currentMood;
  const previewBaseMood =
    previewMood === HeartMood.SAD_RED_ALERT ? HeartMood.SAD_RED_ALERT : HeartMood.SMILE;

  const { bg, ink } = resolveWidgetColors(
    previewBaseMood,
    state.prefs.randomThemeIndex,
    draft.bgColorHex,
  );
  const autoColor = autoContrastColorsFor(HeartMood.SMILE, state.prefs.randomThemeIndex);
  const matchedPreset = WIDGET_COLOR_PRESETS.find((p) =>
    p.bgHex === null ? draft.bgColorHex === null : p.bgHex === draft.bgColorHex,
  );
  const activeColorLabel = matchedPreset ? matchedPreset.label : draft.bgColorHex ?? 'Auto';
  const isCustomColor = draft.bgColorHex !== null && !matchedPreset;
  const previewBg = hexToRgba(bg, draft.alphaPercent / 100);
  const borderRadiusPx =
    draft.shape === WidgetShape.PILL
      ? 74
      : draft.shape === WidgetShape.SOFT_SQUARE
        ? 10
        : draft.cornerRadiusDp;
  const previewPadX =
    draft.shape === WidgetShape.PILL
      ? 40
      : draft.shape === WidgetShape.SOFT_SQUARE
        ? 20
        : Math.round(20 + Math.max(0, draft.cornerRadiusDp - 16) * 0.5);
  const previewPadY = draft.shape === WidgetShape.PILL ? 20 : 16;

  const previewText =
    previewMood === HeartMood.OPENED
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

        {/* Live simulated home screen widget preview */}
        <div
          className="flex w-full items-center justify-center rounded-[24px] px-[18px] py-[26px]"
          style={{ backgroundColor: hexToRgba(palette.surfaceVariant, 0.45) }}
        >
          <div
            className="relative flex min-h-[148px] w-full flex-col items-center justify-center overflow-hidden text-center transition-all duration-200"
            style={{
              backgroundColor: previewBg,
              borderRadius: `${borderRadiusPx}px`,
              padding: `${previewPadY}px ${previewPadX}px`,
            }}
          >
            {HEART_MOOD_META[previewMood].usesRedAlertPulse && (
              <div
                className="pointer-events-none absolute inset-0 animate-red-pulse"
                style={{ backgroundColor: '#DC2626' }}
              />
            )}

            <div className="relative z-10 flex w-full flex-col items-center justify-center gap-2 text-center">
              <div className="flex items-center justify-center gap-1.5">
                <HeartMoodIcon mood={previewMood} size={20} />
                <span
                  className="-mr-[1.6px] text-center text-[10px] font-medium uppercase leading-none tracking-[1.6px]"
                  style={{ color: hexToRgba(ink, 0.72) }}
                >
                  YOU
                </span>
              </div>

              <p
                className="font-display w-full whitespace-pre-line line-clamp-3 text-center [text-wrap:balance]"
                style={{
                  color: ink,
                  fontSize: `${draft.fontSizeSp}px`,
                  lineHeight: `${Math.round(draft.fontSizeSp * 1.32)}px`,
                }}
              >
                {previewText}
              </p>

              <span
                className="-mr-[0.8px] text-center text-[10px] font-medium leading-none tracking-[0.8px]"
                style={{ color: hexToRgba(ink, 0.65) }}
              >
                Chapitre {state.storyPosition.chapter} • Page {state.storyPosition.page}
              </span>
            </div>
          </div>
        </div>

        <p
          className="-mt-2 text-center text-[11px]"
          style={{ color: palette.onSurfaceMuted }}
        >
          {state.prefs.widgetOpenMode === WidgetOpenMode.FILLED
            ? 'Le fond et la lettre restent visibles après ouverture.'
            : state.prefs.widgetOpenMode === WidgetOpenMode.BG_TRANSPARENT
              ? "Seul le fond devient transparent après ouverture jusqu'à la prochaine lettre."
              : "Le widget et son texte deviennent entièrement transparents après ouverture jusqu'à la prochaine lettre."}
        </p>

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

          {/* Color choices */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span
                className="text-[13px] font-medium leading-[18px] tracking-[0.2px]"
                style={{ color: palette.onBackground }}
              >
                Couleur
              </span>
              <span className="text-[12px]" style={{ color: palette.onSurfaceMuted }}>
                {activeColorLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {WIDGET_COLOR_PRESETS.map((preset) => {
                const selected = preset.bgHex === draft.bgColorHex;
                const swatchBg = preset.bgHex ?? autoColor.bg;
                const checkColor = contrastInkForHex(swatchBg);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    aria-label={preset.label}
                    aria-pressed={selected}
                    onClick={() => setDraft((d) => ({ ...d, bgColorHex: preset.bgHex }))}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-95 cursor-pointer"
                    style={{
                      background:
                        preset.bgHex === null
                          ? `linear-gradient(135deg, ${autoColor.bg} 50%, ${palette.primary} 50%)`
                          : swatchBg,
                      borderColor: selected ? palette.primary : hexToRgba(palette.outline, 0.8),
                      boxShadow: selected ? `0 0 0 2px ${palette.surface}, 0 0 0 4px ${palette.primary}` : 'none',
                    }}
                  >
                    {selected && (
                      <Check
                        size={15}
                        strokeWidth={2.75}
                        style={{ color: preset.bgHex === null ? '#FFFFFF' : checkColor }}
                      />
                    )}
                  </button>
                );
              })}

              <label
                title="Couleur personnalisée"
                aria-label="Choisir une couleur personnalisée"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-95 cursor-pointer overflow-hidden"
                style={{
                  backgroundColor: isCustomColor && draft.bgColorHex ? draft.bgColorHex : 'transparent',
                  borderColor: isCustomColor ? palette.primary : hexToRgba(palette.outline, 0.9),
                  boxShadow: isCustomColor
                    ? `0 0 0 2px ${palette.surface}, 0 0 0 4px ${palette.primary}`
                    : 'none',
                  color:
                    isCustomColor && draft.bgColorHex
                      ? contrastInkForHex(draft.bgColorHex)
                      : palette.onSurfaceMuted,
                }}
              >
                <input
                  type="color"
                  value={draft.bgColorHex ?? autoColor.bg}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, bgColorHex: e.target.value.toUpperCase() }))
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
                {isCustomColor ? <Check size={15} strokeWidth={2.75} /> : <Plus size={16} />}
              </label>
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
            onClick={async () => {
              onSaveStyle(draft);
              const status = await pinNativeWidget();
              if (status === 'pinned') {
                onMessageToast("Demande d'ajout du widget envoyée");
              } else {
                onMessageToast("Appuie longuement sur l'écran d'accueil → Widgets → You.");
              }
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
