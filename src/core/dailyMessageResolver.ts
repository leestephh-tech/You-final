import { equalsYmd, TianjinClock, Ymd, ymdToDateKey } from './clock';
import { SpecialOccasion, StoryEngine } from './storyEngine';
import { MessageItem, ResolvedDailyContent, SpecialMessagesBundle } from '../data/models';

function floorMod(value: number, mod: number): number {
  const safeMod = Math.max(1, mod);
  return ((value % safeMod) + safeMod) % safeMod;
}

export function categoryLabel(category: string): string {
  switch (category) {
    case 'amour':
      return "Mot d'amour";
    case 'romantique':
      return 'Instant romantique';
    case 'pensees':
      return 'Pensée douce';
    case 'motivation':
      return "Pour t'encourager";
    case 'etudes':
      return 'Courage pour tes études';
    case 'tendresse':
      return 'Tendresse';
    case 'gratitude':
      return 'Merci à toi';
    case 'fidelite':
      return 'Ma promesse';
    case 'distance':
      return 'Près de toi';
    case 'rassurant':
      return 'Tout ira bien';
    case 'attentions':
      return 'Petite attention';
    default:
      return 'Pensée du jour';
  }
}

export const DailyMessageResolver = {
  categoryLabel,

  resolve(
    today: Ymd,
    library: MessageItem[],
    specials: SpecialMessagesBundle,
    libraryStart: Ymd = StoryEngine.DEFAULT_LIBRARY_START,
  ): ResolvedDailyContent {
    const todayKey = ymdToDateKey(today);
    const occasion = StoryEngine.detectSpecialOccasion(today);

    // 1. Special dates take center stage
    if (occasion === SpecialOccasion.HER_BIRTHDAY) {
      const text = equalsYmd(today, { year: 2026, month: 12, day: 30 })
        ? specials.dec30GiftLaunch
        : specials.dec30Messages[floorMod(today.year, specials.dec30Messages.length)] ??
          specials.dec30GiftLaunch;
      return {
        dateKey: todayKey,
        text,
        badgeLabel: specials.dec30Title,
        occasion,
        celebrationTitle: specials.dec30Title,
      };
    }

    if (occasion === SpecialOccasion.MY_BIRTHDAY) {
      const text =
        specials.jan17Messages[floorMod(today.year, specials.jan17Messages.length)] ??
        specials.postLibraryMessage;
      return {
        dateKey: todayKey,
        text,
        badgeLabel: specials.jan17Title,
        occasion,
        celebrationTitle: specials.jan17Title,
      };
    }

    if (occasion === SpecialOccasion.COUPLE_ANNIVERSARY) {
      const text =
        specials.jul22Messages[floorMod(today.year, specials.jul22Messages.length)] ??
        specials.postLibraryMessage;
      return {
        dateKey: todayKey,
        text,
        badgeLabel: specials.jul22Title,
        occasion,
        celebrationTitle: specials.jul22Title,
      };
    }

    // 2. Before gift launch date (active daily content for the 10 days preceding Dec 30, 2026)
    const num = StoryEngine.libraryMessageNumber(today, libraryStart);
    if (num <= 0) {
      const daysBefore = TianjinClock.daysBetween(today, libraryStart);
      const countdown = specials.preGiftCountdownMessages;
      if (daysBefore >= 1 && daysBefore <= countdown.length) {
        const index = countdown.length - daysBefore;
        const label = daysBefore === 1 ? 'Veille de ton anniversaire' : 'Avant ton anniversaire';
        return {
          dateKey: todayKey,
          text: countdown[index],
          badgeLabel: label,
          occasion: SpecialOccasion.NONE,
        };
      }
      return {
        dateKey: todayKey,
        text: specials.preGiftMessage,
        badgeLabel: 'Pour toi, bientôt',
        occasion: SpecialOccasion.NONE,
      };
    }

    // 3. Library daily message (never expose total count or index in main UI)
    if (num <= library.length) {
      const item = library[num - 1];
      return {
        dateKey: todayKey,
        text: item.text,
        badgeLabel: categoryLabel(item.category),
        occasion: SpecialOccasion.NONE,
      };
    }

    // 4. After the end of the embedded library
    return {
      dateKey: todayKey,
      text: specials.postLibraryMessage,
      badgeLabel: 'À suivre, avec toi',
      occasion: SpecialOccasion.NONE,
    };
  },
};
