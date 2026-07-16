import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'

interface BlockLabelProps {
  label?: string
  required?: boolean
  help?: string
}

export const BlockLabel: React.FC<BlockLabelProps> = ({ label, required, help }) => {
  if (!label) return null
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {help ? <Text style={styles.help}> · {help}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6, paddingLeft: 2 },
  label: { fontSize: 12.5, color: palette.textMuted as string },
  required: { color: palette.danger },
  help: { fontSize: 12.5, color: palette.textDim as string },
})
