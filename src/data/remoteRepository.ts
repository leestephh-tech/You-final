import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { StoryEventDisplay } from './models';

export const ADMIN_EMAIL = 'leestephan73@gmail.com';
export const DATE_KEY_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_TITLE_LENGTH = 80;
export const MAX_EVENT_TITLE_LENGTH = 100;
export const MAX_EVENT_MESSAGE_LENGTH = 300;
export const VALID_EVENT_CATEGORIES = [
  'anniversaire',
  'souvenir',
  'rencontre',
  'rendez_vous',
  'personnel',
] as const;

export type EventCategory = (typeof VALID_EVENT_CATEGORIES)[number];

export const VALID_MOOD_OVERRIDES = [
  'AUTO',
  'SMILE',
  'ANNOYED',
  'ANGRY',
  'SAD_RED_ALERT',
  'SLEEP',
] as const;

export type RemoteMoodOverride = (typeof VALID_MOOD_OVERRIDES)[number];

export const CORE_EVENT_IDS = [
  'core_her_birthday',
  'core_my_birthday',
  'core_couple_anniv',
] as const;

export type CoreEventId = (typeof CORE_EVENT_IDS)[number];

export interface RemoteDailyMessage {
  dateKey: string;
  title?: string;
  text: string;
  active: boolean;
}

export interface RemoteCustomEvent extends StoryEventDisplay {
  visible: boolean;
}

export const CORE_STORY_EVENTS: RemoteCustomEvent[] = [
  {
    id: 'core_her_birthday',
    title: 'Mon anniversaire',
    category: 'anniversaire',
    month: 12,
    day: 30,
    visible: true,
  },
  {
    id: 'core_my_birthday',
    title: 'Son anniversaire',
    category: 'anniversaire',
    month: 1,
    day: 17,
    visible: true,
  },
  {
    id: 'core_couple_anniv',
    title: 'Notre anniversaire',
    category: 'anniversaire',
    month: 7,
    day: 22,
    year: 2025,
    visible: true,
  },
];

export interface RemoteAppConfig {
  moodOverride: RemoteMoodOverride;
  hiddenCoreIds: CoreEventId[];
}

export const DEFAULT_APP_CONFIG: RemoteAppConfig = {
  moodOverride: 'AUTO',
  hiddenCoreIds: [],
};

export interface ReadReceipt {
  dateKey: string;
  readAtIso: string;
  localTimeLabel: string;
}

export interface PaginatedResult<T> {
  items: T[];
  cursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const CACHE_MSG_PREFIX = 'you_remote_msg_v1_';
const CACHE_EVENTS_KEY = 'you_remote_events_v1';
const CACHE_CONFIG_KEY = 'you_remote_config_v1';
const LAST_NOTIFIED_SIG_KEY = 'you_last_notified_remote_sig_v1';
const LAST_SYNC_KEY = 'you_remote_last_sync_v1';
const PENDING_RECEIPTS_KEY = 'you_pending_receipts_v1';
const SYNCED_RECEIPT_DAYS_KEY = 'you_synced_receipt_days_v1';
const MAX_LOCAL_RECEIPTS = 30;
const MESSAGES_PAGE_SIZE = 20;
const EVENTS_PAGE_SIZE = 25;
const RECEIPTS_PAGE_SIZE = 20;

interface LastSyncMeta {
  dateKey: string;
  syncedAtMs: number;
}

export function shouldSyncRemote(todayKey: string, throttleMs: number): boolean {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Partial<LastSyncMeta>;
    if (parsed.dateKey !== todayKey || typeof parsed.syncedAtMs !== 'number') return true;
    return Date.now() - parsed.syncedAtMs >= throttleMs;
  } catch {
    return true;
  }
}

export function markRemoteSynced(todayKey: string): void {
  try {
    const meta: LastSyncMeta = { dateKey: todayKey, syncedAtMs: Date.now() };
    localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function readCachedDailyMessage(dateKey: string): RemoteDailyMessage | null {
  try {
    const raw = localStorage.getItem(`${CACHE_MSG_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RemoteDailyMessage;
    return parsed?.active ? parsed : null;
  } catch {
    return null;
  }
}

function pruneOldCachedMessages(keepDateKey: string): void {
  try {
    const keepKey = `${CACHE_MSG_PREFIX}${keepDateKey}`;
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_MSG_PREFIX) && k !== keepKey) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function writeCachedDailyMessage(dateKey: string, msg: RemoteDailyMessage | null): void {
  try {
    if (msg && msg.active) {
      pruneOldCachedMessages(dateKey);
      localStorage.setItem(`${CACHE_MSG_PREFIX}${dateKey}`, JSON.stringify(msg));
    } else {
      localStorage.removeItem(`${CACHE_MSG_PREFIX}${dateKey}`);
    }
  } catch {
    // Ignore storage errors
  }
}

export function readCachedEvents(): RemoteCustomEvent[] {
  try {
    const raw = localStorage.getItem(CACHE_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RemoteCustomEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedEvents(events: RemoteCustomEvent[]): void {
  try {
    localStorage.setItem(CACHE_EVENTS_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage errors
  }
}

function upsertCachedEvent(event: RemoteCustomEvent): void {
  const current = readCachedEvents();
  const next = current.filter((item) => item.id !== event.id);
  if (event.visible) {
    next.push(event);
  }
  writeCachedEvents(next);
}

function removeCachedEvent(eventId: string): void {
  const current = readCachedEvents();
  const next = current.filter((item) => item.id !== eventId);
  writeCachedEvents(next);
}

function normalizeAppConfig(raw: unknown): RemoteAppConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_APP_CONFIG;
  const obj = raw as Record<string, unknown>;
  const moodOverride = VALID_MOOD_OVERRIDES.includes(obj.moodOverride as RemoteMoodOverride)
    ? (obj.moodOverride as RemoteMoodOverride)
    : 'AUTO';
  const rawHidden = Array.isArray(obj.hiddenCoreIds) ? obj.hiddenCoreIds : [];
  const hiddenCoreIds = Array.from(
    new Set(
      rawHidden.filter((id): id is CoreEventId =>
        typeof id === 'string' && (CORE_EVENT_IDS as readonly string[]).includes(id),
      ),
    ),
  );
  return { moodOverride, hiddenCoreIds };
}

export function readCachedAppConfig(): RemoteAppConfig {
  try {
    const raw = localStorage.getItem(CACHE_CONFIG_KEY);
    if (!raw) return DEFAULT_APP_CONFIG;
    return normalizeAppConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

function writeCachedAppConfig(config: RemoteAppConfig): void {
  try {
    localStorage.setItem(CACHE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function messageSignature(msg: RemoteDailyMessage): string {
  return `${msg.dateKey}|${msg.title ?? ''}|${msg.text}`;
}

export function shouldNotifyForMessage(msg: RemoteDailyMessage): boolean {
  if (!msg.active || !msg.text.trim()) return false;
  try {
    const sig = messageSignature(msg);
    const prev = localStorage.getItem(LAST_NOTIFIED_SIG_KEY);
    return prev !== sig;
  } catch {
    return false;
  }
}

export function markMessageNotified(msg: RemoteDailyMessage): void {
  try {
    localStorage.setItem(LAST_NOTIFIED_SIG_KEY, messageSignature(msg));
  } catch {
    // Ignore storage errors
  }
}

function mapDocToDailyMessage(d: QueryDocumentSnapshot<DocumentData>): RemoteDailyMessage {
  const data = d.data();
  return {
    dateKey: String(data.dateKey ?? d.id),
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined,
    text: String(data.text ?? ''),
    active: Boolean(data.active),
  };
}

function mapDocToCustomEvent(d: QueryDocumentSnapshot<DocumentData>): RemoteCustomEvent {
  const data = d.data();
  return {
    id: d.id,
    title: String(data.title ?? ''),
    category: String(data.category ?? 'personnel'),
    month: Number(data.month ?? 1),
    day: Number(data.day ?? 1),
    year: typeof data.year === 'number' ? data.year : undefined,
    message:
      typeof data.message === 'string' && data.message.trim() ? data.message.trim() : undefined,
    visible: Boolean(data.visible),
  };
}

function mapDocToReadReceipt(d: QueryDocumentSnapshot<DocumentData>): ReadReceipt {
  const data = d.data();
  return {
    dateKey: String(data.dateKey ?? d.id),
    readAtIso: String(data.readAtIso ?? ''),
    localTimeLabel: String(data.localTimeLabel ?? data.dateKey ?? d.id),
  };
}

export async function isCurrentUserAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Lightweight single-document read for today's optional override message.
 * Silently keeps offline/local behavior if unavailable.
 */
export async function fetchActiveDailyMessage(dateKey: string): Promise<RemoteDailyMessage | null> {
  if (!DATE_KEY_PATTERN.test(dateKey)) return null;
  try {
    const snap = await getDoc(doc(db, 'dailyMessages', dateKey));
    if (!snap.exists()) {
      writeCachedDailyMessage(dateKey, null);
      return null;
    }
    const data = snap.data();
    const msg: RemoteDailyMessage = {
      dateKey: String(data.dateKey ?? dateKey),
      title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined,
      text: String(data.text ?? ''),
      active: Boolean(data.active),
    };
    writeCachedDailyMessage(dateKey, msg);
    return msg.active && msg.text.length > 0 ? msg : null;
  } catch {
    return readCachedDailyMessage(dateKey);
  }
}

/**
 * Lightweight real-time listener on the single document for today's optional override message.
 * Costs 1 read when opened and 1 read only when the admin edits/deletes today's document.
 * Clears cache when a message is deactivated (permission-denied on `active: false`).
 */
export function subscribeActiveDailyMessage(
  dateKey: string,
  onUpdate: (msg: RemoteDailyMessage | null) => void,
): () => void {
  if (!DATE_KEY_PATTERN.test(dateKey)) return () => {};
  return onSnapshot(
    doc(db, 'dailyMessages', dateKey),
    (snap) => {
      if (!snap.exists()) {
        writeCachedDailyMessage(dateKey, null);
        onUpdate(null);
        return;
      }
      const data = snap.data();
      const msg: RemoteDailyMessage = {
        dateKey: String(data.dateKey ?? dateKey),
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined,
        text: String(data.text ?? ''),
        active: Boolean(data.active),
      };
      writeCachedDailyMessage(dateKey, msg.active ? msg : null);
      onUpdate(msg.active && msg.text.length > 0 ? msg : null);
    },
    (err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        // Admin deactivated today's override -> immediately revert to local letter
        writeCachedDailyMessage(dateKey, null);
        onUpdate(null);
      }
    },
  );
}

/**
 * Lightweight bounded query for visible custom dates.
 * Uses only the built-in single-field index on `visible` so it never fails with missing-index errors.
 * Falls back cleanly to last cached list when offline.
 */
export async function fetchVisibleCustomEvents(): Promise<RemoteCustomEvent[]> {
  try {
    const q = query(collection(db, 'events'), where('visible', '==', true), limit(50));
    const snap = await getDocs(q);
    const events = snap.docs.map(mapDocToCustomEvent);
    writeCachedEvents(events);
    return events;
  } catch {
    return readCachedEvents();
  }
}

export async function fetchRemoteAppConfig(): Promise<RemoteAppConfig> {
  try {
    const snap = await getDoc(doc(db, 'appState', 'config'));
    if (!snap.exists()) {
      writeCachedAppConfig(DEFAULT_APP_CONFIG);
      return DEFAULT_APP_CONFIG;
    }
    const cfg = normalizeAppConfig(snap.data());
    writeCachedAppConfig(cfg);
    return cfg;
  } catch {
    return readCachedAppConfig();
  }
}

export function subscribeRemoteAppConfig(
  onUpdate: (cfg: RemoteAppConfig) => void,
): () => void {
  return onSnapshot(
    doc(db, 'appState', 'config'),
    (snap) => {
      const cfg = snap.exists() ? normalizeAppConfig(snap.data()) : DEFAULT_APP_CONFIG;
      writeCachedAppConfig(cfg);
      onUpdate(cfg);
    },
    () => {
      // Keep last cached config when offline/unavailable
    },
  );
}

export async function saveRemoteAppConfig(
  next: Partial<RemoteAppConfig>,
): Promise<RemoteAppConfig> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');

  const current = readCachedAppConfig();
  const merged: RemoteAppConfig = normalizeAppConfig({
    moodOverride: next.moodOverride ?? current.moodOverride,
    hiddenCoreIds: next.hiddenCoreIds ?? current.hiddenCoreIds,
  });

  const path = 'appState/config';
  try {
    await setDoc(doc(db, 'appState', 'config'), {
      moodOverride: merged.moodOverride,
      hiddenCoreIds: merged.hiddenCoreIds,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    writeCachedAppConfig(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Admin operations (cursor-paginated, zero unnecessary reads) ---

export async function listDailyMessagesPage(
  pageSize: number = MESSAGES_PAGE_SIZE,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
): Promise<PaginatedResult<RemoteDailyMessage>> {
  const path = 'dailyMessages';
  try {
    const constraints = cursor
      ? [orderBy(documentId(), 'desc'), startAfter(cursor), limit(pageSize + 1)]
      : [orderBy(documentId(), 'desc'), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map(mapDocToDailyMessage),
      cursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDailyMessage(input: RemoteDailyMessage): Promise<RemoteDailyMessage> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');

  const dateKey = input.dateKey.trim();
  const text = input.text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().slice(0, MAX_MESSAGE_LENGTH);
  const title = input.title?.trim().slice(0, MAX_TITLE_LENGTH) ?? '';

  if (!DATE_KEY_PATTERN.test(dateKey)) {
    throw new Error('Format de date invalide (YYYY-MM-DD).');
  }
  if (text.length === 0) {
    throw new Error('Le message ne peut pas être vide.');
  }

  const payload: Record<string, unknown> = {
    dateKey,
    text,
    active: input.active,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
  };
  if (title.length > 0) {
    payload.title = title;
  }

  const saved: RemoteDailyMessage = {
    dateKey,
    title: title || undefined,
    text,
    active: input.active,
  };

  const path = `dailyMessages/${dateKey}`;
  try {
    await setDoc(doc(db, 'dailyMessages', dateKey), payload);
    writeCachedDailyMessage(dateKey, saved.active ? saved : null);
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Targeted partial update for toggling a message's active flag without overwriting content.
 */
export async function toggleDailyMessageActive(
  msg: RemoteDailyMessage,
  nextActive: boolean,
): Promise<RemoteDailyMessage> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');
  if (msg.active === nextActive) return msg;

  const path = `dailyMessages/${msg.dateKey}`;
  try {
    await updateDoc(doc(db, 'dailyMessages', msg.dateKey), {
      active: nextActive,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    const updated: RemoteDailyMessage = { ...msg, active: nextActive };
    writeCachedDailyMessage(updated.dateKey, updated.active ? updated : null);
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDailyMessage(dateKey: string): Promise<void> {
  const path = `dailyMessages/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'dailyMessages', dateKey));
    writeCachedDailyMessage(dateKey, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCustomEventsPage(
  pageSize: number = EVENTS_PAGE_SIZE,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
): Promise<PaginatedResult<RemoteCustomEvent>> {
  const path = 'events';
  try {
    const constraints = cursor
      ? [orderBy(documentId(), 'asc'), startAfter(cursor), limit(pageSize + 1)]
      : [orderBy(documentId(), 'asc'), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map(mapDocToCustomEvent),
      cursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomEvent(input: {
  id?: string;
  title: string;
  category: EventCategory;
  month: number;
  day: number;
  year?: number;
  message?: string;
  visible: boolean;
}): Promise<RemoteCustomEvent> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');

  const title = input.title.trim().slice(0, MAX_EVENT_TITLE_LENGTH);
  if (!title) throw new Error('Le titre est requis.');

  const category = VALID_EVENT_CATEGORIES.includes(input.category)
    ? input.category
    : 'personnel';
  const month = Math.max(1, Math.min(12, Math.trunc(input.month)));
  const day = Math.max(1, Math.min(31, Math.trunc(input.day)));
  const eventId =
    input.id && /^[a-zA-Z0-9_-]{1,128}$/.test(input.id)
      ? input.id
      : `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const payload: Record<string, unknown> = {
    title,
    category,
    month,
    day,
    visible: input.visible,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid,
  };

  let savedYear: number | undefined;
  if (
    typeof input.year === 'number' &&
    Number.isInteger(input.year) &&
    input.year >= 1900 &&
    input.year <= 2200
  ) {
    payload.year = input.year;
    savedYear = input.year;
  }

  const message = input.message?.trim().slice(0, MAX_EVENT_MESSAGE_LENGTH) ?? '';
  if (message.length > 0) {
    payload.message = message;
  }

  const saved: RemoteCustomEvent = {
    id: eventId,
    title,
    category,
    month,
    day,
    year: savedYear,
    message: message || undefined,
    visible: input.visible,
  };

  const path = `events/${eventId}`;
  try {
    await setDoc(doc(db, 'events', eventId), payload);
    upsertCachedEvent(saved);
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Targeted partial update for toggling event visibility without overwriting other fields.
 */
export async function toggleCustomEventVisibility(
  ev: RemoteCustomEvent,
  nextVisible: boolean,
): Promise<RemoteCustomEvent> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');
  if (ev.visible === nextVisible) return ev;

  const path = `events/${ev.id}`;
  try {
    await updateDoc(doc(db, 'events', ev.id), {
      visible: nextVisible,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    const updated: RemoteCustomEvent = { ...ev, visible: nextVisible };
    upsertCachedEvent(updated);
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'events', eventId));
    removeCachedEvent(eventId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Offline-queued, deduplicated, batched read receipts (1 tiny write max per day) ---

function readPendingReceipts(): ReadReceipt[] {
  try {
    const raw = localStorage.getItem(PENDING_RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReadReceipt[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingReceipts(items: ReadReceipt[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(PENDING_RECEIPTS_KEY);
    } else {
      localStorage.setItem(PENDING_RECEIPTS_KEY, JSON.stringify(items.slice(-MAX_LOCAL_RECEIPTS)));
    }
  } catch {
    // Ignore storage errors
  }
}

function readSyncedDays(): string[] {
  try {
    const raw = localStorage.getItem(SYNCED_RECEIPT_DAYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function markDaysSynced(dateKeys: string[]): void {
  if (dateKeys.length === 0) return;
  try {
    const days = readSyncedDays();
    for (const key of dateKeys) {
      if (!days.includes(key)) {
        days.push(key);
      }
    }
    localStorage.setItem(SYNCED_RECEIPT_DAYS_KEY, JSON.stringify(days.slice(-MAX_LOCAL_RECEIPTS)));
  } catch {
    // Ignore storage errors
  }
}

function formatReceiptLocalLabel(nowMillis: number): string {
  const d = new Date(nowMillis);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} à ${hh}:${min}`;
}

/**
 * Records today's first read locally with zero network cost.
 * Queues until internet is available.
 */
export function recordLocalReadReceipt(dateKey: string, nowMillis: number = Date.now()): void {
  if (!DATE_KEY_PATTERN.test(dateKey)) return;
  if (readSyncedDays().includes(dateKey)) return;
  const pending = readPendingReceipts();
  if (pending.some((item) => item.dateKey === dateKey)) return;

  pending.push({
    dateKey,
    readAtIso: new Date(nowMillis).toISOString(),
    localTimeLabel: formatReceiptLocalLabel(nowMillis),
  });
  writePendingReceipts(pending);
}

let flushInFlight = false;

/**
 * Flushes any queued offline read receipts once online.
 * Batches multiple queued days into a single atomic writeBatch; falls back per-doc
 * if one day already existed on the server (write-once rule).
 */
export async function flushPendingReadReceipts(): Promise<void> {
  if (flushInFlight) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const pending = readPendingReceipts();
  if (pending.length === 0) return;

  flushInFlight = true;
  try {
    if (pending.length > 1) {
      try {
        const batch = writeBatch(db);
        for (const item of pending) {
          batch.set(doc(db, 'readReceipts', item.dateKey), {
            dateKey: item.dateKey,
            readAtIso: item.readAtIso,
            localTimeLabel: item.localTimeLabel,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        markDaysSynced(pending.map((item) => item.dateKey));
        writePendingReceipts([]);
        return;
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        // Only fall back to individual writes when a duplicate/permission conflict occurred
        if (code !== 'permission-denied' && code !== 'already-exists') {
          return;
        }
      }
    }

    const remaining: ReadReceipt[] = [];
    const synced: string[] = [];
    for (const item of pending) {
      try {
        await setDoc(doc(db, 'readReceipts', item.dateKey), {
          dateKey: item.dateKey,
          readAtIso: item.readAtIso,
          localTimeLabel: item.localTimeLabel,
          updatedAt: serverTimestamp(),
        });
        synced.push(item.dateKey);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied' || code === 'already-exists') {
          synced.push(item.dateKey);
        } else {
          remaining.push(item);
        }
      }
    }
    markDaysSynced(synced);
    writePendingReceipts(remaining);
  } finally {
    flushInFlight = false;
  }
}

export async function listReadReceiptsPage(
  pageSize: number = RECEIPTS_PAGE_SIZE,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
): Promise<PaginatedResult<ReadReceipt>> {
  const path = 'readReceipts';
  try {
    const constraints = cursor
      ? [orderBy(documentId(), 'desc'), startAfter(cursor), limit(pageSize + 1)]
      : [orderBy(documentId(), 'desc'), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map(mapDocToReadReceipt),
      cursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteReadReceipt(dateKey: string): Promise<void> {
  const path = `readReceipts/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'readReceipts', dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

