import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, Pressable, FlatList, Image } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import FeatherIcon from 'react-native-vector-icons/Feather'
import { useCredentials, useConnectionById, useAgent } from '@credo-ts/react-hooks'
import { CredentialExchangeRecord, SdJwtVcRecord, W3cCredentialRecord, MdocRecord } from '@credo-ts/core'
import { OpenBadgeCredentialRecord } from '@ajna-inc/openbadges'

import { ESSIScreen, ESSIInfoCard } from '../../components/essi'
import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { OpenIDCredentialType } from '../../modules/openid/types'
import { palette, radius, spacing, typography } from '../../theme/essi'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { getEffectiveCredentialName, ensureCredentialMetadata } from '../../utils/credential'
import { TOKENS, useServices } from '../../container-api'

interface CredentialAttribute {
  name: string
  value: string
}

// Issuer name mapping for demo credentials
const ISSUER_NAME_MAP: Record<string, { name: string; type: 'law' | 'education' | 'default' }> = {
  'demo-lawyer': { name: 'Law Bench', type: 'law' },
  'demo-student': { name: 'Digital University', type: 'education' },
  'lawyer': { name: 'Law Bench', type: 'law' },
  'student': { name: 'Digital University', type: 'education' },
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

interface CredentialCardProps {
  credential: CredentialExchangeRecord
  onPress: () => void
  testID?: string
  credentialName: string
  attributes?: CredentialAttribute[]
}

const CredentialCard: React.FC<CredentialCardProps> = ({ credential, onPress, testID, credentialName, attributes = [] }) => {
  const { t } = useTranslation()
  const connection = useConnectionById(credential?.connectionId ?? '')

  // Get raw issuer from connection
  const rawIssuer = connection?.theirLabel || connection?.alias || t('Credentials.UnknownIssuer')

  // Get credential type first (needed for display name)
  const credentialType = getCredentialType(rawIssuer, credentialName)
  const theme = CREDENTIAL_THEMES[credentialType]

  // Get display names
  const displayIssuer = getDisplayIssuerName(rawIssuer)
  const displayName = getDisplayCredentialName(credentialName, credentialType)

  // Get first 3 attributes to display (masked)
  const displayAttributes = attributes.slice(0, 3)

  // Mask attribute value - show first 2 chars and mask the rest
  const maskValue = (value: string): string => {
    if (!value || value.length <= 2) return '•••'
    return value.substring(0, 2) + '•••'
  }

  // Get icon name based on credential type (using Feather icons)
  const getIconName = (): string => {
    switch (credentialType) {
      case 'law':
        return 'briefcase'
      case 'education':
        return 'book-open'
      default:
        return 'credit-card'
    }
  }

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

  return (
    <Pressable
      style={[
        styles.credentialCard,
        { backgroundColor: theme.gradientStart, borderColor: theme.accent + '40' }
      ]}
      onPress={onPress}
      testID={testID}
    >
      {/* Top Section - Icon and Badge */}
      <View style={styles.cardTopSection}>
        <View style={[styles.credentialIcon, { backgroundColor: theme.iconBg }]}>
          <FeatherIcon name={getIconName()} size={28} color={theme.accent} />
        </View>
        <View style={styles.cardTopRight}>
          {badgeInfo && (
            <View style={[styles.typeBadge, { backgroundColor: theme.accent + '20' }]}>
              <FeatherIcon name={badgeInfo.icon} size={12} color={theme.accent} />
              <Text style={[styles.typeBadgeText, { color: theme.accent }]}>{badgeInfo.text}</Text>
            </View>
          )}
          <FeatherIcon name="chevron-right" size={20} color={palette.muted} />
        </View>
      </View>

      {/* Issuer Name - Main Title */}
      <Text style={styles.issuerTitle} numberOfLines={1}>{displayIssuer}</Text>

      {/* Credential Type - Subtitle */}
      <Text style={[styles.credentialType, { color: theme.accent }]}>{displayName}</Text>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: theme.accent + '30' }]} />

      {/* Attributes Preview */}
      {displayAttributes.length > 0 && (
        <View style={styles.attributesPreview}>
          {displayAttributes.map((attr, index) => (
            <View key={`${attr.name}-${index}`} style={styles.attributeRow}>
              <Text style={styles.attributeLabel} numberOfLines={1}>{attr.name}</Text>
              <Text style={styles.attributeValue}>{maskValue(attr.value)}</Text>
            </View>
          ))}
          {attributes.length > 3 && (
            <Text style={[styles.moreAttributes, { color: theme.accent }]}>
              {t('Credentials.MoreAttributes', { count: attributes.length - 3 })}
            </Text>
          )}
        </View>
      )}

      {/* Bottom accent line */}
      <View style={[styles.accentLine, { backgroundColor: theme.accent }]} />
    </Pressable>
  )
}

interface CredentialData {
  name: string
  attributes: CredentialAttribute[]
}

// OpenBadge Card Component
interface OpenBadgeCardProps {
  record: OpenBadgeCredentialRecord
  onPress: () => void
  testID?: string
}

const OpenBadgeCard: React.FC<OpenBadgeCardProps> = ({ record, onPress, testID }) => {
  const credential = record.credential as any
  // Handle credentialSubject being an array (OpenBadges 3.0 spec)
  const subject = Array.isArray(credential?.credentialSubject)
    ? credential.credentialSubject[0]
    : credential?.credentialSubject
  const achievement = subject?.achievement
  const issuer = typeof credential?.issuer === 'string'
    ? { id: credential.issuer, name: credential.issuer }
    : credential?.issuer

  const badgeImage = achievement?.image?.id || achievement?.image
  const badgeName = achievement?.name || record.derived?.title || 'Badge'
  const issuerName = issuer?.name || record.derived?.issuerName || 'Issuer'
  const badgeType = achievement?.achievementType || 'Badge'

  return (
    <Pressable
      style={[styles.credentialCard, { backgroundColor: '#1A1F2E', borderColor: '#6366F1' + '40' }]}
      onPress={onPress}
      testID={testID}
    >
      <View style={styles.cardTopSection}>
        {badgeImage ? (
          <Image source={{ uri: badgeImage }} style={styles.badgeImage} resizeMode="contain" />
        ) : (
          <View style={[styles.credentialIcon, { backgroundColor: '#2A2F3E' }]}>
            <FeatherIcon name="award" size={28} color="#6366F1" />
          </View>
        )}
        <View style={styles.cardTopRight}>
          <View style={[styles.typeBadge, { backgroundColor: '#6366F1' + '20' }]}>
            <FeatherIcon name="award" size={12} color="#6366F1" />
            <Text style={[styles.typeBadgeText, { color: '#6366F1' }]}>{badgeType}</Text>
          </View>
          <FeatherIcon name="chevron-right" size={20} color={palette.muted} />
        </View>
      </View>

      <Text style={styles.issuerTitle} numberOfLines={1}>{issuerName}</Text>
      <Text style={[styles.credentialType, { color: '#6366F1' }]}>{badgeName}</Text>

      <View style={[styles.divider, { backgroundColor: '#6366F1' + '30' }]} />

      {achievement?.description && (
        <Text style={[styles.attributeLabel, { marginBottom: spacing.sm }]} numberOfLines={2}>
          {achievement.description}
        </Text>
      )}

      <View style={[styles.accentLine, { backgroundColor: '#6366F1' }]} />
    </Pressable>
  )
}

const ESSICredentials: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { records: credentials } = useCredentials()
  const { agent } = useAgent()
  const [logger] = useServices([TOKENS.UTIL_LOGGER])
  const [credentialData, setCredentialData] = useState<Record<string, CredentialData>>({})
  const { openIdState: { openBadgeCredentialRecords, sdJwtVcRecords, w3cCredentialRecords, mdocVcRecords } } = useOpenIDCredentials()

  // Ensure metadata is loaded for all credentials and resolve names + attributes
  useEffect(() => {
    const resolveCredentialData = async () => {
      if (!credentials || !agent) return

      const data: Record<string, CredentialData> = {}
      for (const credential of credentials) {
        try {
          // Ensure metadata is cached
          await ensureCredentialMetadata(credential, agent, undefined, logger)
          // Get the effective name
          const name = getEffectiveCredentialName(credential) || t('Credentials.UnknownCredential')

          // Get attributes
          let attrs: CredentialAttribute[] = []
          if (credential.credentialAttributes && credential.credentialAttributes.length > 0) {
            attrs = credential.credentialAttributes
              .filter(attr => attr.value && attr.value.trim() !== '')
              .map(attr => ({ name: attr.name, value: attr.value }))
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
                const anonCredsData = (credData.anoncreds ?? credData.indy) as { values?: Record<string, { raw: string }> } | undefined
                if (anonCredsData?.values) {
                  attrs = Object.entries(anonCredsData.values)
                    .filter(([_, val]: [string, any]) => val?.raw && val.raw.trim() !== '')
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
  }, [credentials, agent, logger, t])

  const handleCredentialPress = (credentialId: string) => {
    navigation.navigate(Screens.ESSICredentialDetails as any, { credentialId })
  }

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
        icon={<FeatherIcon name="credit-card" size={48} color={palette.text} />}
        title={t('Credentials.EmptyList')}
        subtitle={t('Credentials.GetVerifiableCredentials')}
        testID={testIdWithKey('CredentialsEmptyState')}
      />
      <View style={styles.emptyButtonsContainer}>
        <Pressable style={styles.addButton} onPress={handleAddCredential} testID={testIdWithKey('AddCredentialButton')}>
          <FeatherIcon name="plus" size={20} color={palette.text} />
          <Text style={styles.addButtonText}>{t('Credentials.AddCredential')}</Text>
        </Pressable>
        <Pressable
          style={[styles.addButton, styles.addButtonSecondary]}
          onPress={handleAddGovernmentID}
          testID={testIdWithKey('AddGovernmentIDButton')}
        >
          <FeatherIcon name="shield" size={20} color={palette.text} />
          <Text style={styles.addButtonText}>{t('Credentials.AddGovernmentID')}</Text>
        </Pressable>
      </View>
    </View>
  )

  // Combine all credentials (AnonCreds + OpenID credentials)
  const allCredentials: Array<CredentialExchangeRecord | OpenBadgeCredentialRecord | SdJwtVcRecord | W3cCredentialRecord | MdocRecord> = [
    ...(credentials || []),
    ...(openBadgeCredentialRecords || []),
    ...(sdJwtVcRecords || []),
    ...(w3cCredentialRecords || []),
    ...(mdocVcRecords || []),
  ]

  const renderCredentialItem = ({ item }: { item: CredentialExchangeRecord | OpenBadgeCredentialRecord | SdJwtVcRecord | W3cCredentialRecord | MdocRecord }) => {
    // Check if this is an OpenBadge credential
    if (item instanceof OpenBadgeCredentialRecord) {
      return (
        <OpenBadgeCard
          record={item}
          onPress={() => navigation.navigate(Screens.OpenBadgeDetails as any, { credentialId: item.id })}
          testID={testIdWithKey(`OpenBadge-${item.id}`)}
        />
      )
    }

    // Check if this is an SD-JWT, W3C, or mdoc credential (OpenID credentials)
    if (item instanceof SdJwtVcRecord || item instanceof W3cCredentialRecord || item instanceof MdocRecord) {
      // Determine the credential type for navigation
      const credType = item instanceof SdJwtVcRecord
        ? OpenIDCredentialType.SdJwtVc
        : item instanceof MdocRecord
          ? OpenIDCredentialType.Mdoc
          : OpenIDCredentialType.W3cCredential
      // Navigate to OpenID credential details
      return (
        <Pressable
          style={[styles.credentialCard, { backgroundColor: '#1A2030', borderColor: palette.primary + '40' }]}
          onPress={() => navigation.navigate(Screens.OpenIDCredentialDetails as any, { credentialId: item.id, type: credType })}
          testID={testIdWithKey(`OpenIDCredential-${item.id}`)}
        >
          <View style={styles.cardTopSection}>
            <View style={[styles.credentialIcon, { backgroundColor: '#2A3040' }]}>
              <FeatherIcon name="file-text" size={28} color={palette.primary} />
            </View>
            <View style={styles.cardTopRight}>
              <View style={[styles.typeBadge, { backgroundColor: palette.primary + '20' }]}>
                <FeatherIcon name="shield" size={12} color={palette.primary} />
                <Text style={[styles.typeBadgeText, { color: palette.primary }]}>
                  {item instanceof SdJwtVcRecord ? 'SD-JWT' : item instanceof MdocRecord ? 'mDL' : 'VC'}
                </Text>
              </View>
              <FeatherIcon name="chevron-right" size={20} color={palette.muted} />
            </View>
          </View>
          <Text style={styles.issuerTitle} numberOfLines={1}>
            {t('Credentials.DigitalCredential')}
          </Text>
          <Text style={[styles.credentialType, { color: palette.primary }]}>
            {item instanceof SdJwtVcRecord ? t('Credentials.SdJwtCredential') :
             item instanceof MdocRecord ? t('Credentials.MdocCredential') : t('Credentials.W3cCredential')}
          </Text>
          <View style={[styles.accentLine, { backgroundColor: palette.primary }]} />
        </Pressable>
      )
    }

    // Regular AnonCreds credential
    const data = credentialData[item.id] || { name: t('Credentials.UnknownCredential'), attributes: [] }
    return (
      <CredentialCard
        credential={item as CredentialExchangeRecord}
        credentialName={data.name}
        attributes={data.attributes}
        onPress={() => handleCredentialPress(item.id)}
        testID={testIdWithKey(`Credential-${item.id}`)}
      />
    )
  }

  return (
    <ESSIScreen
      headerTitle={t('Screens.Credentials')}
      headerRight={
        allCredentials.length > 0 ? (
          <Pressable
            onPress={handleAddCredential}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            testID={testIdWithKey('AddCredentialHeaderButton')}
          >
            <FeatherIcon name="plus" size={22} color={palette.text} />
          </Pressable>
        ) : null
      }
      testID={testIdWithKey('Credentials')}
      scrollable={false}
    >
      {allCredentials.length > 0 ? (
        <FlatList
          data={allCredentials}
          renderItem={renderCredentialItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      ) : (
        renderEmptyState()
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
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
  badgeImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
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
