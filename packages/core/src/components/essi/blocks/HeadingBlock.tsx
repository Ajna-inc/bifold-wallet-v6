import React from 'react'
import { Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'

interface HeadingBlockProps {
  text: string
}

export const HeadingBlock: React.FC<HeadingBlockProps> = ({ text }) => (
  <Text style={styles.heading}>{text}</Text>
)

const styles = StyleSheet.create({
  heading: { fontSize: 22, fontWeight: '700', letterSpacing: -0.5, lineHeight: 26, color: palette.text },
})
