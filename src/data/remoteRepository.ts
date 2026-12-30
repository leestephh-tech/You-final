import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { StoryEventDisplay } from './models';

export const ADMIN_EMAIL = 'leestephan73@gmail.com';
export const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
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

export interface RemoteDailyMessage {
  dateKey: string;
  title?: string;
  text: string;
  active: boolean;
}

export interface RemoteCustomEvent extends StoryEventDisplay {
  visible: boolean;
}

export interface ReadReceipt {
  dateKey: string;
  readAtIso: string;
  localTimeLabel: string;
}

const CACHE_MSG_PREFIX = 'you_remote_msg_v1_';
const CACHE_EVENTS_KEY = 'you_remote_events_v1';
const PENDING_RECEIPTS_KEY = 'you_pending_receipts_v1';
const SYNCED_RECEIPT_DAYS_KEY = 'you_synced_receipt_days_v1';
const MAX_LOCAL_RECEIPTS = 30;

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

function writeCachedDailyMessage(dateKey: string, msg: RemoteDailyMessage | null): void {
  try {
    if (msg && msg.active) {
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
  const path = `dailyMessages/${dateKey}`;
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
    // Graceful offline fallback: keep cached value or fall back to local letter
    return readCachedDailyMessage(dateKey);
  }
}

/**
 * Lightweight bounded query for visible custom dates.
 * Falls back cleanly to last cached list when offline.
 */
export async function fetchVisibleCustomEvents(): Promise<RemoteCustomEvent[]> {
  try {
    const q = query(
      collection(db, 'events'),
      where('visible', '==', true),
      limit(50),
    );
    const snap = await getDocs(q);
    const events: RemoteCustomEvent[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        category: String(data.category ?? 'personnel'),
        month: Number(data.month ?? 1),
        day: Number(data.day ?? 1),
        year: typeof data.year === 'number' ? data.year : undefined,
        message: typeof data.message === 'string' && data.message.trim() ? data.message.trim() : undefined,
        visible: Boolean(data.visible),
      };
    });
    writeCachedEvents(events);
    return events;
  } catch {
    return readCachedEvents();
  }
}

// --- Admin operations ---

export async function listAllDailyMessages(): Promise<RemoteDailyMessage[]> {
  const path = 'dailyMessages';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          dateKey: String(data.dateKey ?? d.id),
          title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined,
          text: String(data.text ?? ''),
          active: Boolean(data.active),
        };
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDailyMessage(input: RemoteDailyMessage): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Non connecté.');

  const dateKey = input.dateKey.trim();
  const text = input.text.trim().slice(0, MAX_MESSAGE_LENGTH);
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

  const path = `dailyMessages/${dateKey}`;
  try {
    await setDoc(doc(db, 'dailyMessages', dateKey), payload);
    writeCachedDailyMessage(dateKey, input.active ? { dateKey, text, title: title || undefined, active: true } : null);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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

export async function listAllCustomEvents(): Promise<RemoteCustomEvent[]> {
  const path = 'events';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? ''),
          category: String(data.category ?? 'personnel'),
          month: Number(data.month ?? 1),
          day: Number(data.day ?? 1),
          year: typeof data.year === 'number' ? data.year : undefined,
          message:
            typeof data.message === 'string' && data.message.trim()
              ? data.message.trim()
              : undefined,
          visible: Boolean(data.visible),
        };
      })
      .sort((a, b) => a.month - b.month || a.day - b.day);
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
}): Promise<void> {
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

  if (typeof input.year === 'number' && Number.isInteger(input.year) && input.year >= 1900 && input.year <= 2200) {
    payload.year = input.year;
  }
  const message = input.message?.trim().slice(0, MAX_EVENT_MESSAGE_LENGTH) ?? '';
  if (message.length > 0) {
    payload.message = message;
  }

  const path = `events/${eventId}`;
  try {
    await setDoc(doc(db, 'events', eventId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Offline-queued, deduplicated read receipts (1 tiny write max per day) ---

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

function markDaySynced(dateKey: string): void {
  try {
    const days = readSyncedDays();
    if (!days.includes(dateKey)) {
      days.push(dateKey);
      localStorage.setItem(SYNCED_RECEIPT_DAYS_KEY, JSON.stringify(days.slice(-MAX_LOCAL_RECEIPTS)));
    }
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
    readAtIso: new Date(nowMillis).toISOString().slice(0, 32),
    localTimeLabel: formatReceiptLocalLabel(nowMillis).slice(0, 40),
  });
  writePendingReceipts(pending);
}

let flushInFlight = false;

/**
 * Flushes any queued offline read receipts once online.
 * Strictly deduplicated (1 write per day max) and silent when offline.
 */
export async function flushPendingReadReceipts(): Promise<void> {
  if (flushInFlight) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const pending = readPendingReceipts();
  if (pending.length === 0) return;

  flushInFlight = true;
  try {
    const remaining: ReadReceipt[] = [];
    for (const item of pending) {
      try {
        await setDoc(doc(db, 'readReceipts', item.dateKey), {
          dateKey: item.dateKey,
          readAtIso: item.readAtIso,
          localTimeLabel: item.localTimeLabel,
          updatedAt: serverTimestamp(),
        });
        markDaySynced(item.dateKey);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        // If already created on server (write-once rule blocks overwrite), mark synced to stop retrying
        if (code === 'permission-denied' || code === 'already-exists') {
          markDaySynced(item.dateKey);
        } else {
          remaining.push(item);
        }
      }
    }
    writePendingReceipts(remaining);
  } finally {
    flushInFlight = false;
  }
}

export async function listReadReceipts(): Promise<ReadReceipt[]> {
  const path = 'readReceipts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          dateKey: String(data.dateKey ?? d.id),
          readAtIso: String(data.readAtIso ?? ''),
          localTimeLabel: String(data.localTimeLabel ?? data.dateKey ?? d.id),
        };
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Offline-queued, deduplicated read receipts (1 tiny write max per day) ---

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

function markDaySynced(dateKey: string): void {
  try {
    const days = readSyncedDays();
    if (!days.includes(dateKey)) {
      days.push(dateKey);
      localStorage.setItem(SYNCED_RECEIPT_DAYS_KEY, JSON.stringify(days.slice(-MAX_LOCAL_RECEIPTS)));
    }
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
    readAtIso: new Date(nowMillis).toISOString().slice(0, 32),
    localTimeLabel: formatReceiptLocalLabel(nowMillis).slice(0, 40),
  });
  writePendingReceipts(pending);
}

let flushInFlight = false;

/**
 * Flushes any queued offline read receipts once online.
 * Strictly deduplicated (1 write per day max) and silent when offline.
 */
export async function flushPendingReadReceipts(): Promise<void> {
  if (flushInFlight) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const pending = readPendingReceipts();
  if (pending.length === 0) return;

  flushInFlight = true;
  try {
    const remaining: ReadReceipt[] = [];
    for (const item of pending) {
      try {
        await setDoc(doc(db, 'readReceipts', item.dateKey), {
          dateKey: item.dateKey,
          readAtIso: item.readAtIso,
          localTimeLabel: item.localTimeLabel,
          updatedAt: serverTimestamp(),
        });
        markDaySynced(item.dateKey);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        // If already created on server (write-once rule blocks overwrite), mark synced to stop retrying
        if (code === 'permission-denied' || code === 'already-exists') {
          markDaySynced(item.dateKey);
        } else {
          remaining.push(item);
        }
      }
    }
    writePendingReceipts(remaining);
  } finally {
    flushInFlight = false;
  }
}

export async function listReadReceipts(): Promise<ReadReceipt[]> {
  const path = 'readReceipts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          dateKey: String(data.dateKey ?? d.id),
          readAtIso: String(data.readAtIso ?? ''),
          localTimeLabel: String(data.localTimeLabel ?? data.dateKey ?? d.id),
        };
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
