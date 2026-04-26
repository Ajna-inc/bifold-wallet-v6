import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIChip,
  ESSITopIconButton,
  ESSIButton,
} from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

interface SignScreenParams {
  sessionId: string
}

const ESSISign: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<{ Sign: SignScreenParams }, 'Sign'>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined

  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const sessionId = route.params?.sessionId

  useEffect(() => {
    const loadSession = async () => {
      if (!agent || !sessionId) {
        setLoading(false)
        return
      }
      try {
        const signingApi = (agent as any).modules?.signing
        if (!signingApi) {
          setLoading(false)
          return
        }
        const record = await signingApi.getById(sessionId)
        setSession(record)
      } catch (err) {
        console.warn('[ESSISign] Failed to load session:', err)
      }
      setLoading(false)
    }

    loadSession()
  }, [agent, sessionId])

  const handleSign = useCallback(async () => {
    if (!agent || !session) return
    try {
      const signingApi = (agent as any).modules?.signing
      // First consent, then sign
      const objectId = session.object?.id
      // Use first available key
      const keyId = session.consentMessages?.[0]?.keyId || 'default'

      await signingApi.consentToSign(sessionId, { objectId, keyId })
      await signingApi.sign(sessionId, { objectId, keyId })

      Alert.alert('Signed', 'Document signed successfully')
      navigation.goBack()
    } catch (err) {
      Alert.alert('Error', `Failed to sign: ${(err as Error)?.message}`)
    }
  }, [agent, session, sessionId, navigation])

  const handleDecline = useCallback(async () => {
    if (!agent || !sessionId) return
    Alert.alert('Decline', 'Are you sure you want to decline this signing request?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Decline',
        style: 'destructive',
        onPress: async () => {
          try {
            const signingApi = (agent as any).modules?.signing
            await signingApi.decline(sessionId, 'User declined')
            navigation.goBack()
          } catch (err) {
            Alert.alert('Error', `Failed to decline: ${(err as Error)?.message}`)
          }
        },
      },
    ])
  }, [agent, sessionId, navigation])

  if (loading) {
    return (
      <ESSIScreen testID={testIdWithKey('Sign')}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      </ESSIScreen>
    )
  }

  const signerCount = session?.threshold ? `${session.threshold.n} of ${session.threshold.m}` : '1 of 1'

  return (
    <ESSIScreen testID={testIdWithKey('Sign')} scrollable={false} noPad>
      {/* Header */}
      <View style={styles.header}>
        <ESSITopIconButton icon="chevL" onPress={() => navigation.goBack()} />
        <ESSIChip label={`${signerCount} signatures`} bg={palette.surface3} color={palette.textMuted as string} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          <Text style={styles.overline}>Signing request</Text>
          <Text style={styles.title}>{session?.object?.mediaType?.includes('pdf') ? 'Document' : 'Data'}</Text>

          {/* Document preview placeholder */}
          <View style={styles.docPreview}>
            <View style={styles.docLines}>
              {[0.9, 0.6, 0.8, 0.5, 0.75, 0.4, 0.85, 0.55].map((w, i) => (
                <View key={i} style={[styles.docLine, { width: `${w * 100}%` }]} />
              ))}
            </View>
            <View style={styles.signatureArea}>
              <Text style={styles.signHere}>SIGN HERE →</Text>
            </View>
          </View>

          {/* Details */}
          <ESSISurface style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Role</Text>
              <Text style={styles.detailValue}>{session?.role || 'signer'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>State</Text>
              <Text style={styles.detailValue}>{session?.state || 'pending'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Format</Text>
              <Text style={styles.detailValueMono}>{session?.suite?.suite || 'Ed25519'}</Text>
            </View>
          </ESSISurface>

          {/* Action buttons */}
          <View style={styles.buttons}>
            <ESSIButton
              title="Adopt signature & sign"
              onPress={handleSign}
              variant="accent"
              fullWidth
              icon={<ESSIIcon name="sign" size={16} color="#fff" />}
              disabled={session?.state === 'completed' || session?.state === 'declined'}
            />
            <ESSIButton
              title="Decline"
              onPress={handleDecline}
              variant="ghost"
              fullWidth
              disabled={session?.state === 'completed' || session?.state === 'declined'}
            />
          </View>
        </View>
      </ScrollView>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, paddingTop: 8, paddingBottom: 12,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  body: { paddingHorizontal: 16 },
  overline: {
    ...typography.sectionLabel, color: palette.textMuted as string, marginBottom: 6,
  },
  title: {
    fontSize: 26, fontWeight: '700', letterSpacing: -0.6, lineHeight: 30,
    color: palette.text, marginBottom: 16,
  },
  // ── Doc preview ──
  docPreview: {
    borderRadius: 14, overflow: 'hidden', padding: 18, marginBottom: 18,
    backgroundColor: '#FAF8F3', minHeight: 200,
    borderWidth: 0.5, borderColor: palette.border as string,
  },
  docLines: { gap: 4 },
  docLine: {
    height: 2, borderRadius: 1, backgroundColor: 'rgba(20,18,14,0.25)',
  },
  signatureArea: {
    marginTop: 24, paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderStyle: 'dashed', borderColor: palette.accent,
    borderRadius: 4, backgroundColor: palette.accentSoft,
    alignItems: 'center',
  },
  signHere: {
    fontSize: 9, fontWeight: '600', letterSpacing: 1, color: palette.accentInk,
  },
  // ── Details ──
  detailsCard: { marginBottom: 18 },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10,
  },
  detailLabel: { fontSize: 13, color: palette.textMuted as string },
  detailValue: { fontSize: 13, fontWeight: '600', color: palette.text },
  detailValueMono: { fontSize: 13, fontWeight: '600', color: palette.text, fontFamily: 'Menlo' },
  // ── Buttons ──
  buttons: { gap: 8 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
})

export default ESSISign
