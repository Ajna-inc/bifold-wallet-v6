import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import type { IconName } from '../icon-paths'

type Tone = 'info' | 'warn' | 'danger' | 'success'

interface CalloutBlockProps {
  text: string
  tone?: Tone
}

const toneConfig: Record<Tone, { bg: string; color: string; icon: IconName }> = {
  info: { bg: palette.accentSoft, color: palette.accentInk, icon: 'info' },
  warn: { bg: palette.warnBgLight, color: palette.warnTextLight, icon: 'warn' },
  danger: { bg: palette.danger + '20', color: palette.danger, icon: 'warn' },
  success: { bg: palette.successBgLight, color: palette.successTextLight, icon: 'check' },
}

export const CalloutBlock: React.FC<CalloutBlockProps> = ({ text, tone = 'info' }) => {
  const cfg = toneConfig[tone]
  return (
    <View style={[styles.container, { backgroundColor: cfg.bg }]}>
      <ESSIIcon name={cfg.icon} size={15} color={cfg.color} />
      <Text style={[styles.text, { color: cfg.color }]}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12 },
  text: { fontSize: 12.5, lineHeight: 18, flex: 1 },
})
