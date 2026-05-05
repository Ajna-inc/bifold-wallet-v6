import React, { useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet, Alert, ActivityIndicator, ScrollView } from 'react-native'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import { ESSIScreen, ESSIPageTitle, ESSISurface, ESSISectionLabel, ESSIButton, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { decodeSigningRequest, KeyManager, signAndReturn, type SigningField, type StoredSigningKey, resolveSessionRecord } from '../../modules/signing'
import SignaturePad, { SignaturePadHandle } from '../../components/essi/signing/SignaturePad'

interface RouteParams {
  sessionId: string
}

const ESSIPdfSign: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<Record<string, RouteParams>, string>>()
  const { sessionId } = route.params || ({} as RouteParams)
  const { agent } = useAgent()

  const [title, setTitle] = useState<string>('Document')
  const [fields, setFields] = useState<SigningField[]>([])
  const [keys, setKeys] = useState<StoredSigningKey[]>([])
  const [selectedKeyId, setSelectedKeyId] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const padRef = useRef<SignaturePadHandle | null>(null)

  useEffect(() => {
    const load = async () => {
      if (!agent) return
      const session = await resolveSessionRecord(agent, sessionId)
      if (!session) {
        Alert.alert('Not found', `Signing session ${sessionId} not found`)
        return
      }
      const decoded = decodeSigningRequest(session.object)
      if (!decoded) {
        Alert.alert('Invalid request', 'Could not decode the signing request payload')
        return
      }
      setTitle(decoded.title || (session.object as any)?.displayHints?.title || 'Document')
      setFields(decoded.fields || [])

      const stored = await KeyManager.listKeys()
      setKeys(stored)
      if (stored.length > 0) setSelectedKeyId(stored[0].id)
    }
    load()
  }, [agent, sessionId])

  const handleSign = async () => {
    if (!agent) return
    if (!selectedKeyId) {
      Alert.alert('No key', 'Create or import a signing key first.')
      return
    }
    if (!padRef.current || padRef.current.isEmpty()) {
      Alert.alert('Signature required', 'Draw your signature first.')
      return
    }
    Alert.prompt?.(
      'Unlock key',
      'Enter password for this signing key',
      async (password?: string) => {
        if (!password) return
        setBusy(true)
        try {
          const key = await KeyManager.getKey(selectedKeyId, password)
          if (!key) throw new Error('Invalid password')
          const signatureUrl = await padRef.current!.toDataUrl()
          const completions: Record<string, string> = {}
          for (const f of fields) {
            if (f.type === 'signature' || f.type === 'initials') completions[f.id] = signatureUrl
          }
          const { signedFilePath } = await signAndReturn(agent, sessionId, key, completions, key.name)
          Alert.alert('Signed', `Saved to ${signedFilePath}`)
          navigation.navigate(Screens.ESSIPdfSigningHome as any)
        } catch (err: any) {
          Alert.alert('Signing failed', String(err?.message || err))
        } finally {
          setBusy(false)
        }
      },
      'secure-text'
    )
  }

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title={title} subtitle={`${fields.length} fields · sign with your key`} />

      <ESSISectionLabel label="Signature" />
      <ESSISurface>
        <View style={styles.padWrap}>
          <SignaturePad ref={padRef} width={300} height={140} />
        </View>
        <View style={styles.padActions}>
          <Text style={styles.padHint}>Sign with your finger</Text>
          <Text style={styles.padClear} onPress={() => padRef.current?.clear()}>
            Clear
          </Text>
        </View>
      </ESSISurface>

      <ESSISectionLabel label="Signing key" />
      {keys.length === 0 ? (
        <ESSISurface style={styles.empty}>
          <ESSIIcon name="key" size={20} color={palette.textDim as string} />
          <Text style={styles.emptyText}>No signing keys yet</Text>
          <ESSIButton title="Create or import a key" onPress={() => navigation.navigate(Screens.ESSIKeyManager as any)} />
        </ESSISurface>
      ) : (
        <ESSISurface padding={0}>
          <ScrollView style={{ maxHeight: 220 }}>
            {keys.map((k, i) => (
              <Text
                key={k.id}
                style={[styles.keyRow, i < keys.length - 1 && styles.keyBorder, k.id === selectedKeyId && styles.keySelected]}
                onPress={() => setSelectedKeyId(k.id)}
              >
                {`${k.name} · ${k.algorithm}`}
              </Text>
            ))}
          </ScrollView>
        </ESSISurface>
      )}

      <View style={styles.actions}>
        {busy ? (
          <ActivityIndicator color={palette.accent} />
        ) : (
          <ESSIButton title="Sign and return" onPress={handleSign} disabled={keys.length === 0} />
        )}
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  padWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  padActions: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm },
  padHint: { ...typography.caption, color: palette.textMuted as string },
  padClear: { ...typography.caption, color: palette.accent as string, fontWeight: '600' as any },
  empty: { alignItems: 'center', paddingVertical: 22, gap: 10 },
  emptyText: { ...typography.body, color: palette.textMuted as string },
  keyRow: {
    fontSize: 13,
    color: palette.text,
    padding: 14,
  },
  keyBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  keySelected: { backgroundColor: palette.surface3, fontWeight: '600' as any },
  actions: { marginTop: spacing.lg, marginBottom: spacing.xl },
})

export default ESSIPdfSign
