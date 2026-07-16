import React from 'react'
import { View, StyleSheet, ViewStyle } from 'react-native'

import { palette } from '../../../theme/essi'

interface FieldShellProps {
  children: React.ReactNode
  style?: ViewStyle
}

export const FieldShell: React.FC<FieldShellProps> = ({ children, style }) => (
  <View style={[styles.shell, style]}>{children}</View>
)

const styles = StyleSheet.create({
  shell: {
    padding: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
  },
})
