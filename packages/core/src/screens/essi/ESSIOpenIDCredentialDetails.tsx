import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, Alert, Image } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp, StackScreenProps } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useAgent } from '@credo-ts/react-hooks'
import { SdJwtVcRecord, W3cCredentialRecord, MdocRecord, W3cV2CredentialRecord } from '@credo-ts/core'

import { ESSIScreen, ESSIButton, ESSISurface, ESSISectionLabel, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens, RootStackParams } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { TOKENS, useServices } from '../../container-api'

import { Attribute } from '@bifold/oca/build/legacy'

import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { OpenIDCredentialType } from '../../modules/openid/types'
import { getCredentialForDisplay } from '../../modules/openid/display'
import { formatAttrLabel } from '../../utils/credential'
import { buildFieldsFromW3cCredsCredential } from '../../utils/oca'
import { verifyCredentialStatus } from '../../modules/openid/refresh/verifyCredentialStatus'

type Props = StackScreenProps<RootStackParams, Screens.OpenIDCredentialDetails>

const ESSIOpenIDCredentialDetails: React.FC<Props> = ({ route }) => {
  const { credentialId, type } = route.params as { credentialId: string; type: OpenIDCredentialType }
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent } = useAgent()
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const { removeCredential } = useOpenIDCredentials()

  const { getSdJwtCredentialById, getW3CCredentialById } = useOpenIDCredentials()
  const [credential, setCredential] = useState<W3cCredentialRecord | W3cV2CredentialRecord | SdJwtVcRecord | MdocRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [verifying, setVerifying] = useState(true)
  const [isValid, setIsValid] = useState<boolean | null>(null)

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
        if (record) {
          const valid = await verifyCredentialStatus(record, logger)
          setIsValid(valid)
        }
        setVerifying(false)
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

  const fields: Attribute[] = credentialDisplay ? buildFieldsFromW3cCredsCredential(credentialDisplay) : []

  const handleRemove = () => {
    Alert.alert(
      'Remove Credential',
      'Are you sure you want to remove this credential?',
      [
        { text: t('Global.Cancel') as string, style: 'cancel' },
        {
          text: (t('Global.Remove') as string) || 'Remove', style: 'destructive', onPress: async () => {
            try {
              if (credential) await removeCredential(credential, type)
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
      {fields.length > 0 && (
        <>
          <ESSISectionLabel label="Attributes" />
          <ESSISurface>
            {fields.map((field, i) => {
              const val = String(field.value ?? '')
              const isImage = val.startsWith('data:image/')
              return (
                <View key={i} style={[isImage ? styles.attrRowImage : styles.attrRow, i > 0 && styles.attrRowBorder]}>
                  <Text style={styles.attrLabel}>
                    {field.label ?? formatAttrLabel(String(field.name ?? ''))}
                  </Text>
                  {isImage ? (
                    <Image
                      source={{ uri: val }}
                      style={styles.attrImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <Text style={styles.attrValue} numberOfLines={3}>{val}</Text>
                  )}
                </View>
              )
            })}
          </ESSISurface>
        </>
      )}

      {/* Details */}
      <ESSISectionLabel label="Details" />
      <ESSISurface>
        <View style={styles.attrRow}>
          <Text style={styles.attrLabel}>Format</Text>
          <Text style={styles.attrValue}>
            {type === OpenIDCredentialType.SdJwtVc
              ? 'SD-JWT VC'
              : type === OpenIDCredentialType.Mdoc
              ? 'mDL / mdoc'
              : 'W3C VC'}
          </Text>
        </View>
        {credentialDisplay?.metadata?.issuedAt && (
          <View style={[styles.attrRow, styles.attrRowBorder]}>
            <Text style={styles.attrLabel}>Issued</Text>
            <Text style={styles.attrValue}>{credentialDisplay.metadata.issuedAt}</Text>
          </View>
        )}
        <View style={[styles.attrRow, styles.attrRowBorder]}>
          <Text style={styles.attrLabel}>Verification</Text>
          {verifying ? (
            <Text style={[styles.attrValue, { color: palette.textMuted as string }]}>Checking…</Text>
          ) : (
            <Text style={[styles.attrValue, { color: (isValid ? palette.success : palette.danger) as string }]}>
              {isValid ? '✓ Valid' : '✗ Revoked'}
            </Text>
          )}
        </View>
      </ESSISurface>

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
  attrRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 2,
    gap: 12,
  },
  attrRowBorder: { borderTopWidth: 0.5, borderTopColor: palette.border as string },
  attrRowImage: {
    paddingVertical: 12,
    paddingHorizontal: 2,
    gap: 10,
  },
  attrLabel: {
    fontSize: 13,
    color: palette.textMuted as string,
    flex: 1,
  },
  attrValue: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.text,
    flex: 2,
    textAlign: 'right',
  },
  attrImage: {
    width: 120,
    height: 160,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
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
