import { useMemo } from 'react'
import { useStore } from '../contexts/store'
import { DispatchAction } from '../contexts/reducers/store'
import { palette as darkPalette, lightPalette } from '../theme/essi'
import type { ESSIPalette } from '../theme/essi'

export type { ESSIPalette }

export function useTheme(): { isDark: boolean; palette: ESSIPalette; toggleTheme: () => void } {
  const [store, dispatch] = useStore()
  const isDark = store.preferences.theme !== 'light'

  const p = useMemo<ESSIPalette>(
    () => (isDark ? (darkPalette as unknown as ESSIPalette) : lightPalette),
    [isDark]
  )

  const toggleTheme = useMemo(
    () => () => dispatch({ type: DispatchAction.SET_THEME, payload: [isDark ? 'light' : 'dark'] }),
    [isDark, dispatch]
  )

  return { isDark, palette: p, toggleTheme }
}
