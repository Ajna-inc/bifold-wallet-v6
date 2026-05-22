import { useMemo } from 'react'
import { useStore } from '../contexts/store'
import { DispatchAction } from '../contexts/reducers/store'
import { palette } from '../theme/essi'

export type ESSIPalette = typeof palette

export function useTheme(): { isDark: boolean; palette: ESSIPalette; toggleTheme: () => void } {
  const [store, dispatch] = useStore()
  const isDark = store.preferences.theme !== 'light'

  const p = useMemo<ESSIPalette>(() => palette, [])

  const toggleTheme = useMemo(
    () => () => dispatch({ type: DispatchAction.SET_THEME, payload: [isDark ? 'light' : 'dark'] }),
    [isDark, dispatch]
  )

  return { isDark, palette: p, toggleTheme }
}
