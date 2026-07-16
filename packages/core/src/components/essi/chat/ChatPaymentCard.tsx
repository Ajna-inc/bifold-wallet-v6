import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'

interface ChatPaymentCardProps {
  title: string
  amount: string
  currency?: string
  memo?: string
  due?: string
  methods?: string[]
  invoice?: string
  onReview?: () => void
  onDecline?: () => void
}

export const ChatPaymentCard: React.FC<ChatPaymentCardProps> = ({
  title, amount, currency = '₹', memo, due, methods = ['UPI'], invoice, onReview, onDecline,
}) => (
  <View style={s.card}>
    <View style={s.header}>
      <ESSIIcon name="money" size={13} color={palette.bg} />
      <Text style={s.headerLabel}>PAYMENT REQUEST</Text>
      {invoice ? <Text style={s.invoice}>{invoice}</Text> : null}
    </View>
    <View style={s.body}>
      <Text style={s.amount}>
        <Text style={s.currency}>{currency}</Text>
        {amount}
      </Text>
      <Text style={s.title}>{title}</Text>
      {memo ? <Text style={s.memo}>{memo}</Text> : null}
    </View>
    <View style={s.methodsRow}>
      {methods.map((m, i) => (
        <View key={i} style={s.methodChip}><Text style={s.methodText}>{m}</Text></View>
      ))}
      {due ? <Text style={s.due}>Due {due}</Text> : null}
    </View>
    <View style={s.actions}>
      <Pressable style={s.declineBtn} onPress={onDecline}>
        <Text style={s.declineText}>Decline</Text>
      </Pressable>
      <Pressable style={s.reviewBtn} onPress={onReview}>
        <ESSIIcon name="lock" size={13} color="#fff" />
        <Text style={s.reviewText}>Review & pay</Text>
      </Pressable>
    </View>
  </View>
)

const s = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: palette.text, maxWidth: '86%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, paddingBottom: 10, opacity: 0.75 },
  headerLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1, color: palette.bg },
  invoice: { marginLeft: 'auto', fontFamily: 'Menlo', fontSize: 10.5, color: palette.bg, opacity: 0.75 },
  body: { paddingHorizontal: 16, paddingBottom: 6 },
  amount: { fontSize: 38, fontWeight: '700', letterSpacing: -1.2, color: palette.bg },
  currency: { fontSize: 18, fontWeight: '500', opacity: 0.6, marginRight: 4 },
  title: { fontSize: 13, color: palette.bg, opacity: 0.75, marginTop: 6 },
  memo: { fontSize: 11.5, color: palette.bg, opacity: 0.55, marginTop: 2 },
  methodsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 12, opacity: 0.85 },
  methodChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.12)' },
  methodText: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.2, fontFamily: 'Menlo', color: palette.bg },
  due: { marginLeft: 'auto', fontSize: 10.5, color: palette.bg, opacity: 0.65 },
  actions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.12)' },
  declineBtn: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: palette.bg },
  declineText: { fontSize: 13, fontWeight: '600', color: palette.text },
  reviewBtn: { flex: 2, flexDirection: 'row', padding: 12, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: palette.accent },
  reviewText: { fontSize: 13.5, fontWeight: '700', color: '#fff' },
})
