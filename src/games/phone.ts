import type { PhoneScreen } from '../client/ui.tsx';
import { StraightFacePhone } from './straight-face/phone.tsx';
import { LowInkPhone } from './low-ink/phone.tsx';
import { QuickHandsPhone } from './quick-hands/phone.tsx';
import { FenceSittersPhone } from './fence-sitters/phone.tsx';
import { BlindBiddersPhone } from './blind-bidders/phone.tsx';
import { NightShiftPhone } from './night-shift/phone.tsx';
import { SameSecondPhone } from './same-second/phone.tsx';
import { KabaddiPhone } from './kabaddi/phone.tsx';
import { RajuRaniPhone } from './raju-rani/phone.tsx';
import { BackseatDriverPhone } from './backseat-driver/phone.tsx';
import { PodupuKathaluPhone } from './podupu-kathalu/phone.tsx';
import { CinemaCharadesPhone } from './cinema-charades/phone.tsx';

export const phoneScreens: Record<string, PhoneScreen> = {
  'straight-face': StraightFacePhone,
  'low-ink': LowInkPhone,
  'quick-hands': QuickHandsPhone,
  'fence-sitters': FenceSittersPhone,
  'blind-bidders': BlindBiddersPhone,
  'night-shift': NightShiftPhone,
  'same-second': SameSecondPhone,
  kabaddi: KabaddiPhone,
  'raju-rani': RajuRaniPhone,
  'backseat-driver': BackseatDriverPhone,
  'podupu-kathalu': PodupuKathaluPhone,
  'cinema-charades': CinemaCharadesPhone,
};
