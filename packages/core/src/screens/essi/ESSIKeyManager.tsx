import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'

import { ESSIScreen, ESSIPageTitle, ESSISurface, ESSISectionLabel, ESSIButton, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { KeyManager, type StoredSigningKey } from '../../modules/signing'

const ESSIKeyManager: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [keys, setKeys] = useState<StoredSigningKey[]>([])

  const load = useCallback(async () => {
    setKeys(await KeyManager.listKeys())
  }, [])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )
  useEffect(() => {
    load()
  }, [load])

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Delete key?', `${name} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await KeyManager.deleteKey(id)
          load()
        },
      },
    ])
  }

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title="Signing keys" subtitle="Used to sign PDFs · stored encrypted on this device" />

      <View style={styles.actions}>
        <ESSIButton title="New key" onPress={() => navigation.navigate(Screens.ESSIKeyCreate as any)} />
        <ESSIButton
          title="Import .p12"
          variant="ghost"
          onPress={() => navigation.navigate(Screens.ESSIKeyImport as any)}
        />
      </View>

      <ESSISectionLabel label="Your keys" />
      {keys.length === 0 ? (
        <ESSISurface style={styles.empty}>
          <ESSIIcon name="key" size={28} color={palette.textDim as string} />
          <Text style={styles.emptyTitle}>No keys yet</Text>
          <Text style={styles.emptySub}>Create a new self-signed key or import an existing PKCS#12 (.p12) file.</Text>
        </ESSISurface>
      ) : (
        <ESSISurface padding={0}>
          {keys.map((k, i) => (
            <Pressable
              key={k.id}
              style={[styles.row, i < keys.length - 1 && styles.rowBorder]}
              onLongPress={() => handleDelete(k.id, k.name)}
            >
              <View style={styles.rowIcon}>
                <ESSIIcon name="key" size={16} color={palette.text} />
              </View>
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{k.name}</Text>
                <Text style={styles.rowSub}>
                  {k.algorithm} · expires {new Date(k.expiresAt).toLocaleDateString()}
                </Text>
              </View>
            </Pressable>
          ))}
        </ESSISurface>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10, marginBottom: spacing.lg },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  emptyTitle: { ...typography.bodyBold, color: palette.text },
  emptySub: { ...typography.caption, color: palette.textMuted as string, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  rowBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  rowSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 2 },
})

export default ESSIKeyManager
