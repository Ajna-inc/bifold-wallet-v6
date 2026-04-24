import AsyncStorage from '@react-native-async-storage/async-storage'
import { useState, useEffect, useCallback } from 'react'

const FAVORITES_KEY = '@bifold:credential_favorites'
const VIEW_TYPE_KEY = '@bifold:credential_view_type'

export type CredentialViewType = 'list' | 'stack'

export const useCredentialFavorites = () => {
  const [favorites, setFavorites] = useState<string[]>([])
  const [viewType, setViewTypeState] = useState<CredentialViewType>('list')

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(FAVORITES_KEY), AsyncStorage.getItem(VIEW_TYPE_KEY)]).then(
      ([storedFavs, storedView]) => {
        if (storedFavs) setFavorites(JSON.parse(storedFavs))
        if (storedView) setViewTypeState(storedView as CredentialViewType)
      }
    )
  }, [])

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
      AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites])

  const setViewType = useCallback((type: CredentialViewType) => {
    setViewTypeState(type)
    AsyncStorage.setItem(VIEW_TYPE_KEY, type)
  }, [])

  return { favorites, toggleFavorite, isFavorite, viewType, setViewType }
}
