import { oklchToHex, darkAccents, lightAccents, semanticColors, ACCENT_DEFS } from '../../../src/theme/essi/color-utils'

describe('oklchToHex', () => {
  it('produces valid hex strings', () => {
    const hex = oklchToHex(0.5, 0.1, 200)
    expect(hex).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('returns black-ish for L=0', () => {
    const hex = oklchToHex(0, 0, 0)
    expect(hex).toBe('#000000')
  })

  it('returns white-ish for L=1, C=0', () => {
    const hex = oklchToHex(1, 0, 0)
    expect(hex).toMatch(/^#f[a-f0-9]{5}$/)
  })
})

describe('darkAccents', () => {
  it('has all 6 accent names', () => {
    for (const name of Object.keys(ACCENT_DEFS)) {
      const accent = darkAccents[name]
      expect(accent).toBeDefined()
      expect(accent.accent).toMatch(/^#/)
      expect(accent.accentSoft).toMatch(/^#/)
      expect(accent.accentInk).toMatch(/^#/)
    }
  })
})

describe('lightAccents', () => {
  it('has all 6 accent names', () => {
    for (const name of Object.keys(ACCENT_DEFS)) {
      expect(lightAccents[name]).toBeDefined()
    }
  })
})

describe('semanticColors', () => {
  it('dark mode has success, warn, danger', () => {
    expect(semanticColors.dark.success).toMatch(/^#/)
    expect(semanticColors.dark.warn).toMatch(/^#/)
    expect(semanticColors.dark.danger).toMatch(/^#/)
  })

  it('light mode has success, warn, danger', () => {
    expect(semanticColors.light.success).toMatch(/^#/)
    expect(semanticColors.light.warn).toMatch(/^#/)
    expect(semanticColors.light.danger).toMatch(/^#/)
  })
})
