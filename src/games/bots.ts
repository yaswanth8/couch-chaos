import type { Bot } from './bot.ts';
import { straightFaceBot } from './straight-face/bot.ts';
import { lowInkBot } from './low-ink/bot.ts';
import { quickHandsBot } from './quick-hands/bot.ts';
import { rajuRaniBot } from './raju-rani/bot.ts';

export const bots: Record<string, Bot> = {
  'straight-face': straightFaceBot,
  'low-ink': lowInkBot,
  'quick-hands': quickHandsBot,
  'raju-rani': rajuRaniBot,
};
