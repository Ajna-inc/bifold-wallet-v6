import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'

interface ProgressBlockProps {
  label?: string
  value: number // 0-100
}

export const ProgressBlock: React.FC<ProgressBlockProps> = ({ label, value }) => (
  <View>
    {label ? (
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.percentage}>{value}%</Text>
      </View>
    ) : null}
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(100, Math.max(0, value))}%` }]} />
    </View>
  </View>
)

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 12, color: palette.textMuted as string },
  percentage: { fontSize: 12, fontWeight: '600', fontFamily: 'Menlo', color: palette.text },
  track: { height: 6, borderRadius: 999, backgroundColor: palette.surface3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999, backgroundColor: palette.accent },
})
