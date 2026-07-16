import React, { useState } from 'react'
import { View, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import DocumentPicker from 'react-native-document-picker'
import RNFS from 'react-native-fs'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { Buffer } from 'buffer'

import { ESSIScreen, ESSIPageTitle, ESSIButton, ESSISurface, ESSISectionLabel, ESSITextField } from '../../components/essi'
import { palette, spacing } from '../../theme/essi'
import { KeyManager } from '../../modules/signing'

const ESSIKeyImport: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [picked, setPicked] = useState<{ uri: string; name: string } | null>(null)
  const [filePassword, setFilePassword] = useState('')
  const [storePassword, setStorePassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const pick = async () => {
    try {
      const res = await DocumentPicker.pickSingle({ type: ['public.x509-certificate', '*/*'], copyTo: 'cachesDirectory' })
      const uri = (res as any).fileCopyUri || res.uri
      setPicked({ uri, name: res.name || 'key.p12' })
    } catch (err: any) {
      if (DocumentPicker.isCancel(err)) return
      Alert.alert('Pick failed', String(err?.message || err))
    }
  }

  const importNow = async () => {
    if (!picked) return Alert.alert('Pick a file first')
    if (!filePassword || !storePassword) return Alert.alert('Both passwords required')
    setBusy(true)
    try {
      const path = picked.uri.replace('file://', '')
      const b64 = await RNFS.readFile(path, 'base64')
      const bytes = new Uint8Array(Buffer.from(b64, 'base64'))
      await KeyManager.importP12(bytes, filePassword, storePassword, name || picked.name)
      navigation.goBack()
    } catch (err: any) {
      Alert.alert('Import failed', String(err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title="Import .p12" subtitle="Bring an existing PKCS#12 key" />

      <ESSISectionLabel label="File" />
      <ESSISurface onPress={pick} style={styles.pickBox}>
        <ESSIButton title={picked ? picked.name : 'Choose .p12 file'} onPress={pick} variant="ghost" />
      </ESSISurface>

      <ESSISectionLabel label="Passwords" />
      <ESSITextField label="File password" value={filePassword} onChangeText={setFilePassword} secureTextEntry />
      <ESSITextField label="On-device store password" value={storePassword} onChangeText={setStorePassword} secureTextEntry />
      <ESSITextField label="Name (optional)" value={name} onChangeText={setName} />

      <View style={styles.actions}>
        {busy ? <ActivityIndicator color={palette.accent} /> : <ESSIButton title="Import" onPress={importNow} />}
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  pickBox: { padding: 0 },
  actions: { marginTop: spacing.lg, marginBottom: spacing.xl },
})

export default ESSIKeyImport
