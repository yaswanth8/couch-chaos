import type { TvScreen } from '../client/ui.tsx';
import { StraightFaceTv } from './straight-face/tv.tsx';
import { LowInkTv } from './low-ink/tv.tsx';
import { QuickHandsTv } from './quick-hands/tv.tsx';
import { CinemaCharadesTv } from './cinema-charades/tv.tsx';

export const tvScreens: Record<string, TvScreen> = {
  'straight-face': StraightFaceTv,
  'low-ink': LowInkTv,
  'quick-hands': QuickHandsTv,
  'cinema-charades': CinemaCharadesTv,
};
