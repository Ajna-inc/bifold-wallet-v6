import { darkAccents, semanticColors, utilityColors } from './color-utils'
import type { AccentPalette } from './color-utils'

/**
 * ESSI Design System — Color Palette (Dark Mode)
 *
 * Derived from the ESSI Mobile design spec (tokens.jsx).
 * All oklch values have been pre-computed to hex via color-utils.ts.
 */

// Default accent is indigo (h:245, c:0.17)
const defaultAccent: AccentPalette = darkAccents.indigo

export const palette = {
  // ── Backgrounds ──
  bg: '#0A0A0C',
  surface: '#141418',
  surface2: '#1C1C22',
  surface3: '#24242C',

  // ── Borders ──
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.14)',

  // ── Text ──
  text: '#F4F3F0',
  textMuted: 'rgba(244,243,240,0.62)',
  textDim: 'rgba(244,243,240,0.38)',

  // ── Accent (indigo default) ──
  accent: defaultAccent.accent,
  accentSoft: defaultAccent.accentSoft,
  accentInk: defaultAccent.accentInk,

  // ── Semantic ──
  success: semanticColors.dark.success,
  warn: semanticColors.dark.warn,
  danger: semanticColors.dark.danger,

  // ── Utility (chip/badge backgrounds) ──
  warnBgLight: utilityColors.warnBgLight,
  warnTextLight: utilityColors.warnTextLight,
  successBgLight: utilityColors.successBgLight,
  successTextLight: utilityColors.successTextLight,

  // ── Backward-compatible aliases ──
  // These map old property names so existing screens continue to compile.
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
  screen: ['#0A0A0C', '#0A0A0C'],
  accent: [defaultAccent.accent, defaultAccent.accent],
  card: ['#141418', '#141418'],
} as const

export const opacity = {
  high: 0.9,
  medium: 0.62,
  low: 0.38,
} as const

// Re-export accent utilities for screens that need other accent colors
export { darkAccents, semanticColors, utilityColors } from './color-utils'
export type { AccentPalette, AccentName } from './color-utils'
