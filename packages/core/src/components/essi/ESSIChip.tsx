import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette } from '../../theme/essi'

interface ESSIChipProps {
  label: string
  bg?: string
  color?: string
  icon?: React.ReactNode
  border?: string
}

export const ESSIChip: React.FC<ESSIChipProps> = ({
  label,
  bg = 'transparent',
  color = palette.text,
  icon,
  border,
}) => (
  <View
    style={[
      styles.container,
      {
        backgroundColor: bg,
        borderWidth: border ? 0.5 : 0,
        borderColor: border || 'transparent',
      },
    ]}
  >
    {icon}
    <Text style={[styles.label, { color }]}>{label}</Text>
  </View>
)

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
})
