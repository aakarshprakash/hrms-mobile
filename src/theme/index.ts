/** PeopleNex design tokens, shared with the web app's palette. */
export const colors = {
  brand: '#2563eb',
  brandDark: '#1d4ed8',
  brandSoft: '#eff6ff',
  navy: '#0d1b2a',
  canvas: '#f6f7fb',
  surface: '#ffffff',
  border: '#e2e8f0',
  borderSoft: '#eef2f6',
  text: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#94a3b8',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  danger: '#e11d48',
  dangerSoft: '#fff1f2',
  violet: '#7c3aed',
  violetSoft: '#f5f3ff',
} as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const

export const font = {
  xs: 12,
  sm: 13,
  base: 15,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
} as const

export const shadow = {
  card: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
} as const

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'violet' | 'neutral'

export const tones: Record<Tone, { fg: string; bg: string }> = {
  brand: { fg: colors.brand, bg: colors.brandSoft },
  success: { fg: colors.success, bg: colors.successSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  violet: { fg: colors.violet, bg: colors.violetSoft },
  neutral: { fg: colors.textSecondary, bg: '#f1f5f9' },
}
