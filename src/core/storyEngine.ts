import { compareYmd, TianjinClock, Ymd, ymdToEpochDay } from './clock';

export interface StoryPosition {
  chapter: number;
  page: number;
  isBeforeStart: boolean;
}

export enum SpecialOccasion {
  NONE = 'NONE',
  HER_BIRTHDAY = 'HER_BIRTHDAY', // 30 décembre
  MY_BIRTHDAY = 'MY_BIRTHDAY', // 17 janvier
  COUPLE_ANNIVERSARY = 'COUPLE_ANNIVERSARY', // 22 juillet
}

export const DEFAULT_RELATIONSHIP_START: Ymd = { year: 2025, month: 7, day: 22 };
export const DEFAULT_LIBRARY_START: Ymd = { year: 2026, month: 12, day: 30 };
export const LIBRARY_SIZE = 730;

export function safeDate(year: number, month: number, day: number): Ymd {
  const safeMonth = Math.max(1, Math.min(12, month));
  const maxDay = new Date(Date.UTC(year, safeMonth, 0)).getUTCDate();
  return {
    year,
    month: safeMonth,
    day: Math.max(1, Math.min(maxDay, day)),
  };
}

export const StoryEngine = {
  DEFAULT_RELATIONSHIP_START,
  DEFAULT_LIBRARY_START,
  LIBRARY_SIZE,
  safeDate,

  calculateStoryPosition(
    today: Ymd,
    relationshipStart: Ymd = DEFAULT_RELATIONSHIP_START,
  ): StoryPosition {
    if (compareYmd(today, relationshipStart) < 0) {
      return { chapter: 1, page: 1, isBeforeStart: true };
    }
    const startMonth = relationshipStart.month;
    const startDay = relationshipStart.day;
    let completedYears = today.year - relationshipStart.year;
    const annivThisYear = safeDate(today.year, startMonth, startDay);
    if (compareYmd(today, annivThisYear) < 0) {
      completedYears -= 1;
    }
    const chapter = Math.max(1, completedYears + 1);
    const lastAnniv = safeDate(relationshipStart.year + chapter - 1, startMonth, startDay);
    const page = Math.max(1, TianjinClock.daysBetween(lastAnniv, today) + 1);
    return { chapter, page, isBeforeStart: false };
  },

  detectSpecialOccasion(today: Ymd): SpecialOccasion {
    if (today.month === 12 && today.day === 30) return SpecialOccasion.HER_BIRTHDAY;
    if (today.month === 1 && today.day === 17) return SpecialOccasion.MY_BIRTHDAY;
    if (today.month === 7 && today.day === 22) return SpecialOccasion.COUPLE_ANNIVERSARY;
    return SpecialOccasion.NONE;
  },

  libraryMessageNumber(today: Ymd, libraryStart: Ymd = DEFAULT_LIBRARY_START): number {
    const diff = TianjinClock.daysBetween(libraryStart, today);
    if (diff < 0) return 0;
    return diff + 1;
  },

  dateForLibraryIndex(index1Based: number, libraryStart: Ymd = DEFAULT_LIBRARY_START): Ymd {
    const d = new Date(
      Date.UTC(libraryStart.year, libraryStart.month - 1, libraryStart.day),
    );
    d.setUTCDate(d.getUTCDate() + Math.max(0, index1Based - 1));
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
    };
  },

  daysUntilNextOccurrence(today: Ymd, month: number, day: number): number {
    const thisYear = safeDate(today.year, month, day);
    const target = compareYmd(thisYear, today) >= 0 ? thisYear : safeDate(today.year + 1, month, day);
    return Math.max(0, TianjinClock.daysBetween(today, target));
  },

  selectInvitationPhrase(invitations: string[], today: Ymd, slotIndex4h: number): string {
    if (invitations.length === 0) return 'Ouvre-moi ❤️';
    const seed = ymdToEpochDay(today) * 6 + slotIndex4h;
    const index = ((seed % invitations.length) + invitations.length) % invitations.length;
    return invitations[index];
  },
};
