import type { TextStyle } from 'react-native';
import type { GiftTheme } from '../types/gift';

/**
 * NutDrop design tokens: "editorial gift".
 * Warm paper, near-black ink, a serif for money and headlines, one rich
 * colour per gift design. No emoji anywhere in the UI.
 */
export const colors = {
  paper: '#F5F1EA', // app background
  surface: '#FFFDF9', // cards, inputs
  sunk: '#ECE6DB', // pressed / secondary fills
  ink: '#16130F', // primary text, primary buttons
  ink2: '#4A443C', // secondary text
  muted: '#8C847A', // tertiary text, placeholders
  line: '#E2DACB', // hairlines
  lineStrong: '#CBBFAC',
  positive: '#2F7A4D',
  positiveBg: '#E3EFE6',
  warn: '#9A6210',
  warnBg: '#F5EAD3',
  danger: '#B42318',
  dangerBg: '#F8E3E0',
  white: '#FFFFFF',
} as const;

export const fonts = {
  serif: 'DMSerifDisplay_400Regular',
  serifItalic: 'DMSerifDisplay_400Regular_Italic',
  sans: 'Outfit_500Medium',
  sansRegular: 'Outfit_400Regular',
  sansSemibold: 'Outfit_600SemiBold',
  sansBold: 'Outfit_700Bold',
} as const;

export const radius = { xs: 8, sm: 12, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** Type scale. Never set fontWeight with custom fonts: pick the family instead. */
export const type = {
  display: { fontFamily: fonts.serif, fontSize: 42, lineHeight: 46, letterSpacing: -0.6, color: colors.ink },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 35, letterSpacing: -0.3, color: colors.ink },
  heading: { fontFamily: fonts.sansSemibold, fontSize: 17, lineHeight: 22, color: colors.ink },
  body: { fontFamily: fonts.sansRegular, fontSize: 16, lineHeight: 23, color: colors.ink2 },
  bodyStrong: { fontFamily: fonts.sansSemibold, fontSize: 16, lineHeight: 23, color: colors.ink },
  label: { fontFamily: fonts.sansSemibold, fontSize: 14, lineHeight: 18, color: colors.ink },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.muted },
  overline: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.muted,
  },
} satisfies Record<string, TextStyle>;

export const shadow = {
  card: {
    shadowColor: '#2A1E0E',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  soft: {
    shadowColor: '#2A1E0E',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;

export interface GiftThemeStyle {
  label: string;
  tagline: string;
  /** Card face */
  background: string;
  /** Text on the card */
  ink: string;
  /** Pattern colours */
  accent: string;
  accent2: string;
  /** Page tint behind the card on the claim screen */
  page: string;
  confetti: string[];
}

export const giftThemes: Record<GiftTheme, GiftThemeStyle> = {
  birthday: {
    label: 'Birthday',
    tagline: 'Make their day',
    background: '#D9482B',
    ink: '#FFF4E8',
    accent: '#F6C546',
    accent2: '#FFD9C9',
    page: '#F4E4DC',
    confetti: ['#D9482B', '#F6C546', '#16130F', '#FFD9C9'],
  },
  thank_you: {
    label: 'Thank you',
    tagline: 'Say it with sats',
    background: '#1F4A38',
    ink: '#F3EEDF',
    accent: '#A9C79A',
    accent2: '#E6D49F',
    page: '#E3EBE3',
    confetti: ['#1F4A38', '#A9C79A', '#E6D49F', '#16130F'],
  },
  celebration: {
    label: 'Celebration',
    tagline: 'Raise a glass',
    background: '#1B2140',
    ink: '#F5EEDC',
    accent: '#E2B94B',
    accent2: '#8E9BD6',
    page: '#E5E6EE',
    confetti: ['#1B2140', '#E2B94B', '#8E9BD6', '#F5EEDC'],
  },
  happy: {
    label: 'Make them smile',
    tagline: 'A little joy, no occasion needed',
    background: '#D85A78',
    ink: '#FFF3F1',
    accent: '#FBE38B',
    accent2: '#FFD3DB',
    page: '#F5E3E6',
    confetti: ['#D85A78', '#FBE38B', '#FFD3DB', '#16130F'],
  },
  blessing: {
    label: 'Blessing',
    tagline: 'Wishing them well',
    background: '#0F5C63',
    ink: '#EFF7F2',
    accent: '#F3D9A4',
    accent2: '#9FD3C7',
    page: '#E1ECEB',
    confetti: ['#0F5C63', '#F3D9A4', '#9FD3C7', '#EFF7F2'],
  },
  support: {
    label: 'Support',
    tagline: 'Help, donate, stand with them',
    background: '#5B2A5E',
    ink: '#FBEFF6',
    accent: '#E7A5C8',
    accent2: '#F6C546',
    page: '#EBE2EC',
    confetti: ['#5B2A5E', '#E7A5C8', '#F6C546', '#FBEFF6'],
  },
  surprise: {
    label: 'Just because',
    tagline: 'No reason needed',
    background: '#E1A230',
    ink: '#1E1608',
    accent: '#1E1608',
    accent2: '#FFF1D2',
    page: '#F4EAD5',
    confetti: ['#E1A230', '#1E1608', '#FFF1D2', '#D9482B'],
  },
};
