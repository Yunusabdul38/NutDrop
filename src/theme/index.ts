import type { GiftTheme } from '../types/gift';

export const colors = {
  cream: '#FBF5EC',
  creamDeep: '#F3E8D6',
  card: '#FFFDF9',
  ink: '#1F3A2E', // forest green, primary text
  inkSoft: '#4F6A5D',
  inkMuted: '#86978E',
  gold: '#E8A13A',
  goldDeep: '#C9821F',
  coral: '#E86F51',
  line: '#E7DCC9',
  success: '#2F8F5B',
  successBg: '#E3F3E9',
  warning: '#B7791F',
  warningBg: '#FCF1DC',
  danger: '#C0392B',
  dangerBg: '#FBE6E3',
  white: '#FFFFFF',
} as const;

export const radius = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const font = {
  display: { fontSize: 40, fontWeight: '800' as const, letterSpacing: -1 },
  title: { fontSize: 28, fontWeight: '800' as const, letterSpacing: -0.5 },
  heading: { fontSize: 20, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 23 },
  label: { fontSize: 14, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
} as const;

export const shadow = {
  card: {
    shadowColor: '#5B4325',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
} as const;

export interface GiftThemeStyle {
  label: string;
  emoji: string;
  tagline: string;
  background: string;
  accent: string;
  ribbon: string;
  ink: string;
  confetti: string[];
}

export const giftThemes: Record<GiftTheme, GiftThemeStyle> = {
  birthday: {
    label: 'Birthday',
    emoji: '🎂',
    tagline: 'Make their day',
    background: '#FDE3DC',
    accent: '#E86F51',
    ribbon: '#F4B942',
    ink: '#5A2316',
    confetti: ['#E86F51', '#F4B942', '#7FC8A9', '#FFFFFF'],
  },
  thank_you: {
    label: 'Thank You',
    emoji: '💐',
    tagline: 'Say it with sats',
    background: '#E1EFE5',
    accent: '#2F8F5B',
    ribbon: '#E8A13A',
    ink: '#163828',
    confetti: ['#2F8F5B', '#E8A13A', '#F7D6E0', '#FFFFFF'],
  },
  celebration: {
    label: 'Celebration',
    emoji: '🎉',
    tagline: 'Pop the confetti',
    background: '#EDE4FB',
    accent: '#7650D8',
    ribbon: '#F4B942',
    ink: '#2D1A5C',
    confetti: ['#7650D8', '#F4B942', '#E86F51', '#FFFFFF'],
  },
  surprise: {
    label: 'Surprise',
    emoji: '🎁',
    tagline: 'Just because',
    background: '#DDF0F2',
    accent: '#14808C',
    ribbon: '#E86F51',
    ink: '#0D3B40',
    confetti: ['#14808C', '#E86F51', '#F4B942', '#FFFFFF'],
  },
};
