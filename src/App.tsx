import {
  CSSProperties,
  lazy,
  Suspense,
  TouchEvent as ReactTouchEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BookOpen, Heart, LayoutGrid, Settings } from 'lucide-react';
import { TianjinClock, ymdToDateKey } from './core/clock';
import { DailyMessageResolver } from './core/dailyMessageResolver';
import { HeartMood, resolveHeartMood } from './core/heartMood';
import { StoryEngine } from './core/storyEngine';
import { FALLBACK_SPECIALS, loadMessages, loadSpecials } from './data/messageLibrary';
import {
  AppPreferences,
  DEFAULT_PREFERENCES,
  MessageItem,
  SpecialMessagesBundle,
  StoryEventDisplay,
  ThemeMode,
  WidgetOpenMode,
  WidgetStyle,
} from './data/models';
import { preferencesStore } from './data/preferencesStore';
import {
  CORE_STORY_EVENTS,
  DEFAULT_APP_CONFIG,
  fetchActiveDailyMessage,
  fetchRemoteAppConfig,
  fetchVisibleCustomEvents,
  flushPendingReadReceipts,
  markMessageNotified,
  markRemoteSynced,
  readCachedAppConfig,
  readCachedDailyMessage,
  readCachedEvents,
  recordLocalReadReceipt,
  RemoteAppConfig,
  RemoteCustomEvent,
  RemoteDailyMessage,
  RemoteMoodOverride,
  shouldNotifyForMessage,
  shouldSyncRemote,
  subscribeActiveDailyMessage,
  subscribeRemoteAppConfig,
} from './data/remoteRepository';
import { hexToRgba, resolveWidgetColors, resolveYouPalette } from './theme/palettes';
import { YouUiState } from './types/uiState';
import {
  notifyDiscreetWord,
  syncNativeStatusBar,
  syncNativeWidget,
} from './native/widgetBridge';
import { YouHeartLogo } from './components/HeartMoodIcon';
import { HomeScreen } from './screens/HomeScreen';
import { StoryScreen } from './screens/StoryScreen';
import { WidgetStudioScreen } from './screens/WidgetStudioScreen';
import { SettingsScreen } from './screens/SettingsScreen';

const CreatorVaultScreen = lazy(() =>
  import('./screens/CreatorVaultScreen').then((m) => ({ default: m.CreatorVaultScreen })),
);
const RemoteEditorScreen = lazy(() =>
  import('./screens/RemoteEditorScreen').then((m) => ({ default: m.RemoteEditorScreen })),
);

const SYNC_THROTTLE_MS = 30 * 1000;

type YouTab = 'today' | 'story' | 'widget' | 'settings';

const NAV_ITEMS: Array<{ id: YouTab; label: string }> = [
  { id: 'today', label: "Aujourd'hui" },
  { id: 'story', label: 'Dates' },
  { id: 'widget', label: 'Widget' },
  { id: 'settings', label: 'Réglages' },
];

function computeUiState(
  messages: MessageItem[],
  specials: SpecialMessagesBundle,
  prefs: AppPreferences,
  nowMillis: number,
  remoteMessage: RemoteDailyMessage | null,
  remoteEvents: RemoteCustomEvent[],
  remoteConfig: RemoteAppConfig,
): YouUiState {
  const today = TianjinClock.today(nowMillis);
  const todayKey = ymdToDateKey(today);
  const yesterdayKey = TianjinClock.yesterdayKey(nowMillis);
  const dayIso = TianjinClock.dayOfWeekIso(nowMillis);
  const hour = TianjinClock.hourOfDay(nowMillis);

  const openedToday = prefs.lastRevealedDateKey === todayKey || prefs.lastOpenedDateKey === todayKey;
  const openedYesterday =
    prefs.lastRevealedDateKey === yesterdayKey || prefs.lastOpenedDateKey === yesterdayKey;

  const autoMood = resolveHeartMood(hour, openedToday, openedYesterday);
  const currentMood =
    remoteConfig.moodOverride !== 'AUTO'
      ? (remoteConfig.moodOverride as HeartMood)
      : autoMood;
  const storyPosition = StoryEngine.calculateStoryPosition(today);
  const baseDailyContent = DailyMessageResolver.resolve(today, messages, specials);
  const dailyContent =
    remoteMessage && remoteMessage.active && remoteMessage.dateKey === todayKey
      ? {
          ...baseDailyContent,
          text: remoteMessage.text,
          badgeLabel: remoteMessage.title || baseDailyContent.badgeLabel,
        }
      : baseDailyContent;
  const currentInvitation = StoryEngine.selectInvitationPhrase(
    specials.invitations,
    today,
    TianjinClock.slotIndex4h(nowMillis),
  );

  // Merge built-in dates (overridable/hideable online) with custom dates from Firebase
  const hiddenSet = new Set<string>(remoteConfig.hiddenCoreIds);
  const mergedMap = new Map<string, StoryEventDisplay>();
  for (const coreEv of CORE_STORY_EVENTS) {
    if (!hiddenSet.has(coreEv.id)) {
      mergedMap.set(coreEv.id, {
        id: coreEv.id,
        title: coreEv.title,
        category: coreEv.category,
        month: coreEv.month,
        day: coreEv.day,
        year: coreEv.year,
        message: coreEv.message,
      });
    }
  }
  for (const ev of remoteEvents) {
    if (!ev.visible) {
      mergedMap.delete(ev.id);
    } else if (!hiddenSet.has(ev.id)) {
      mergedMap.set(ev.id, {
        id: ev.id,
        title: ev.title,
        category: ev.category,
        month: ev.month,
        day: ev.day,
        year: ev.year,
        message: ev.message,
      });
    }
  }

  const allEvents: StoryEventDisplay[] = Array.from(mergedMap.values()).sort(
    (a, b) =>
      StoryEngine.daysUntilNextOccurrence(today, a.month, a.day) -
      StoryEngine.daysUntilNextOccurrence(today, b.month, b.day),
  );

  return {
    isReady: true,
    todayYmd: today,
    todayKey,
    localTimeHm: TianjinClock.formatTimeHm(nowMillis),
    dayOfWeekIso: dayIso,
    dayNameFr: TianjinClock.dayOfWeekFrench(dayIso),
    storyPosition,
    dailyContent,
    currentInvitation,
    currentMood,
    allMessages: messages,
    specials,
    prefs,
    allEvents,
  };
}

export default function App() {
  const [currentTab, setCurrentTab] = useState<YouTab>('today');
  const [showCreatorVault, setShowCreatorVault] = useState(false);
  const [showRemoteEditor, setShowRemoteEditor] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const messagesRef = useRef<MessageItem[]>([]);
  const specialsRef = useRef<SpecialMessagesBundle | null>(null);
  const remoteMsgRef = useRef<RemoteDailyMessage | null>(null);
  const remoteEventsRef = useRef<RemoteCustomEvent[]>([]);
  const remoteConfigRef = useRef<RemoteAppConfig>(DEFAULT_APP_CONFIG);
  const [remoteMoodOverride, setRemoteMoodOverride] = useState<RemoteMoodOverride>('AUTO');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [uiState, setUiState] = useState<YouUiState>(() => {
    const now = Date.now();
    const today = TianjinClock.today(now);
    const dayIso = TianjinClock.dayOfWeekIso(now);
    return {
      isReady: false,
      todayYmd: today,
      todayKey: ymdToDateKey(today),
      localTimeHm: TianjinClock.formatTimeHm(now),
      dayOfWeekIso: dayIso,
      dayNameFr: TianjinClock.dayOfWeekFrench(dayIso),
      storyPosition: StoryEngine.calculateStoryPosition(today),
      dailyContent: null,
      currentInvitation: 'Ouvre-moi ❤️',
      currentMood: HeartMood.SMILE,
      allMessages: [],
      specials: null,
      prefs: DEFAULT_PREFERENCES,
      allEvents: [],
    };
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const recompute = useCallback((nextPrefs: AppPreferences, nowMillis: number = Date.now()) => {
    const specials = specialsRef.current ?? FALLBACK_SPECIALS;
    setUiState(
      computeUiState(
        messagesRef.current,
        specials,
        nextPrefs,
        nowMillis,
        remoteMsgRef.current,
        remoteEventsRef.current,
        remoteConfigRef.current,
      ),
    );
  }, []);

  const applyLocalRemoteCache = useCallback(() => {
    const now = Date.now();
    const todayKey = TianjinClock.todayKey(now);
    remoteMsgRef.current = readCachedDailyMessage(todayKey);
    remoteEventsRef.current = readCachedEvents();
    remoteConfigRef.current = readCachedAppConfig();
    setRemoteMoodOverride(remoteConfigRef.current.moodOverride);
    if (specialsRef.current) {
      recompute(preferencesStore.load(), now);
    }
  }, [recompute]);

  const handleIncomingDailyMessage = useCallback(
    (msg: RemoteDailyMessage | null) => {
      remoteMsgRef.current = msg;
      if (msg && shouldNotifyForMessage(msg)) {
        markMessageNotified(msg);
        void notifyDiscreetWord('You', "Un petit mot t'attend…");
      }
      if (specialsRef.current) {
        recompute(preferencesStore.load(), Date.now());
      }
    },
    [recompute],
  );

  const syncRemote = useCallback(
    async (todayKey: string, force: boolean = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      await flushPendingReadReceipts();
      if (!force && !shouldSyncRemote(todayKey, SYNC_THROTTLE_MS)) return;

      const [msg, evs, cfg] = await Promise.all([
        fetchActiveDailyMessage(todayKey),
        fetchVisibleCustomEvents(),
        fetchRemoteAppConfig(),
      ]);
      markRemoteSynced(todayKey);
      remoteEventsRef.current = evs;
      remoteConfigRef.current = cfg;
      setRemoteMoodOverride(cfg.moodOverride);
      handleIncomingDailyMessage(msg);
    },
    [handleIncomingDailyMessage],
  );

  // Load embedded JSON library, cached remote state, record local receipt, and refresh when stale
  useEffect(() => {
    let active = true;

    async function boot() {
      const [msgsResult, specResult] = await Promise.allSettled([loadMessages(), loadSpecials()]);
      if (!active) return;

      const loadedMessages = msgsResult.status === 'fulfilled' ? msgsResult.value : [];
      const loadedSpecials =
        specResult.status === 'fulfilled' ? specResult.value : FALLBACK_SPECIALS;

      messagesRef.current = loadedMessages;
      specialsRef.current = loadedSpecials;

      const now = Date.now();
      const todayKey = TianjinClock.todayKey(now);
      remoteMsgRef.current = readCachedDailyMessage(todayKey);
      remoteEventsRef.current = readCachedEvents();
      remoteConfigRef.current = readCachedAppConfig();
      setRemoteMoodOverride(remoteConfigRef.current.moodOverride);

      const updatedPrefs = preferencesStore.ensureRandomThemeAndRecordOpen(todayKey);
      recordLocalReadReceipt(todayKey, now);

      setUiState(
        computeUiState(
          loadedMessages,
          loadedSpecials,
          updatedPrefs,
          now,
          remoteMsgRef.current,
          remoteEventsRef.current,
          remoteConfigRef.current,
        ),
      );

      // Flush queued receipts and refresh from Firestore only if cache is stale or day changed
      void syncRemote(todayKey, false);
    }

    boot();

    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [syncRemote]);

  // Energy-efficient clock watcher: pauses completely when tab is hidden,
  // flushes queued offline receipts as soon as internet reconnects.
  useEffect(() => {
    let timeoutId: number | null = null;

    const clearTimer = () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const scheduleNextTick = () => {
      clearTimer();
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      const msUntilNextMinute = 60_000 - (now % 60_000) + 50;
      timeoutId = window.setTimeout(() => {
        if (!specialsRef.current || document.visibilityState !== 'visible') return;
        const tickNow = Date.now();
        const newKey = TianjinClock.todayKey(tickNow);
        const currentPrefs = preferencesStore.load();
        const dayChanged = currentPrefs.lastRevealedDateKey !== newKey;
        const nextPrefs = dayChanged
          ? preferencesStore.ensureRandomThemeAndRecordOpen(newKey)
          : currentPrefs;
        if (dayChanged) {
          recordLocalReadReceipt(newKey, tickNow);
        }
        recompute(nextPrefs, tickNow);
        if (dayChanged) {
          void syncRemote(newKey, true);
        }
        scheduleNextTick();
      }, msUntilNextMinute);
    };

    const handleVisibility = () => {
      const hidden = document.visibilityState !== 'visible';
      document.documentElement.toggleAttribute('data-page-hidden', hidden);
      if (hidden) {
        clearTimer();
      } else {
        if (specialsRef.current) {
          const now = Date.now();
          const todayKey = TianjinClock.todayKey(now);
          const nextPrefs = preferencesStore.ensureRandomThemeAndRecordOpen(todayKey);
          recordLocalReadReceipt(todayKey, now);
          recompute(nextPrefs, now);
          void syncRemote(todayKey, false);
        }
        scheduleNextTick();
      }
    };

    const handleOnline = () => {
      const todayKey = TianjinClock.todayKey(Date.now());
      void flushPendingReadReceipts();
      void syncRemote(todayKey, false);
    };

    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    return () => {
      clearTimer();
      document.documentElement.removeAttribute('data-page-hidden');
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [recompute, syncRemote]);

  // Live single-doc listeners for today's message and shared app config (mood override / hidden core dates)
  useEffect(() => {
    if (!uiState.isReady) return;
    let unsubMsg: (() => void) | null = null;
    let unsubCfg: (() => void) | null = null;

    const stopListening = () => {
      if (unsubMsg) {
        unsubMsg();
        unsubMsg = null;
      }
      if (unsubCfg) {
        unsubCfg();
        unsubCfg = null;
      }
    };

    const startListening = () => {
      stopListening();
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      unsubMsg = subscribeActiveDailyMessage(uiState.todayKey, handleIncomingDailyMessage);
      unsubCfg = subscribeRemoteAppConfig((cfg) => {
        remoteConfigRef.current = cfg;
        setRemoteMoodOverride(cfg.moodOverride);
        if (specialsRef.current) {
          recompute(preferencesStore.load(), Date.now());
        }
      });
    };

    startListening();
    document.addEventListener('visibilitychange', startListening);
    window.addEventListener('online', startListening);
    window.addEventListener('offline', stopListening);
    return () => {
      stopListening();
      document.removeEventListener('visibilitychange', startListening);
      window.removeEventListener('online', startListening);
      window.removeEventListener('offline', stopListening);
    };
  }, [uiState.isReady, uiState.todayKey, recompute, handleIncomingDailyMessage]);

  const palette = useMemo(
    () => resolveYouPalette(uiState.prefs.themeMode, uiState.prefs.randomThemeIndex),
    [uiState.prefs.themeMode, uiState.prefs.randomThemeIndex],
  );

  // Sync browser chrome and native Android status bar background/icon contrast
  useEffect(() => {
    document.body.style.backgroundColor = palette.background;
    void syncNativeStatusBar(palette.background, palette.isDark);
  }, [palette.background, palette.isDark]);

  // Keep native Android home screen widget and launcher mood icon synced inside the APK
  useEffect(() => {
    if (!uiState.isReady || !uiState.dailyContent) return;
    const { bg, ink } = resolveWidgetColors(
      HeartMood.SMILE,
      uiState.prefs.randomThemeIndex,
      uiState.prefs.widgetStyle.bgColorHex,
    );
    void syncNativeWidget({
      message: uiState.dailyContent.text,
      footer: `Chapitre ${uiState.storyPosition.chapter} • Page ${uiState.storyPosition.page}`,
      style: uiState.prefs.widgetStyle,
      bgColor: bg,
      inkColor: ink,
      openMode: uiState.prefs.widgetOpenMode,
      moodOverride: remoteMoodOverride,
    });
  }, [
    uiState.isReady,
    uiState.dailyContent,
    uiState.storyPosition.chapter,
    uiState.storyPosition.page,
    uiState.prefs.randomThemeIndex,
    uiState.prefs.widgetStyle,
    uiState.prefs.widgetOpenMode,
    remoteMoodOverride,
  ]);

  const handleSetThemeMode = useCallback(
    (mode: ThemeMode) => {
      const next = preferencesStore.updateThemeMode(mode);
      recompute(next);
    },
    [recompute],
  );

  const handleSetMessageFontSize = useCallback(
    (sizeSp: number) => {
      const next = preferencesStore.updateMessageFontSize(sizeSp);
      recompute(next);
    },
    [recompute],
  );

  const handleSaveWidgetStyle = useCallback(
    (style: WidgetStyle) => {
      const next = preferencesStore.saveWidgetStyle(style);
      recompute(next);
      showToast('Widget mis à jour');
    },
    [recompute, showToast],
  );

  const handleSetWidgetOpenMode = useCallback(
    (mode: WidgetOpenMode) => {
      const next = preferencesStore.updateWidgetOpenMode(mode);
      recompute(next);
    },
    [recompute],
  );

  const handleTouchStart = useCallback(
    (e: ReactTouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1 || showCreatorVault || showRemoteEditor || !uiState.isReady) {
        touchStartRef.current = null;
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, button, [role="slider"]')) {
        touchStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    },
    [showCreatorVault, showRemoteEditor, uiState.isReady],
  );

  const handleTouchEnd = useCallback(
    (e: ReactTouchEvent<HTMLDivElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || e.changedTouches.length !== 1) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;

      const currentIndex = NAV_ITEMS.findIndex((item) => item.id === currentTab);
      if (currentIndex === -1) return;
      const nextIndex = dx < 0 ? currentIndex + 1 : currentIndex - 1;
      if (nextIndex >= 0 && nextIndex < NAV_ITEMS.length) {
        setCurrentTab(NAV_ITEMS[nextIndex].id);
      }
    },
    [currentTab],
  );

  const cssVars = {
    '--you-primary': palette.primary,
    '--you-surface': palette.surface,
  } as CSSProperties;

  const renderNavIcon = (id: YouTab, selected: boolean) => {
    const strokeWidth = selected ? 2.2 : 1.7;
    switch (id) {
      case 'today':
        return (
          <Heart
            size={21}
            strokeWidth={strokeWidth}
            fill={selected ? 'currentColor' : 'none'}
          />
        );
      case 'story':
        return <BookOpen size={21} strokeWidth={strokeWidth} />;
      case 'widget':
        return (
          <LayoutGrid
            size={21}
            strokeWidth={strokeWidth}
            fill={selected ? 'currentColor' : 'none'}
          />
        );
      case 'settings':
        return <Settings size={21} strokeWidth={strokeWidth} />;
    }
  };

  return (
    <div
      className="relative flex h-full w-full flex-col min-[600px]:flex-row overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      style={{
        ...cssVars,
        backgroundColor: palette.background,
        color: palette.onBackground,
      }}
    >
      {/* Left Navigation Rail for viewports >= 600px */}
      <nav
        aria-label="Navigation principale"
        className="hidden min-[600px]:flex w-[84px] shrink-0 flex-col items-center gap-3 py-6 z-20"
        style={{ backgroundColor: palette.surface }}
      >
        {NAV_ITEMS.map((item) => {
          const selected = !showCreatorVault && !showRemoteEditor && currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setShowCreatorVault(false);
                setShowRemoteEditor(false);
                setCurrentTab(item.id);
              }}
              className="flex w-full flex-col items-center gap-1 py-1 cursor-pointer group"
            >
              <span
                className="flex h-8 w-14 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: selected ? palette.surfaceVariant : 'transparent',
                  color: selected ? palette.onBackground : palette.onSurfaceMuted,
                }}
              >
                {renderNavIcon(item.id, selected)}
              </span>
              <span
                className="text-[11px] font-medium tracking-[0.2px]"
                style={{ color: selected ? palette.onBackground : palette.onSurfaceMuted }}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Main content area */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {!uiState.isReady ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <YouHeartLogo size={34} />
            <span
              className="font-display text-[26px] font-normal leading-[34px]"
              style={{ color: palette.onBackground }}
            >
              You
            </span>
            <div
              className="mt-1 h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"
              style={{
                borderColor: hexToRgba(palette.primary, 0.25),
                borderTopColor: palette.primary,
              }}
            />
          </div>
        ) : showCreatorVault ? (
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center">
                <div
                  className="h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"
                  style={{
                    borderColor: hexToRgba(palette.primary, 0.25),
                    borderTopColor: palette.primary,
                  }}
                />
              </div>
            }
          >
            <CreatorVaultScreen
              state={uiState}
              palette={palette}
              onClose={() => setShowCreatorVault(false)}
              onRemoteChanged={applyLocalRemoteCache}
              onToast={showToast}
            />
          </Suspense>
        ) : showRemoteEditor ? (
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center">
                <div
                  className="h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"
                  style={{
                    borderColor: hexToRgba(palette.primary, 0.25),
                    borderTopColor: palette.primary,
                  }}
                />
              </div>
            }
          >
            <RemoteEditorScreen
              todayKey={uiState.todayKey}
              palette={palette}
              onClose={() => setShowRemoteEditor(false)}
              onRemoteChanged={applyLocalRemoteCache}
              onToast={showToast}
            />
          </Suspense>
        ) : (
          <div
            key={currentTab}
            className="animate-tab-fade flex h-full w-full"
            style={{ touchAction: 'pan-y' }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {currentTab === 'today' && (
              <HomeScreen
                state={uiState}
                palette={palette}
                onCopyMessage={() => showToast('Message copié')}
                onOpenHiddenVault={() => setShowCreatorVault(true)}
              />
            )}
            {currentTab === 'story' && <StoryScreen state={uiState} palette={palette} />}
            {currentTab === 'widget' && (
              <WidgetStudioScreen
                state={uiState}
                palette={palette}
                onSaveStyle={handleSaveWidgetStyle}
                onMessageToast={showToast}
              />
            )}
            {currentTab === 'settings' && (
              <SettingsScreen
                state={uiState}
                palette={palette}
                onSetThemeMode={handleSetThemeMode}
                onSetMessageFontSize={handleSetMessageFontSize}
                onSetWidgetOpenMode={handleSetWidgetOpenMode}
                onOpenHiddenRemote={() => setShowRemoteEditor(true)}
              />
            )}
          </div>
        )}

        {/* Snackbar toast */}
        {toast && (
          <div className="pointer-events-none fixed bottom-[88px] min-[600px]:bottom-6 left-1/2 z-50 -translate-x-1/2">
            <div
              className="rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-lg whitespace-nowrap"
              style={{
                backgroundColor: palette.isDark ? palette.onBackground : '#2C2422',
                color: palette.isDark ? palette.background : '#F7F1EC',
              }}
            >
              {toast}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation Bar for mobile viewports < 600px */}
      <nav
        aria-label="Navigation principale"
        className="flex min-[600px]:hidden h-[72px] shrink-0 items-center justify-around px-2 z-20"
        style={{
          backgroundColor: palette.surface,
          boxShadow: palette.isDark
            ? '0 -1px 0 rgba(255,255,255,0.06)'
            : '0 -1px 8px rgba(51,36,37,0.06)',
        }}
      >
        {NAV_ITEMS.map((item) => {
          const selected = !showCreatorVault && !showRemoteEditor && currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setShowCreatorVault(false);
                setShowRemoteEditor(false);
                setCurrentTab(item.id);
              }}
              className="flex flex-1 flex-col items-center justify-center gap-1 py-1 cursor-pointer"
            >
              <span
                className="flex h-8 w-14 items-center justify-center rounded-full transition-colors"
                style={{
                  backgroundColor: selected ? palette.surfaceVariant : 'transparent',
                  color: selected ? palette.onBackground : palette.onSurfaceMuted,
                }}
              >
                {renderNavIcon(item.id, selected)}
              </span>
              <span
                className="text-[11px] font-medium leading-[15px] tracking-[0.2px]"
                style={{ color: selected ? palette.onBackground : palette.onSurfaceMuted }}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
