import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette, typography } from '../../theme/essi'

interface ESSISectionLabelProps {
  label: string
  right?: React.ReactNode
  style?: object
}

export const ESSISectionLabel: React.FC<ESSISectionLabelProps> = ({
  label,
  right,
  style,
}) => (
  <View style={[styles.container, style]}>
    <Text style={styles.label}>{label}</Text>
    {right && <View style={styles.right}>{right}</View>}
  </View>
)

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  label: {
    ...typography.sectionLabel,
    color: palette.textMuted as string,
  },
  right: {
    flexShrink: 0,
  },
})
