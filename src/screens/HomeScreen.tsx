import { useRef } from 'react';
import { Cake, Clock, Copy, Heart } from 'lucide-react';
import { ymdToFrenchLong } from '../core/clock';
import { HEART_MOOD_META } from '../core/heartMood';
import { SpecialOccasion } from '../core/storyEngine';
import { hexToRgba, YouPaletteSpec } from '../theme/palettes';
import { YouUiState } from '../types/uiState';
import { HeartMoodIcon } from '../components/HeartMoodIcon';

interface HomeScreenProps {
  state: YouUiState;
  palette: YouPaletteSpec;
  onCopyMessage: () => void;
  onOpenHiddenVault: () => void;
}

export function HomeScreen({
  state,
  palette,
  onCopyMessage,
  onOpenHiddenVault,
}: HomeScreenProps) {
  const tapCountRef = useRef(0);
  const lastTapMsRef = useRef(0);

  const content = state.dailyContent;
  const isSpecial = content !== null && content.occasion !== SpecialOccasion.NONE;
  const moodMeta = HEART_MOOD_META[state.currentMood];

  const handleChapterTap = () => {
    const now = Date.now();
    if (now - lastTapMsRef.current > 1800) {
      tapCountRef.current = 1;
    } else {
      tapCountRef.current += 1;
    }
    lastTapMsRef.current = now;
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onOpenHiddenVault();
    }
  };

  const handleCopy = async () => {
    if (!content?.text) return;
    try {
      await navigator.clipboard.writeText(content.text);
    } catch {
      // Fallback for restricted iframe clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = content.text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore
      }
      document.body.removeChild(textarea);
    }
    onCopyMessage();
  };

  const fontSize = state.prefs.messageFontSizeSp;

  return (
    <div
      className="relative flex-1 w-full h-full overflow-y-auto overflow-x-hidden"
      style={{
        background: `linear-gradient(180deg, ${palette.background} 0%, ${hexToRgba(palette.surface, 0.72)} 50%, ${palette.background} 100%)`,
      }}
    >
      {/* Subtle editorial halo accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute rounded-full"
          style={{
            width: '72vmin',
            height: '72vmin',
            right: '-18vmin',
            top: '-12vmin',
            backgroundColor: hexToRgba(palette.primary, palette.isDark ? 0.08 : 0.06),
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            width: '56vmin',
            height: '56vmin',
            left: '-14vmin',
            bottom: '-6vmin',
            backgroundColor: hexToRgba(palette.secondary, palette.isDark ? 0.07 : 0.08),
          }}
        />
      </div>

      {/* Red alert pulse overlay when un-opened past 18h */}
      {moodMeta.usesRedAlertPulse && (
        <div
          className="pointer-events-none fixed inset-0 animate-red-pulse"
          style={{ backgroundColor: 'rgba(220, 38, 38, 0.35)' }}
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 mx-auto flex w-full max-w-[580px] flex-col items-center px-6 py-5">
        <div className="h-2" />

        {/* Brand header: mood heart logo + "You" */}
        <div className="flex items-center justify-center gap-2">
          <HeartMoodIcon mood={state.currentMood} size={26} />
          <span
            className="font-display text-[22px] font-medium leading-[30px]"
            style={{ color: palette.onBackground, letterSpacing: '1.2px' }}
          >
            You
          </span>
        </div>

        <div className="h-1.5" />

        {/* Local date & clock */}
        <div
          className="flex items-center justify-center gap-1.5 text-[12px] leading-[17px]"
          style={{ color: palette.onSurfaceMuted }}
        >
          <Clock size={13} strokeWidth={2} />
          <span>
            {state.dayNameFr} {ymdToFrenchLong(state.todayYmd)} • {state.localTimeHm}
          </span>
        </div>

        <div className="h-7" />

        {/* Chapter & Page masthead (5 discreet consecutive taps open creator vault) */}
        <h1
          onClick={handleChapterTap}
          className="font-display select-none text-center text-[36px] font-medium leading-[42px] tracking-[-0.25px] cursor-default"
          style={{ color: palette.onBackground }}
        >
          Chapitre {state.storyPosition.chapter}
        </h1>

        <div className="h-0.5" />

        <p
          className="pl-[2px] text-center text-[15px] font-semibold leading-[22px]"
          style={{ color: palette.primary, letterSpacing: '2px' }}
        >
          Page {state.storyPosition.page}
        </p>

        {/* Special celebration banner */}
        {isSpecial && content?.celebrationTitle && (
          <div
            className="mt-5 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium tracking-[0.4px]"
            style={{
              backgroundColor: hexToRgba(palette.primary, 0.14),
              color: palette.primary,
            }}
          >
            {content.occasion === SpecialOccasion.COUPLE_ANNIVERSARY ? (
              <Heart size={16} fill="currentColor" strokeWidth={0} />
            ) : (
              <Cake size={16} />
            )}
            <span>{content.celebrationTitle}</span>
          </div>
        )}

        <div className="h-7" />

        {/* Main romantic daily message card */}
        {content && (
          <article
            key={content.dateKey}
            className="animate-card-reveal w-full rounded-[30px] px-7 py-8 flex flex-col items-center"
            style={{
              backgroundColor: palette.surface,
              boxShadow: palette.isDark
                ? '0 4px 20px rgba(0,0,0,0.28)'
                : '0 2px 14px rgba(51,36,37,0.07)',
            }}
          >
            {/* Category / occasion chip (hidden when the special celebration banner is already shown above) */}
            {!(isSpecial && content.celebrationTitle) && (
              <>
                <div
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-[0.6px]"
                  style={{
                    backgroundColor: hexToRgba(palette.surfaceVariant, 0.7),
                    color: palette.onBackground,
                  }}
                >
                  <Heart size={14} style={{ color: palette.primary }} />
                  <span>{content.badgeLabel}</span>
                </div>

                <div className="h-7" />
              </>
            )}

            <p
              className="font-display w-full whitespace-pre-line text-center font-normal [text-wrap:balance]"
              style={{
                color: palette.onBackground,
                fontSize: `${fontSize}px`,
                lineHeight: `${Math.round(fontSize * 1.42)}px`,
              }}
            >
              {content.text}
            </p>

            <div className="h-6" />

            {/* Subtle divider line */}
            <div
              className="h-px w-11"
              style={{ backgroundColor: hexToRgba(palette.outline, 0.6) }}
            />

            <div className="h-2" />

            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copier le message du jour"
              title="Copier le message du jour"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer hover:bg-black/5 active:scale-95"
              style={{ color: palette.onSurfaceMuted }}
            >
              <Copy size={18} strokeWidth={1.8} />
            </button>
          </article>
        )}

        <div className="h-6" />
      </div>
    </div>
  );
}
