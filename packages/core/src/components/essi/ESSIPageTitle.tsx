import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette, typography } from '../../theme/essi'

interface ESSIPageTitleProps {
  title: string | React.ReactNode
  subtitle?: string
  right?: React.ReactNode
  size?: number
}

export const ESSIPageTitle: React.FC<ESSIPageTitleProps> = ({
  title,
  subtitle,
  right,
  size = 32,
}) => (
  <View style={styles.container}>
    <View style={styles.left}>
      {typeof title === 'string' ? (
        <Text style={[styles.title, { fontSize: size }]}>{title}</Text>
      ) : (
        title
      )}
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
    {right && <View style={styles.right}>{right}</View>}
  </View>
)

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 4,
    paddingTop: 8,
    paddingBottom: 18,
  },
  left: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.pageTitle,
    color: palette.text,
  },
  subtitle: {
    color: palette.textMuted as string,
    fontSize: 14,
    marginTop: 4,
  },
  right: {
    flexShrink: 0,
  },
})
