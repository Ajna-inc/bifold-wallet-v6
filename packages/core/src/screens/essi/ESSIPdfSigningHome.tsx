import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSITopIconButton,
  ESSIButton,
} from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { listSigningInbox } from '../../modules/signing'

interface InboxItem {
  sessionId: string
  title: string
  createdAt?: Date
}

const ESSIPdfSigningHome: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent } = useAgent()
  const [items, setItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!agent) return
    setLoading(true)
    try {
      const sessions = await listSigningInbox(agent)
      setItems(
        sessions.map((s) => ({
          sessionId: s.sessionId,
          title: (s.object as any)?.displayHints?.title || (s.object as any)?.id || 'Untitled document',
          createdAt: s.createdAt,
        }))
      )
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[PdfSigningHome] load failed:', err)
    } finally {
      setLoading(false)
    }
  }, [agent])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )
  useEffect(() => {
    load()
  }, [load])

  return (
    <ESSIScreen scrollable>
      <ESSIPageTitle
        title="PDF Signing"
        subtitle="Sign documents · keys never leave this device"
        right={
          <ESSITopIconButton
            icon="key"
            onPress={() => navigation.navigate(Screens.ESSIKeyManager as any)}
          />
        }
      />

      <View style={styles.actions}>
        <ESSIButton
          title="Send for signing"
          onPress={() => navigation.navigate(Screens.ESSIPdfSigningUpload as any)}
        />
      </View>

      <ESSISectionLabel label="Awaiting your signature" />
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : items.length === 0 ? (
        <ESSISurface style={styles.emptyCard}>
          <ESSIIcon name="doc" size={28} color={palette.textDim as string} />
          <Text style={styles.emptyTitle}>No pending requests</Text>
          <Text style={styles.emptySub}>Documents others send you for signing will appear here.</Text>
        </ESSISurface>
      ) : (
        <ESSISurface padding={0}>
          {items.map((item, i) => (
            <Pressable
              key={item.sessionId}
              style={[styles.row, i < items.length - 1 && styles.rowBorder]}
              onPress={() => navigation.navigate(Screens.ESSIPdfSign as any, { sessionId: item.sessionId })}
            >
              <View style={styles.rowIcon}>
                <ESSIIcon name="doc" size={18} color={palette.text} />
              </View>
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.rowSub}>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</Text>
              </View>
              <ESSIIcon name="chev" size={14} color={palette.textDim as string} />
            </Pressable>
          ))}
        </ESSISurface>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  actions: { marginBottom: spacing.lg },
  center: { paddingVertical: 40, alignItems: 'center' },
  emptyCard: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  emptyTitle: { ...typography.bodyBold, color: palette.text },
  emptySub: { ...typography.caption, color: palette.textMuted as string, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  rowBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  rowSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 2 },
})

export default ESSIPdfSigningHome
