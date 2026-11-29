export interface Palette {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  elevated: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** "Owed to me" – calm emerald / mint */
  owed: string;
  owedSoft: string;
  owedStrong: string;
  /** "I owe" – soft coral */
  owe: string;
  oweSoft: string;
  oweStrong: string;
  /** partially paid / due soon – amber */
  amber: string;
  amberSoft: string;
  danger: string;
  overlay: string;
}

export const light: Palette = {
  dark: false,
  bg: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F3',
  elevated: '#FFFFFF',
  border: '#E3E6EA',
  text: '#0E1116',
  textMuted: '#5A6470',
  textFaint: '#98A1AB',
  primary: '#4C5BD4',
  onPrimary: '#FFFFFF',
  primarySoft: '#E8EAFB',
  owed: '#109A74',
  owedSoft: '#E2F5EE',
  owedStrong: '#0B7A5C',
  owe: '#E2704F',
  oweSoft: '#FCEBE5',
  oweStrong: '#C2553A',
  amber: '#C98A16',
  amberSoft: '#FBF1DC',
  danger: '#D64545',
  overlay: 'rgba(14,17,22,0.45)',
};

export const dark: Palette = {
  dark: true,
  bg: '#0B0D10',
  surface: '#15181D',
  surfaceAlt: '#1D2128',
  elevated: '#1B1F25',
  border: '#262B33',
  text: '#F1F3F6',
  textMuted: '#9AA3AE',
  textFaint: '#626B76',
  primary: '#8C97FF',
  onPrimary: '#0B0D10',
  primarySoft: '#23264A',
  owed: '#43D3A4',
  owedSoft: '#10302A',
  owedStrong: '#6FE3BD',
  owe: '#FF9B7E',
  oweSoft: '#3A221C',
  oweStrong: '#FFB8A3',
  amber: '#F2B850',
  amberSoft: '#3A2E15',
  danger: '#FF6B6B',
  overlay: 'rgba(0,0,0,0.6)',
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const space = (n: number) => n * 4;
