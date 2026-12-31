import { BookOpen, Cake, Heart, Star } from 'lucide-react';
import { ymdToFrenchDayMonth } from '../core/clock';
import { StoryEngine } from '../core/storyEngine';
import { StoryEventDisplay } from '../data/models';
import { hexToRgba, YOU_HEART_RED, YouPaletteSpec } from '../theme/palettes';
import { YouUiState } from '../types/uiState';

interface StoryScreenProps {
  state: YouUiState;
  palette: YouPaletteSpec;
}

export function StoryScreen({ state, palette }: StoryScreenProps) {
  return (
    <div
      className="flex-1 w-full h-full overflow-y-auto"
      style={{ backgroundColor: palette.background }}
    >
      <div className="mx-auto flex w-full max-w-[600px] flex-col gap-3.5 px-5 py-3">
        <div className="h-1" />

        <h1
          className="font-display text-[36px] font-medium leading-[42px] tracking-[-0.25px]"
          style={{ color: palette.onBackground }}
        >
          Dates &amp; moments
        </h1>

        <div className="h-1" />

        {/* Hero Chapitre / Page card */}
        <div
          className="flex w-full flex-col items-center rounded-[28px] p-7"
          style={{
            backgroundColor: palette.surface,
            boxShadow: palette.isDark
              ? '0 4px 16px rgba(0,0,0,0.22)'
              : '0 2px 10px rgba(51,36,37,0.06)',
          }}
        >
          <BookOpen size={28} strokeWidth={1.7} style={{ color: palette.primary }} />
          <div className="h-3" />
          <p
            className="font-display text-[44px] font-medium leading-[50px] tracking-[-0.5px]"
            style={{ color: palette.onBackground }}
          >
            Chapitre {state.storyPosition.chapter}
          </p>
          <p
            className="font-display text-[22px] font-medium leading-[30px]"
            style={{ color: palette.primary }}
          >
            Page {state.storyPosition.page}
          </p>
        </div>

        <div className="h-2" />

        <h2
          className="text-[15px] font-semibold leading-[22px] tracking-[0.1px]"
          style={{ color: palette.onBackground }}
        >
          Dates précieuses
        </h2>

        <div className="flex flex-col gap-3.5">
          {state.allEvents.map((event) => (
            <EventRowCard
              key={event.id}
              event={event}
              today={state.todayYmd}
              palette={palette}
            />
          ))}
        </div>

        <div className="h-6" />
      </div>
    </div>
  );
}

function EventRowCard({
  event,
  today,
  palette,
}: {
  event: StoryEventDisplay;
  today: YouUiState['todayYmd'];
  palette: YouPaletteSpec;
}) {
  const daysAway = StoryEngine.daysUntilNextOccurrence(today, event.month, event.day);
  const dateLabel = ymdToFrenchDayMonth(StoryEngine.safeDate(today.year, event.month, event.day));
  const countdownText =
    daysAway === 0 ? "Aujourd'hui" : daysAway === 1 ? 'Demain' : `Dans ${daysAway} j`;

  const renderIcon = () => {
    const color = daysAway === 0 ? YOU_HEART_RED : palette.primary;
    if (event.id === 'core_couple_anniv') {
      return <Heart size={20} fill={color} color={color} />;
    }
    if (event.category === 'anniversaire') {
      return <Cake size={20} strokeWidth={1.8} style={{ color }} />;
    }
    if (event.category === 'souvenir' || event.category === 'rencontre') {
      return <Star size={20} strokeWidth={1.8} style={{ color }} />;
    }
    return <Heart size={20} strokeWidth={1.8} style={{ color }} />;
  };

  return (
    <div
      className="flex w-full items-center rounded-[22px] px-[18px] py-4"
      style={{
        backgroundColor: palette.surface,
        boxShadow: palette.isDark
          ? '0 2px 10px rgba(0,0,0,0.18)'
          : '0 1px 6px rgba(51,36,37,0.05)',
      }}
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        style={{
          backgroundColor:
            daysAway === 0
              ? hexToRgba(YOU_HEART_RED, 0.14)
              : hexToRgba(palette.surfaceVariant, 0.7),
        }}
      >
        {renderIcon()}
      </div>

      <div className="ml-3.5 min-w-0 flex-1">
        <p
          className="text-[15px] font-semibold leading-[22px] tracking-[0.1px]"
          style={{ color: palette.onBackground }}
        >
          {event.title}
        </p>
        <p
          className="mt-0.5 text-[12px] leading-[17px]"
          style={{ color: palette.onSurfaceMuted }}
        >
          {event.year != null ? `${dateLabel} (${event.year})` : dateLabel}
        </p>
        {event.message && (
          <p
            className="mt-1 whitespace-pre-line text-[12px] leading-[17px]"
            style={{ color: palette.onSurfaceMuted }}
          >
            {event.message}
          </p>
        )}
      </div>

      <div
        className="ml-2.5 shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-medium tracking-[0.6px]"
        style={{
          backgroundColor:
            daysAway === 0
              ? hexToRgba(YOU_HEART_RED, 0.14)
              : hexToRgba(palette.surfaceVariant, 0.65),
          color: daysAway === 0 ? YOU_HEART_RED : palette.onBackground,
        }}
      >
        {countdownText}
      </div>
    </div>
  );
}
