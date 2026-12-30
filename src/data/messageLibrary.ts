import { MessageItem, SpecialMessagesBundle } from './models';

export const FALLBACK_SPECIALS: SpecialMessagesBundle = {
  preGiftMessage:
    "Ton cadeau t'attend tout doucement. Chaque matin dès le 30 décembre, une pensée écrite pour toi viendra s'ouvrir ici.",
  postLibraryMessage:
    "Mon amour pour toi continue d'écrire chaque nouveau matin. Merci d'être à mes côtés, chapitre après chapitre.",
  invitations: ['Ouvre-moi ❤️', "Une pensée t'attend.", "Je t'attends..."],
  preGiftCountdownMessages: [],
  dec30Title: 'Joyeux anniversaire, mon amour',
  dec30GiftLaunch: "Joyeux anniversaire mon amour. Chaque jour, une pensée t'attendra ici.",
  dec30Messages: ['Joyeux anniversaire à la femme qui rend ma vie plus belle.'],
  jan17Title: 'Une pensée spéciale aujourd’hui',
  jan17Messages: ["Aujourd'hui c'est son anniversaire."],
  jul22Title: 'Joyeux anniversaire de nous',
  jul22Messages: ['Joyeux anniversaire à nous deux, mon amour.'],
};

interface RawSpecialsJson {
  preGiftMessage: string;
  postLibraryMessage: string;
  invitations: string[];
  preGiftCountdownMessages?: string[];
  dec30: {
    title: string;
    giftLaunchMessage: string;
    messages: string[];
  };
  jan17: {
    title: string;
    messages: string[];
  };
  jul22: {
    title: string;
    messages: string[];
  };
}

let cachedMessages: MessageItem[] | null = null;
let cachedSpecials: SpecialMessagesBundle | null = null;

export async function loadMessages(): Promise<MessageItem[]> {
  if (cachedMessages) return cachedMessages;
  const res = await fetch('/data/messages_fr.json');
  if (!res.ok) throw new Error('Unable to load messages_fr.json');
  const data = (await res.json()) as MessageItem[];
  cachedMessages = data;
  return data;
}

export async function loadSpecials(): Promise<SpecialMessagesBundle> {
  if (cachedSpecials) return cachedSpecials;
  const res = await fetch('/data/special_messages_fr.json');
  if (!res.ok) throw new Error('Unable to load special_messages_fr.json');
  const root = (await res.json()) as RawSpecialsJson;
  const bundle: SpecialMessagesBundle = {
    preGiftMessage: root.preGiftMessage,
    postLibraryMessage: root.postLibraryMessage,
    invitations: root.invitations ?? [],
    preGiftCountdownMessages: root.preGiftCountdownMessages ?? [],
    dec30Title: root.dec30.title,
    dec30GiftLaunch: root.dec30.giftLaunchMessage,
    dec30Messages: root.dec30.messages ?? [],
    jan17Title: root.jan17.title,
    jan17Messages: root.jan17.messages ?? [],
    jul22Title: root.jul22.title,
    jul22Messages: root.jul22.messages ?? [],
  };
  cachedSpecials = bundle;
  return bundle;
}
