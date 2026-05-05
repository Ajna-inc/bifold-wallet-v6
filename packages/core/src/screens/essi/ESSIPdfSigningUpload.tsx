import React, { useState } from 'react'
import { View, Text, StyleSheet, Alert } from 'react-native'
import DocumentPicker from 'react-native-document-picker'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'

import { ESSIScreen, ESSIPageTitle, ESSISurface, ESSIButton, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'

const ESSIPdfSigningUpload: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [picked, setPicked] = useState<{ uri: string; fileName: string; size: number } | null>(null)

  const handlePick = async () => {
    try {
      const res = await DocumentPicker.pickSingle({ type: [DocumentPicker.types.pdf], copyTo: 'cachesDirectory' })
      const uri = (res as any).fileCopyUri || res.uri
      setPicked({ uri, fileName: res.name || 'document.pdf', size: res.size || 0 })
    } catch (err: any) {
      if (DocumentPicker.isCancel(err)) return
      Alert.alert('Pick failed', String(err?.message || err))
    }
  }

  const handleNext = () => {
    if (!picked) return
    navigation.navigate(Screens.ESSIPdfFieldPlacement as any, { uri: picked.uri, fileName: picked.fileName })
  }

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title="Send for signing" subtitle="Step 1 of 3 · choose a PDF" />

      <ESSISurface style={styles.dropzone} onPress={handlePick}>
        <ESSIIcon name="doc" size={28} color={palette.text} />
        <Text style={styles.dropTitle}>{picked ? picked.fileName : 'Choose a PDF'}</Text>
        <Text style={styles.dropSub}>
          {picked ? `${(picked.size / 1024).toFixed(1)} KB · tap to change` : 'Tap to browse files'}
        </Text>
      </ESSISurface>

      <View style={styles.actions}>
        <ESSIButton title="Continue" onPress={handleNext} disabled={!picked} />
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  dropzone: {
    alignItems: 'center',
    paddingVertical: 38,
    gap: 8,
    marginTop: spacing.md,
  },
  dropTitle: { ...typography.bodyBold, color: palette.text },
  dropSub: { ...typography.caption, color: palette.textMuted as string },
  actions: { marginTop: spacing.lg },
})

export default ESSIPdfSigningUpload
