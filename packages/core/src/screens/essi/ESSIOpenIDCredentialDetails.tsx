import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, Alert } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp, StackScreenProps } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useAgent } from '@credo-ts/react-hooks'
import { SdJwtVcRecord, W3cCredentialRecord, MdocRecord, W3cV2CredentialRecord } from '@credo-ts/core'

import { ESSIScreen, ESSIButton, ESSISurface, ESSISectionLabel, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens, TabStacks, RootStackParams } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { TOKENS, useServices } from '../../container-api'

import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { OpenIDCredentialType } from '../../modules/openid/types'
import { getCredentialForDisplay } from '../../modules/openid/display'

type Props = StackScreenProps<RootStackParams, Screens.OpenIDCredentialDetails>

const ESSIOpenIDCredentialDetails: React.FC<Props> = ({ route }) => {
  const { credentialId, type } = route.params as { credentialId: string; type: OpenIDCredentialType }
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent } = useAgent()
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const { deleteCredential } = useOpenIDCredentials()

  const { getSdJwtCredentialById, getW3CCredentialById } = useOpenIDCredentials()
  const [credential, setCredential] = useState<W3cCredentialRecord | W3cV2CredentialRecord | SdJwtVcRecord | MdocRecord | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      if (!agent) return
      try {
        let record: any = null
        if (type === OpenIDCredentialType.SdJwtVc) {
          record = await getSdJwtCredentialById(credentialId)
        } else if (type === OpenIDCredentialType.W3cCredential || type === OpenIDCredentialType.W3cV2Credential) {
          record = await getW3CCredentialById(credentialId)
        } else if (type === OpenIDCredentialType.Mdoc) {
          try { record = await (agent as any).mdoc?.getById(credentialId) } catch {}
        }
        setCredential(record)
      } catch (err) {
        logger.error(`Failed to load OpenID credential: ${err}`)
      }
      setLoading(false)
    }
    load()
  }, [agent, credentialId, type, logger, getSdJwtCredentialById, getW3CCredentialById])

  const credentialDisplay = credential ? getCredentialForDisplay(credential) : undefined
  const display = credentialDisplay?.display
  const issuerName = display?.issuer?.name || 'Unknown Issuer'
  const credName = display?.name || 'Credential'
  const description = display?.description || ''

  // Extract attributes
  const attributes: Array<{ name: string; value: string }> = []
  if (credentialDisplay?.attributes) {
    for (const [key, val] of Object.entries(credentialDisplay.attributes)) {
      if (val && typeof val === 'object' && 'value' in val) {
        attributes.push({ name: key, value: String((val as any).value || '') })
      } else if (typeof val === 'string') {
        attributes.push({ name: key, value: val })
      } else if (val !== null && val !== undefined) {
        attributes.push({ name: key, value: JSON.stringify(val) })
      }
    }
  }

  const handleRemove = () => {
    Alert.alert(
      t('CredentialDetails.RemoveTitle') || 'Remove Credential',
      t('CredentialDetails.RemoveConfirmation') || 'Are you sure you want to remove this credential?',
      [
        { text: t('Global.Cancel'), style: 'cancel' },
        {
          text: t('Global.Remove') || 'Remove', style: 'destructive', onPress: async () => {
            try {
              if (credential) await deleteCredential(credential)
              navigation.goBack()
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to remove credential')
            }
          },
        },
      ]
    )
  }

  if (loading) {
    return (
      <ESSIScreen headerTitle="Credential Details" headerLeft="back" onHeaderLeftPress={() => navigation.goBack()}>
        <View style={styles.center}>
          <ESSIIcon name="loader" size={32} color={palette.textMuted as string} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </ESSIScreen>
    )
  }

  if (!credential) {
    return (
      <ESSIScreen headerTitle="Credential Details" headerLeft="back" onHeaderLeftPress={() => navigation.goBack()}>
        <View style={styles.center}>
          <ESSIIcon name="alert-circle" size={32} color={palette.danger} />
          <Text style={styles.loadingText}>Credential not found</Text>
        </View>
      </ESSIScreen>
    )
  }

  return (
    <ESSIScreen
      headerTitle={t('Screens.CredentialDetails') || 'Credential Details'}
      headerLeft="back"
      onHeaderLeftPress={() => navigation.goBack()}
      testID={testIdWithKey('ESSIOpenIDCredentialDetails')}
      scrollable
    >
      {/* About */}
      <ESSISectionLabel label="About" />
      <ESSISurface>
        <View style={styles.aboutRow}>
          <Text style={styles.aboutLabel}>Type</Text>
          <View style={styles.aboutValueRow}>
            <ESSIIcon name="shield" size={14} color={palette.accent} />
            <Text style={styles.aboutValue}>{credName}</Text>
          </View>
        </View>
        {description ? (
          <View style={[styles.aboutRow, styles.aboutRowBorder]}>
            <Text style={styles.aboutDesc}>{description}</Text>
          </View>
        ) : null}
        <View style={[styles.aboutRow, styles.aboutRowBorder]}>
          <Text style={styles.aboutLabel}>Format</Text>
          <Text style={styles.aboutValue}>
            {type === OpenIDCredentialType.SdJwtVc ? 'SD-JWT VC' : type === OpenIDCredentialType.Mdoc ? 'mDL/mdoc' : 'W3C VC'}
          </Text>
        </View>
      </ESSISurface>

      {/* Attributes */}
      {attributes.length > 0 && (
        <>
          <ESSISectionLabel label="Attributes" />
          <ESSISurface>
            <Text style={styles.attrHeader}>Credential attributes</Text>
            {attributes.map((attr, i) => (
              <View key={i} style={[styles.attrRow, i < attributes.length - 1 && styles.attrRowBorder]}>
                <Text style={styles.attrName}>{attr.name}:</Text>
                <Text style={styles.attrValue}>{attr.value}</Text>
              </View>
            ))}
          </ESSISurface>
        </>
      )}

      {/* Issued by */}
      <ESSISectionLabel label="Issued by" />
      <ESSISurface style={styles.issuerCard}>
        <View style={styles.issuerRow}>
          <View style={styles.issuerIcon}>
            <ESSIIcon name="user" size={18} color={palette.textMuted as string} />
          </View>
          <Text style={styles.issuerName}>{issuerName}</Text>
          <ESSIIcon name="chevron-right" size={16} color={palette.textMuted as string} />
        </View>
      </ESSISurface>

      {/* Remove */}
      <View style={styles.removeSection}>
        <ESSIButton title="Remove Credential" onPress={handleRemove} variant="ghost" />
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadingText: { ...typography.body, color: palette.textMuted as string },
  aboutRow: { paddingVertical: 12 },
  aboutRowBorder: { borderTopWidth: 0.5, borderTopColor: palette.border as string },
  aboutLabel: { fontSize: 12, color: palette.textMuted as string, marginBottom: 4 },
  aboutValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aboutValue: { fontSize: 15, fontWeight: '600', color: palette.text },
  aboutDesc: { fontSize: 13, color: palette.textMuted as string, lineHeight: 20 },
  attrHeader: { fontSize: 14, fontWeight: '600', color: palette.text, marginBottom: 8 },
  attrRow: { flexDirection: 'row', paddingVertical: 10 },
  attrRowBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  attrName: { fontSize: 13, fontWeight: '500', color: palette.textMuted as string, marginRight: 8 },
  attrValue: { fontSize: 13, fontWeight: '500', color: palette.text, flex: 1 },
  issuerCard: {},
  issuerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  issuerIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: palette.surface3, alignItems: 'center', justifyContent: 'center',
  },
  issuerName: { flex: 1, fontSize: 14, fontWeight: '500', color: palette.text },
  removeSection: { marginTop: spacing.xl },
})

export default ESSIOpenIDCredentialDetails
