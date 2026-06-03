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
  bg: '#07070d',
  surface: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.08)',
  text: '#f4f4f8',
  textMuted: 'rgba(244,244,248,0.55)',
  accent2: '#22d3ee',
  gradientStart: '#1e1b4b',
  gradientMid: '#312e81',
  gradientEnd: '#0f172a',
  primaryBtnLabel: '#0f172a',
  rowActiveGradient: ['rgba(167,139,250,0.35)', 'rgba(34,211,238,0.15)'],
  rowInactiveGradient: ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)'],
  rowIconBg: 'rgba(0,0,0,0.25)',
  seekTrackBg: 'rgba(255,255,255,0.12)',
  miniArtGradient: ['#4c1d95', '#0e7490'],
  modalGradient: ['#1e1b4b', '#0f172a', '#020617'],
  artLargeGradient: ['#7c3aed', '#2563eb', '#0891b2'],
  warnBg: 'rgba(251,191,36,0.12)',
  warnBorder: 'rgba(251,191,36,0.35)',
  warnText: '#fcd34d',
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
