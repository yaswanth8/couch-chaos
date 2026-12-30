import type { Bot } from './bot.ts';
import { straightFaceBot } from './straight-face/bot.ts';
import { lowInkBot } from './low-ink/bot.ts';
import { quickHandsBot } from './quick-hands/bot.ts';
import { fenceSittersBot } from './fence-sitters/bot.ts';
import { blindBiddersBot } from './blind-bidders/bot.ts';
import { nightShiftBot } from './night-shift/bot.ts';
import { sameSecondBot } from './same-second/bot.ts';
import { kabaddiBot } from './kabaddi/bot.ts';
import { rajuRaniBot } from './raju-rani/bot.ts';
import { backseatDriverBot } from './backseat-driver/bot.ts';
import { podupuKathaluBot } from './podupu-kathalu/bot.ts';
import { cinemaCharadesBot } from './cinema-charades/bot.ts';

export const bots: Record<string, Bot> = {
  'straight-face': straightFaceBot,
  'low-ink': lowInkBot,
  'quick-hands': quickHandsBot,
  'fence-sitters': fenceSittersBot,
  'blind-bidders': blindBiddersBot,
  'night-shift': nightShiftBot,
  'same-second': sameSecondBot,
  kabaddi: kabaddiBot,
  'raju-rani': rajuRaniBot,
  'backseat-driver': backseatDriverBot,
  'podupu-kathalu': podupuKathaluBot,
  'cinema-charades': cinemaCharadesBot,
};
