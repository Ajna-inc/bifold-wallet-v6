import React from 'react'
import { View, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'

export const DividerBlock: React.FC = () => <View style={styles.divider} />

const styles = StyleSheet.create({
  divider: { height: 0.5, backgroundColor: palette.border as string, marginVertical: 4 },
})
