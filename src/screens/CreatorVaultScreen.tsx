import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Globe, Search, Smile } from 'lucide-react';
import { ymdToFrenchLong } from '../core/clock';
import { categoryLabel } from '../core/dailyMessageResolver';
import {
  ALL_PREVIEW_MOODS,
  HEART_MOOD_META,
  resolveMoodInvitation,
} from '../core/heartMood';
import { StoryEngine } from '../core/storyEngine';
import { autoContrastColorsFor, hexToRgba, YouPaletteSpec } from '../theme/palettes';
import { YouUiState } from '../types/uiState';
import { HeartMoodIcon } from '../components/HeartMoodIcon';
import { RemoteAdminPanel } from '../components/RemoteAdminPanel';

interface CreatorVaultScreenProps {
  state: YouUiState;
  palette: YouPaletteSpec;
  onClose: () => void;
  onRemoteChanged: () => void;
  onToast: (msg: string) => void;
}

type VaultTab = 'LETTERS' | 'MOODS' | 'REMOTE';

interface VaultLetterItem {
  id: string;
  dateLabel: string;
  categoryLabel: string;
  text: string;
}

function buildVaultLetters(state: YouUiState): VaultLetterItem[] {
  const result: VaultLetterItem[] = [];
  const specials = state.specials;

  if (specials) {
    // 10 pre-birthday countdown letters (Dec 20..29, 2026)
    specials.preGiftCountdownMessages.forEach((text, idx) => {
      const ymd = { year: 2026, month: 12, day: 20 + idx };
      result.push({
        id: `pre_${idx}`,
        dateLabel: ymdToFrenchLong(ymd),
        categoryLabel:
          idx === specials.preGiftCountdownMessages.length - 1 ? 'Veille' : 'Avant le 30 déc.',
        text,
      });
    });

    // Dec 30 launch letter
    result.push({
      id: 'dec30_launch',
      dateLabel: ymdToFrenchLong({ year: 2026, month: 12, day: 30 }),
      categoryLabel: 'Mon anniversaire',
      text: specials.dec30GiftLaunch,
    });

    // Special variants
    specials.dec30Messages.forEach((text, idx) => {
      result.push({
        id: `dec30_var_${idx}`,
        dateLabel: `30 décembre (variante ${idx + 1})`,
        categoryLabel: 'Mon anniversaire',
        text,
      });
    });

    specials.jan17Messages.forEach((text, idx) => {
      result.push({
        id: `jan17_var_${idx}`,
        dateLabel: `17 janvier (variante ${idx + 1})`,
        categoryLabel: 'Son anniversaire',
        text,
      });
    });

    specials.jul22Messages.forEach((text, idx) => {
      result.push({
        id: `jul22_var_${idx}`,
        dateLabel: `22 juillet (variante ${idx + 1})`,
        categoryLabel: 'Notre anniversaire',
        text,
      });
    });
  }

  // All daily letters from Dec 30, 2026 onward
  state.allMessages.forEach((item) => {
    const date = StoryEngine.dateForLibraryIndex(item.id);
    result.push({
      id: `msg_${item.id}`,
      dateLabel: `${ymdToFrenchLong(date)}  •  #${item.id}`,
      categoryLabel: categoryLabel(item.category),
      text: item.text,
    });
  });

  return result;
}

export function CreatorVaultScreen({
  state,
  palette,
  onClose,
  onRemoteChanged,
  onToast,
}: CreatorVaultScreenProps) {
  const [activeTab, setActiveTab] = useState<VaultTab>('LETTERS');
  const [searchQuery, setSearchQuery] = useState('');

  const allLetters = useMemo(
    () => buildVaultLetters(state),
    [state.allMessages, state.specials],
  );

  const filteredLetters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allLetters;
    return allLetters.filter(
      (item) =>
        item.text.toLowerCase().includes(q) ||
        item.dateLabel.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q),
    );
  }, [allLetters, searchQuery]);

  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ backgroundColor: palette.background }}
    >
      <div className="mx-auto flex h-full w-full max-w-[620px] flex-col px-5 py-3">
        {/* Header */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Retour"
            className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/5 cursor-pointer"
            style={{ color: palette.onBackground }}
          >
            <ArrowLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1
              className="font-display text-[22px] font-medium leading-[30px]"
              style={{ color: palette.onBackground }}
            >
              Aperçu complet
            </h1>
            <p className="text-[12px] leading-[17px]" style={{ color: palette.onSurfaceMuted }}>
              {allLetters.length} lettres enregistrées
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('LETTERS')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: activeTab === 'LETTERS' ? palette.surfaceVariant : 'transparent',
              borderColor:
                activeTab === 'LETTERS' ? 'transparent' : hexToRgba(palette.outline, 0.7),
              color: palette.onBackground,
            }}
          >
            {activeTab === 'LETTERS' && <Check size={14} strokeWidth={2.5} />}
            <span>Toutes les lettres</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('MOODS')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: activeTab === 'MOODS' ? palette.surfaceVariant : 'transparent',
              borderColor: activeTab === 'MOODS' ? 'transparent' : hexToRgba(palette.outline, 0.7),
              color: palette.onBackground,
            }}
          >
            <Smile size={16} />
            <span>Humeurs</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('REMOTE')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: activeTab === 'REMOTE' ? palette.surfaceVariant : 'transparent',
              borderColor: activeTab === 'REMOTE' ? 'transparent' : hexToRgba(palette.outline, 0.7),
              color: palette.onBackground,
            }}
          >
            <Globe size={15} />
            <span>En ligne</span>
          </button>
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          {activeTab === 'REMOTE' ? (
            <RemoteAdminPanel
              todayKey={state.todayKey}
              palette={palette}
              onRemoteChanged={onRemoteChanged}
              onToast={onToast}
            />
          ) : activeTab === 'LETTERS' ? (
            <>
              <div className="relative mb-3">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: palette.onSurfaceMuted }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher une date ou un mot…"
                  className="w-full rounded-[16px] border bg-transparent py-3 pl-10 pr-4 text-[14px] outline-none"
                  style={{
                    borderColor: palette.outline,
                    color: palette.onBackground,
                    backgroundColor: hexToRgba(palette.surface, 0.55),
                  }}
                />
              </div>

              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pb-6 pr-0.5">
                {filteredLetters.map((letter) => (
                  <div
                    key={letter.id}
                    className="rounded-[20px] p-4"
                    style={{ backgroundColor: palette.surface }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[13px] font-medium tracking-[0.4px]"
                        style={{ color: palette.primary }}
                      >
                        {letter.dateLabel}
                      </span>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.8px]"
                        style={{
                          backgroundColor: hexToRgba(palette.surfaceVariant, 0.7),
                          color: palette.onBackground,
                        }}
                      >
                        {letter.categoryLabel}
                      </span>
                    </div>
                    <p
                      className="font-display mt-2.5 whitespace-pre-line text-[19px] leading-[26px]"
                      style={{ color: palette.onBackground }}
                    >
                      {letter.text}
                    </p>
                  </div>
                ))}
                {filteredLetters.length === 0 && (
                  <p
                    className="py-10 text-center text-[14px]"
                    style={{ color: palette.onSurfaceMuted }}
                  >
                    Aucune lettre ne correspond à votre recherche.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto pb-6">
              {ALL_PREVIEW_MOODS.map((mood) => {
                const meta = HEART_MOOD_META[mood];
                const { bg, ink } = autoContrastColorsFor(mood, state.prefs.randomThemeIndex);
                const previewText = resolveMoodInvitation(mood, state.currentInvitation);
                return (
                  <div
                    key={mood}
                    className="flex flex-col gap-3 rounded-[24px] p-4"
                    style={{ backgroundColor: palette.surface }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-[15px] font-semibold"
                          style={{ color: palette.onBackground }}
                        >
                          {meta.title}
                        </p>
                        <p
                          className="mt-0.5 text-[11px] font-medium tracking-[0.6px]"
                          style={{ color: palette.primary }}
                        >
                          {meta.scheduleLabel}
                        </p>
                      </div>

                      {/* Launcher Logo Preview */}
                      <div
                        className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-[14px]"
                        style={{
                          backgroundColor: meta.usesRedAlertPulse ? '#FFD6DE' : '#FFFFFF',
                        }}
                      >
                        <HeartMoodIcon mood={mood} size={44} />
                        {meta.usesRedAlertPulse && (
                          <div
                            className="pointer-events-none absolute inset-0 animate-red-pulse"
                            style={{ backgroundColor: '#DC2626' }}
                          />
                        )}
                      </div>
                    </div>

                    <p
                      className="text-[12px] leading-[17px]"
                      style={{ color: palette.onSurfaceMuted }}
                    >
                      {meta.description}
                    </p>

                    {/* Widget Preview */}
                    <div
                      className="relative overflow-hidden rounded-[20px] px-[18px] py-3.5"
                      style={{ backgroundColor: bg }}
                    >
                      {meta.usesRedAlertPulse && (
                        <div
                          className="pointer-events-none absolute inset-0 animate-red-pulse"
                          style={{ backgroundColor: '#DC2626' }}
                        />
                      )}
                      <div className="relative z-10 flex flex-col items-center">
                        <div className="flex items-center gap-1.5">
                          <HeartMoodIcon mood={mood} size={20} />
                          <span
                            className="text-[10px] font-medium tracking-[0.8px]"
                            style={{ color: hexToRgba(ink, 0.72) }}
                          >
                            YOU
                          </span>
                        </div>
                        <p
                          className="font-display mt-1.5 text-center text-[18px] leading-[24px]"
                          style={{ color: ink }}
                        >
                          {previewText}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
