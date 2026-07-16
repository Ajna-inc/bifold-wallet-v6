import React from 'react'
import { View } from 'react-native'

interface ESSIDotProps {
  color: string
  size?: number
}

export const ESSIDot: React.FC<ESSIDotProps> = ({ color, size = 6 }) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: 999,
      backgroundColor: color,
    }}
  />
)
