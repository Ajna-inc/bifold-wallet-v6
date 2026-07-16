import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { ESSIChip } from '../ESSIChip'
import type { IconName } from '../icon-paths'

type ActionKind = 'offer' | 'sign' | 'flow' | 'cal'

interface ChatActionCardProps {
  kind: ActionKind
  title: string
  sub?: string
  meta?: string[]
  action?: string
  icon?: IconName
  onPress?: () => void
}

const kindConfig: Record<ActionKind, { tint: string; label: string }> = {
  offer: { tint: '#B29700', label: 'Credential offer' },
  sign: { tint: '#7B5CE7', label: 'Signing request' },
  flow: { tint: palette.text, label: 'Workflow' },
  cal: { tint: '#3B82F6', label: 'Meeting' },
}

export const ChatActionCard: React.FC<ChatActionCardProps> = ({
  kind, title, sub, meta, action, icon = 'doc', onPress,
}) => {
  const cfg = kindConfig[kind] || kindConfig.flow
  return (
    <View style={s.card}>
      <View style={s.body}>
        <View style={[s.iconBox, { backgroundColor: cfg.tint }]}>
          <ESSIIcon name={icon} size={17} color="#fff" />
        </View>
        <View style={s.content}>
          <Text style={s.label}>{cfg.label}</Text>
          <Text style={s.title}>{title}</Text>
          {sub ? <Text style={s.sub}>{sub}</Text> : null}
          {meta && meta.length > 0 ? (
            <View style={s.metaRow}>
              {meta.map((m, i) => (
                <ESSIChip key={i} label={m} bg={palette.surface3} color={palette.textMuted as string} />
              ))}
            </View>
          ) : null}
        </View>
      </View>
      {action ? (
        <Pressable style={s.actionBtn} onPress={onPress}>
          <Text style={s.actionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  card: { borderRadius: 18, overflow: 'hidden', backgroundColor: palette.surface, borderWidth: 0.5, borderColor: palette.border as string, maxWidth: '86%' },
  body: { flexDirection: 'row', gap: 12, padding: 14 },
  iconBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  content: { flex: 1, minWidth: 0 },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, color: palette.textMuted as string },
  title: { fontSize: 14.5, fontWeight: '600', letterSpacing: -0.2, lineHeight: 18, color: palette.text, marginTop: 2 },
  sub: { fontSize: 12.5, color: palette.textMuted as string, marginTop: 3 },
  metaRow: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginTop: 8 },
  actionBtn: { borderTopWidth: 0.5, borderTopColor: palette.border as string, padding: 11, alignItems: 'center', backgroundColor: palette.surface2 },
  actionText: { fontSize: 13, fontWeight: '600', letterSpacing: -0.1, color: palette.text },
})
