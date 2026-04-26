import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import type { IconName } from '../icon-paths'

interface ChatPoECardProps {
  title: string
  reason?: string
  kinds?: Array<'time' | 'location' | 'device'>
  requester?: string
  onSign?: () => void
  onDecline?: () => void
}

const kindMeta: Record<string, { icon: IconName; label: string }> = {
  time: { icon: 'clock', label: 'Time' },
  location: { icon: 'pin', label: 'Location' },
  device: { icon: 'shield', label: 'Device' },
}

export const ChatPoECard: React.FC<ChatPoECardProps> = ({
  title, reason, kinds = ['time', 'location'], requester, onSign, onDecline,
}) => (
  <View style={s.card}>
    <View style={s.header}>
      <View style={s.headerIcon}>
        <ESSIIcon name="stamp" size={12} color="#fff" strokeWidth={2.2} />
      </View>
      <View style={s.headerText}>
        <Text style={s.headerLabel}>PROOF-OF-EXECUTION</Text>
        <Text style={s.headerFrom}>{requester ? `from ${requester}` : 'Request'}</Text>
      </View>
    </View>
    <View style={s.body}>
      <Text style={s.title}>{title}</Text>
      {reason ? <Text style={s.reason}>{reason}</Text> : null}
      {kinds.map((k) => {
        const meta = kindMeta[k]
        return (
          <View key={k} style={s.kindRow}>
            <View style={s.kindIcon}>
              <ESSIIcon name={meta.icon} size={11} color={palette.accentInk} strokeWidth={2} />
            </View>
            <Text style={s.kindText}>Prove {meta.label.toLowerCase()}</Text>
            <Text style={s.kindStatus}>signed</Text>
          </View>
        )
      })}
    </View>
    <View style={s.actions}>
      <Pressable style={s.declineBtn} onPress={onDecline}>
        <Text style={s.declineText}>Decline</Text>
      </Pressable>
      <Pressable style={s.signBtn} onPress={onSign}>
        <ESSIIcon name="stamp" size={12} color="#fff" strokeWidth={2.2} />
        <Text style={s.signText}>Sign & send</Text>
      </Pressable>
    </View>
  </View>
)

const s = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: palette.surface, borderWidth: 0.5, borderColor: palette.border as string, maxWidth: '86%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingHorizontal: 14, backgroundColor: palette.accent },
  headerIcon: { width: 22, height: 22, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  headerLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: '#fff', opacity: 0.85 },
  headerFrom: { fontSize: 12, fontWeight: '600', color: '#fff', opacity: 0.95, marginTop: 1 },
  body: { padding: 14 },
  title: { fontSize: 14, fontWeight: '600', letterSpacing: -0.2, color: palette.text, lineHeight: 18, marginBottom: 4 },
  reason: { fontSize: 12, color: palette.textMuted as string, lineHeight: 17, marginBottom: 10 },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingHorizontal: 10, backgroundColor: palette.surface2, borderRadius: 10, borderWidth: 0.5, borderColor: palette.border as string, marginBottom: 6 },
  kindIcon: { width: 20, height: 20, borderRadius: 6, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  kindText: { fontSize: 12.5, fontWeight: '600', color: palette.text, flex: 1 },
  kindStatus: { fontSize: 10.5, color: palette.textMuted as string, fontFamily: 'Menlo' },
  actions: { flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: palette.border as string },
  declineBtn: { flex: 1, padding: 11, alignItems: 'center', backgroundColor: palette.surface },
  declineText: { fontSize: 13, fontWeight: '600', color: palette.text },
  signBtn: { flex: 2, flexDirection: 'row', padding: 11, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: palette.accent },
  signText: { fontSize: 13, fontWeight: '700', color: '#fff' },
})
