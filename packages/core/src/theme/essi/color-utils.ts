/**
 * ESSI Color Utilities
 *
 * Pre-computed oklch-to-hex conversions for React Native (which doesn't support oklch).
 * All values are derived from the ESSI design spec (tokens.jsx).
 */

/** Accent hue/chroma definitions from the design */
export const ACCENT_DEFS = {
  indigo: { h: 245, c: 0.17 },
  cobalt: { h: 250, c: 0.15 },
  teal: { h: 195, c: 0.12 },
  graphite: { h: 260, c: 0.03 },
  amber: { h: 55, c: 0.14 },
  rose: { h: 20, c: 0.15 },
} as const

export type AccentName = keyof typeof ACCENT_DEFS

/** oklch → sRGB hex conversion (build-time safe, no external deps) */
function oklchToHex(l: number, c: number, h: number): string {
  const hRad = (h * Math.PI) / 180
  const a = c * Math.cos(hRad)
  const b = c * Math.sin(hRad)

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b
  const s_ = l - 0.0894841775 * a - 1.291485548 * b

  const l3 = l_ * l_ * l_
  const m3 = m_ * m_ * m_
  const s3 = s_ * s_ * s_

  let r = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3
  let g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3
  let bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3

  const gamma = (x: number) => {
    x = Math.max(0, Math.min(1, x))
    return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055
  }

  const ri = Math.round(gamma(r) * 255)
  const gi = Math.round(gamma(g) * 255)
  const bi = Math.round(gamma(bl) * 255)

  return (
    '#' +
    [ri, gi, bi]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
      .join('')
  )
}

export interface AccentPalette {
  accent: string
  accentSoft: string
  accentInk: string
}

/** Build an accent palette for a given hue/chroma in dark mode */
function buildDarkAccent(h: number, c: number): AccentPalette {
  return {
    accent: oklchToHex(0.58, c, h),
    accentSoft: oklchToHex(0.22, c * 0.5, h),
    accentInk: oklchToHex(0.82, c * 0.9, h),
  }
}

/** Build an accent palette for a given hue/chroma in light mode */
function buildLightAccent(h: number, c: number): AccentPalette {
  return {
    accent: oklchToHex(0.58, c, h),
    accentSoft: oklchToHex(0.94, c * 0.35, h),
    accentInk: oklchToHex(0.42, c * 1.1, h),
  }
}

/** Pre-computed accent palettes (dark mode) */
export const darkAccents: Record<AccentName, AccentPalette> = {
  indigo: buildDarkAccent(245, 0.17),
  cobalt: buildDarkAccent(250, 0.15),
  teal: buildDarkAccent(195, 0.12),
  graphite: buildDarkAccent(260, 0.03),
  amber: buildDarkAccent(55, 0.14),
  rose: buildDarkAccent(20, 0.15),
}

/** Pre-computed accent palettes (light mode) */
export const lightAccents: Record<AccentName, AccentPalette> = {
  indigo: buildLightAccent(245, 0.17),
  cobalt: buildLightAccent(250, 0.15),
  teal: buildLightAccent(195, 0.12),
  graphite: buildLightAccent(260, 0.03),
  amber: buildLightAccent(55, 0.14),
  rose: buildLightAccent(20, 0.15),
}

/** Pre-computed semantic colors */
export const semanticColors = {
  dark: {
    success: oklchToHex(0.72, 0.15, 150), // #53be70
    warn: oklchToHex(0.78, 0.14, 75), // #eba941
    danger: oklchToHex(0.68, 0.18, 25), // #f3625d
  },
  light: {
    success: oklchToHex(0.52, 0.14, 150), // #0a7e3a
    warn: oklchToHex(0.62, 0.14, 75), // #b67700
    danger: oklchToHex(0.55, 0.18, 25), // #c53637
  },
} as const

/** Utility colors used in screens (status chips, badges, etc.) */
export const utilityColors = {
  /** Soft background for warn-toned chips */
  warnBgLight: oklchToHex(0.94, 0.09, 75), // #ffe3a7
  warnTextLight: oklchToHex(0.42, 0.14, 75), // #773c00
  /** Soft background for success-toned chips */
  successBgLight: oklchToHex(0.94, 0.08, 145), // #cafacb
  successTextLight: oklchToHex(0.42, 0.14, 150), // #00601c
} as const

export { oklchToHex }
