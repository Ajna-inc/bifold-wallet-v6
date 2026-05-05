import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import RNFS from 'react-native-fs'
import { Buffer } from 'buffer'

import { ESSIScreen, ESSIPageTitle, ESSISurface, ESSISectionLabel, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import PdfPreview from '../../components/essi/signing/PdfPreview'
import { verifySignedPdf, type SignatureInfo } from '../../modules/signing'

interface RouteParams {
  filePath: string
}

const ESSIPdfVerify: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<Record<string, RouteParams>, string>>()
  const { filePath } = route.params || ({} as RouteParams)

  const [info, setInfo] = useState<SignatureInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const run = async () => {
      try {
        const b64 = await RNFS.readFile(filePath, 'base64')
        const bytes = new Uint8Array(Buffer.from(b64, 'base64'))
        const result = await verifySignedPdf(bytes)
        setInfo(result)
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[Verify] failed:', err)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [filePath])

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title="Verify signature" subtitle="Inspect the signed PDF" />

      <View style={styles.preview}>
        <PdfPreview uri={`file://${filePath}`} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.accent} />
        </View>
      ) : info ? (
        <>
          <ESSISectionLabel label="Signature" />
          <ESSISurface>
            <View style={styles.row}>
              <ESSIIcon name={info.isValid ? 'check' : 'x'} size={18} color={(info.isValid ? palette.success : palette.danger) as string} />
              <Text style={styles.title}>{info.isValid ? 'Valid signature' : 'Invalid signature'}</Text>
            </View>
            <Text style={styles.line}>Signed by: {info.signerName}</Text>
            <Text style={styles.line}>Issuer: {info.certificate.issuer}</Text>
            <Text style={styles.line}>At: {new Date(info.signingTime).toLocaleString()}</Text>
            {info.reason ? <Text style={styles.line}>Reason: {info.reason}</Text> : null}
            {info.location ? <Text style={styles.line}>Location: {info.location}</Text> : null}
            <Text style={styles.note}>{info.validationMessage}</Text>
          </ESSISurface>
        </>
      ) : (
        <ESSISurface>
          <Text style={styles.line}>No signature found in this PDF.</Text>
        </ESSISurface>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  preview: { height: 320, borderRadius: 12, overflow: 'hidden', marginBottom: spacing.lg, backgroundColor: '#fff' },
  center: { alignItems: 'center', paddingVertical: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...typography.bodyBold, color: palette.text },
  line: { fontSize: 13, color: palette.text, marginTop: 6 },
  note: { fontSize: 11, color: palette.textMuted as string, marginTop: 10 },
})

export default ESSIPdfVerify
