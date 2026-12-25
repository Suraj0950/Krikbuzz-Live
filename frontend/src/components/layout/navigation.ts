import { History, House, Radio, Sparkles, UserRound } from 'lucide-react';
import { matchPath } from '@/constants/config';

export const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: House },
  { to: matchPath(), label: 'Match centre', icon: Radio },
  { to: '/results', label: 'Results', icon: History },
  { to: '/krik-ai', label: 'Krik AI', icon: Sparkles },
] as const;

export const PROFILE_ITEM = { to: '/profile', label: 'Profile', icon: UserRound } as const;
