import { lightAccents, semanticColors, utilityColors } from './color-utils'
import type { AccentPalette } from './color-utils'

/**
 * ESSI Design System — Color Palette (Light Mode)
 *
 * Derived from the ESSI Mobile design spec (tokens.jsx).
 * All oklch values have been pre-computed to hex via color-utils.ts.
 */

// Default accent is indigo (h:245, c:0.17)
const defaultAccent: AccentPalette = lightAccents.indigo

export const palette = {
  // ── Backgrounds ──
  bg: '#F5F3EE',
  surface: '#FFFFFF',
  surface2: '#FAF8F3',
  surface3: '#EFEDE7',

  // ── Borders ──
  border: 'rgba(20,18,14,0.08)',
  borderStrong: 'rgba(20,18,14,0.16)',

  // ── Text ──
  text: '#14120E',
  textMuted: 'rgba(20,18,14,0.58)',
  textDim: 'rgba(20,18,14,0.36)',

  // ── Accent (indigo default) ──
  accent: defaultAccent.accent,
  accentSoft: defaultAccent.accentSoft,
  accentInk: defaultAccent.accentInk,

  // ── Semantic ──
  success: semanticColors.light.success,
  warn: semanticColors.light.warn,
  danger: semanticColors.light.danger,

  // ── Utility (chip/badge backgrounds) ──
  warnBgLight: utilityColors.warnBgLight,
  warnTextLight: utilityColors.warnTextLight,
  successBgLight: utilityColors.successBgLight,
  successTextLight: utilityColors.successTextLight,

  // ── Backward-compatible aliases ──
  /** @deprecated Use `bg` */
  get background() {
    return this.bg
  },
  /** @deprecated Use `surface2` */
  get surfaceSecondary() {
    return this.surface2
  },
  /** @deprecated Use `surface3` */
  get card() {
    return this.surface3
  },
  /** @deprecated Use `accent` */
  get primary() {
    return this.accent
  },
  /** @deprecated Use `accent` (darker shade) */
  get primaryDark() {
    return this.accent
  },
  /** @deprecated Use `textMuted` */
  get muted() {
    return this.textMuted
  },
  /** @deprecated Use `warn` */
  get warning() {
    return this.warn
  },
  /** @deprecated Use `border` */
  get outline() {
    return this.border
  },
} as const

export const gradients = {
  screen: ['#F5F3EE', '#F5F3EE'],
  accent: [defaultAccent.accent, defaultAccent.accent],
  card: ['#FFFFFF', '#FFFFFF'],
} as const

export const opacity = {
  high: 0.9,
  medium: 0.58,
  low: 0.36,
} as const

// Re-export accent utilities for screens that need other accent colors
export { lightAccents, semanticColors, utilityColors } from './color-utils'
export type { AccentPalette, AccentName } from './color-utils'
