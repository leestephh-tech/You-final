import { Ymd } from '../core/clock';
import { HeartMood } from '../core/heartMood';
import { StoryPosition } from '../core/storyEngine';
import {
  AppPreferences,
  MessageItem,
  ResolvedDailyContent,
  SpecialMessagesBundle,
  StoryEventDisplay,
} from '../data/models';

export interface YouUiState {
  isReady: boolean;
  todayYmd: Ymd;
  todayKey: string;
  localTimeHm: string;
  dayOfWeekIso: number;
  dayNameFr: string;
  storyPosition: StoryPosition;
  dailyContent: ResolvedDailyContent | null;
  currentInvitation: string;
  currentMood: HeartMood;
  allMessages: MessageItem[];
  specials: SpecialMessagesBundle | null;
  prefs: AppPreferences;
  allEvents: StoryEventDisplay[];
}
