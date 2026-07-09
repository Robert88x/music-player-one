export type ColorScheme = 'dark' | 'light';

export type AppTheme = {
  bg: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  accent2: string;
  gradientStart: string;
  gradientMid: string;
  gradientEnd: string;
  primaryBtnLabel: string;
  rowActiveGradient: [string, string];
  rowInactiveGradient: [string, string];
  rowIconBg: string;
  seekTrackBg: string;
  miniArtGradient: [string, string];
  modalGradient: [string, string, string];
  artLargeGradient: [string, string, string];
  warnBg: string;
  warnBorder: string;
  warnText: string;
};

export const darkTheme: AppTheme = {
  bg: '#030307',
  surface: 'rgba(255, 255, 255, 0.045)',
  border: 'rgba(255, 255, 255, 0.06)',
  text: '#fdfdfd',
  textMuted: 'rgba(255, 255, 255, 0.45)',
  accent2: '#ec4899',
  gradientStart: '#0b0314',
  gradientMid: '#05081e',
  gradientEnd: '#020204',
  primaryBtnLabel: '#ffffff',
  rowActiveGradient: ['rgba(236, 72, 153, 0.16)', 'rgba(139, 92, 246, 0.12)'],
  rowInactiveGradient: ['rgba(255, 255, 255, 0.03)', 'rgba(255, 255, 255, 0.005)'],
  rowIconBg: 'rgba(255, 255, 255, 0.03)',
  seekTrackBg: 'rgba(255, 255, 255, 0.07)',
  miniArtGradient: ['#ec4899', '#a855f7'],
  modalGradient: ['#07030e', '#030512', '#010102'],
  artLargeGradient: ['#f43f5e', '#a855f7', '#3b82f6'],
  warnBg: 'rgba(251, 191, 36, 0.08)',
  warnBorder: 'rgba(251, 191, 36, 0.25)',
  warnText: '#fbbf24',
};

export const lightTheme: AppTheme = {
  bg: '#f4f4fb',
  surface: 'rgba(255,255,255,0.92)',
  border: 'rgba(15,23,42,0.1)',
  text: '#0f172a',
  textMuted: 'rgba(15,23,42,0.5)',
  accent2: '#0891b2',
  gradientStart: '#e0e7ff',
  gradientMid: '#c7d2fe',
  gradientEnd: '#f4f4fb',
  primaryBtnLabel: '#f8fafc',
  rowActiveGradient: ['rgba(124,58,237,0.2)', 'rgba(8,145,178,0.15)'],
  rowInactiveGradient: ['rgba(15,23,42,0.06)', 'rgba(15,23,42,0.02)'],
  rowIconBg: 'rgba(15,23,42,0.06)',
  seekTrackBg: 'rgba(15,23,42,0.12)',
  miniArtGradient: ['#7c3aed', '#0e7490'],
  modalGradient: ['#eef2ff', '#e0e7ff', '#f8fafc'],
  artLargeGradient: ['#8b5cf6', '#3b82f6', '#06b6d4'],
  warnBg: 'rgba(251,191,36,0.2)',
  warnBorder: 'rgba(217,119,6,0.35)',
  warnText: '#b45309',
};

export function getTheme(scheme: ColorScheme): AppTheme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}
