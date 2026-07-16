import React from 'react'
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native'

import { palette, typography } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { ESSISurface } from '../ESSISurface'
import type { IconName } from '../icon-paths'

interface ShareAction {
  icon: IconName
  title: string
  subtitle: string
  onPress?: () => void
}

interface ChatShareSheetProps {
  contactName?: string
  onClose?: () => void
}

const shareActions: ShareAction[] = [
  { icon: 'shield', title: 'Request proof', subtitle: 'Ask for a verifiable attribute' },
  { icon: 'badge', title: 'Offer credential', subtitle: 'Issue if you are an issuer' },
  { icon: 'money', title: 'Request payment', subtitle: 'Invoice with optional receipt' },
  { icon: 'sign', title: 'Ask to sign', subtitle: 'PDF with signing fields' },
  { icon: 'paper', title: 'Send encrypted file', subtitle: 'From your vault · KEM-ready' },
  { icon: 'cal', title: 'Propose meeting', subtitle: 'Calendar invite with time voting' },
  { icon: 'flow', title: 'Start a workflow', subtitle: 'From template or one-off' },
]

export const ChatShareSheet: React.FC<ChatShareSheetProps> = ({ contactName, onClose }) => (
  <View style={s.container}>
    <View style={s.header}>
      <Text style={s.overline}>{contactName ? `Send to ${contactName}` : 'Share'}</Text>
      <Text style={s.title}>What would you like to share?</Text>
    </View>

    {/* Top 2 as big tiles */}
    <View style={s.tileRow}>
      {shareActions.slice(0, 2).map((a) => (
        <ESSISurface key={a.title} style={s.tile} onPress={a.onPress}>
          <View style={s.tileIcon}>
            <ESSIIcon name={a.icon} size={18} color={palette.accentInk} />
          </View>
          <Text style={s.tileTitle}>{a.title}</Text>
          <Text style={s.tileSub}>{a.subtitle}</Text>
        </ESSISurface>
      ))}
    </View>

    {/* Rest as list */}
    <ESSISurface padding={0}>
      {shareActions.slice(2).map((a, i, arr) => (
        <Pressable
          key={a.title}
          onPress={a.onPress}
          style={[s.listRow, i < arr.length - 1 && s.listBorder]}
        >
          <View style={s.listIcon}>
            <ESSIIcon name={a.icon} size={15} color={palette.text} />
          </View>
          <View style={s.listContent}>
            <Text style={s.listTitle}>{a.title}</Text>
            <Text style={s.listSub}>{a.subtitle}</Text>
          </View>
          <ESSIIcon name="chev" size={14} color={palette.textDim as string} />
        </Pressable>
      ))}
    </ESSISurface>
  </View>
)

const s = StyleSheet.create({
  container: { padding: 16 },
  header: { marginBottom: 22 },
  overline: { ...typography.sectionLabel, color: palette.textMuted as string, marginBottom: 6 },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.8, lineHeight: 32, color: palette.text },
  tileRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tile: { flex: 1, minHeight: 110, justifyContent: 'space-between' },
  tileIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 14, fontWeight: '600', letterSpacing: -0.2, color: palette.text },
  tileSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 2, lineHeight: 16 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, paddingHorizontal: 14 },
  listBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  listIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: palette.surface3, alignItems: 'center', justifyContent: 'center' },
  listContent: { flex: 1 },
  listTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  listSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 1 },
})
