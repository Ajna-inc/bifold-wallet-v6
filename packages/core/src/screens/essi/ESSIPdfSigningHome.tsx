import React, { useCallback, useEffect, useRef, useState } from 'react'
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

const POLL_INTERVAL_MS = 5000

const ESSIPdfSigningHome: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent } = useAgent()
  const [items, setItems] = useState<InboxItem[]>([])
  const [loading, setLoading] = useState(true)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const load = useCallback(async (showSpinner = true) => {
    if (!agent) return
    if (showSpinner) setLoading(true)
    try {
      const sessions = await listSigningInbox(agent)
      if (!mountedRef.current) return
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
      if (mountedRef.current && showSpinner) setLoading(false)
    }
  }, [agent])

  // Subscribe to signing state-change events so the list updates immediately
  // when a new request arrives from a remote peer.
  useEffect(() => {
    if (!agent) return
    const handler = () => { load(false) }
    try {
      (agent as any).events?.on('SigningStateChanged', handler)
    } catch {
      // signing events not available — polling covers this
    }
    return () => {
      try {
        (agent as any).events?.off('SigningStateChanged', handler)
      } catch { /* ignore */ }
    }
  }, [agent, load])

  // Poll while focused as a reliable fallback (handles messages that arrived
  // before the event subscription was set up).
  useFocusEffect(
    useCallback(() => {
      load()
      const interval = setInterval(() => load(false), POLL_INTERVAL_MS)
      return () => clearInterval(interval)
    }, [load])
  )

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
