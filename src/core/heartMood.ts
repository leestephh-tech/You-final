export enum HeartMood {
  SMILE = 'SMILE',
  ANNOYED = 'ANNOYED',
  ANGRY = 'ANGRY',
  SAD_RED_ALERT = 'SAD_RED_ALERT',
  OPENED = 'OPENED',
  SLEEP = 'SLEEP',
}

export interface HeartMoodMeta {
  title: string;
  scheduleLabel: string;
  description: string;
  usesRedAlertPulse: boolean;
}

export const SLEEP_MESSAGE = "C'est l'heure du sommeil mon amour";

export const HEART_MOOD_META: Record<HeartMood, HeartMoodMeta> = {
  [HeartMood.SMILE]: {
    title: 'Cœur qui sourit',
    scheduleLabel: '05h00 – 09h59 (avant ouverture)',
    description: "Le matin, le cœur rouge sourit doucement en attendant qu'elle ouvre.",
    usesRedAlertPulse: false,
  },
  [HeartMood.ANNOYED]: {
    title: 'Cœur impatient',
    scheduleLabel: '10h00 – 13h59 (avant ouverture)',
    description: "Après 4 heures sans ouverture, le sourire s'efface et devient boudeur.",
    usesRedAlertPulse: false,
  },
  [HeartMood.ANGRY]: {
    title: 'Cœur en colère',
    scheduleLabel: '14h00 – 17h59 (avant ouverture)',
    description: "L'après-midi, le cœur fronce les sourcils pour attirer son attention.",
    usesRedAlertPulse: false,
  },
  [HeartMood.SAD_RED_ALERT]: {
    title: 'Cœur triste • Alerte rouge',
    scheduleLabel: 'À partir de 18h00 (avant ouverture)',
    description:
      'Le cœur devient triste et le widget comme le logo pulsent avec un filtre rouge toutes les 2 secondes.',
    usesRedAlertPulse: true,
  },
  [HeartMood.OPENED]: {
    title: "Ouvert aujourd'hui",
    scheduleLabel: '05h00 – 22h59 (après ouverture)',
    description: "La pensée du jour s'affiche avec un cœur heureux et paisible.",
    usesRedAlertPulse: false,
  },
  [HeartMood.SLEEP]: {
    title: 'Heure du sommeil',
    scheduleLabel: '23h00 – 04h59 (après ouverture)',
    description: "Le widget affiche : « C'est l'heure du sommeil mon amour ».",
    usesRedAlertPulse: false,
  },
};

export const ALL_PREVIEW_MOODS: HeartMood[] = [
  HeartMood.SMILE,
  HeartMood.ANNOYED,
  HeartMood.ANGRY,
  HeartMood.SAD_RED_ALERT,
  HeartMood.SLEEP,
];

export function resolveHeartMood(
  hourOfDay: number,
  openedToday: boolean,
  openedYesterday: boolean,
): HeartMood {
  const h = Math.max(0, Math.min(23, Math.trunc(hourOfDay)));
  const isSleepWindow = h >= 23 || h < 5;
  if (openedToday && isSleepWindow) return HeartMood.SLEEP;
  if (openedYesterday && h < 5) return HeartMood.SLEEP;
  if (openedToday) return HeartMood.OPENED;
  if (h >= 5 && h <= 9) return HeartMood.SMILE;
  if (h >= 10 && h <= 13) return HeartMood.ANNOYED;
  if (h >= 14 && h <= 17) return HeartMood.ANGRY;
  return HeartMood.SAD_RED_ALERT;
}

export function resolveMoodInvitation(mood: HeartMood, fallbackInvitation: string): string {
  switch (mood) {
    case HeartMood.SMILE:
      return fallbackInvitation;
    case HeartMood.ANNOYED:
      return "Tu ne m'as pas encore ouvert…";
    case HeartMood.ANGRY:
      return "Je t'attends toujours !";
    case HeartMood.SAD_RED_ALERT:
      return "Tu m'as oublié aujourd'hui…";
    case HeartMood.SLEEP:
      return SLEEP_MESSAGE;
    case HeartMood.OPENED:
      return fallbackInvitation;
  }
}
