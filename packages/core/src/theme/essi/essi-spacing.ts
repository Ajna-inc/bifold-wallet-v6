/**
 * ESSI Design System — Spacing & Radius
 *
 * Derived from the ESSI Mobile design spec (tokens.jsx).
 */

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 36,
  gutter: 16,
} as const

export const radius = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
} as const

/** Density presets from the design spec */
export interface DensityConfig {
  pad: number
  gap: number
  row: number
  radius: number
  title: number
  body: number
  label: number
}

export const density: Record<'compact' | 'regular' | 'comfy', DensityConfig> = {
  compact: { pad: 14, gap: 10, row: 46, radius: 14, title: 28, body: 14, label: 11 },
  regular: { pad: 16, gap: 12, row: 52, radius: 16, title: 32, body: 15, label: 12 },
  comfy: { pad: 20, gap: 16, row: 60, radius: 20, title: 36, body: 16, label: 12 },
} as const

/** The active density preset — defaults to regular */
export const activeDensity: DensityConfig = density.regular
