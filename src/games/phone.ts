import type { PhoneScreen } from '../client/ui.tsx';
import { StraightFacePhone } from './straight-face/phone.tsx';
import { LowInkPhone } from './low-ink/phone.tsx';
import { QuickHandsPhone } from './quick-hands/phone.tsx';
import { NightShiftPhone } from './night-shift/phone.tsx';

export const phoneScreens: Record<string, PhoneScreen> = {
  'straight-face': StraightFacePhone,
  'low-ink': LowInkPhone,
  'quick-hands': QuickHandsPhone,
  'night-shift': NightShiftPhone,
};
