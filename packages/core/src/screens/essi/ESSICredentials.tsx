import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Dimensions, ImageBackground, LayoutAnimation, Platform, SectionList, UIManager, View, Text, StyleSheet, Pressable, FlatList, Image, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { ESSIIcon } from '../../components/essi/ESSIIcon'
import MCIcon from 'react-native-vector-icons/MaterialCommunityIcons'
import { useCredentials, useConnectionById, useAgent } from '@credo-ts/react-hooks'
import { MdocRecord, SdJwtVcRecord, W3cCredentialRecord } from '@credo-ts/core'
import { DidCommCredentialExchangeRecord as CredentialExchangeRecord, DidCommCredentialState as CredentialState } from '@credo-ts/didcomm'
import type { BifoldAgent } from '../../utils/agent'
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg'
import { SvgUri } from 'react-native-svg'
import { WebView } from 'react-native-webview'

import { ESSIScreen, ESSIInfoCard, ESSIPageTitle, ESSITopIconButton } from '../../components/essi'
import { palette, radius, spacing, typography } from '../../theme/essi'
import { useCredentialFavorites } from '../../hooks/useCredentialFavorites'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { getEffectiveCredentialName, ensureCredentialMetadata, getCredentialIdentifiers, toImageSource, formatAttrLabel } from '../../utils/credential'
import { buildFieldsFromW3cCredsCredential } from '../../utils/oca'
import { TOKENS, useServices } from '../../container-api'
import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { useCredentialErrorsFromRegistry } from '../../modules/openid/hooks/useCredentialErrorsFromRegistry'
import { OpenIDCredentialType } from '../../modules/openid/types'
import { getCredentialForDisplay } from '../../modules/openid/display'
import { CredentialErrors } from '../../types/credentials'
import { BrandingOverlay } from '@bifold/oca'
import { Attribute, CredentialOverlay } from '@bifold/oca/build/legacy'
import { useSvgTemplate } from '../../hooks/useSvgTemplate'
import { useCredentialRevocationStatus } from '../../hooks/useCredentialRevocationStatus'

interface CredentialAttribute {
  name: string
  value: string
}

const CATEGORY_TABS = [
  { key: 'all', label: 'All' },
  { key: 'identity', label: 'IDs' },
  { key: 'education', label: 'Education' },
  { key: 'payments', label: 'Payments' },
  { key: 'work', label: 'Work' },
  { key: 'other', label: 'Other' },
] as const

type CredentialCategory = (typeof CATEGORY_TABS)[number]['key']

const CATEGORY_SECTION_LABELS: Record<Exclude<CredentialCategory, 'all'>, string> = {
  identity: 'IDENTITY',
  education: 'EDUCATION',
  payments: 'PAYMENTS',
  work: 'WORK',
  other: 'OTHER',
}

const IDENTITY_RE = /\b(id|identity|national|passport|driver|licen[sc]e|government|aadhaar|pan|voter|birth|residence|permit)\b/i
const EDUCATION_RE = /\b(educat|diploma|degree|certif|course|academic|student|badge|university|college|school|training|transcript|achievement|openbadge)\b/i
const PAYMENTS_RE = /\b(payment|financ|bank|card|insur|credit|debit|loyalty|reward)\b/i
const WORK_RE = /\b(employ|work|job|profession|staff|employee|occupation|trade|skill|member)\b/i

type AnyCredential = CredentialExchangeRecord | W3cCredentialRecord | SdJwtVcRecord | MdocRecord

function getCredentialCategory(item: AnyCredential, credData?: { name?: string }): Exclude<CredentialCategory, 'all'> {
  const texts: string[] = []
  if (item instanceof W3cCredentialRecord || item instanceof SdJwtVcRecord || item instanceof MdocRecord) {
    try {
      const display = getCredentialForDisplay(item as any)
      if (display?.display?.name) texts.push(display.display.name)
    } catch {}
    const types = (item as any).credential?.type as string[] | undefined
    if (Array.isArray(types)) texts.push(...types)
    const vct = (item as any).vct || ''
    if (vct) texts.push(vct)
  } else {
    if (credData?.name) texts.push(credData.name)
  }
  const combined = texts.join(' ')
  if (IDENTITY_RE.test(combined)) return 'identity'
  if (EDUCATION_RE.test(combined)) return 'education'
  if (PAYMENTS_RE.test(combined)) return 'payments'
  if (WORK_RE.test(combined)) return 'work'
  return 'other'
}

// Issuer name mapping for demo credentials
const ISSUER_NAME_MAP: Record<string, { name: string; type: 'law' | 'education' | 'default' }> = {
  'demo-lawyer': { name: 'Law Bench', type: 'law' },
  'demo-student': { name: 'Digital University', type: 'education' },
  lawyer: { name: 'Law Bench', type: 'law' },
  student: { name: 'Digital University', type: 'education' },
}

// Clean credential name for consumer display (remove versions, technical suffixes)
const cleanCredentialName = (name: string): string => {
  if (!name) return ''

  let cleaned = name.trim()

  // If the name is just a version number like "v1", "v1.0", "V2", return empty
  if (/^[vV]\d+(\.\d+)*$/.test(cleaned)) {
    return ''
  }

  // Remove version patterns like "v1", "V1", "v2", "-v1", "_v1", " v1" at the end
  cleaned = cleaned.replace(/[\s_-]?[vV]\d+(\.\d+)*$/g, '')

  // Remove common technical suffixes
  cleaned = cleaned.replace(/[\s_-]?(Schema|Credential|Cred|Def)$/gi, '')

  // Clean up any trailing spaces, dashes, or underscores
  cleaned = cleaned.replace(/[\s_-]+$/g, '')

  return cleaned.trim()
}

// Friendly credential type names based on issuer
const getCredentialTypeLabel = (credentialType: 'law' | 'education' | 'default'): string => {
  switch (credentialType) {
    case 'law':
      return 'Legal Practice License'
    case 'education':
      return 'Student Credential'
    default:
      return 'Digital Credential'
  }
}

// Theme applied to revoked credentials to render them in greyscale
export const REVOKED_THEME = {
  accent: '#8A8A8A',
  iconBg: '#5A5A5A',
  gradientStart: '#5C5C5C',
  gradientEnd: '#3D3D3D',
}
export const REVOKED_TEXT_COLOR = '#B0B0B0'
export const REVOKED_OVERLAY_COLOR = 'rgba(90,90,90,0.68)'

// Theme colors for different credential types
const CREDENTIAL_THEMES = {
  law: {
    accent: '#D4AF37', // Gold
    iconBg: '#2A2520',
    gradientStart: '#1E1B18',
    gradientEnd: '#2D2520',
  },
  education: {
    accent: '#4A90D9', // Academic Blue
    iconBg: '#1A2530',
    gradientStart: '#181E28',
    gradientEnd: '#1E2835',
  },
  default: {
    accent: palette.primary,
    iconBg: palette.card,
    gradientStart: palette.surfaceSecondary,
    gradientEnd: palette.surfaceSecondary,
  },
}

const getCredentialType = (issuer: string, credentialName: string): 'law' | 'education' | 'default' => {
  const lowerIssuer = issuer.toLowerCase()
  const lowerName = credentialName.toLowerCase()

  // Check issuer mapping
  for (const [key, value] of Object.entries(ISSUER_NAME_MAP)) {
    if (lowerIssuer.includes(key)) {
      return value.type
    }
  }

  // Check credential name for keywords
  if (lowerName.includes('lawyer') || lowerName.includes('law') || lowerName.includes('licence') || lowerName.includes('license') || lowerName.includes('bar') || lowerName.includes('legal')) {
    return 'law'
  }
  if (lowerName.includes('student') || lowerName.includes('university') || lowerName.includes('degree') || lowerName.includes('diploma') || lowerName.includes('education') || lowerName.includes('academic')) {
    return 'education'
  }

  return 'default'
}

const getDisplayIssuerName = (rawIssuer: string): string => {
  const lowerIssuer = rawIssuer.toLowerCase()

  for (const [key, value] of Object.entries(ISSUER_NAME_MAP)) {
    if (lowerIssuer.includes(key)) {
      return value.name
    }
  }

  return rawIssuer
}

// Get friendly display name for credential
const getDisplayCredentialName = (rawName: string, credentialType: 'law' | 'education' | 'default'): string => {
  const cleaned = cleanCredentialName(rawName)

  // If cleaned name is empty (was just a version), use type label
  if (!cleaned) {
    return getCredentialTypeLabel(credentialType)
  }

  // Check for specific keywords and return friendly names
  const lowerCleaned = cleaned.toLowerCase()
  if (lowerCleaned.includes('lawyer') || lowerCleaned.includes('licence') || lowerCleaned.includes('license')) {
    return 'Legal Practice License'
  }
  if (lowerCleaned.includes('student')) {
    return 'Student Credential'
  }

  return cleaned
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)
const maxCardWidth = 640

export interface CredentialCardProps {
  credential: CredentialExchangeRecord
  onPress: () => void
  testID?: string
  credentialName: string
  attributes?: CredentialAttribute[]
  agent: BifoldAgent | undefined
  /** Compact mode for home screen horizontal scroll */
  compact?: boolean
}

export const CredentialCard: React.FC<CredentialCardProps> = ({ credential, onPress, testID, credentialName, attributes = [], agent, compact }) => {
  const { t, i18n } = useTranslation()
  const { width, height } = useWindowDimensions()
  const connection = useConnectionById(credential?.connectionId ?? '')
  const [bundleResolver] = useServices([TOKENS.UTIL_OCA_RESOLVER])

  const [overlay, setOverlay] = useState<CredentialOverlay<BrandingOverlay>>({})
  const overlayLoadedRef = React.useRef(false)

  const gradientId = `essi-cred-list-gradient-${credential.id}`
  const shortSide = Math.min(width, height)
  const cardHeight = compact ? 120 : clamp(shortSide * 0.5, 170, 280)

  // Get raw issuer from connection
  const rawIssuer = connection?.theirLabel || connection?.alias || t('Credentials.UnknownIssuer')

  const isRevoked = useCredentialRevocationStatus(credential, agent)

  // Get credential type first (needed for display name)
  const credentialType = getCredentialType(rawIssuer, credentialName)
  const theme = isRevoked ? REVOKED_THEME : CREDENTIAL_THEMES[credentialType]

  // Get display names
  const displayIssuer = getDisplayIssuerName(rawIssuer)
  const displayName = getDisplayCredentialName(credentialName, credentialType)

  // Get badge info based on credential type
  const getBadgeInfo = (): { text: string; icon: string } | null => {
    switch (credentialType) {
      case 'law':
        return { text: 'Legal', icon: 'shield' }
      case 'education':
        return { text: 'Academic', icon: 'award' }
      default:
        return null
    }
  }

  const badgeInfo = getBadgeInfo()

  useEffect(() => {
    const resolveOverlay = async () => {
      if (!agent) return

      let identifiers = getCredentialIdentifiers(credential)
      if (!identifiers?.credentialDefinitionId && !identifiers?.schemaId) {
        try {
          const { offer } = await agent.credentials.getFormatData(credential.id)
          const anonOffer = (offer as any)?.anoncreds ?? (offer as any)?.indy
          if (anonOffer?.schema_id || anonOffer?.cred_def_id) {
            identifiers = {
              schemaId: anonOffer?.schema_id,
              credentialDefinitionId: anonOffer?.cred_def_id,
            }
          }
        } catch {
          // ignore format data errors
        }
      }

      if (!identifiers?.credentialDefinitionId && !identifiers?.schemaId) return

      const params = {
        identifiers: {
          schemaId: identifiers?.schemaId ?? '',
          credentialDefinitionId: identifiers?.credentialDefinitionId ?? '',
        },
        meta: {
          alias: rawIssuer,
          credConnectionId: credential?.connectionId ?? undefined,
          credName: credentialName || t('Credentials.UnknownCredential'),
        },
        attributes,
        language: i18n.language,
      }

      try {
        const resolved = await bundleResolver.resolveAllBundles(params)
        setOverlay(resolved as CredentialOverlay<BrandingOverlay>)
        overlayLoadedRef.current = true
      } catch {
        // Ignore overlay resolution errors
      }
    }

    if (!overlayLoadedRef.current) resolveOverlay()
  }, [agent, attributes, bundleResolver, credential, credentialName, i18n.language, rawIssuer, t])

  const svgAttributes = useMemo(() => {
    if (!overlay.presentationFields || overlay.presentationFields.length === 0) return attributes
    const labelAliases = overlay.presentationFields
      .filter((field): field is Attribute => 'value' in field)
      .filter((field) => field.label && field.label !== field.name)
      .map((field) => ({ name: field.label as string, value: String(field.value ?? '') }))
    return [...attributes, ...labelAliases]
  }, [attributes, overlay.presentationFields])
  const svgMeta = {
    issuer: overlay.metaOverlay?.issuer ?? displayIssuer,
    name: overlay.metaOverlay?.name ?? displayName,
    description: overlay.metaOverlay?.description,
  }
  const { svgXml } = useSvgTemplate(overlay.brandingOverlay as BrandingOverlay, svgAttributes, svgMeta)
  const hideCardText = !!svgXml

  const overlayIssuer = overlay.metaOverlay?.issuer ?? displayIssuer
  const overlayTitle = overlay.metaOverlay?.name ?? displayName
  const getAttributeValue = (attrName?: string): string | undefined => {
    if (!attrName) return
    const exact = attributes.find((attr) => attr.name === attrName)?.value
    if (exact) return exact
    const lower = attrName.toLowerCase()
    return attributes.find((attr) => attr.name.toLowerCase() === lower)?.value
  }
  const primaryValue = getAttributeValue(overlay.brandingOverlay?.primaryAttribute)
  const secondaryValue = getAttributeValue(overlay.brandingOverlay?.secondaryAttribute)

  const hasOCABackground = !!(overlay.brandingOverlay?.backgroundImage || overlay.brandingOverlay?.primaryBackgroundColor)

  return (
    <Pressable
      style={[
        styles.credentialCard,
        {
          backgroundColor: (svgXml || overlay.brandingOverlay?.backgroundImage)
            ? 'transparent'
            : (overlay.brandingOverlay?.primaryBackgroundColor || theme.gradientStart),
          borderColor: (svgXml || hasOCABackground) ? 'transparent' : theme.accent + '40',
          minHeight: cardHeight,
          width: '100%',
          maxWidth: maxCardWidth,
          alignSelf: 'center',
        },
      ]}
      onPress={onPress}
      testID={testID}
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
                  backgroundColor: overlay.brandingOverlay?.primaryBackgroundColor || theme.gradientStart,
                },
              ]}
            />
            {overlay.brandingOverlay?.secondaryBackgroundColor && (
              <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={overlay.brandingOverlay?.primaryBackgroundColor || theme.gradientStart} />
                    <Stop
                      offset="100%"
                      stopColor={
                        overlay.brandingOverlay?.secondaryBackgroundColor ||
                        overlay.brandingOverlay?.primaryBackgroundColor ||
                        theme.gradientStart
                      }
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
      {/* Top Section - Icon and Badge — hidden when SVG template renders (SVG includes logo/layout) */}
      {!svgXml && <View style={styles.cardTopSection}>
        <View style={[styles.credentialIcon, { backgroundColor: 'transparent' }]}>
          {overlay.brandingOverlay?.logo ? (
            typeof overlay.brandingOverlay.logo === 'string' && (overlay.brandingOverlay.logo.endsWith('.svg') || overlay.brandingOverlay.logo.includes('/image')) ? (
              <SvgUri width={48} height={48} uri={overlay.brandingOverlay.logo} />
            ) : (
              <Image
                source={toImageSource(overlay.brandingOverlay.logo)}
                style={{ width: 48, height: 48 }}
                resizeMode="cover"
              />
            )
          ) : (
            <ESSIIcon name="shield" size={28} color={theme.accent} />
          )}
        </View>
        <View style={styles.cardTopRight}>
          {badgeInfo && (
            <View style={[styles.typeBadge, { backgroundColor: theme.accent + '20' }]}>
              <ESSIIcon name="badge" size={12} color={theme.accent} />
              <Text style={[styles.typeBadgeText, { color: theme.accent }]}>{badgeInfo.text}</Text>
            </View>
          )}
          <ESSIIcon name="chev" size={18} color={palette.textMuted as string} />
        </View>
      </View>}

      {!hideCardText && (
        <>
          <Text style={[styles.issuerTitle, isRevoked && { color: REVOKED_TEXT_COLOR }]} numberOfLines={1}>{overlayIssuer}</Text>
          <Text style={[styles.credentialTitle, isRevoked && { color: REVOKED_TEXT_COLOR }]} numberOfLines={2}>{overlayTitle}</Text>
          {primaryValue && (
            <Text style={[styles.primaryValue, isRevoked && { color: REVOKED_TEXT_COLOR }]} numberOfLines={1}>{primaryValue}</Text>
          )}
          {secondaryValue && (
            <Text style={[styles.secondaryValue, isRevoked && { color: REVOKED_TEXT_COLOR }]} numberOfLines={1}>{secondaryValue}</Text>
          )}
        </>
      )}

      {isRevoked && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius.lg, backgroundColor: REVOKED_OVERLAY_COLOR, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Text style={styles.revokedLabel}>{t('CredentialDetails.Revoked')}</Text>
        </View>
      )}

      {/* Bottom accent line — hidden when OCA background covers the card */}
      {!hasOCABackground && (
        <View style={[styles.accentLine, { backgroundColor: theme.accent }]} />
      )}
    </Pressable>
  )
}

interface OID4VCICredentialListCardProps {
  item: W3cCredentialRecord | SdJwtVcRecord | MdocRecord
  onPress: () => void
}

// Card for OID4VCI credentials (W3C, SD-JWT, mDL) — a separate component so it can
// safely call the revocation-status hook once per credential instance.
const OID4VCICredentialListCard: React.FC<OID4VCICredentialListCardProps> = ({ item, onPress }) => {
  const { t } = useTranslation()
  const errors = useCredentialErrorsFromRegistry(item, [])
  const isRevoked = errors.includes(CredentialErrors.Revoked)

  let display: any = null
  try { display = getCredentialForDisplay(item as any) } catch { /* ignore */ }
  let credName = display?.display?.name || ''
  let issuer = display?.display?.issuer?.name || ''
  let bgColor = display?.display?.backgroundColor || palette.accent

  // OpenBadge fallback — extract from credential data
  if (!credName) {
    const credData = (item as any).credential || (item as any)
    const types = credData?.type || []
    const subject = credData?.credentialSubject || {}
    const achievement = subject?.achievement || {}
    if (Array.isArray(types) && types.includes('OpenBadgeCredential')) {
      credName = achievement?.name || 'Badge'
      bgColor = '#6366f1'
    } else {
      credName = credData?.name || 'Credential'
    }
    issuer = issuer || credData?.issuer?.name || (typeof credData?.issuer === 'string' ? '' : credData?.issuer?.id) || ''
  }
  const previewFields = display ? buildFieldsFromW3cCredsCredential(display).slice(0, 2) : []
  const cardWidth = Dimensions.get('window').width - spacing.lg * 2
  const openIdCardHeight = cardWidth * 0.55
  const bgImageUri = display?.display?.backgroundImage?.url

  return (
    <Pressable
      style={[
        styles.credentialCard,
        {
          backgroundColor: isRevoked ? REVOKED_THEME.gradientStart : bgColor,
          borderColor: 'transparent',
          height: openIdCardHeight,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 5,
          overflow: 'hidden',
        },
      ]}
      onPress={onPress}
    >
      {bgImageUri && (
        <ImageBackground
          source={{ uri: bgImageUri }}
          style={StyleSheet.absoluteFill}
          imageStyle={{ borderRadius: radius.lg }}
        >
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: radius.lg }]} />
        </ImageBackground>
      )}
      {/* Card Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text style={{ fontSize: 11, color: '#fff', opacity: 0.8, fontWeight: '600', letterSpacing: 0.5 }} numberOfLines={1}>
          {issuer.toUpperCase()}
        </Text>
        <ESSIIcon name="chevron-right" size={16} color="rgba(255,255,255,0.6)" />
      </View>
      {/* Card Body */}
      <View style={{ flex: 1 }} />
      {/* Card Footer */}
      <View>
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#fff', marginBottom: 6 }} numberOfLines={2}>
          {credName}
        </Text>
        {previewFields.map((field, i) => (
          <Text key={i} style={{ fontSize: 12, color: '#fff', opacity: 0.75 }}>
            {field.label ?? formatAttrLabel(String(field.name ?? ''))}: {String(field.value ?? '')}
          </Text>
        ))}
      </View>

      {isRevoked && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius.lg, backgroundColor: REVOKED_OVERLAY_COLOR, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Text style={styles.revokedLabel}>{t('CredentialDetails.Revoked')}</Text>
        </View>
      )}
    </Pressable>
  )
}

interface CredentialData {
  name: string
  attributes: CredentialAttribute[]
}

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

const SCREEN_WIDTH = Dimensions.get('window').width
const CAROUSEL_CARD_WIDTH = SCREEN_WIDTH - 60
const PEEK_HEIGHT = 10          // visible strip per stacked card
const CARD_HEIGHT_EST = 190     // estimated full card height
const STACK_NEG_MARGIN = -(CARD_HEIGHT_EST - PEEK_HEIGHT) // -138 → physical overlap

interface StackItemProps {
  isExpanded: boolean
  marginTop: number
  children: React.ReactNode
  onPress: () => void
  onToggleFavorite: () => void
  isFavorite: boolean
}

const StackItem: React.FC<StackItemProps> = ({ isExpanded, marginTop, children, onPress, onToggleFavorite, isFavorite: fav }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current

  const handlePress = useCallback(() => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.97, duration: 60, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start(() => onPress())
  }, [onPress, scaleAnim])

  return (
    <Animated.View
      style={[
        essiStyles.stackCard,
        { marginTop },
        isExpanded && essiStyles.expandedCard,
        { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <View pointerEvents="none">{children}</View>
      <Pressable style={StyleSheet.absoluteFillObject} onPress={handlePress} />
      {isExpanded && (
        <TouchableOpacity
          style={essiStyles.starButton}
          onPress={onToggleFavorite}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MCIcon name={fav ? 'star' : 'star-outline'} size={20} color={fav ? '#FFD700' : 'rgba(255,255,255,0.6)'} />
        </TouchableOpacity>
      )}
    </Animated.View>
  )
}

const essiStyles = StyleSheet.create({
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  starButton: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 14,
    padding: 5,
    zIndex: 10,
  },
  carouselSection: {
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    ...typography.bodyBold,
    color: palette.text,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  stackContent: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  stackCard: {
    borderRadius: radius.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  expandedCard: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  categoryTabs: {
    flexGrow: 0,
    marginBottom: spacing.sm,
  },
  categoryTabsContent: {
    paddingHorizontal: spacing.gutter,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: palette.surface3,
    borderWidth: 1,
    borderColor: palette.outline,
  },
  categoryChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.textMuted as string,
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  categoryChipBadge: {
    backgroundColor: palette.outline,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  categoryChipBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  categoryChipBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: palette.textMuted as string,
  },
  categoryChipBadgeTextActive: {
    color: '#fff',
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: palette.textMuted as string,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
})

const ESSICredentials: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { records: credentials } = useCredentials()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const [credentialData, setCredentialData] = useState<Record<string, CredentialData>>({})
  const { toggleFavorite, isFavorite, viewType } = useCredentialFavorites()
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<CredentialCategory>('all')
  const {
    openIdState: { w3cCredentialRecords, sdJwtVcRecords, mdocVcRecords },
  } = useOpenIDCredentials()

  const acceptedCredentials = useMemo(
    () =>
      credentials.filter(
        (credential) =>
          credential.state === CredentialState.CredentialReceived || credential.state === CredentialState.Done
      ),
    [credentials]
  )

  const allCredentials = useMemo(() => {
    // Collect credential record IDs already referenced by DIDComm exchange records
    // to avoid showing the same credential twice (once as exchange, once as W3C/OpenID record)
    const didcommCredIds = new Set<string>()
    for (const cred of acceptedCredentials) {
      const bindings = (cred as any).credentials as Array<{ credentialRecordType: string; credentialRecordId: string }> | undefined
      console.info('[ESSICredentials] DIDComm cred:', {
        id: cred.id,
        state: cred.state,
        bindingCount: bindings?.length || 0,
        bindings: bindings?.map(b => `${b.credentialRecordType}:${b.credentialRecordId}`) || [],
      })
      if (bindings) {
        for (const b of bindings) {
          if (b.credentialRecordId) didcommCredIds.add(b.credentialRecordId)
        }
      }
    }

    console.info('[ESSICredentials] Dedup IDs from DIDComm:', Array.from(didcommCredIds))
    console.info('[ESSICredentials] W3C records:', w3cCredentialRecords.length, w3cCredentialRecords.map((c: any) => c.id))
    console.info('[ESSICredentials] SdJwt records:', sdJwtVcRecords.length)
    console.info('[ESSICredentials] Mdoc records:', mdocVcRecords.length)

    const openIdCredentials = [...w3cCredentialRecords, ...sdJwtVcRecords, ...mdocVcRecords]
      .filter((c) => !didcommCredIds.has(c.id))

    console.info('[ESSICredentials] After dedup - openId:', openIdCredentials.length, 'didcomm:', acceptedCredentials.length, 'total:', acceptedCredentials.length + openIdCredentials.length)

    return [...acceptedCredentials, ...openIdCredentials].sort(
      (a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf()
    )
  }, [acceptedCredentials, w3cCredentialRecords, sdJwtVcRecords, mdocVcRecords])

  const favoriteCredentials = useMemo(
    () => allCredentials.filter((c) => isFavorite(c.id)),
    [allCredentials, isFavorite]
  )
  const nonFavoriteCredentials = useMemo(
    () => allCredentials.filter((c) => !isFavorite(c.id)),
    [allCredentials, isFavorite]
  )

  const categoryCounts = useMemo(() => {
    const counts: Record<CredentialCategory, number> = { all: nonFavoriteCredentials.length, identity: 0, education: 0, payments: 0, work: 0, other: 0 }
    for (const item of nonFavoriteCredentials) {
      const cat = getCredentialCategory(item, credentialData[item.id])
      counts[cat]++
    }
    return counts
  }, [nonFavoriteCredentials, credentialData])

  const filteredCredentials = useMemo(() => {
    if (selectedCategory === 'all') return nonFavoriteCredentials
    return nonFavoriteCredentials.filter((item) => getCredentialCategory(item, credentialData[item.id]) === selectedCategory)
  }, [nonFavoriteCredentials, selectedCategory, credentialData])

  const credentialSections = useMemo(() => {
    if (selectedCategory !== 'all') return []
    const groups: Record<Exclude<CredentialCategory, 'all'>, AnyCredential[]> = { identity: [], education: [], payments: [], work: [], other: [] }
    for (const item of nonFavoriteCredentials) {
      groups[getCredentialCategory(item, credentialData[item.id])].push(item)
    }
    return (['identity', 'education', 'payments', 'work', 'other'] as const)
      .filter((key) => groups[key].length > 0)
      .map((key) => ({ title: CATEGORY_SECTION_LABELS[key], data: groups[key] }))
  }, [nonFavoriteCredentials, selectedCategory, credentialData])

  // Ensure metadata is loaded for all credentials and resolve names + attributes
  useEffect(() => {
    const resolveCredentialData = async () => {
      if (!acceptedCredentials || !agent) return

      const data: Record<string, CredentialData> = {}
      for (const credential of acceptedCredentials) {
        try {
          // Ensure metadata is cached
          await ensureCredentialMetadata(credential, agent, undefined, logger)
          // Get the effective name
          const name = getEffectiveCredentialName(credential) || t('Credentials.UnknownCredential')

          // Get attributes
          let attrs: CredentialAttribute[] = []
          if (credential.credentialAttributes && credential.credentialAttributes.length > 0) {
            attrs = credential.credentialAttributes
              .filter((attr: any) => attr.value && attr.value.trim() !== '')
              .map((attr: any) => ({ name: attr.name, value: attr.value }))
          }

          // If no attributes on credential, try format data
          if (attrs.length === 0) {
            try {
              const formatData = await agent.credentials.getFormatData(credential.id)
              const { offerAttributes, credential: credData } = formatData

              if (offerAttributes && offerAttributes.length > 0) {
                attrs = offerAttributes
                  .filter((attr: any) => attr.value && attr.value.trim() !== '')
                  .map((attr: any) => ({ name: attr.name, value: attr.value }))
              } else if (credData) {
                const anonCredsData = (credData.anoncreds ?? credData.indy) as
                  | { values?: Record<string, { raw: string }> }
                  | undefined
                if (anonCredsData?.values) {
                  attrs = Object.entries(anonCredsData.values)
                    .filter(([, val]: [string, any]) => val?.raw && val.raw.trim() !== '')
                    .map(([attrName, val]: [string, any]) => ({ name: attrName, value: val.raw }))
                }
              }
            } catch (e) {
              // Ignore format data errors
            }
          }

          data[credential.id] = { name, attributes: attrs }
        } catch (error) {
          data[credential.id] = {
            name: getEffectiveCredentialName(credential) || t('Credentials.UnknownCredential'),
            attributes: []
          }
        }
      }
      setCredentialData(data)
    }

    resolveCredentialData()
  }, [acceptedCredentials, agent, logger, t])

  const handleCredentialPress = useCallback((credentialId: string) => {
    navigation.navigate(Screens.ESSICredentialDetails as any, { credentialId })
  }, [navigation])

  const handleAddCredential = () => {
    // Navigate to scan screen to scan a credential offer
    navigation.navigate(Stacks.ConnectStack as any, { screen: Screens.Scan })
  }

  const handleAddGovernmentID = () => {
    // Navigate to government ID types list
    navigation.navigate(Screens.ESSIGovernmentIDTypes as any)
  }

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <ESSIInfoCard
        icon={<ESSIIcon name="wallet" size={48} color={palette.text} />}
        title={t('Credentials.EmptyList')}
        subtitle={t('Credentials.GetVerifiableCredentials')}
        testID={testIdWithKey('CredentialsEmptyState')}
      />
      <View style={styles.emptyButtonsContainer}>
        <Pressable style={styles.addButton} onPress={handleAddCredential} testID={testIdWithKey('AddCredentialButton')}>
          <ESSIIcon name="plus" size={20} color={palette.text} />
          <Text style={styles.addButtonText}>{t('Credentials.AddCredential')}</Text>
        </Pressable>
        <Pressable
          style={[styles.addButton, styles.addButtonSecondary]}
          onPress={handleAddGovernmentID}
          testID={testIdWithKey('AddGovernmentIDButton')}
        >
          <ESSIIcon name="shield" size={20} color={palette.text} />
          <Text style={styles.addButtonText}>{t('Credentials.AddGovernmentID')}</Text>
        </Pressable>
      </View>
    </View>
  )

  const renderCardContent = useCallback(
    (item: CredentialExchangeRecord | W3cCredentialRecord | SdJwtVcRecord | MdocRecord, onPress?: () => void) => {
      // OID4VCI credentials (W3C, SD-JWT, mDL)
      if (item instanceof W3cCredentialRecord || item instanceof SdJwtVcRecord || item instanceof MdocRecord) {
        const credType = item instanceof SdJwtVcRecord ? OpenIDCredentialType.SdJwtVc
          : item instanceof MdocRecord ? OpenIDCredentialType.Mdoc
          : OpenIDCredentialType.W3cCredential
        const pressHandler = onPress ?? (() => navigation.navigate(Screens.OpenIDCredentialDetails as any, { credentialId: item.id, type: credType }))
        return <OID4VCICredentialListCard item={item} onPress={pressHandler} />
      }
      // AnonCreds DIDComm credentials
      const data = credentialData[item.id] || { name: t('Credentials.UnknownCredential'), attributes: [] }
      return (
        <CredentialCard
          credential={item}
          credentialName={data.name}
          attributes={data.attributes}
          agent={agent}
          onPress={onPress ?? (() => handleCredentialPress(item.id))}
          testID={testIdWithKey(`Credential-${item.id}`)}
        />
      )
    },
    [credentialData, agent, navigation, t, handleCredentialPress]
  )

  const renderCredentialItem = ({
    item,
  }: {
    item: CredentialExchangeRecord | W3cCredentialRecord | SdJwtVcRecord | MdocRecord
  }) => (
    <View>
      {renderCardContent(item, () => navigateToCredential(item))}
      <TouchableOpacity
        style={essiStyles.starButton}
        onPress={() => toggleFavorite(item.id)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <MCIcon
          name={isFavorite(item.id) ? 'star' : 'star-outline'}
          size={20}
          color={isFavorite(item.id) ? '#FFD700' : 'rgba(255,255,255,0.6)'}
        />
      </TouchableOpacity>
    </View>
  )

  const renderFavoritesCarousel = () => {
    if (favoriteCredentials.length === 0) return null
    return (
      <View style={essiStyles.carouselSection}>
        <Text style={essiStyles.sectionLabel}>Favourites</Text>
        <FlatList
          horizontal
          data={favoriteCredentials}
          keyExtractor={(item) => `fav-${item.id}`}
          showsHorizontalScrollIndicator={false}
          snapToInterval={CAROUSEL_CARD_WIDTH + 12}
          snapToAlignment="start"
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingBottom: spacing.xs }}
          renderItem={({ item }) => (
            <View style={{ width: CAROUSEL_CARD_WIDTH, marginRight: 12 }}>
              {renderCardContent(item)}
              <TouchableOpacity
                style={essiStyles.starButton}
                onPress={() => toggleFavorite(item.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MCIcon name="star" size={20} color="#FFD700" />
              </TouchableOpacity>
            </View>
          )}
        />
      </View>
    )
  }

  const navigateToCredential = useCallback(
    (item: CredentialExchangeRecord | W3cCredentialRecord | SdJwtVcRecord | MdocRecord) => {
      if (item instanceof W3cCredentialRecord) {
        navigation.navigate(Screens.OpenIDCredentialDetails as any, { credentialId: item.id, type: OpenIDCredentialType.W3cCredential })
      } else if (item instanceof SdJwtVcRecord) {
        navigation.navigate(Screens.OpenIDCredentialDetails as any, { credentialId: item.id, type: OpenIDCredentialType.SdJwtVc })
      } else if (item instanceof MdocRecord) {
        navigation.navigate(Screens.OpenIDCredentialDetails as any, { credentialId: item.id, type: OpenIDCredentialType.Mdoc })
      } else {
        handleCredentialPress(item.id)
      }
    },
    [navigation, handleCredentialPress]
  )

  const handleStackPress = useCallback(
    (item: CredentialExchangeRecord | W3cCredentialRecord | SdJwtVcRecord | MdocRecord) => {
      if (expandedCardId === item.id) {
        navigateToCredential(item)
      } else {
        // Animate the card-after-expanded sliding away to reveal the expanding card
        LayoutAnimation.configureNext({
          duration: 320,
          update: { type: LayoutAnimation.Types.spring, springDamping: 0.78 },
        })
        setExpandedCardId(item.id)
      }
    },
    [expandedCardId, navigateToCredential]
  )

  const renderStackView = () => {
    const items = filteredCredentials
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={essiStyles.stackContent}>
        {items.map((item, index) => {
          const isExpanded = expandedCardId === item.id
          const prevIsExpanded = index > 0 && items[index - 1].id === expandedCardId
          // If the card directly before this one is expanded, slide this card down to reveal it
          const marginTop = index === 0 ? 0 : prevIsExpanded ? spacing.sm : STACK_NEG_MARGIN
          return (
            <StackItem
              key={item.id}
              isExpanded={isExpanded}
              marginTop={marginTop}
              onPress={() => handleStackPress(item)}
              onToggleFavorite={() => toggleFavorite(item.id)}
              isFavorite={isFavorite(item.id)}
            >
              {renderCardContent(item, () => undefined)}
            </StackItem>
          )
        })}
        <View style={{ height: 80 }} />
      </ScrollView>
    )
  }

  const renderCategoryTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={essiStyles.categoryTabsContent}
      style={essiStyles.categoryTabs}
    >
      {CATEGORY_TABS.filter((tab) => tab.key === 'all' || categoryCounts[tab.key] > 0).map((tab) => {
        const isActive = selectedCategory === tab.key
        const count = categoryCounts[tab.key]
        return (
          <TouchableOpacity
            key={tab.key}
            style={[essiStyles.categoryChip, isActive && essiStyles.categoryChipActive]}
            onPress={() => setSelectedCategory(tab.key)}
          >
            <Text style={[essiStyles.categoryChipText, isActive && essiStyles.categoryChipTextActive]}>
              {tab.label}
            </Text>
            <View style={[essiStyles.categoryChipBadge, isActive && essiStyles.categoryChipBadgeActive]}>
              <Text style={[essiStyles.categoryChipBadgeText, isActive && essiStyles.categoryChipBadgeTextActive]}>
                {count}
              </Text>
            </View>
          </TouchableOpacity>
        )
      })}
    </ScrollView>
  )

  return (
    <ESSIScreen
      testID={testIdWithKey('Credentials')}
      scrollable={false}
    >
      <ESSIPageTitle
        title="Wallet"
        subtitle={`${allCredentials.length} credential${allCredentials.length !== 1 ? 's' : ''}`}
        right={
          <View style={essiStyles.headerRight}>
            <ESSITopIconButton icon="search" onPress={() => {}} />
            {allCredentials.length > 0 ? (
              <ESSITopIconButton icon="plus" onPress={handleAddCredential} />
            ) : null}
          </View>
        }
      />
      {allCredentials.length > 0 ? (
        <View style={{ flex: 1 }}>
          {renderCategoryTabs()}
          {renderFavoritesCarousel()}
          {viewType === 'stack' ? (
            renderStackView()
          ) : selectedCategory === 'all' ? (
            <SectionList
              sections={credentialSections}
              keyExtractor={(item) => {
                if (item instanceof W3cCredentialRecord) return `w3c-${item.id}`
                if (item instanceof SdJwtVcRecord) return `sdjwt-${item.id}`
                if (item instanceof MdocRecord) return `mdoc-${item.id}`
                return `anon-${item.id}`
              }}
              renderItem={renderCredentialItem}
              renderSectionHeader={({ section }) => (
                <Text style={essiStyles.sectionHeader}>{section.title}</Text>
              )}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
              SectionSeparatorComponent={() => <View style={{ height: spacing.xs }} />}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              stickySectionHeadersEnabled={false}
            />
          ) : (
            <FlatList
              data={filteredCredentials}
              renderItem={renderCredentialItem}
              keyExtractor={(item) => {
                if (item instanceof W3cCredentialRecord) return `w3c-${item.id}`
                if (item instanceof SdJwtVcRecord) return `sdjwt-${item.id}`
                if (item instanceof MdocRecord) return `mdoc-${item.id}`
                return `anon-${item.id}`
              }}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={{ color: palette.textMuted as string, textAlign: 'center' }}>No credentials in this category</Text>
                </View>
              }
            />
          )}
        </View>
      ) : (
        renderEmptyState()
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  revokedLabel: {
    ...typography.headline,
    color: '#FFFFFF',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
  },
  emptyButtonsContainer: {
    marginTop: spacing.xl,
    gap: spacing.md,
    width: '100%',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: palette.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
  },
  addButtonSecondary: {
    backgroundColor: palette.surfaceSecondary,
    borderWidth: 1,
    borderColor: palette.outline,
  },
  addButtonText: {
    ...typography.bodyBold,
    color: palette.text,
  },
  listContainer: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  separator: {
    height: spacing.md,
  },
  openIdCardContainer: {
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceSecondary,
    borderWidth: 1,
    borderColor: palette.outline,
    padding: spacing.xs,
    overflow: 'hidden',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  credentialCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardTopSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  cardTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  credentialIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  typeBadgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  issuerTitle: {
    ...typography.headline,
    fontSize: 20,
    color: palette.text,
    marginBottom: spacing.xs,
  },
  credentialTitle: {
    ...typography.bodyBold,
    fontSize: 18,
    color: palette.text,
    marginBottom: spacing.xs,
  },
  primaryValue: {
    ...typography.body,
    fontWeight: '600',
    color: palette.text,
    marginTop: spacing.xs,
  },
  secondaryValue: {
    ...typography.body,
    color: palette.muted,
    marginTop: spacing.xs,
  },
  credentialType: {
    ...typography.body,
    fontWeight: '500',
    marginBottom: spacing.md,
  },
  divider: {
    height: 1,
    marginBottom: spacing.md,
  },
  attributesPreview: {
    gap: spacing.xs,
  },
  attributeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attributeLabel: {
    ...typography.body,
    color: palette.muted,
    flex: 1,
  },
  attributeValue: {
    ...typography.body,
    color: palette.text,
    opacity: 0.8,
  },
  moreAttributes: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  accentLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
})

export default ESSICredentials
