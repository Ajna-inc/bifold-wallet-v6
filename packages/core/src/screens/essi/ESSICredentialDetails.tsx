import type { StackScreenProps } from '@react-navigation/stack'

import { DidCommCredentialExchangeRecord as CredentialExchangeRecord } from '@credo-ts/didcomm'
import { useAgent } from '@credo-ts/react-hooks'
import type { BifoldAgent } from '../../utils/agent'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DeviceEventEmitter, StyleSheet, View, Text, ScrollView, Pressable, Alert, Image, useWindowDimensions, TouchableOpacity } from 'react-native'
import Toast from 'react-native-toast-message'

import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg'
import { SvgUri } from 'react-native-svg'
import { WebView } from 'react-native-webview'
import Config from 'react-native-config'

import { ESSIScreen, ESSIButton, ESSIIcon } from '../../components/essi'
import { EventTypes } from '../../constants'
import { TOKENS, useServices } from '../../container-api'
import { BifoldError } from '../../types/error'
import { CredentialMetadata, credentialCustomMetadata } from '../../types/metadata'
import { RootStackParams, Screens, Stacks } from '../../types/navigators'
import {
  isValidAnonCredsCredential,
  getEffectiveCredentialName,
  ensureCredentialMetadata,
  getCredentialIdentifiers,
  toImageSource,
  formatAttrLabel,
} from '../../utils/credential'
import { formatTime, useCredentialConnectionLabel } from '../../utils/helpers'
import { testIdWithKey } from '../../utils/testable'
import { ToastType } from '../../components/toast/BaseToast'
import { palette, spacing, typography, radius } from '../../theme/essi'
import { useConnectionById } from '@credo-ts/react-hooks'
import { BrandingOverlay } from '@bifold/oca'
import { Attribute, CredentialOverlay } from '@bifold/oca/build/legacy'
import { useSvgTemplate } from '../../hooks/useSvgTemplate'

interface CredentialAttribute {
  name: string
  value: string
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const maxCardWidth = 640

type ESSICredentialDetailsProps = StackScreenProps<RootStackParams, Screens.CredentialDetails>

// interface AttributeRowProps {
//   label: string
//   value: string
//   testID?: string
// }

// const AttributeRow: React.FC<AttributeRowProps> = ({ label, value, testID }) => {
//   return (
//     <View style={styles.attributeRow} testID={testID}>
//       <Text style={styles.attributeLabel}>{label}</Text>
//       <Text style={styles.attributeValue}>{value || '-'}</Text>
//     </View>
//   )
// }

const ESSICredentialDetails: React.FC<ESSICredentialDetailsProps> = ({ navigation, route }) => {
  if (!route?.params) {
    throw new Error('ESSICredentialDetails route params were not set properly')
  }

  const { credentialId } = route.params
  const [credential, setCredential] = useState<CredentialExchangeRecord | undefined>(undefined)
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const { t, i18n } = useTranslation()
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const [bundleResolver] = useServices([TOKENS.UTIL_OCA_RESOLVER])
  const [isRevoked, setIsRevoked] = useState<boolean>(false)
  const [revocationDate, setRevocationDate] = useState<string>('')
  const [credentialName, setCredentialName] = useState<string>('')
  const [attributes, setAttributes] = useState<CredentialAttribute[]>([])
  const credentialConnectionLabel = useCredentialConnectionLabel(credential)
  const connection = useConnectionById(credential?.connectionId ?? '')
  const issuerName = connection?.theirLabel || connection?.alias || credentialConnectionLabel || t('Credentials.UnknownIssuer')
  const [overlay, setOverlay] = useState<CredentialOverlay<BrandingOverlay>>({})
  const [identifiers, setIdentifiers] = useState<{ credentialDefinitionId?: string; schemaId?: string }>({})
  const gradientId = `essi-detail-gradient-${credentialId}`
  const { width, height } = useWindowDimensions()
  const shortSide = Math.min(width, height)
  const cardHeight = clamp(shortSide * 0.5, 170, 280)

  useEffect(() => {
    // fetch credential for ID
    const fetchCredential = async () => {
      try {
        const credentialExchangeRecord = await agent?.credentials.getById(credentialId)
        setCredential(credentialExchangeRecord)
      } catch (error) {
        DeviceEventEmitter.emit(
          EventTypes.ERROR_ADDED,
          new BifoldError(t('Error.Title1033'), t('Error.Message1033'), t('CredentialDetails.CredentialNotFound'), 1033)
        )
      }
    }
    fetchCredential()
  }, [credentialId, agent, t])

  useEffect(() => {
    if (!credential) return
    const current = getCredentialIdentifiers(credential)
    if (current?.credentialDefinitionId || current?.schemaId) {
      setIdentifiers(current)
      return
    }

    const resolveIds = async () => {
      if (!agent) return
      try {
        const { offer } = await agent.credentials.getFormatData(credential.id)
        const anonOffer = (offer as any)?.anoncreds ?? (offer as any)?.indy
        if (anonOffer?.schema_id || anonOffer?.cred_def_id) {
          setIdentifiers({
            schemaId: anonOffer?.schema_id,
            credentialDefinitionId: anonOffer?.cred_def_id,
          })
        }
      } catch {
        // Ignore resolution errors
      }
    }

    resolveIds()
  }, [agent, credential])

  useEffect(() => {
    if (!agent) {
      DeviceEventEmitter.emit(
        EventTypes.ERROR_ADDED,
        new BifoldError(t('Error.Title1033'), t('Error.Message1033'), t('CredentialDetails.CredentialNotFound'), 1033)
      )
    }
  }, [agent, t])

  // Ensure metadata, resolve credential name, and fetch attributes
  useEffect(() => {
    if (!credential || !agent) {
      return
    }

    const resolveCredentialDetails = async () => {
      try {
        // Ensure metadata is cached
        if (isValidAnonCredsCredential(credential)) {
          await ensureCredentialMetadata(credential, agent, undefined, logger)
        }

        const name = getEffectiveCredentialName(credential) || t('Credentials.UnknownCredential')
        setCredentialName(name)

        // Try to get attributes from credential record first
        let credAttrs: CredentialAttribute[] = []

        if (credential.credentialAttributes && credential.credentialAttributes.length > 0) {
          credAttrs = credential.credentialAttributes
            .filter(attr => attr.value && attr.value.trim() !== '')
            .map(attr => ({
              name: attr.name,
              value: attr.value,
            }))
        }

        // If no attributes on credential, try to get from format data
        if (credAttrs.length === 0) {
          try {
            const formatData = await agent.credentials.getFormatData(credential.id)
            const { offerAttributes, credential: credData } = formatData

            // Try offerAttributes first (available during offer phase)
            if (offerAttributes && offerAttributes.length > 0) {
              credAttrs = offerAttributes
                .filter((attr: any) => attr.value && attr.value.trim() !== '')
                .map((attr: any) => ({
                  name: attr.name,
                  value: attr.value,
                }))
            }

            // Try credential data (for issued credentials)
            if (credAttrs.length === 0 && credData) {
              const anonCredsData = (credData.anoncreds ?? credData.indy) as { values?: Record<string, { raw: string }> } | undefined
              if (anonCredsData?.values) {
                credAttrs = Object.entries(anonCredsData.values)
                  .filter(([_, val]: [string, any]) => val?.raw && val.raw.trim() !== '')
                  .map(([name, val]: [string, any]) => ({
                    name,
                    value: val.raw,
                  }))
              }
            }

            logger?.debug('Format data retrieved', {
              hasOfferAttributes: !!offerAttributes?.length,
              hasCredData: !!credData,
              attributesFound: credAttrs.length
            })
          } catch (formatError) {
            logger?.warn('Failed to get format data', { error: formatError })
          }
        }

        setAttributes(credAttrs)
      } catch (error) {
        setCredentialName(getEffectiveCredentialName(credential) || t('Credentials.UnknownCredential'))
        logger?.warn('Failed to restore credential metadata', { error: error as Error })
      }
    }
    resolveCredentialDetails()
  }, [credential, agent, logger, t])

  useEffect(() => {
    const resolveOverlay = async () => {
      if (!identifiers?.credentialDefinitionId && !identifiers?.schemaId) return

      const params = {
        identifiers: {
          schemaId: identifiers?.schemaId ?? '',
          credentialDefinitionId: identifiers?.credentialDefinitionId ?? '',
        },
        meta: {
          alias: issuerName,
          credConnectionId: credential?.connectionId ?? undefined,
          credName: credentialName || t('Credentials.UnknownCredential'),
        },
        attributes,
        language: i18n.language,
      }

      try {
        const resolved = await bundleResolver.resolveAllBundles(params)
        setOverlay(resolved as CredentialOverlay<BrandingOverlay>)
      } catch {
        // Ignore overlay resolution errors
      }
    }

    resolveOverlay()
  }, [attributes, bundleResolver, credential, credentialName, identifiers, issuerName, t])

  useEffect(() => {
    if (!(credential && isValidAnonCredsCredential(credential))) {
      return
    }

    credential.revocationNotification == undefined ? setIsRevoked(false) : setIsRevoked(true)
    if (credential?.revocationNotification?.revocationDate) {
      const date = new Date(credential.revocationNotification.revocationDate)
      setRevocationDate(formatTime(date, { shortMonth: true }))
    }
  }, [credential])

  // Kanon credentials use a custom on-chain status registry instead of Credo's
  // standard revocation-registry/notification protocol, so `revocationNotification`
  // above is never set for them. Check the chain directly via the ESSI backend's
  // public status endpoint (no tenant auth required — this is public ledger data).
  useEffect(() => {
    const checkKanonRevocation = async () => {
      const credDefId = identifiers?.credentialDefinitionId
      if (!credDefId || !credDefId.includes('did:kanon')) return

      const kanonCredIdAttr = attributes.find((a) => a.name === 'kanonCredId')
      if (!kanonCredIdAttr?.value) return

      const backendUrl = Config.ESSI_BACKEND_URL
      if (!backendUrl) return

      try {
        const url = `${backendUrl}/api/kanon/credentials/${encodeURIComponent(credDefId)}/${encodeURIComponent(
          kanonCredIdAttr.value
        )}/revoked`
        const response = await fetch(url)
        if (!response.ok) return
        const json = await response.json()
        if (json?.revoked) {
          setIsRevoked(true)
        }
      } catch (error) {
        logger?.warn('Failed to check on-chain Kanon revocation status', { error: error as Error })
      }
    }

    checkKanonRevocation()
  }, [identifiers, attributes, logger])

  useEffect(() => {
    if (credential?.revocationNotification) {
      const meta = credential.metadata.get(CredentialMetadata.customMetadata)
      credential.metadata.set(CredentialMetadata.customMetadata, { ...meta, revoked_seen: true })
      agent?.credentials.update(credential)
    }
  }, [credential, agent])

  useEffect(() => {
    if (!credential || credential.revocationNotification) return
    const meta = credential.metadata.get(CredentialMetadata.customMetadata) as credentialCustomMetadata
    if (meta?.accepted_seen) return
    credential.metadata.set(CredentialMetadata.customMetadata, { ...meta, accepted_seen: true })
    agent?.credentials.update(credential)
  }, [credential, agent])

  const handleRemoveCredential = useCallback(async () => {
    Alert.alert(
      t('CredentialDetails.RemoveTitle'),
      t('CredentialDetails.RemoveCaption'),
      [
        {
          text: t('Global.Cancel'),
          style: 'cancel',
        },
        {
          text: t('Global.Remove'),
          style: 'destructive',
          onPress: async () => {
            try {
              if (!(agent && credential)) {
                return
              }

              await agent.credentials.deleteById(credential.id)
              navigation.goBack()

              setTimeout(() => {
                Toast.show({
                  type: ToastType.Success,
                  text1: t('CredentialDetails.CredentialRemoved'),
                })
              }, 500)
            } catch (err: unknown) {
              const error = new BifoldError(t('Error.Title1032'), t('Error.Message1032'), (err as Error)?.message ?? err, 1032)
              DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, error)
            }
          },
        },
      ],
      { cancelable: true }
    )
  }, [agent, credential, navigation, t])

  const formatIssuedDate = (date: Date | string | undefined): string => {
    if (!date) return ''
    try {
      const d = date instanceof Date ? date : new Date(date)
      return formatTime(d, { shortMonth: true })
    } catch {
      return ''
    }
  }

  const [descriptionExpanded, setDescriptionExpanded] = useState(false)

  const svgAttributes = useMemo(() => {
    if (!overlay.presentationFields || overlay.presentationFields.length === 0) return attributes
    const labelAliases = overlay.presentationFields
      .filter((field): field is Attribute => 'value' in field)
      .filter((field) => field.label && field.label !== field.name)
      .map((field) => ({ name: field.label as string, value: String(field.value ?? '') }))
    return [...attributes, ...labelAliases]
  }, [attributes, overlay.presentationFields])

  // Build display attributes: prefer OCA presentation field labels over raw names
  const displayAttributes = useMemo(() => {
    if (!attributes.length) return []
    const presentationMap = new Map<string, string>()
    if (overlay.presentationFields) {
      overlay.presentationFields
        .filter((f): f is Attribute => 'value' in f && !!f.label)
        .forEach((f) => presentationMap.set(f.name as string, f.label as string))
    }
    return attributes.map((attr) => ({
      name: attr.name,
      label: presentationMap.get(attr.name) ?? attr.name,
      value: attr.value,
    }))
  }, [attributes, overlay.presentationFields])

  const svgMeta = {
    issuer: overlay.metaOverlay?.issuer ?? issuerName,
    name: overlay.metaOverlay?.name ?? credentialName,
    description: overlay.metaOverlay?.description,
  }

  const { svgXml } = useSvgTemplate(overlay.brandingOverlay as BrandingOverlay, svgAttributes, svgMeta)

  const overlayIssuer = overlay.metaOverlay?.issuer ?? issuerName
  const overlayTitle = overlay.metaOverlay?.name ?? credentialName
  const getAttributeValue = (attrName?: string): string | undefined => {
    if (!attrName) return
    const exact = attributes.find((attr) => attr.name === attrName)?.value
    if (exact) return exact
    const lower = attrName.toLowerCase()
    return attributes.find((attr) => attr.name.toLowerCase() === lower)?.value
  }
  const primaryValue = getAttributeValue(overlay.brandingOverlay?.primaryAttribute)
  const secondaryValue = getAttributeValue(overlay.brandingOverlay?.secondaryAttribute)

  return (
    <ESSIScreen
      headerTitle={t('Screens.CredentialDetails')}
      headerLeft="back"
      onHeaderLeftPress={() => navigation.goBack()}
      testID={testIdWithKey('CredentialDetails')}
      scrollable={false}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Credential Card Header */}
        <View
          style={[
            styles.credentialCard,
            {
              minHeight: cardHeight,
              width: '100%',
              maxWidth: maxCardWidth,
              alignSelf: 'center',
            },
          ]}
        >
          <View style={StyleSheet.absoluteFill}>
            {svgXml ? (
              <View style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, overflow: 'hidden' }]}>
                <SvgXml xml={svgXml} width="100%" height="100%" />
              </View>
            ) : (
              <>
                <View
                  style={[
                    StyleSheet.absoluteFillObject,
                    {
                      borderRadius: radius.lg,
                      backgroundColor: overlay.brandingOverlay?.primaryBackgroundColor || palette.surfaceSecondary,
                    },
                  ]}
                />
                {overlay.brandingOverlay?.secondaryBackgroundColor && (
                  <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                    <Defs>
                      <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor={overlay.brandingOverlay?.primaryBackgroundColor || palette.surfaceSecondary} />
                        <Stop
                          offset="100%"
                          stopColor={overlay.brandingOverlay?.secondaryBackgroundColor || overlay.brandingOverlay?.primaryBackgroundColor || palette.surfaceSecondary}
                        />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="100%" rx={radius.lg} ry={radius.lg} fill={`url(#${gradientId})`} />
                  </Svg>
                )}
                {overlay.brandingOverlay?.backgroundImage && (
                  typeof overlay.brandingOverlay.backgroundImage === 'string' && (overlay.brandingOverlay.backgroundImage.endsWith('.svg') || overlay.brandingOverlay.backgroundImage.includes('/image')) ? (
                    <View style={[StyleSheet.absoluteFillObject, { borderRadius: radius.lg, overflow: 'hidden' }]}>
                      <WebView
                        source={{ html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>*{margin:0;padding:0}html,body{width:100%;height:100%;overflow:hidden;background:transparent}img{width:100%;height:100%;object-fit:cover}</style></head><body><img src="${overlay.brandingOverlay.backgroundImage}"/></body></html>` }}
                        style={{ flex: 1, backgroundColor: 'transparent' }}
                        scrollEnabled={false}
                        pointerEvents="none"
                        androidLayerType="hardware"
                        showsHorizontalScrollIndicator={false}
                        showsVerticalScrollIndicator={false}
                        originWhitelist={['*']}
                      />
                    </View>
                  ) : (
                    <Image
                      source={toImageSource(overlay.brandingOverlay.backgroundImage)}
                      style={[StyleSheet.absoluteFillObject, { borderRadius: radius.lg }]}
                      resizeMode="cover"
                    />
                  )
                )}
              </>
            )}
          </View>
          {!svgXml && <View style={styles.overlayContent}>
            <View style={styles.overlayHeader}>
              <Text style={styles.overlayIssuer} numberOfLines={1}>
                {overlayIssuer}
              </Text>
              {overlay.brandingOverlay?.logo ? (
                typeof overlay.brandingOverlay.logo === 'string' && (overlay.brandingOverlay.logo.endsWith('.svg') || overlay.brandingOverlay.logo.includes('/image')) ? (
                  <View style={styles.overlayLogo}>
                    <SvgUri width="100%" height="100%" uri={overlay.brandingOverlay.logo} />
                  </View>
                ) : (
                  <Image
                    source={toImageSource(overlay.brandingOverlay.logo)}
                    style={styles.overlayLogo}
                    resizeMode="cover"
                  />
                )
              ) : null}
            </View>
            <View>
              <Text style={styles.overlayTitle} numberOfLines={2}>
                {overlayTitle}
              </Text>
              {primaryValue && (
                <Text style={styles.overlayPrimary} numberOfLines={1}>
                  {primaryValue}
                </Text>
              )}
              {secondaryValue && (
                <Text style={styles.overlaySecondary} numberOfLines={1}>
                  {secondaryValue}
                </Text>
              )}
            </View>
          </View>}

          {/* Status Badge */}
          {/* <View style={[styles.statusBadge, isRevoked ? styles.statusRevoked : styles.statusActive]}>
            <ESSIIcon
              name={isRevoked ? 'x-circle' : 'check-circle'}
              size={14}
              color={isRevoked ? palette.danger : palette.success}
            />
            <Text style={[styles.statusText, { color: isRevoked ? palette.danger : palette.success }]}>
              {isRevoked ? t('CredentialDetails.Revoked') : t('CredentialDetails.Active')}
            </Text>
          </View> */}

          {isRevoked && revocationDate && (
            <Text style={styles.revocationDate}>
              {t('CredentialDetails.Revoked')}: {revocationDate}
            </Text>
          )}

          {/* Greyscale scrim — sits on top of art/SVG/gradient so the whole
              card reads as disabled regardless of what's rendering beneath it. */}
          {isRevoked && (
            <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, styles.revokedScrim, { borderRadius: radius.lg }]}>
              <Text style={styles.revokedScrimLabel}>{t('CredentialDetails.Revoked')}</Text>
            </View>
          )}
        </View>

        {/* Issued Date */}
        {credential?.createdAt && (
          <View style={styles.metaRow}>
            <ESSIIcon name="calendar" size={16} color={palette.muted} />
            <Text style={styles.metaText}>
              {t('CredentialDetails.Issued')}: {formatIssuedDate(credential.createdAt)}
            </Text>
          </View>
        )}

        {/* About Section */}
        {(overlay.metaOverlay?.name || overlay.metaOverlay?.description) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <View style={styles.infoCard}>
              {overlay.metaOverlay?.name && (
                <View style={styles.aboutRow}>
                  <Text style={styles.aboutLabel}>Type</Text>
                  <View style={styles.aboutTypeValue}>
                    <ESSIIcon name="info" size={14} color={palette.muted} />
                    <Text style={styles.aboutValue}>{overlay.metaOverlay.name}</Text>
                  </View>
                </View>
              )}
              {overlay.metaOverlay?.description && (
                <View style={[styles.aboutRow, { borderBottomWidth: 0 }]}>
                  <TouchableOpacity activeOpacity={0.7} onPress={() => setDescriptionExpanded((v) => !v)}>
                    <Text style={styles.descriptionText} numberOfLines={descriptionExpanded ? undefined : 3}>
                      {overlay.metaOverlay.description}
                    </Text>
                    {overlay.metaOverlay.description.length > 120 && (
                      <ESSIIcon
                        name={descriptionExpanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={palette.muted}
                        style={{ alignSelf: 'center', marginTop: spacing.xs }}
                      />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Attributes Section */}
        {displayAttributes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Attributes</Text>
            <View style={styles.infoCard}>
              {displayAttributes.map((attr, index) => (
                <View
                  key={`${attr.name}-${index}`}
                  style={[styles.attributeRow, index === 0 && { borderTopWidth: 0 }]}
                  testID={testIdWithKey(`Attribute-${attr.name}`)}
                >
                  <Text style={styles.attributeLabel}>{formatAttrLabel(attr.label)}</Text>
                  <Text style={styles.attributeValue} numberOfLines={3}>{attr.value || '-'}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Details Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{'Details'}</Text>
          <View style={styles.infoCard}>
            <View style={[styles.attributeRow, { borderTopWidth: 0 }]}>
              <Text style={styles.attributeLabel}>Format</Text>
              <Text style={styles.attributeValue}>AnonCreds</Text>
            </View>
            {credential?.createdAt && (
              <View style={styles.attributeRow}>
                <Text style={styles.attributeLabel}>Issued</Text>
                <Text style={styles.attributeValue}>{formatIssuedDate(credential.createdAt)}</Text>
              </View>
            )}
            <View style={styles.attributeRow}>
              <Text style={styles.attributeLabel}>Status</Text>
              <Text style={[styles.attributeValue, { color: isRevoked ? palette.danger : palette.success }]}>
                {isRevoked ? `Revoked${revocationDate ? ` · ${revocationDate}` : ''}` : '✓ Active'}
              </Text>
            </View>
          </View>
        </View>

        {/* Issuer Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('CredentialDetails.IssuedBy')}</Text>
          <Pressable
            style={styles.issuerCard}
            onPress={() => {
              if (credential?.connectionId) {
                navigation.navigate(Stacks.ContactStack as any, {
                  screen: Screens.ContactDetails,
                  params: { connectionId: credential.connectionId },
                })
              }
            }}
          >
            <View style={styles.issuerAvatar}>
              <ESSIIcon name="user" size={20} color={palette.text} />
            </View>
            <Text style={styles.issuerCardText}>{issuerName}</Text>
            <ESSIIcon name="chevron-right" size={20} color={palette.muted} />
          </Pressable>
        </View>
      </ScrollView>

      {/* Remove Button */}
      <View style={styles.buttonContainer}>
        <ESSIButton
          title={t('CredentialDetails.RemoveFromWallet')}
          onPress={handleRemoveCredential}
          variant="danger"
          testID={testIdWithKey('RemoveCredential')}
        />
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  credentialCard: {
    backgroundColor: palette.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'stretch',
    marginBottom: spacing.lg,
    borderWidth: 0,
    overflow: 'hidden',
  },
  overlayContent: {
    width: '100%',
    minHeight: 220,
    justifyContent: 'space-between',
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overlayIssuer: {
    ...typography.bodyBold,
    color: palette.text,
    flex: 1,
    marginRight: spacing.sm,
  },
  overlayLogo: {
    width: 48,
    height: 48,
    borderRadius: 0,
  },
  overlayTitle: {
    ...typography.headline,
    color: palette.text,
    marginTop: spacing.lg,
  },
  overlayPrimary: {
    ...typography.body,
    fontWeight: '600',
    color: palette.text,
    marginTop: spacing.xs,
  },
  overlaySecondary: {
    ...typography.body,
    color: palette.muted,
    marginTop: spacing.xs,
  },
  credentialIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  credentialName: {
    ...typography.headline,
    color: palette.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  issuerName: {
    ...typography.body,
    color: palette.muted,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  statusActive: {
    backgroundColor: palette.success + '20',
  },
  statusRevoked: {
    backgroundColor: palette.danger + '20',
  },
  statusText: {
    ...typography.caption,
    fontWeight: '600',
  },
  revocationDate: {
    ...typography.caption,
    color: palette.danger,
    marginTop: spacing.sm,
  },
  revokedScrim: {
    backgroundColor: 'rgba(110,110,110,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revokedScrimLabel: {
    ...typography.headline,
    color: '#FFFFFF',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  metaText: {
    ...typography.caption,
    color: palette.muted,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.overline,
    color: palette.muted,
    marginBottom: spacing.md,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: palette.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.outline,
    overflow: 'hidden',
  },
  aboutRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.outline,
    gap: spacing.xs,
  },
  aboutLabel: {
    ...typography.caption,
    color: palette.muted,
  },
  aboutTypeValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  aboutValue: {
    ...typography.body,
    color: palette.text,
  },
  descriptionText: {
    ...typography.body,
    color: palette.muted,
    lineHeight: 20,
  },
  attributeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.outline,
    gap: spacing.md,
  },
  attributeLabel: {
    ...typography.caption,
    color: palette.muted,
    flex: 1,
  },
  attributeValue: {
    ...typography.body,
    color: palette.text,
    flex: 2,
    textAlign: 'right',
  },
  issuerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: palette.outline,
    gap: spacing.md,
  },
  issuerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  issuerCardText: {
    ...typography.body,
    color: palette.text,
    flex: 1,
  },
  buttonContainer: {
    paddingTop: spacing.md,
  },
})

export default ESSICredentialDetails
