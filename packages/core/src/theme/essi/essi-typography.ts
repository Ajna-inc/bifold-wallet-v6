import { TextStyle } from 'react-native'

/**
 * ESSI Design System — Typography
 *
 * Derived from the ESSI Mobile design spec (tokens.jsx + primitives.jsx).
 * RN only supports fontWeight in 100-step increments; design's 680 → '700', 650 → '700', 550 → '600'.
 */

export const fontFamilies = {
  display: 'System',
  base: 'System',
  mono: 'Menlo', // monospace fallback for RN
} as const

export const typography: Record<
  | 'hero'
  | 'title'
  | 'pageTitle'
  | 'headline'
  | 'body'
  | 'bodyBold'
  | 'caption'
  | 'overline'
  | 'sectionLabel'
  | 'h1'
  | 'h2',
  TextStyle
> = {
  /** Largest display text */
  hero: {
    fontFamily: fontFamilies.display,
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '700',
  },
  /** Screen-level heading (32pt, tight tracking) — maps to design's PageTitle */
  pageTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -1.2,
  },
  h1: {
    fontFamily: fontFamilies.display,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
  },
  h2: {
    fontFamily: fontFamilies.display,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '600',
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '600',
  },
  headline: {
    fontFamily: fontFamilies.display,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '600',
  },
  body: {
    fontFamily: fontFamilies.base,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400',
  },
  bodyBold: {
    fontFamily: fontFamilies.base,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  caption: {
    fontFamily: fontFamilies.base,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  /** Uppercase section labels — fontSize:11, letterSpacing:0.8 */
  sectionLabel: {
    fontFamily: fontFamilies.base,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  /** General overline text */
  overline: {
    fontFamily: fontFamilies.base,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
}

export type TextVariant = keyof typeof typography
