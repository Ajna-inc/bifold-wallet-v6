import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'
import { kemGenerateKeypair, kemEncapsulate, kemDecapsulate, encryptWithPassphraseRn, decryptWithPassphraseRn } from '@ajna-inc/vaults'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSITopIconButton,
} from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

interface VaultItem {
  id: string
  vaultId: string
  filename: string
  size: number
  description?: string
  createdAt: string
  isShared: boolean
  isEncrypted: boolean
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

const bytesEqual = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, i) => byte === b[i])

interface DiagnosticResult {
  label: string
  status: 'pending' | 'pass' | 'fail'
  detail?: string
}

const initialDiagnostics: DiagnosticResult[] = [
  { label: 'VaultsModule registered on agent', status: 'pending' },
  { label: 'ML-KEM-768 encapsulate/decapsulate round trip', status: 'pending' },
  { label: 'Passphrase encrypt/decrypt (react-native-argon2)', status: 'pending' },
]

const ESSIVault: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [vaults, setVaults] = useState<VaultItem[]>([])
  const [loading, setLoading] = useState(true)
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>(initialDiagnostics)

  useEffect(() => {
    const runDiagnostics = async () => {
      const vaultsApi = (agent as any)?.modules?.vaults
      const results: DiagnosticResult[] = [...initialDiagnostics]

      results[0] = vaultsApi
        ? { ...results[0], status: 'pass' }
        : { ...results[0], status: 'fail', detail: 'agent.modules.vaults is undefined' }
      setDiagnostics([...results])
      if (!vaultsApi) return

      try {
        const kp = kemGenerateKeypair()
        const { ciphertext, sharedSecret } = kemEncapsulate(kp.publicKey)
        const decapsulated = kemDecapsulate(ciphertext, kp.secretKey)
        results[1] = bytesEqual(sharedSecret, decapsulated)
          ? { ...results[1], status: 'pass' }
          : { ...results[1], status: 'fail', detail: 'shared secrets did not match' }
      } catch (err: any) {
        results[1] = { ...results[1], status: 'fail', detail: err?.message ?? String(err) }
      }
      setDiagnostics([...results])

      try {
        const plaintext = new TextEncoder().encode(`vaults-diagnostic-${Date.now()}`)
        const doc = await encryptWithPassphraseRn(plaintext, 'diagnostic-passphrase')
        const decrypted = await decryptWithPassphraseRn(doc, 'diagnostic-passphrase')
        results[2] = bytesEqual(plaintext, decrypted)
          ? { ...results[2], status: 'pass' }
          : { ...results[2], status: 'fail', detail: 'decrypted bytes did not match' }
      } catch (err: any) {
        results[2] = { ...results[2], status: 'fail', detail: err?.message ?? String(err) }
      }
      setDiagnostics([...results])
    }

    runDiagnostics()
  }, [agent])

  useEffect(() => {
    const loadVaults = async () => {
      if (!agent) return
      try {
        const vaultsApi = (agent as any).modules?.vaults
        if (!vaultsApi) {
          setLoading(false)
          return
        }

        const records = await vaultsApi.list()
        const mapped: VaultItem[] = (records || []).map((r: any) => ({
          id: r.id,
          vaultId: r.vaultId,
          filename: r.header?.metadata?.filename || r.header?.metadata?.documentType || 'Document',
          size: r.ciphertextSize || 0,
          description: r.description || r.header?.metadata?.description,
          createdAt: r.createdAt?.toISOString?.() || '',
          isShared: !!r.header?.metadata?.receivedFrom,
          isEncrypted: true,
        }))

        setVaults(mapped)
      } catch (err) {
        console.warn('[ESSIVault] Failed to load vaults:', err)
      }
      setLoading(false)
    }

    loadVaults()
  }, [agent])

  const sharedVaults = vaults.filter((v) => v.isShared)
  const ownVaults = vaults.filter((v) => !v.isShared)

  const formatDate = (iso: string): string => {
    if (!iso) return ''
    try {
      const d = new Date(iso)
      const now = new Date()
      const diffMs = now.valueOf() - d.valueOf()
      if (diffMs < 86400000) return 'Today'
      if (diffMs < 172800000) return 'Yesterday'
      return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    } catch {
      return ''
    }
  }

  const handleOpenVault = useCallback(
    async (vaultId: string) => {
      if (!agent) return
      try {
        // Prompt for passphrase
        Alert.prompt?.(
          'Open Vault',
          'Enter passphrase to decrypt this file',
          async (passphrase: string) => {
            if (!passphrase) return
            try {
              const vaultsApi = (agent as any).modules?.vaults
              const data = await vaultsApi.open(vaultId, { passphrase })
              // Data is a Uint8Array — handle display/save
              Alert.alert('Vault Opened', 'File decrypted successfully')
            } catch (err) {
              Alert.alert('Error', 'Failed to decrypt. Wrong passphrase?')
            }
          },
          'secure-text'
        )
      } catch (err) {
        console.warn('[ESSIVault] Open failed:', err)
      }
    },
    [agent]
  )

  const renderFileItem = (item: VaultItem, last: boolean) => (
    <Pressable
      key={item.id}
      style={[styles.fileRow, !last && styles.fileBorder]}
      onPress={() => handleOpenVault(item.vaultId)}
    >
      <View style={styles.fileThumb}>
        <ESSIIcon name="doc" size={18} color={palette.text} />
        {item.isShared ? (
          <View style={styles.unreadDot} />
        ) : null}
      </View>
      <View style={styles.fileInfo}>
        <Text style={styles.fileName} numberOfLines={1}>{item.filename}</Text>
        <Text style={styles.fileMeta}>
          {item.description || formatFileSize(item.size)}
        </Text>
      </View>
      <Text style={styles.fileDate}>{formatDate(item.createdAt)}</Text>
    </Pressable>
  )

  return (
    <ESSIScreen testID={testIdWithKey('Vault')} scrollable={true}>
      <ESSIPageTitle
        title="Vault"
        subtitle={`${vaults.length} files · E2E encrypted`}
        right={<ESSITopIconButton icon="plus" onPress={() => {}} />}
      />

      {/* Vaults module diagnostics (temporary — Phase 1 feasibility spike) */}
      <ESSISurface style={styles.keyCard}>
        {diagnostics.map((d, i) => (
          <View key={d.label} style={[styles.diagRow, i > 0 && styles.diagBorder]}>
            <View
              style={[
                styles.diagDot,
                d.status === 'pass' && styles.diagDotPass,
                d.status === 'fail' && styles.diagDotFail,
              ]}
            />
            <View style={styles.keyInfo}>
              <Text style={styles.keyTitle}>{d.label}</Text>
              {d.detail ? <Text style={styles.keySub}>{d.detail}</Text> : null}
            </View>
            <Text style={styles.diagStatus}>
              {d.status === 'pending' ? '…' : d.status === 'pass' ? 'PASS' : 'FAIL'}
            </Text>
          </View>
        ))}
      </ESSISurface>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : vaults.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ESSIIcon name="vault" size={40} color={palette.textDim as string} />
          <Text style={styles.emptyText}>No files yet</Text>
          <Text style={styles.emptySubtext}>Encrypted files shared with you or stored by you will appear here</Text>
        </View>
      ) : (
        <>
          {/* Shared with you */}
          {sharedVaults.length > 0 ? (
            <>
              <ESSISectionLabel label="Shared with you" />
              <ESSISurface padding={0} style={styles.section}>
                {sharedVaults.map((v, i) => renderFileItem(v, i === sharedVaults.length - 1))}
              </ESSISurface>
            </>
          ) : null}

          {/* Your files */}
          {ownVaults.length > 0 ? (
            <>
              <ESSISectionLabel label="Your files" />
              <View style={styles.filesGrid}>
                {ownVaults.map((v) => (
                  <ESSISurface
                    key={v.id}
                    style={styles.fileGridItem}
                    onPress={() => handleOpenVault(v.vaultId)}
                  >
                    <ESSIIcon name="doc" size={22} color={palette.textMuted as string} />
                    <View style={styles.fileGridBottom}>
                      <Text style={styles.fileGridName} numberOfLines={2}>{v.filename}</Text>
                      <Text style={styles.fileGridSize}>{formatFileSize(v.size)}</Text>
                    </View>
                  </ESSISurface>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  keyCard: { marginBottom: 18 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  keyIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: palette.success,
    alignItems: 'center', justifyContent: 'center',
  },
  keyInfo: { flex: 1 },
  keyTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  keySub: { fontSize: 12, color: palette.textMuted as string },
  diagRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  diagBorder: { borderTopWidth: 0.5, borderTopColor: palette.border as string },
  diagDot: {
    width: 10, height: 10, borderRadius: 999,
    backgroundColor: palette.textDim as string,
  },
  diagDotPass: { backgroundColor: palette.success },
  diagDotFail: { backgroundColor: palette.danger as string },
  diagStatus: { fontSize: 11, fontWeight: '700', color: palette.textDim as string },
  loadingContainer: { paddingVertical: 40, alignItems: 'center' },
  emptyContainer: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { ...typography.bodyBold, color: palette.text },
  emptySubtext: { ...typography.caption, color: palette.textMuted as string, textAlign: 'center' },
  section: { marginBottom: 22 },
  fileRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
  },
  fileBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  fileThumb: {
    width: 40, height: 48, borderRadius: 6,
    backgroundColor: palette.surface3,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0, position: 'relative',
  },
  unreadDot: {
    position: 'absolute', top: -3, right: -3,
    width: 10, height: 10, borderRadius: 999,
    backgroundColor: palette.accent,
    borderWidth: 2, borderColor: palette.surface,
  },
  fileInfo: { flex: 1, minWidth: 0 },
  fileName: { fontSize: 14, fontWeight: '600', letterSpacing: -0.15, color: palette.text },
  fileMeta: { fontSize: 12, color: palette.textMuted as string, marginTop: 2 },
  fileDate: { fontSize: 11.5, color: palette.textDim as string },
  filesGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
  },
  fileGridItem: {
    width: '48%' as any, minHeight: 110,
    justifyContent: 'space-between',
  },
  fileGridBottom: { marginTop: 'auto' as any },
  fileGridName: { fontSize: 13, fontWeight: '600', letterSpacing: -0.1, lineHeight: 16, color: palette.text },
  fileGridSize: { fontSize: 11, color: palette.textDim as string, marginTop: 3 },
})

export default ESSIVault
