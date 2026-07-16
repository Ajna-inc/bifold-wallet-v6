import {
  AnonCredsCredentialsForProofRequest,
  AnonCredsRequestedAttributeMatch,
  AnonCredsRequestedPredicateMatch,
} from '@credo-ts/anoncreds'
import { DifPexInputDescriptorToCredentials } from '@credo-ts/core'
import {
  DidCommCredentialExchangeRecord as CredentialExchangeRecord,
  CredentialRecordBinding,
  DidCommProofState as ProofState,
} from '@credo-ts/didcomm'
import { useConnectionById, useProofById } from '@credo-ts/react-hooks'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DeviceEventEmitter, StyleSheet, View, Text, ScrollView, Alert, ActivityIndicator, Pressable } from 'react-native'

import {
  ESSIScreen,
  ESSIButton,
  ESSISurface,
  ESSISectionLabel,
  ESSIAvatar,
  ESSIChip,
  ESSIIcon,
  ESSITopIconButton,
} from '../../components/essi'
import { EventTypes } from '../../constants'
import { TOKENS, useServices } from '../../container-api'
import { useNetwork } from '../../contexts/network'
import { useStore } from '../../contexts/store'
import { useOutOfBandByConnectionId } from '../../hooks/connections'
import { useAllCredentialsForProof } from '../../hooks/proofs'
import { HistoryCardType, HistoryRecord } from '../../modules/history/types'
import { BifoldError } from '../../types/error'
import { Screens, Stacks, TabStacks } from '../../types/navigators'
import { ProofCredentialItems } from '../../types/proof-items'
import { useAppAgent } from '../../utils/agent'
import { DescriptorMetadata } from '../../utils/anonCredsProofRequestMapper'
import { getConnectionName, getCredentialDefinitionIdForRecord, getCredentialSchemaIdForRecord } from '../../utils/helpers'
import { testIdWithKey } from '../../utils/testable'
import { palette, spacing, typography, radius } from '../../theme/essi'
import ESSIProofRequestAccept from './ESSIProofRequestAccept'

type ESSIProofRequestProps = {
  navigation: any
  proofId: string
}

const ESSIProofRequest: React.FC<ESSIProofRequestProps> = ({ navigation, proofId }) => {
  const { agent } = useAppAgent()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { t: _t } = useTranslation()
  const t = _t as (key: string) => string
  const { assertNetworkConnected } = useNetwork()
  const proof = useProofById(proofId)
  const connection = useConnectionById(proof?.connectionId ?? '')
  const [store] = useStore()
  const [pendingModalVisible, setPendingModalVisible] = useState(false)
  const [retrievedCredentials, setRetrievedCredentials] = useState<AnonCredsCredentialsForProofRequest>()
  const [activeCreds, setActiveCreds] = useState<ProofCredentialItems[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [descriptorMetadata, setDescriptorMetadata] = useState<DescriptorMetadata | undefined>()
  const [hasAvailableCredentials, setHasAvailableCredentials] = useState(false)

  const goalCode = useOutOfBandByConnectionId(proof?.connectionId ?? '')?.outOfBandInvitation.goalCode
  const credProofPromise = useAllCredentialsForProof(proofId)

  const [
    logger,
    historyManagerCurried,
    historyEnabled,
    historyEventsLogger,
  ] = useServices([
    TOKENS.UTIL_LOGGER,
    TOKENS.FN_LOAD_HISTORY,
    TOKENS.HISTORY_ENABLED,
    TOKENS.HISTORY_EVENTS_LOGGER,
  ])

  const proofConnectionLabel = useMemo(
    () => getConnectionName(connection, store.preferences.alternateContactNames),
    [connection, store.preferences.alternateContactNames]
  )

  const requesterName = proofConnectionLabel || t('ContactDetails.AContact')

  // ── Load credentials for proof (unchanged logic) ──
  useEffect(() => {
    const loadCredentials = async () => {
      if (!credProofPromise) {
        setLoading(false)
        return
      }

      try {
        const result = await credProofPromise as any
        const { groupedProof, retrievedCredentials, fullCredentials, descriptorMetadata } = result || {}

        setRetrievedCredentials(retrievedCredentials)
        setDescriptorMetadata(descriptorMetadata)

        let credList: string[] = []
        groupedProof.forEach((item: any) => {
          const credId = item.altCredentials?.[0]
          if (credId && !credList.includes(credId)) {
            credList.push(credId)
          }
        })

        const activeCredentials = groupedProof.filter((item: any) => credList.includes(item.credId))
        setActiveCreds(activeCredentials)

        const schemaIds = new Set(
          fullCredentials
            .map((c: CredentialExchangeRecord) => getCredentialSchemaIdForRecord(c))
            .filter((id: any) => id !== null)
        )
        const credDefIds = new Set(
          fullCredentials
            .map((c: CredentialExchangeRecord) => getCredentialDefinitionIdForRecord(c))
            .filter((id: any) => id !== null)
        )

        const allAvailable = activeCredentials.every((cred: any) =>
          schemaIds.has(cred.schemaId ?? '') || credDefIds.has(cred.credDefId ?? '') || cred.credExchangeRecord
        )

        setHasAvailableCredentials(allAvailable && activeCredentials.length > 0)
        setLoading(false)
      } catch (error) {
        logger?.error('Failed to load credentials for proof', { error })
        setLoading(false)
      }
    }

    loadCredentials()
  }, [credProofPromise, logger])

  // ── History logging (unchanged) ──
  const logHistoryRecord = useCallback(
    async (type: HistoryCardType) => {
      try {
        if (!(agent && historyEnabled && proof)) return
        const historyManager = historyManagerCurried(agent)
        const recordData: HistoryRecord = {
          type,
          message: '',
          createdAt: proof.createdAt,
          correspondenceId: proofId,
          correspondenceName: proofConnectionLabel,
        }
        historyManager.saveHistory(recordData)
      } catch (err: unknown) {
        logger?.error(`Error saving history: ${err}`)
      }
    },
    [agent, historyEnabled, logger, historyManagerCurried, proof, proofId, proofConnectionLabel]
  )

  // ── Accept handler (unchanged) ──
  const handleAcceptPress = useCallback(async () => {
    try {
      if (!(agent && proof && assertNetworkConnected())) return
      setPendingModalVisible(true)

      if (!retrievedCredentials) {
        throw new Error(t('ProofRequest.RequestedCredentialsCouldNotBeFound'))
      }

      const format = await agent.proofs.getFormatData(proof.id)

      if (format.request?.presentationExchange) {
        if (!descriptorMetadata) throw new Error(t('ProofRequest.PresentationMetadataNotFound'))
        const selectedCredentials: DifPexInputDescriptorToCredentials = Object.fromEntries(
          Object.entries(descriptorMetadata).map(([descriptorId, meta]) => {
            const activeCredentialIds = activeCreds.map((cred) => cred.credId)
            const selectedRecord = meta.find((item) => activeCredentialIds.includes(item.record.id))
            if (!selectedRecord) throw new Error(t('ProofRequest.CredentialMetadataNotFound'))
            return [descriptorId, [selectedRecord.record]]
          })
        ) as unknown as DifPexInputDescriptorToCredentials

        await agent.proofs.acceptRequest({
          proofExchangeRecordId: proof.id,
          proofFormats: { presentationExchange: { credentials: selectedCredentials } },
        })
      } else {
        const formatToUse = format.request?.anoncreds ? 'anoncreds' : 'indy'
        const formatCredentials = (
          retrievedItems: Record<string, (AnonCredsRequestedAttributeMatch | AnonCredsRequestedPredicateMatch)[]>,
          credList: string[]
        ) => {
          return Object.keys(retrievedItems)
            .map((key) => ({
              [key]: retrievedItems[key].find((cred) => credList.includes(cred.credentialId)),
            }))
            .reduce((prev, current) => ({ ...prev, ...current }), {})
        }
        const credObject = {
          ...retrievedCredentials,
          attributes: formatCredentials(retrievedCredentials.attributes, activeCreds.map((item) => item.credId)),
          predicates: formatCredentials(retrievedCredentials.predicates, activeCreds.map((item) => item.credId)),
          selfAttestedAttributes: {},
        }
        await agent.proofs.acceptRequest({
          proofExchangeRecordId: proof.id,
          proofFormats: { [formatToUse]: { ...credObject } },
        })
      }

      if (proof.connectionId && goalCode?.endsWith('verify.once')) {
        agent.connections.deleteById(proof.connectionId)
      }
      if (historyEventsLogger.logInformationSent) {
        logHistoryRecord(HistoryCardType.InformationSent)
      }
    } catch (err: unknown) {
      setPendingModalVisible(false)
      const error = new BifoldError(t('Error.Title1027'), t('Error.Message1027'), (err as Error)?.message ?? err, 1027)
      DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, error)
    }
  }, [agent, proof, assertNetworkConnected, retrievedCredentials, activeCreds, descriptorMetadata, goalCode, t, historyEventsLogger.logInformationSent, logHistoryRecord])

  // ── Decline handler (unchanged) ──
  const handleDeclineTouched = useCallback(async () => {
    Alert.alert(
      t('ProofRequest.DeclineTitle') || 'Decline Request',
      t('ProofRequest.DeclineConfirmation') || 'Are you sure you want to decline this proof request?',
      [
        { text: t('Global.Cancel'), style: 'cancel' },
        {
          text: t('Global.Decline'),
          style: 'destructive',
          onPress: async () => {
            try {
              if (agent && proof) {
                const connectionId = proof.connectionId ?? ''
                const conn = await agent.connections.findById(connectionId)
                if (conn) {
                  await agent.proofs.sendProblemReport({ proofExchangeRecordId: proof.id, description: t('ProofRequest.Declined') })
                }
                await agent.proofs.declineRequest({ proofExchangeRecordId: proof.id })
                if (connectionId && goalCode?.endsWith('verify.once')) {
                  agent.connections.deleteById(connectionId)
                }
              }
              if (historyEventsLogger.logInformationNotSent) {
                logHistoryRecord(HistoryCardType.InformationNotSent)
              }
              navigation.getParent()?.navigate(TabStacks.HomeStack, { screen: Screens.Home })
            } catch (err: unknown) {
              const error = new BifoldError(t('Error.Title1028'), t('Error.Message1028'), (err as Error)?.message ?? err, 1028)
              DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, error)
            }
          },
        },
      ],
      { cancelable: true }
    )
  }, [agent, proof, goalCode, t, navigation, logHistoryRecord, historyEventsLogger.logInformationNotSent])

  const isShareDisabled = !hasAvailableCredentials || proof?.state !== ProofState.RequestReceived

  // ── Render ──
  return (
    <>
      <ESSIScreen testID={testIdWithKey('ESSIProofRequest')} scrollable={false} noPad>
        {/* Header */}
        <View style={styles.header}>
          <ESSITopIconButton icon="chevL" onPress={() => navigation.goBack()} />
          <ESSIChip
            label="DIDComm · Encrypted"
            bg={palette.accentSoft}
            color={palette.accentInk}
            icon={<ESSIIcon name="lock" size={11} color={palette.accentInk} />}
          />
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Requester Card */}
          <View style={styles.body}>
            <ESSISurface style={styles.requesterCard}>
              <View style={styles.requesterRow}>
                <ESSIAvatar name={requesterName} bg={palette.accent} size={44} />
                <View style={styles.requesterInfo}>
                  <Text style={styles.requesterName}>{requesterName}</Text>
                  <View style={styles.requesterVerified}>
                    <ESSIIcon name="check" size={11} color={palette.accentInk} />
                    <Text style={styles.requesterDid}>
                      {connection?.did ? `did:…${connection.did.slice(-8)}` : 'Verified issuer'}
                    </Text>
                  </View>
                </View>
              </View>
            </ESSISurface>

            {/* What they want */}
            <View style={styles.purposeSection}>
              <Text style={styles.purposeLabel}>{t('ProofRequest.TheyWantToVerify') || 'THEY WANT TO VERIFY'}</Text>
              <Text style={styles.purposeTitle}>{t('ProofRequest.IsRequestingYouToShare')}</Text>
            </View>

            {/* Loading */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={palette.accent} />
                <Text style={styles.loadingText}>{t('Global.Loading')}</Text>
              </View>
            ) : null}

            {/* Attributes Section */}
            {!loading && activeCreds.length > 0 ? (
              <>
                <ESSISectionLabel label={t('ProofRequest.YouWillShare') || 'You will share'} />
                <ESSISurface padding={0} style={styles.attributesSurface}>
                  {activeCreds.map((cred, credIndex) => (
                    <React.Fragment key={`${cred.credId}-${credIndex}`}>
                      {cred.attributes?.map((attr: any, attrIndex: number) => {
                        const isAvailable = !!cred.credExchangeRecord
                        return (
                          <View
                            key={`attr-${attrIndex}`}
                            style={[
                              styles.attrRow,
                              attrIndex < (cred.attributes?.length ?? 0) - 1 && styles.attrBorder,
                            ]}
                          >
                            <View
                              style={[
                                styles.attrCheck,
                                { backgroundColor: isAvailable ? palette.success : 'transparent' },
                                !isAvailable && styles.attrCheckEmpty,
                              ]}
                            >
                              {isAvailable ? <ESSIIcon name="check" size={12} color={palette.bg} strokeWidth={2.5} /> : null}
                            </View>
                            <View style={styles.attrContent}>
                              <Text style={styles.attrLabel}>{attr.label || attr.name}</Text>
                              <Text style={styles.attrValue} numberOfLines={1}>
                                {attr.value || '***'}
                              </Text>
                            </View>
                          </View>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </ESSISurface>

                {/* Using credential */}
                <ESSISectionLabel label={t('ProofRequest.UsingCredential') || 'Using credential'} style={styles.usingLabel} />
                <ESSISurface padding={0}>
                  {activeCreds.map((cred, i) => (
                    <View
                      key={`cred-${i}`}
                      style={[styles.credRow, i < activeCreds.length - 1 && styles.attrBorder]}
                    >
                      <View style={styles.radioOuter}>
                        <View style={styles.radioInner} />
                      </View>
                      <View style={styles.credRowContent}>
                        <Text style={styles.credRowName} numberOfLines={1}>
                          {cred.credName || t('Credentials.UnknownCredential')}
                        </Text>
                        <Text style={styles.credRowSub}>
                          {cred.credExchangeRecord ? t('ProofRequest.BestMatch') || 'Best match' : t('ProofRequest.Missing')}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ESSISurface>
              </>
            ) : null}

            {/* Warning when missing credentials */}
            {!loading && !hasAvailableCredentials && activeCreds.length > 0 ? (
              <View style={styles.warningCard}>
                <ESSIIcon name="warn" size={16} color={palette.warn} />
                <Text style={styles.warningText}>{t('ProofRequest.YouCantRespond')}</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Bottom Buttons */}
        <View style={styles.buttonContainer}>
          <ESSIButton
            title={t('Global.Share')}
            onPress={handleAcceptPress}
            variant="accent"
            fullWidth
            disabled={isShareDisabled || loading}
            icon={<ESSIIcon name="lock" size={16} color="#fff" />}
            testID={testIdWithKey('ShareProof')}
          />
          <ESSIButton
            title={t('Global.Decline')}
            onPress={handleDeclineTouched}
            variant="ghost"
            fullWidth
            disabled={loading}
            testID={testIdWithKey('DeclineProof')}
          />
        </View>
      </ESSIScreen>

      <ESSIProofRequestAccept visible={pendingModalVisible} proofId={proofId} />
    </>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 20 },
  body: { paddingHorizontal: 16 },
  // ── Requester ──
  requesterCard: { marginBottom: 18 },
  requesterRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  requesterInfo: { flex: 1 },
  requesterName: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2, color: palette.text },
  requesterVerified: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  requesterDid: { fontSize: 12, color: palette.textMuted as string },
  // ── Purpose ──
  purposeSection: { marginBottom: 22 },
  purposeLabel: { ...typography.sectionLabel, color: palette.textMuted as string, marginBottom: 6 },
  purposeTitle: { fontSize: 26, fontWeight: '700', letterSpacing: -0.6, lineHeight: 30, color: palette.text },
  // ── Loading ──
  loadingContainer: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  loadingText: { ...typography.body, color: palette.textMuted as string },
  // ── Attributes ──
  attributesSurface: { marginBottom: 14 },
  attrRow: { flexDirection: 'row', alignItems: 'center', padding: 13, paddingHorizontal: 14, gap: 10 },
  attrBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  attrCheck: { width: 20, height: 20, borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  attrCheckEmpty: { borderWidth: 1.5, borderColor: palette.textDim as string },
  attrContent: { flex: 1 },
  attrLabel: { fontSize: 14, fontWeight: '600', color: palette.text },
  attrValue: { fontSize: 12.5, color: palette.textMuted as string, marginTop: 1 },
  // ── Credential selector ──
  usingLabel: { marginTop: 20 },
  credRow: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingHorizontal: 14, gap: 12 },
  radioOuter: {
    width: 18, height: 18, borderRadius: 999,
    borderWidth: 1.5, borderColor: palette.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  radioInner: { width: 8, height: 8, borderRadius: 999, backgroundColor: palette.accent },
  credRowContent: { flex: 1 },
  credRowName: { fontSize: 14, fontWeight: '600', color: palette.text },
  credRowSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 1 },
  // ── Warning ──
  warningCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 12, borderRadius: 14, marginTop: 16,
    backgroundColor: palette.warnBgLight,
  },
  warningText: { fontSize: 12.5, color: palette.warnTextLight, flex: 1, lineHeight: 18 },
  // ── Buttons ──
  buttonContainer: {
    padding: 16, paddingBottom: 34, gap: 8,
    borderTopWidth: 0.5, borderTopColor: palette.border as string,
  },
})

export default ESSIProofRequest
