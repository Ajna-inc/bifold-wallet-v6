import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { ESSIChip } from '../ESSIChip'

interface ChatFileCardProps {
  name: string
  size?: string
  pages?: number
  encrypted?: boolean
  signed?: boolean
  onSave?: () => void
  onOpen?: () => void
}

export const ChatFileCard: React.FC<ChatFileCardProps> = ({
  name, size, pages, encrypted = true, signed = true, onSave, onOpen,
}) => (
  <View style={s.card}>
    <View style={s.body}>
      <View style={s.thumb}>
        <View style={s.thumbLines}>
          {[0.9, 0.6, 0.8, 0.5, 0.75, 0.4].map((w, i) => (
            <View key={i} style={[s.thumbLine, { width: `${w * 100}%` }]} />
          ))}
        </View>
        <View style={s.lockBadge}>
          <ESSIIcon name="lock" size={9} color="#fff" strokeWidth={2.4} />
        </View>
      </View>
      <View style={s.info}>
        <Text style={s.headerLabel}>FILE · VAULT</Text>
        <Text style={s.fileName} numberOfLines={1}>{name}</Text>
        <Text style={s.fileMeta}>{[pages ? `${pages}p` : null, size].filter(Boolean).join(' · ')}</Text>
        <View style={s.chips}>
          {encrypted ? <ESSIChip label="Encrypted" bg={palette.accentSoft} color={palette.accentInk} icon={<ESSIIcon name="lock" size={9} color={palette.accentInk} />} /> : null}
          {signed ? <ESSIChip label="Signed" bg={palette.surface3} color={palette.textMuted as string} icon={<ESSIIcon name="check" size={9} color={palette.textMuted as string} />} /> : null}
        </View>
      </View>
    </View>
    <View style={s.actions}>
      <Pressable style={s.saveBtn} onPress={onSave}>
        <Text style={s.saveText}>Save to vault</Text>
      </Pressable>
      <Pressable style={s.openBtn} onPress={onOpen}>
        <ESSIIcon name="eye" size={12} color={palette.text} />
        <Text style={s.openText}>Open</Text>
      </Pressable>
    </View>
  </View>
)

const s = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: palette.surface, borderWidth: 0.5, borderColor: palette.border as string, maxWidth: '86%' },
  body: { flexDirection: 'row', gap: 12, padding: 14 },
  thumb: { width: 58, height: 74, borderRadius: 8, backgroundColor: '#FAF8F3', borderWidth: 0.5, borderColor: palette.borderStrong as string, overflow: 'hidden', position: 'relative', padding: 7 },
  thumbLines: { gap: 2.5 },
  thumbLine: { height: 1.5, backgroundColor: 'rgba(20,18,14,0.35)', borderRadius: 1 },
  lockBadge: { position: 'absolute', bottom: 4, right: 4, width: 18, height: 18, borderRadius: 5, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  headerLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, color: palette.textMuted as string },
  fileName: { fontSize: 14, fontWeight: '600', letterSpacing: -0.15, color: palette.text },
  fileMeta: { fontSize: 11.5, color: palette.textMuted as string, fontFamily: 'Menlo' },
  chips: { flexDirection: 'row', gap: 4, marginTop: 3, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: palette.border as string },
  saveBtn: { flex: 1, padding: 10, alignItems: 'center', backgroundColor: palette.surface },
  saveText: { fontSize: 12.5, fontWeight: '600', color: palette.text },
  openBtn: { flex: 1, flexDirection: 'row', padding: 10, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: palette.surface2 },
  openText: { fontSize: 12.5, fontWeight: '600', color: palette.text },
})
