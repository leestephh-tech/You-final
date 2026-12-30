const MILLIS_PER_DAY = 86_400_000;

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export interface Ymd {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function compareYmd(a: Ymd, b: Ymd): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function equalsYmd(a: Ymd, b: Ymd): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function ymdToDateKey(ymd: Ymd): string {
  const y = String(ymd.year).padStart(4, '0');
  const m = String(ymd.month).padStart(2, '0');
  const d = String(ymd.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ymdToFrenchLong(ymd: Ymd): string {
  const monthName = FRENCH_MONTHS[ymd.month - 1] ?? '';
  return `${ymd.day} ${monthName} ${ymd.year}`;
}

export function ymdToFrenchDayMonth(ymd: Ymd): string {
  const monthName = FRENCH_MONTHS[ymd.month - 1] ?? '';
  return `${ymd.day} ${monthName}`;
}

export function ymdToEpochDay(ymd: Ymd): number {
  return Math.floor(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 0, 0, 0) / MILLIS_PER_DAY);
}

/**
 * Horloge automatiquement synchronisée sur l'heure locale de l'appareil.
 */
export const TianjinClock = {
  today(nowMillis: number = Date.now()): Ymd {
    const d = new Date(nowMillis);
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    };
  },

  todayKey(nowMillis: number = Date.now()): string {
    return ymdToDateKey(this.today(nowMillis));
  },

  yesterdayKey(nowMillis: number = Date.now()): string {
    const d = new Date(nowMillis);
    d.setDate(d.getDate() - 1);
    return ymdToDateKey({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    });
  },

  /**
   * 1 = Lundi, ..., 7 = Dimanche.
   */
  dayOfWeekIso(nowMillis: number = Date.now()): number {
    const day = new Date(nowMillis).getDay(); // 0 = Sunday
    return day === 0 ? 7 : day;
  },

  dayOfWeekFrench(dayIso: number): string {
    switch (dayIso) {
      case 1:
        return 'Lundi';
      case 2:
        return 'Mardi';
      case 3:
        return 'Mercredi';
      case 4:
        return 'Jeudi';
      case 5:
        return 'Vendredi';
      case 6:
        return 'Samedi';
      case 7:
        return 'Dimanche';
      default:
        return 'Lundi';
    }
  },

  hourOfDay(nowMillis: number = Date.now()): number {
    return new Date(nowMillis).getHours();
  },

  slotIndex4h(nowMillis: number = Date.now()): number {
    return Math.floor(this.hourOfDay(nowMillis) / 4);
  },

  formatTimeHm(nowMillis: number = Date.now()): string {
    const d = new Date(nowMillis);
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  },

  daysBetween(start: Ymd, end: Ymd): number {
    return ymdToEpochDay(end) - ymdToEpochDay(start);
  },
};
