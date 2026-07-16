import React from 'react'
import { Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'

interface TextBlockProps {
  text: string
}

export const TextBlock: React.FC<TextBlockProps> = ({ text }) => (
  <Text style={styles.text}>{text}</Text>
)

const styles = StyleSheet.create({
  text: { fontSize: 14, color: palette.textMuted as string, lineHeight: 21 },
})
