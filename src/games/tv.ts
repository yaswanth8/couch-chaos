import type { TvScreen } from '../client/ui.tsx';
import { StraightFaceTv } from './straight-face/tv.tsx';
import { LowInkTv } from './low-ink/tv.tsx';
import { QuickHandsTv } from './quick-hands/tv.tsx';
import { FenceSittersTv } from './fence-sitters/tv.tsx';
import { BlindBiddersTv } from './blind-bidders/tv.tsx';
import { NightShiftTv } from './night-shift/tv.tsx';
import { SameSecondTv } from './same-second/tv.tsx';
import { KabaddiTv } from './kabaddi/tv.tsx';
import { RajuRaniTv } from './raju-rani/tv.tsx';
import { BackseatDriverTv } from './backseat-driver/tv.tsx';
import { PodupuKathaluTv } from './podupu-kathalu/tv.tsx';
import { CinemaCharadesTv } from './cinema-charades/tv.tsx';

export const tvScreens: Record<string, TvScreen> = {
  'straight-face': StraightFaceTv,
  'low-ink': LowInkTv,
  'quick-hands': QuickHandsTv,
  'fence-sitters': FenceSittersTv,
  'blind-bidders': BlindBiddersTv,
  'night-shift': NightShiftTv,
  'same-second': SameSecondTv,
  kabaddi: KabaddiTv,
  'raju-rani': RajuRaniTv,
  'backseat-driver': BackseatDriverTv,
  'podupu-kathalu': PodupuKathaluTv,
  'cinema-charades': CinemaCharadesTv,
};
