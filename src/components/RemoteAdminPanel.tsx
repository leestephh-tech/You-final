import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  CalendarPlus,
  Check,
  CheckCheck,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  CORE_EVENT_IDS,
  CORE_STORY_EVENTS,
  CoreEventId,
  DEFAULT_APP_CONFIG,
  deleteCustomEvent,
  deleteDailyMessage,
  deleteReadReceipt,
  EventCategory,
  fetchRemoteAppConfig,
  isCurrentUserAdmin,
  listCustomEventsPage,
  listDailyMessagesPage,
  listReadReceiptsPage,
  markMessageNotified,
  MAX_EVENT_MESSAGE_LENGTH,
  MAX_EVENT_TITLE_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  ReadReceipt,
  RemoteAppConfig,
  RemoteCustomEvent,
  RemoteDailyMessage,
  RemoteMoodOverride,
  saveCustomEvent,
  saveDailyMessage,
  saveRemoteAppConfig,
  toggleCustomEventVisibility,
  toggleDailyMessageActive,
} from '../data/remoteRepository';
import { openExternalUrlInBrowser } from '../native/widgetBridge';
import { hexToRgba, YouPaletteSpec } from '../theme/palettes';

interface RemoteAdminPanelProps {
  todayKey: string;
  palette: YouPaletteSpec;
  onRemoteChanged: () => void;
  onToast: (msg: string) => void;
}

const CATEGORY_OPTIONS: Array<{ value: EventCategory; label: string }> = [
  { value: 'personnel', label: 'Personnel' },
  { value: 'rendez_vous', label: 'Rendez-vous' },
  { value: 'anniversaire', label: 'Anniversaire' },
  { value: 'souvenir', label: 'Souvenir' },
  { value: 'rencontre', label: 'Rencontre' },
];

const MOOD_OPTIONS: Array<{ value: RemoteMoodOverride; label: string }> = [
  { value: 'AUTO', label: 'Auto' },
  { value: 'SMILE', label: 'Souriant' },
  { value: 'ANNOYED', label: 'Impatient' },
  { value: 'ANGRY', label: 'En colère' },
  { value: 'SAD_RED_ALERT', label: 'Triste' },
  { value: 'SLEEP', label: 'Sommeil' },
];

const WEB_EDITOR_URL =
  'https://ais-pre-ndnmmqh7tcp4444om4bkwo-1063490871590.europe-west2.run.app';

function isCoreEventId(id: string): id is CoreEventId {
  return (CORE_EVENT_IDS as readonly string[]).includes(id);
}

function isAndroidApkWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.() === true) return true;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /; wv\)/i.test(ua) && /Android/i.test(ua);
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'E-mail ou mot de passe incorrect.';
  }
  if (code === 'auth/invalid-email') {
    return 'Adresse e-mail invalide.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Trop de tentatives. Réessaie dans quelques minutes.';
  }
  if (code === 'auth/unauthorized-domain') {
    return "Ce domaine n'est pas autorisé dans Firebase Authentication (Authorized domains).";
  }
  if (code === 'auth/popup-blocked') {
    return 'Fenêtre de connexion bloquée par le navigateur. Autorisez les pop-ups puis réessayez.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Connexion annulée.';
  }
  if (code === 'auth/operation-not-allowed') {
    return "Active E-mail/Mot de passe dans Firebase Authentication → Sign-in method pour te connecter directement dans l'APK.";
  }
  if (code === 'auth/invalid-action-code' || msg.includes('requested action is invalid')) {
    return "Connexion Google refusée dans l'APK. Connecte-toi par e-mail ci-dessus ou ouvre dans Chrome.";
  }
  return code ? `Connexion impossible (${code}).` : 'Connexion annulée ou impossible.';
}

export function RemoteAdminPanel({
  todayKey,
  palette,
  onRemoteChanged,
  onToast,
}: RemoteAdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState<'receipts' | 'messages' | 'events' | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Email/password login form (works natively inside BOTH APK and Chrome)
  const [loginEmail, setLoginEmail] = useState('leestephan73@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Shared app config (remote mood control + hidden built-in dates)
  const [appConfig, setAppConfig] = useState<RemoteAppConfig>(DEFAULT_APP_CONFIG);

  // Daily message form & pagination
  const [editingMsgDateKey, setEditingMsgDateKey] = useState<string | null>(null);
  const [msgDateKey, setMsgDateKey] = useState(todayKey);
  const [msgTitle, setMsgTitle] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgActiveDraft, setMsgActiveDraft] = useState(true);
  const [savedMessages, setSavedMessages] = useState<RemoteDailyMessage[]>([]);
  const [msgCursor, setMsgCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [msgHasMore, setMsgHasMore] = useState(false);

  // Custom date form & pagination
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingEventVisible, setEditingEventVisible] = useState(true);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EventCategory>('personnel');
  const [evDay, setEvDay] = useState('1');
  const [evMonth, setEvMonth] = useState('1');
  const [evYear, setEvYear] = useState('');
  const [evNote, setEvNote] = useState('');
  const [savedEvents, setSavedEvents] = useState<RemoteCustomEvent[]>([]);
  const [evCursor, setEvCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [evHasMore, setEvHasMore] = useState(false);

  // Read receipts pagination
  const [readReceipts, setReadReceipts] = useState<ReadReceipt[]>([]);
  const [receiptCursor, setReceiptCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(
    null,
  );
  const [receiptHasMore, setReceiptHasMore] = useState(false);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [msgsPage, evsPage, receiptsPage, cfg] = await Promise.all([
        listDailyMessagesPage(),
        listCustomEventsPage(),
        listReadReceiptsPage(),
        fetchRemoteAppConfig(),
      ]);
      setSavedMessages(msgsPage.items);
      setMsgCursor(msgsPage.cursor);
      setMsgHasMore(msgsPage.hasMore);

      setSavedEvents(evsPage.items.sort((a, b) => a.month - b.month || a.day - b.day));
      setEvCursor(evsPage.cursor);
      setEvHasMore(evsPage.hasMore);

      setReadReceipts(receiptsPage.items);
      setReceiptCursor(receiptsPage.cursor);
      setReceiptHasMore(receiptsPage.hasMore);

      setAppConfig(cfg);
    } catch {
      setErrorMsg('Impossible de charger les données en ligne.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMoreReceipts = async () => {
    if (!receiptCursor || loadingMore) return;
    setLoadingMore('receipts');
    try {
      const page = await listReadReceiptsPage(undefined, receiptCursor);
      setReadReceipts((prev) => [...prev, ...page.items]);
      setReceiptCursor(page.cursor);
      setReceiptHasMore(page.hasMore);
    } catch {
      setErrorMsg('Impossible de charger plus de confirmations.');
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreMessages = async () => {
    if (!msgCursor || loadingMore) return;
    setLoadingMore('messages');
    try {
      const page = await listDailyMessagesPage(undefined, msgCursor);
      setSavedMessages((prev) => [...prev, ...page.items]);
      setMsgCursor(page.cursor);
      setMsgHasMore(page.hasMore);
    } catch {
      setErrorMsg('Impossible de charger plus de messages.');
    } finally {
      setLoadingMore(null);
    }
  };

  const loadMoreEvents = async () => {
    if (!evCursor || loadingMore) return;
    setLoadingMore('events');
    try {
      const page = await listCustomEventsPage(undefined, evCursor);
      setSavedEvents((prev) =>
        [...prev, ...page.items].sort((a, b) => a.month - b.month || a.day - b.day),
      );
      setEvCursor(page.cursor);
      setEvHasMore(page.hasMore);
    } catch {
      setErrorMsg('Impossible de charger plus de dates.');
    } finally {
      setLoadingMore(null);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const admin = await isCurrentUserAdmin(u);
        setIsAdmin(admin);
        setAuthReady(true);
        if (admin) {
          void refreshData();
        }
      } else {
        setIsAdmin(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [refreshData]);

  // Combined list of all precious dates (3 built-in + remote custom/overrides)
  const displayEvents = useMemo(() => {
    const overrides = new Map<string, RemoteCustomEvent>();
    for (const ev of savedEvents) {
      overrides.set(ev.id, ev);
    }
    const hiddenSet = new Set<string>(appConfig.hiddenCoreIds);
    const items: Array<{ event: RemoteCustomEvent; isCore: boolean; hasOverride: boolean }> = [];

    for (const core of CORE_STORY_EVENTS) {
      const override = overrides.get(core.id);
      const base = override ?? core;
      items.push({
        event: {
          ...base,
          visible: !hiddenSet.has(core.id),
        },
        isCore: true,
        hasOverride: Boolean(override),
      });
      overrides.delete(core.id);
    }

    for (const custom of overrides.values()) {
      items.push({ event: custom, isCore: false, hasOverride: false });
    }

    return items.sort((a, b) => a.event.month - b.event.month || a.event.day - b.event.day);
  }, [savedEvents, appConfig.hiddenCoreIds]);

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setErrorMsg('Renseigne ton e-mail et ton mot de passe.');
      return;
    }
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, loginPassword);
      setLoginPassword('');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  };

  const handleOpenInBrowser = async () => {
    setErrorMsg(null);
    const opened = await openExternalUrlInBrowser(WEB_EDITOR_URL);
    if (!opened) {
      try {
        await navigator.clipboard.writeText(WEB_EDITOR_URL);
        onToast('Lien copié — colle-le dans Chrome');
      } catch {
        setErrorMsg(WEB_EDITOR_URL);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSavedMessages([]);
    setMsgCursor(null);
    setMsgHasMore(false);
    setSavedEvents([]);
    setEvCursor(null);
    setEvHasMore(false);
    setReadReceipts([]);
    setReceiptCursor(null);
    setReceiptHasMore(false);
    setAppConfig(DEFAULT_APP_CONFIG);
  };

  const handleSetMoodOverride = async (mood: RemoteMoodOverride) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await saveRemoteAppConfig({ moodOverride: mood });
      setAppConfig(updated);
      onRemoteChanged();
      const label = MOOD_OPTIONS.find((m) => m.value === mood)?.label ?? mood;
      onToast(mood === 'AUTO' ? 'Émotion remise en auto' : `Émotion : ${label}`);
    } catch {
      setErrorMsg("Impossible de changer l'émotion à distance.");
    } finally {
      setBusy(false);
    }
  };

  const resetMessageForm = () => {
    setEditingMsgDateKey(null);
    setMsgDateKey(todayKey);
    setMsgTitle('');
    setMsgText('');
    setMsgActiveDraft(true);
  };

  const handleStartEditMessage = (m: RemoteDailyMessage) => {
    setErrorMsg(null);
    setEditingMsgDateKey(m.dateKey);
    setMsgDateKey(m.dateKey);
    setMsgTitle(m.title ?? '');
    setMsgText(m.text);
    setMsgActiveDraft(m.active);
  };

  const handlePublishMessage = async (active: boolean) => {
    setErrorMsg(null);
    if (!msgText.trim()) {
      setErrorMsg('Écrivez un message avant de publier.');
      return;
    }
    setBusy(true);
    try {
      const targetDateKey = editingMsgDateKey ?? msgDateKey;
      const saved = await saveDailyMessage({
        dateKey: targetDateKey,
        title: msgTitle,
        text: msgText,
        active,
      });
      if (saved.active) {
        markMessageNotified(saved);
      }
      setSavedMessages((prev) =>
        [saved, ...prev.filter((m) => m.dateKey !== saved.dateKey)].sort((a, b) =>
          b.dateKey.localeCompare(a.dateKey),
        ),
      );
      onRemoteChanged();
      onToast(
        editingMsgDateKey
          ? 'Message modifié'
          : active
            ? 'Message publié pour cette date'
            : 'Message désactivé',
      );
      resetMessageForm();
    } catch {
      setErrorMsg("Impossible d'enregistrer ce message.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMessage = async (m: RemoteDailyMessage) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await toggleDailyMessageActive(m, !m.active);
      if (updated.active) {
        markMessageNotified(updated);
      }
      setSavedMessages((prev) =>
        prev.map((item) => (item.dateKey === updated.dateKey ? updated : item)),
      );
      if (editingMsgDateKey === updated.dateKey) {
        setMsgActiveDraft(updated.active);
      }
      onRemoteChanged();
      onToast(m.active ? 'Lettre locale rétablie' : 'Message réactivé');
    } catch {
      setErrorMsg('Action impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMessage = async (dateKey: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteDailyMessage(dateKey);
      setSavedMessages((prev) => prev.filter((m) => m.dateKey !== dateKey));
      if (editingMsgDateKey === dateKey) {
        resetMessageForm();
      }
      onRemoteChanged();
      onToast('Message supprimé');
    } catch {
      setErrorMsg('Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteReceipt = async (dateKey: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteReadReceipt(dateKey);
      setReadReceipts((prev) => prev.filter((r) => r.dateKey !== dateKey));
      onToast('Confirmation supprimée');
    } catch {
      setErrorMsg('Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEditingEventVisible(true);
    setEvTitle('');
    setEvCategory('personnel');
    setEvDay('1');
    setEvMonth('1');
    setEvYear('');
    setEvNote('');
  };

  const handleStartEditEvent = (ev: RemoteCustomEvent) => {
    setErrorMsg(null);
    setEditingEventId(ev.id);
    setEditingEventVisible(isCoreEventId(ev.id) ? true : ev.visible);
    setEvTitle(ev.title);
    setEvCategory(
      (CATEGORY_OPTIONS.some((c) => c.value === ev.category)
        ? ev.category
        : 'personnel') as EventCategory,
    );
    setEvDay(String(ev.day));
    setEvMonth(String(ev.month));
    setEvYear(ev.year ? String(ev.year) : '');
    setEvNote(ev.message ?? '');
  };

  const handleAddOrUpdateEvent = async () => {
    setErrorMsg(null);
    const day = Number(evDay);
    const month = Number(evMonth);
    const parsedYear = evYear.trim() ? Number(evYear.trim()) : undefined;
    if (!evTitle.trim()) {
      setErrorMsg('Indiquez un intitulé pour la date.');
      return;
    }
    if (
      !Number.isInteger(day) ||
      day < 1 ||
      day > 31 ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {
      setErrorMsg('Jour ou mois invalide.');
      return;
    }
    if (
      parsedYear !== undefined &&
      (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2200)
    ) {
      setErrorMsg('Année invalide.');
      return;
    }
    setBusy(true);
    try {
      const saved = await saveCustomEvent({
        id: editingEventId ?? undefined,
        title: evTitle,
        category: evCategory,
        month,
        day,
        year: parsedYear,
        message: evNote,
        visible: editingEventId ? editingEventVisible : true,
      });
      setSavedEvents((prev) =>
        [...prev.filter((item) => item.id !== saved.id), saved].sort(
          (a, b) => a.month - b.month || a.day - b.day,
        ),
      );
      onRemoteChanged();
      onToast(editingEventId ? 'Date modifiée' : 'Date ajoutée à Dates & moments');
      resetEventForm();
    } catch {
      setErrorMsg(
        editingEventId ? 'Impossible de modifier cette date.' : "Impossible d'ajouter cette date.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEvent = async (ev: RemoteCustomEvent, isCore: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      if (isCore && isCoreEventId(ev.id)) {
        const isCurrentlyHidden = appConfig.hiddenCoreIds.includes(ev.id);
        const nextHidden = isCurrentlyHidden
          ? appConfig.hiddenCoreIds.filter((id) => id !== ev.id)
          : [...appConfig.hiddenCoreIds, ev.id];
        const updatedCfg = await saveRemoteAppConfig({ hiddenCoreIds: nextHidden });
        setAppConfig(updatedCfg);
        onRemoteChanged();
        onToast(isCurrentlyHidden ? 'Date affichée' : 'Date masquée');
      } else {
        const updated = await toggleCustomEventVisibility(ev, !ev.visible);
        setSavedEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        if (editingEventId === ev.id) {
          setEditingEventVisible(updated.visible);
        }
        onRemoteChanged();
      }
    } catch {
      setErrorMsg('Action impossible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrResetEvent = async (eventId: string, isCore: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteCustomEvent(eventId);
      setSavedEvents((prev) => prev.filter((item) => item.id !== eventId));
      if (editingEventId === eventId) {
        resetEventForm();
      }
      onRemoteChanged();
      onToast(isCore ? 'Date réinitialisée' : 'Date supprimée');
    } catch {
      setErrorMsg('Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = {
    borderColor: palette.outline,
    color: palette.onBackground,
    backgroundColor: hexToRgba(palette.background, 0.5),
  };

  if (!authReady) {
    return (
      <div className="flex flex-1 items-center justify-center py-12">
        <div
          className="h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"
          style={{
            borderColor: hexToRgba(palette.primary, 0.25),
            borderTopColor: palette.primary,
          }}
        />
      </div>
    );
  }

  if (!user) {
    const inApk = isAndroidApkWebView();
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8 text-center overflow-y-auto">
        <p
          className="font-display text-[24px] font-medium"
          style={{ color: palette.onBackground }}
        >
          Espace privé
        </p>

        <form
          onSubmit={(e) => void handleEmailSignIn(e)}
          className="flex w-full max-w-xs flex-col gap-2.5 text-left"
        >
          <input
            type="email"
            autoComplete="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            placeholder="Adresse e-mail"
            className="w-full rounded-xl border px-3.5 py-2.5 text-[13px] outline-none"
            style={inputStyle}
          />
          <input
            type="password"
            autoComplete="current-password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            placeholder="Mot de passe"
            className="w-full rounded-xl border px-3.5 py-2.5 text-[13px] outline-none"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={signingIn}
            className="mt-1 w-full rounded-full py-2.5 text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {signingIn ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <div className="flex w-full max-w-xs items-center gap-2">
          <div className="h-px flex-1" style={{ backgroundColor: hexToRgba(palette.outline, 0.5) }} />
          <span className="text-[11px]" style={{ color: palette.onSurfaceMuted }}>
            ou
          </span>
          <div className="h-px flex-1" style={{ backgroundColor: hexToRgba(palette.outline, 0.5) }} />
        </div>

        {inApk ? (
          <button
            type="button"
            onClick={() => void handleOpenInBrowser()}
            className="w-full max-w-xs rounded-full border px-5 py-2.5 text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-85"
            style={{ borderColor: palette.outline, color: palette.onBackground }}
          >
            Ouvrir avec Google dans Chrome
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            className="w-full max-w-xs rounded-full border px-5 py-2.5 text-[13px] font-medium cursor-pointer transition-opacity hover:opacity-85"
            style={{ borderColor: palette.outline, color: palette.onBackground }}
          >
            Se connecter avec Google
          </button>
        )}

        {errorMsg && <p className="max-w-xs break-words text-[12px] text-red-600">{errorMsg}</p>}
      </div>
    );
  }

  if (!isAdmin) {
    const copyUid = async () => {
      try {
        await navigator.clipboard.writeText(user.uid);
        onToast('Identifiant copié');
      } catch {
        onToast(user.uid);
      }
    };

    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <p className="text-[14px] font-medium" style={{ color: palette.onBackground }}>
          Ce compte n&apos;a pas encore accès à l&apos;édition en ligne.
        </p>
        <p className="max-w-sm text-[12px]" style={{ color: palette.onSurfaceMuted }}>
          Pour autoriser ce compte dans Firebase, ajoutez cet identifiant dans la collection{' '}
          <span className="font-medium">admins</span> :
        </p>
        <button
          type="button"
          onClick={copyUid}
          className="max-w-full truncate rounded-xl border px-3 py-1.5 font-mono text-[11px] cursor-pointer"
          style={{ borderColor: palette.outline, color: palette.primary }}
          title="Copier l'identifiant"
        >
          {user.uid}
        </button>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-medium cursor-pointer"
          style={{ borderColor: palette.outline, color: palette.onBackground }}
        >
          <LogOut size={15} />
          <span>Se déconnecter</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto pb-8">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12px]" style={{ color: palette.onSurfaceMuted }}>
          {user.email}
        </span>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] cursor-pointer"
          style={{ borderColor: palette.outline, color: palette.onBackground }}
        >
          <LogOut size={13} />
          <span>Déconnexion</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-600/10 px-3.5 py-2 text-[12px] text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 0. Émotion commandée à distance */}
      <section
        className="flex flex-col gap-2.5 rounded-[24px] p-4"
        style={{ backgroundColor: palette.surface }}
      >
        <div className="flex items-center gap-2">
          <Smile size={17} style={{ color: palette.primary }} />
          <h2 className="text-[15px] font-semibold" style={{ color: palette.onBackground }}>
            Émotion de l&apos;application
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((opt) => {
            const selected = appConfig.moodOverride === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={busy}
                onClick={() => void handleSetMoodOverride(opt.value)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: selected ? palette.surfaceVariant : 'transparent',
                  borderColor: selected ? 'transparent' : hexToRgba(palette.outline, 0.7),
                  color: palette.onBackground,
                }}
              >
                {selected && <Check size={13} strokeWidth={2.5} />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. Confirmations de lecture */}
      <section
        className="flex flex-col gap-2.5 rounded-[24px] p-4"
        style={{ backgroundColor: palette.surface }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCheck size={17} style={{ color: palette.primary }} />
            <h2 className="text-[15px] font-semibold" style={{ color: palette.onBackground }}>
              Confirmations de lecture
            </h2>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshData()}
            aria-label="Actualiser"
            title="Actualiser"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer disabled:opacity-50"
            style={{ color: palette.onSurfaceMuted }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {!loading && readReceipts.length === 0 ? (
          <p className="text-[12px]" style={{ color: palette.onSurfaceMuted }}>
            Aucune lecture synchronisée pour l&apos;instant.
          </p>
        ) : (
          <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
            {readReceipts.map((r) => (
              <div
                key={r.dateKey}
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[12px]"
                style={{ backgroundColor: hexToRgba(palette.surfaceVariant, 0.4) }}
              >
                <span className="font-semibold" style={{ color: palette.primary }}>
                  {r.dateKey}
                </span>
                <div className="flex items-center gap-2">
                  <span style={{ color: palette.onBackground }}>Lu le {r.localTimeLabel}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteReceipt(r.dateKey)}
                    title="Supprimer"
                    aria-label="Supprimer cette confirmation"
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer disabled:opacity-50"
                    style={{ color: palette.onSurfaceMuted }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {receiptHasMore && (
              <button
                type="button"
                disabled={loadingMore === 'receipts'}
                onClick={() => void loadMoreReceipts()}
                className="mt-1 self-center rounded-full border px-4 py-1 text-[12px] font-medium cursor-pointer disabled:opacity-50"
                style={{ borderColor: palette.outline, color: palette.primary }}
              >
                {loadingMore === 'receipts' ? 'Chargement…' : 'Charger plus'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* 2. Custom daily message override */}
      <section
        className="flex flex-col gap-3 rounded-[24px] p-4"
        style={{ backgroundColor: palette.surface }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Send size={17} style={{ color: palette.primary }} />
            <h2 className="text-[15px] font-semibold" style={{ color: palette.onBackground }}>
              {editingMsgDateKey ? `Modifier le ${editingMsgDateKey}` : 'Mot du jour'}
            </h2>
          </div>
          {editingMsgDateKey && (
            <button
              type="button"
              onClick={resetMessageForm}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{ borderColor: palette.outline, color: palette.onSurfaceMuted }}
            >
              <X size={12} />
              <span>Annuler</span>
            </button>
          )}
        </div>

        <p className="text-[12px] leading-[17px]" style={{ color: palette.onSurfaceMuted }}>
          Remplace uniquement la pensée de la date choisie sans toucher aux 730 lettres locales.
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="date"
            value={msgDateKey}
            disabled={editingMsgDateKey !== null}
            onChange={(e) => setMsgDateKey(e.target.value)}
            className="rounded-xl border px-3 py-2 text-[13px] outline-none disabled:opacity-60"
            style={inputStyle}
          />
          <input
            type="text"
            value={msgTitle}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setMsgTitle(e.target.value)}
            placeholder="Étiquette (ex. Un mot sincère)"
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          />
        </div>

        <textarea
          rows={5}
          value={msgText}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={(e) => setMsgText(e.target.value)}
          placeholder="Écrivez le message adapté à cette journée…"
          className="w-full resize-y rounded-xl border px-3 py-2.5 text-[14px] leading-[21px] outline-none"
          style={inputStyle}
        />

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePublishMessage(editingMsgDateKey ? msgActiveDraft : true)}
            className="flex-1 rounded-full py-2.5 text-[13px] font-medium cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {editingMsgDateKey ? 'Enregistrer la modification' : 'Publier'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePublishMessage(false)}
            className="rounded-full border px-4 py-2.5 text-[13px] font-medium cursor-pointer disabled:opacity-50"
            style={{ borderColor: palette.outline, color: palette.onBackground }}
          >
            Désactiver
          </button>
        </div>

        {!loading && savedMessages.length > 0 && (
          <div className="mt-1 flex flex-col gap-2">
            {savedMessages.map((m) => (
              <div
                key={m.dateKey}
                className="flex items-start justify-between gap-2 rounded-2xl p-3"
                style={{ backgroundColor: hexToRgba(palette.surfaceVariant, 0.45) }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[12px] font-semibold"
                      style={{ color: palette.primary }}
                    >
                      {m.dateKey}
                    </span>
                    <span className="text-[11px]" style={{ color: palette.onSurfaceMuted }}>
                      {m.active ? 'Actif' : 'Désactivé'}
                    </span>
                  </div>
                  <p
                    className="mt-1 whitespace-pre-line line-clamp-3 text-[13px]"
                    style={{ color: palette.onBackground }}
                  >
                    {m.text}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStartEditMessage(m)}
                    title="Modifier"
                    aria-label="Modifier ce message"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                    style={{ color: palette.primary }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleMessage(m)}
                    title={m.active ? 'Désactiver' : 'Activer'}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                    style={{ color: palette.onBackground }}
                  >
                    {m.active ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteMessage(m.dateKey)}
                    title="Supprimer"
                    aria-label="Supprimer ce message"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                    style={{ color: palette.onSurfaceMuted }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {msgHasMore && (
              <button
                type="button"
                disabled={loadingMore === 'messages'}
                onClick={() => void loadMoreMessages()}
                className="mt-1 self-center rounded-full border px-4 py-1 text-[12px] font-medium cursor-pointer disabled:opacity-50"
                style={{ borderColor: palette.outline, color: palette.primary }}
              >
                {loadingMore === 'messages' ? 'Chargement…' : 'Charger plus'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3. All precious dates (built-in + custom) */}
      <section
        className="flex flex-col gap-3 rounded-[24px] p-4"
        style={{ backgroundColor: palette.surface }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarPlus size={17} style={{ color: palette.primary }} />
            <h2 className="text-[15px] font-semibold" style={{ color: palette.onBackground }}>
              {editingEventId ? 'Modifier la date' : 'Dates précieuses'}
            </h2>
          </div>
          {editingEventId && (
            <button
              type="button"
              onClick={resetEventForm}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{ borderColor: palette.outline, color: palette.onSurfaceMuted }}
            >
              <X size={12} />
              <span>Annuler</span>
            </button>
          )}
        </div>

        <input
          type="text"
          value={evTitle}
          maxLength={MAX_EVENT_TITLE_LENGTH}
          onChange={(e) => setEvTitle(e.target.value)}
          placeholder="Intitulé (ex. Examen, Voyage, Anniversaire…)"
          className="rounded-xl border px-3 py-2 text-[13px] outline-none"
          style={inputStyle}
        />

        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            min={1}
            max={31}
            value={evDay}
            onChange={(e) => setEvDay(e.target.value)}
            placeholder="Jour"
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          />
          <input
            type="number"
            min={1}
            max={12}
            value={evMonth}
            onChange={(e) => setEvMonth(e.target.value)}
            placeholder="Mois"
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          />
          <input
            type="number"
            min={1900}
            max={2200}
            value={evYear}
            onChange={(e) => setEvYear(e.target.value)}
            placeholder="Année"
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            value={evCategory}
            onChange={(e) => setEvCategory(e.target.value as EventCategory)}
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="text-black">
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={evNote}
            maxLength={MAX_EVENT_MESSAGE_LENGTH}
            onChange={(e) => setEvNote(e.target.value)}
            placeholder="Petit mot (optionnel)"
            className="rounded-xl border px-3 py-2 text-[13px] outline-none"
            style={inputStyle}
          />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleAddOrUpdateEvent()}
          className="rounded-full py-2.5 text-[13px] font-medium cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          {editingEventId ? 'Enregistrer la modification' : 'Ajouter la date'}
        </button>

        {!loading && displayEvents.length > 0 && (
          <div className="mt-1 flex flex-col gap-2">
            {displayEvents.map(({ event: ev, isCore, hasOverride }) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-2xl p-3"
                style={{ backgroundColor: hexToRgba(palette.surfaceVariant, 0.45) }}
              >
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold"
                    style={{ color: palette.onBackground }}
                  >
                    {ev.title}
                  </p>
                  <p className="text-[11px]" style={{ color: palette.onSurfaceMuted }}>
                    {String(ev.day).padStart(2, '0')}/{String(ev.month).padStart(2, '0')}
                    {ev.year ? `/${ev.year}` : ''} • {ev.visible ? 'Visible' : 'Masqué'}
                    {isCore ? (hasOverride ? ' • Modifiée' : ' • Intégrée') : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStartEditEvent(ev)}
                    title="Modifier"
                    aria-label="Modifier cette date"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                    style={{ color: palette.primary }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleEvent(ev, isCore)}
                    title={ev.visible ? 'Masquer' : 'Afficher'}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                    style={{ color: palette.onBackground }}
                  >
                    {ev.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                  {(!isCore || hasOverride) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteOrResetEvent(ev.id, isCore)}
                      title={isCore ? 'Réinitialiser' : 'Supprimer'}
                      aria-label={isCore ? 'Réinitialiser cette date' : 'Supprimer cette date'}
                      className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
                      style={{ color: palette.onSurfaceMuted }}
                    >
                      {isCore ? <RotateCcw size={14} /> : <Trash2 size={15} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {evHasMore && (
              <button
                type="button"
                disabled={loadingMore === 'events'}
                onClick={() => void loadMoreEvents()}
                className="mt-1 self-center rounded-full border px-4 py-1 text-[12px] font-medium cursor-pointer disabled:opacity-50"
                style={{ borderColor: palette.outline, color: palette.primary }}
              >
                {loadingMore === 'events' ? 'Chargement…' : 'Charger plus'}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
