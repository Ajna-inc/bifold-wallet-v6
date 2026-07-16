/**
 * ESSI-themed OpenID4VCI credential offer screen.
 * Replaces the Bifold OpenIDCredentialOffer with ESSI light theme.
 * Preserves all accept/decline/tx-code logic from the original.
 */
import React, { useEffect, useRef, useState } from 'react'
import { View, Text, TextInput, StyleSheet, Alert, DeviceEventEmitter, ScrollView, ActivityIndicator } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useAgent } from '@credo-ts/react-hooks'
import { StackScreenProps } from '@react-navigation/stack'
import { MdocRecord, SdJwtVcRecord, W3cCredentialRecord, W3cV2CredentialRecord } from '@credo-ts/core'

import { ESSIScreen, ESSIButton, ESSISurface, ESSISectionLabel, ESSIIcon } from '../../components/essi'
import { palette, spacing, typography, radius } from '../../theme/essi'
import { EventTypes } from '../../constants'
import { TOKENS, useServices } from '../../container-api'
import { BifoldError } from '../../types/error'
import { DeliveryStackParams, Screens, TabStacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'

import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { getCredentialForDisplay } from '../../modules/openid/display'
import { NotificationEventType, useOpenId4VciNotifications } from '../../modules/openid/notification'
import { setRefreshCredentialMetadata, temporaryMetaVanillaObject } from '../../modules/openid/metadata'
import { useAcceptReplacement } from '../../modules/openid/hooks/useAcceptReplacement'
import { useDeclineReplacement } from '../../modules/openid/hooks/useDeclineReplacement'
import {
  acquirePreAuthorizedAccessToken,
  isAnonCredsOffer,
  receiveAnonCredsOpenId4VciOffer,
  receiveCredentialFromOpenId4VciOffer,
} from '../../modules/openid/offerResolve'
import { getCredentialConfigurationIds } from '../../modules/openid/utils/utils'
import { RefreshStatus } from '../../modules/openid/refresh/types'
import { OpenId4VciPendingCredentialOffer } from '../../modules/openid/types'
import CredentialOfferAccept from './ESSICredentialOfferAccept'

type Props = StackScreenProps<DeliveryStackParams, Screens.OpenIDCredentialOffer>
type IssuedOpenIdCredential = W3cCredentialRecord | W3cV2CredentialRecord | SdJwtVcRecord | MdocRecord

const isIssued = (c: any): c is IssuedOpenIdCredential =>
  c instanceof W3cCredentialRecord || c instanceof W3cV2CredentialRecord || c instanceof SdJwtVcRecord || c instanceof MdocRecord

const ESSIOpenIDCredentialOffer: React.FC<Props> = ({ navigation, route }) => {
  const { credential } = route.params
  const { t } = useTranslation()
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const { agent } = useAgent()
  const { resolveBundleForCredential } = useOpenIDCredentials()
  const { sendOpenId4VciNotification } = useOpenId4VciNotifications()
  const { acceptNewCredential } = useAcceptReplacement()
  const { declineByNewId } = useDeclineReplacement({ logger })

  const issuedCredential = isIssued(credential) ? credential : undefined
  const pendingOffer = isIssued(credential) ? undefined : (credential as OpenId4VciPendingCredentialOffer)
  const isPending = !!pendingOffer

  const credentialDisplay = issuedCredential ? getCredentialForDisplay(issuedCredential) : undefined
  const display = credentialDisplay?.display
  const issuerName = display?.issuer?.name || pendingOffer?.resolvedCredentialOffer?.metadata?.credentialIssuer?.display?.[0]?.name || 'Unknown Issuer'

  // Extract credential name and attributes
  const credName = display?.name || pendingOffer?.resolvedCredentialOffer?.metadata?.credentialIssuer?.display?.[0]?.name || 'Credential'
  const attributes: Array<{ name: string; value: string }> = []
  if (credentialDisplay?.attributes) {
    for (const [key, val] of Object.entries(credentialDisplay.attributes)) {
      if (val && typeof val === 'object' && 'value' in val) {
        attributes.push({ name: key, value: String((val as any).value || '') })
      } else if (typeof val === 'string') {
        attributes.push({ name: key, value: val })
      }
    }
  }

  // For pending offers, extract attribute names from configuration
  if (isPending && attributes.length === 0) {
    const configs = pendingOffer.resolvedCredentialOffer?.offeredCredentialConfigurations
    if (configs) {
      const configId = Object.keys(configs)[0]
      const config = configs[configId] as any
      const claims = config?.credentialSubject || config?.claims || config?.credential_definition?.credentialSubject || {}
      for (const key of Object.keys(claims)) {
        attributes.push({ name: key, value: '•••' })
      }
    }
  }

  const [txCode, setTxCode] = useState('')
  const [txCodeError, setTxCodeError] = useState<string>()
  const [accepting, setAccepting] = useState(false)
  const [acceptModalVisible, setAcceptModalVisible] = useState(false)

  const handleAccept = async () => {
    if (!agent) return
    try {
      if (isPending && pendingOffer) {
        const trimmedCode = txCode.trim().replace(/\s+/g, '').toUpperCase()
        const requiresTxCode = !!pendingOffer.txCode || pendingOffer.userPinRequired
        const txCodeLength = pendingOffer.txCode?.length

        if (requiresTxCode) {
          if (!trimmedCode) { setTxCodeError('Transaction code is required.'); return }
          if (txCodeLength && trimmedCode.length !== txCodeLength) { setTxCodeError(`Code must be ${txCodeLength} characters.`); return }
        }
        setTxCodeError(undefined)
        setAccepting(true)

        const resolvedCredentialOffer = pendingOffer.resolvedCredentialOffer
        const preAuthGrant = (resolvedCredentialOffer.credentialOfferPayload as any)?.grants?.['urn:ietf:params:oauth:grant-type:pre-authorized_code']
        if (preAuthGrant?.tx_code && /[A-Za-z]/.test(trimmedCode)) {
          preAuthGrant.tx_code.input_mode = 'text'
        }

        // AnonCreds OID4VCI branch
        if (isAnonCredsOffer(resolvedCredentialOffer)) {
          await receiveAnonCredsOpenId4VciOffer({ agent, resolvedCredentialOffer, txCode: trimmedCode || undefined })
          setAccepting(false)
          setAcceptModalVisible(true)
          return
        }

        // Standard OID4VCI
        const tokenResponse = await acquirePreAuthorizedAccessToken({ agent, resolvedCredentialOffer, txCode: trimmedCode || undefined })
        temporaryMetaVanillaObject.tokenResponse = tokenResponse
        const credentialConfigurationIds = getCredentialConfigurationIds(resolvedCredentialOffer)
        const credentialRecord = await receiveCredentialFromOpenId4VciOffer({
          agent, resolvedCredentialOffer, tokenResponse, credentialConfigurationIdsToRequest: credentialConfigurationIds,
        })

        // Setup refresh metadata — only when the issuer provided a refresh token
        try {
          const refreshToken = (tokenResponse as any).refreshToken ?? (tokenResponse as any).accessTokenResponse?.refresh_token
          const credentialIssuer = resolvedCredentialOffer.metadata.credentialIssuer.credential_issuer
          const authServer = resolvedCredentialOffer.metadata.authorizationServers?.[0]?.issuer ?? credentialIssuer
          const tokenEndpoint = resolvedCredentialOffer.metadata.authorizationServers?.[0]?.token_endpoint
          if (refreshToken && authServer && tokenEndpoint) {
            setRefreshCredentialMetadata(credentialRecord, {
              authServer,
              tokenEndpoint,
              refreshToken,
              credentialIssuer,
              credentialConfigurationId: credentialConfigurationIds[0] ?? '',
              issuerMetadataCache: {
                credential_issuer: credentialIssuer,
                credential_endpoint: resolvedCredentialOffer.metadata.credentialIssuer.credential_endpoint,
                token_endpoint: tokenEndpoint,
                authorization_servers: resolvedCredentialOffer.metadata.credentialIssuer.authorization_servers,
                credential_configurations_supported: resolvedCredentialOffer.metadata.knownCredentialConfigurations,
              },
              resolvedCredentialOffer,
              lastCheckedAt: Date.now(),
              lastCheckResult: RefreshStatus.Valid,
              attemptCount: 0,
            })
            await (agent as any).w3cCredentials?.update?.(credentialRecord) ||
              await (agent as any).sdJwtVc?.update?.(credentialRecord) ||
              await (agent as any).mdoc?.update?.(credentialRecord)
          }
        } catch { /* ignore refresh metadata errors */ }

        await acceptNewCredential(credentialRecord)
        setAcceptModalVisible(true)
      } else if (issuedCredential) {
        await acceptNewCredential(issuedCredential)
        setAcceptModalVisible(true)
      }
    } catch (err: any) {
      setAccepting(false)
      const error = new BifoldError(t('Error.Title1024'), t('Error.Message1024'), err?.message ?? err, 1024)
      DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, error)
    }
  }

  const handleDecline = async () => {
    Alert.alert(t('CredentialOffer.DeclineTitle') || 'Decline', t('CredentialOffer.DeclineConfirmation') || 'Are you sure?', [
      { text: t('Global.Cancel'), style: 'cancel' },
      {
        text: t('Global.Decline'), style: 'destructive', onPress: async () => {
          try {
            if (issuedCredential) {
              await declineByNewId(issuedCredential.id)
            }
            try {
              if (temporaryMetaVanillaObject.notification?.notificationId && temporaryMetaVanillaObject.tokenResponse?.accessToken) {
                await sendOpenId4VciNotification({
                  accessToken: temporaryMetaVanillaObject.tokenResponse.accessToken,
                  notificationEvent: NotificationEventType.CREDENTIAL_DELETED,
                  notificationId: temporaryMetaVanillaObject.notification.notificationId,
                  metadata: temporaryMetaVanillaObject.notification.metadata,
                })
              }
            } catch { /* ignore notification errors */ }
            navigation.getParent()?.navigate(TabStacks.HomeStack, { screen: Screens.Home })
          } catch (err: any) {
            DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, new BifoldError('Error', 'Failed to decline', err?.message, 1025))
          }
        },
      },
    ])
  }

  return (
    <ESSIScreen
      headerTitle={t('Screens.CredentialOffer') || 'Credential Offer'}
      headerLeft="back"
      onHeaderLeftPress={() => navigation.getParent()?.navigate(TabStacks.HomeStack, { screen: Screens.Home })}
      testID={testIdWithKey('ESSIOpenIDCredentialOffer')}
      scrollable
    >
      {/* Issuer info */}
      <ESSISurface style={styles.issuerCard}>
        <View style={styles.issuerRow}>
          <View style={styles.issuerIcon}>
            <ESSIIcon name="shield" size={24} color={palette.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.issuerName}>{issuerName}</Text>
            <Text style={styles.issuerSub}>{t('CredentialOffer.IsOfferingYouACredential') || 'is offering you a credential'}</Text>
          </View>
        </View>
      </ESSISurface>

      {/* Credential info */}
      <ESSISectionLabel label={credName} />
      {attributes.length > 0 ? (
        <ESSISurface>
          {attributes.map((attr, i) => (
            <View key={i} style={[styles.attrRow, i < attributes.length - 1 && styles.attrRowBorder]}>
              <Text style={styles.attrName}>{attr.name}</Text>
              <Text style={styles.attrValue}>{attr.value}</Text>
            </View>
          ))}
        </ESSISurface>
      ) : (
        <ESSISurface>
          <Text style={styles.noAttrs}>Credential attributes will be available after acceptance.</Text>
        </ESSISurface>
      )}

      {/* Transaction code input */}
      {isPending && (pendingOffer.txCode || pendingOffer.userPinRequired) && (
        <View style={styles.txCodeSection}>
          <ESSISectionLabel label="Transaction Code" />
          <ESSISurface>
            <TextInput
              style={styles.txCodeInput}
              value={txCode}
              onChangeText={(v) => { setTxCode(v); setTxCodeError(undefined) }}
              placeholder="Enter code..."
              placeholderTextColor={palette.textDim as string}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            {pendingOffer.txCode?.description && (
              <Text style={styles.txCodeHint}>{pendingOffer.txCode.description}</Text>
            )}
            {txCodeError && <Text style={styles.txCodeError}>{txCodeError}</Text>}
          </ESSISurface>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.buttons}>
        <ESSIButton
          title={accepting ? 'Accepting...' : t('Global.Accept') || 'Accept'}
          onPress={handleAccept}
          disabled={accepting}
          variant="primary"
        />
        <ESSIButton
          title={t('Global.Decline') || 'Decline'}
          onPress={handleDecline}
          disabled={accepting}
          variant="ghost"
        />
      </View>

      <CredentialOfferAccept
        visible={acceptModalVisible}
        credentialId={issuedCredential?.id ?? ''}
        confirmationOnly={true}
      />
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  issuerCard: { marginBottom: spacing.md },
  issuerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  issuerIcon: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center',
  },
  issuerName: { fontSize: 16, fontWeight: '600', color: palette.text },
  issuerSub: { fontSize: 13, color: palette.textMuted as string, marginTop: 2 },
  attrRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
  attrRowBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  attrName: { fontSize: 13, fontWeight: '500', color: palette.textMuted as string },
  attrValue: { fontSize: 13, fontWeight: '600', color: palette.text, textAlign: 'right', flex: 1, marginLeft: 16 },
  noAttrs: { fontSize: 13, color: palette.textMuted as string, textAlign: 'center', paddingVertical: 8 },
  txCodeSection: { marginTop: spacing.md },
  txCodeInput: {
    fontSize: 18, fontWeight: '600', color: palette.text, textAlign: 'center',
    letterSpacing: 4, paddingVertical: 12, fontFamily: 'monospace',
  },
  txCodeHint: { fontSize: 11, color: palette.textMuted as string, textAlign: 'center', marginTop: 4 },
  txCodeError: { fontSize: 12, color: palette.danger, textAlign: 'center', marginTop: 6 },
  buttons: { marginTop: spacing.lg, gap: 10 },
})

export default ESSIOpenIDCredentialOffer
