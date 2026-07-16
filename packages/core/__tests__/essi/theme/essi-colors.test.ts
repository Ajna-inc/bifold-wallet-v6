import { palette } from '../../../src/theme/essi/essi-colors'

describe('ESSI palette', () => {
  it('has all required color keys', () => {
    expect(palette.bg).toBeDefined()
    expect(palette.surface).toBeDefined()
    expect(palette.surface2).toBeDefined()
    expect(palette.surface3).toBeDefined()
    expect(palette.text).toBeDefined()
    expect(palette.textMuted).toBeDefined()
    expect(palette.textDim).toBeDefined()
    expect(palette.accent).toBeDefined()
    expect(palette.accentSoft).toBeDefined()
    expect(palette.accentInk).toBeDefined()
    expect(palette.border).toBeDefined()
    expect(palette.borderStrong).toBeDefined()
    expect(palette.success).toBeDefined()
    expect(palette.warn).toBeDefined()
    expect(palette.danger).toBeDefined()
  })

  it('backward-compat aliases resolve correctly', () => {
    expect(palette.background).toBe(palette.bg)
    expect(palette.muted).toBe(palette.textMuted)
    expect(palette.primary).toBe(palette.accent)
    expect(palette.outline).toBe(palette.border)
    expect(palette.surfaceSecondary).toBe(palette.surface2)
    expect(palette.card).toBe(palette.surface3)
    expect(palette.warning).toBe(palette.warn)
  })

  it('colors are valid hex or rgba strings', () => {
    const hexOrRgba = /^(#[0-9a-fA-F]{6}|rgba?\(.+\))$/
    expect(palette.bg).toMatch(hexOrRgba)
    expect(palette.text).toMatch(hexOrRgba)
    expect(palette.accent).toMatch(hexOrRgba)
    expect(palette.success).toMatch(hexOrRgba)
  })
})
