import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { ESSIChip } from '../ESSIChip'

interface ChatProofCardProps {
  from: string
  purpose?: string
  attrs: string[]
  selective?: boolean
  onReview?: () => void
  onDecline?: () => void
}

export const ChatProofCard: React.FC<ChatProofCardProps> = ({
  from, purpose, attrs, selective = true, onReview, onDecline,
}) => (
  <View style={s.card}>
    <View style={s.header}>
      <View style={s.headerIcon}>
        <ESSIIcon name="shield" size={12} color="#fff" strokeWidth={2.2} />
      </View>
      <View style={s.headerText}>
        <Text style={s.headerLabel}>PROOF REQUEST</Text>
        <Text style={s.headerFrom}>from {from}</Text>
      </View>
      {selective ? <ESSIChip label="Selective" bg="rgba(255,255,255,0.55)" color={palette.accentInk} /> : null}
    </View>
    <View style={s.body}>
      {purpose ? <Text style={s.purpose}>{purpose}</Text> : null}
      <Text style={s.shareLabel}>YOU'D SHARE</Text>
      {attrs.map((a, i) => (
        <View key={i} style={s.attrRow}>
          <View style={s.attrCheck}>
            <ESSIIcon name="check" size={11} color="#fff" strokeWidth={2.8} />
          </View>
          <Text style={s.attrText}>{a}</Text>
        </View>
      ))}
    </View>
    <View style={s.actions}>
      <Pressable style={s.declineBtn} onPress={onDecline}>
        <Text style={s.declineText}>Decline</Text>
      </Pressable>
      <Pressable style={s.reviewBtn} onPress={onReview}>
        <Text style={s.reviewText}>Review & share</Text>
      </Pressable>
    </View>
  </View>
)

const s = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: palette.surface, borderWidth: 0.5, borderColor: palette.border as string, maxWidth: '86%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingHorizontal: 14, backgroundColor: palette.accentSoft },
  headerIcon: { width: 22, height: 22, borderRadius: 6, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  headerLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8, color: palette.accentInk, opacity: 0.85 },
  headerFrom: { fontSize: 12, fontWeight: '600', color: palette.accentInk, marginTop: 1 },
  body: { padding: 14 },
  purpose: { fontSize: 13.5, fontWeight: '600', letterSpacing: -0.2, color: palette.text, marginBottom: 10, lineHeight: 18 },
  shareLabel: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.6, color: palette.textMuted as string, marginBottom: 8 },
  attrRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingHorizontal: 10, backgroundColor: palette.surface2, borderRadius: 10, borderWidth: 0.5, borderColor: palette.border as string, marginBottom: 6 },
  attrCheck: { width: 18, height: 18, borderRadius: 999, backgroundColor: palette.success, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  attrText: { fontSize: 13, fontWeight: '600', color: palette.text, flex: 1 },
  actions: { flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: palette.border as string },
  declineBtn: { flex: 1, padding: 11, alignItems: 'center', backgroundColor: palette.surface },
  declineText: { fontSize: 13, fontWeight: '600', color: palette.text },
  reviewBtn: { flex: 2, padding: 11, alignItems: 'center', backgroundColor: palette.accent },
  reviewText: { fontSize: 13, fontWeight: '700', color: '#fff' },
})
