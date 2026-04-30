import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, FlatList, ScrollView } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useCredentials, useAgent } from '@credo-ts/react-hooks'
import { DidCommConnectionType as ConnectionType, DidCommDidExchangeState as DidExchangeState } from '@credo-ts/didcomm'
import { DidCommCredentialState as CredentialState } from '@credo-ts/didcomm'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSITopIconButton,
  ESSIDot,
  ESSICredentialCardFactory,
} from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { TOKENS, useServices } from '../../container-api'
import { useStore } from '../../contexts/store'
import { NotificationType } from '../../components/listItems/NotificationListItem'
import { getEffectiveCredentialName, getCredentialIdentifiers } from '../../utils/credential'
import { BrandingOverlay } from '@bifold/oca'
import type { CredentialOverlay } from '@bifold/oca/build/legacy'
import type { BifoldAgent } from '../../utils/agent'

const ESSIHome: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { t: _t, i18n } = useTranslation()
  const t = _t as (key: string) => string
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [store] = useStore()
  const [{ useNotifications }, NotificationListItem, bundleResolver] = useServices([
    TOKENS.NOTIFICATIONS,
    TOKENS.NOTIFICATIONS_LIST_ITEM,
    TOKENS.UTIL_OCA_RESOLVER,
  ])
  const notifications = useNotifications({})
  const { records: credentials } = useCredentials()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined

  const walletName = store.preferences.walletName || t('Home.Welcome')

  // Recent credentials (last 5, accepted only)
  const recentCredentials = useMemo(
    () =>
      (credentials || [])
        .filter((c) => c.state === CredentialState.CredentialReceived || c.state === CredentialState.Done)
        .sort((a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf())
        .slice(0, 5),
    [credentials]
  )

  // Resolve OCA overlays for recent credentials
  const [overlays, setOverlays] = useState<Record<string, CredentialOverlay<BrandingOverlay>>>({})

  useEffect(() => {
    if (!agent || recentCredentials.length === 0) return

    const resolve = async () => {
      const result: Record<string, CredentialOverlay<BrandingOverlay>> = {}
      for (const cred of recentCredentials) {
        try {
          const identifiers = getCredentialIdentifiers(cred)
          if (!identifiers?.schemaId && !identifiers?.credentialDefinitionId) continue
          const resolved = await bundleResolver.resolveAllBundles({
            identifiers: {
              schemaId: identifiers.schemaId ?? '',
              credentialDefinitionId: identifiers.credentialDefinitionId ?? '',
            },
            meta: { credName: getEffectiveCredentialName(cred) || '' },
            attributes: cred.credentialAttributes?.map((a: any) => ({ name: a.name, value: a.value })) || [],
            language: i18n.language,
          })
          result[cred.id] = resolved as CredentialOverlay<BrandingOverlay>
        } catch {
          // ignore
        }
      }
      setOverlays(result)
    }
    resolve()
  }, [agent, recentCredentials, bundleResolver, i18n.language])

  // Pending action items from notifications
  const pendingItems = useMemo(() => {
    if (!notifications) return []
    return notifications.slice(0, 3).map((item: any) => {
      let kind: 'proof' | 'offer' | 'other' = 'other'
      let title = ''
      let from = ''
      let icon: 'shield' | 'badge' | 'doc' = 'doc'

      if (item.type === 'ProofRecord' || item.type === 'ProofExchangeRecord') {
        kind = 'proof'
        title = t('Home.NewProofRequest') || 'New proof request'
        from = item.connectionLabel || t('Contacts.UnknownContact') || 'Unknown'
        icon = 'shield'
      } else if (item.type === 'CredentialRecord') {
        kind = 'offer'
        title = t('Home.NewCredentialOffer') || 'New credential offer'
        from = item.connectionLabel || t('Contacts.UnknownContact') || 'Unknown'
        icon = 'badge'
      } else {
        title = t('Home.NewNotification') || 'Notification'
        from = ''
      }

      return { id: item.id, kind, title, from, icon, item }
    })
  }, [notifications, t])

  const handleScanPress = () => {
    navigation.navigate(Stacks.ConnectStack as any, { screen: Screens.Scan })
  }

  const handleCredentialPress = useCallback(
    (credentialId: string) => {
      navigation.navigate(Screens.ESSICredentialDetails as any, { credentialId })
    },
    [navigation]
  )

  const handlePendingPress = useCallback(
    (item: any) => {
      // Let the notification list item handle the navigation
      if (item.kind === 'proof') {
        navigation.navigate(Screens.ProofRequest as any, { proofId: item.item.id })
      } else if (item.kind === 'offer') {
        navigation.navigate(Screens.CredentialOffer as any, { credentialId: item.item.id })
      }
    },
    [navigation]
  )

  return (
    <ESSIScreen scrollable={true} testID={testIdWithKey('Home')}>
      {/* Page Title with greeting */}
      <ESSIPageTitle
        title={`Hi ${walletName}`}
        subtitle={
          pendingItems.length > 0
            ? `${pendingItems.length} ${pendingItems.length === 1 ? 'thing needs' : 'things need'} your attention`
            : undefined
        }
        right={
          <View style={styles.headerActions}>
            <ESSITopIconButton icon="search" onPress={() => {}} />
            <ESSITopIconButton
              icon="bell"
              badge={notifications?.length || undefined}
              onPress={() => navigation.navigate(Stacks.ConnectStack as any, { screen: Screens.ESSIInbox })}
            />
          </View>
        }
      />

      {/* Scan CTA — big dark button */}
      <Pressable
        style={styles.scanCta}
        onPress={handleScanPress}
        testID={testIdWithKey('ScanButton')}
      >
        <View style={styles.scanCtaIcon}>
          <ESSIIcon name="qr" size={20} color="#fff" />
        </View>
        <View style={styles.scanCtaText}>
          <Text style={styles.scanCtaTitle}>{t('Scan.ScanOrPaste') || 'Scan or paste'}</Text>
          <Text style={styles.scanCtaSub}>
            Credentials · Proofs · Payments · Workflows
          </Text>
        </View>
        <ESSIIcon name="chev" size={16} color={palette.bg} />
      </Pressable>

      {/* Pending Decisions */}
      {pendingItems.length > 0 && (
        <>
          <ESSISectionLabel
            label={t('Home.NeedsYourDecision') || 'Needs your decision'}
            right={
              <Text style={styles.seeAll}>
                {t('Home.SeeAll') || 'See all'}
              </Text>
            }
          />
          <View style={styles.pendingList}>
            {pendingItems.map((item, i) => (
              <ESSISurface key={item.id || i} padding={0} onPress={() => handlePendingPress(item)}>
                <View style={styles.pendingItem}>
                  <View
                    style={[
                      styles.pendingIcon,
                      {
                        backgroundColor:
                          item.kind === 'proof'
                            ? palette.accentSoft
                            : item.kind === 'offer'
                              ? palette.warnBgLight
                              : palette.surface3,
                      },
                    ]}
                  >
                    <ESSIIcon
                      name={item.icon}
                      size={20}
                      color={
                        item.kind === 'proof'
                          ? palette.accentInk
                          : item.kind === 'offer'
                            ? palette.warnTextLight
                            : palette.text
                      }
                    />
                  </View>
                  <View style={styles.pendingContent}>
                    <View style={styles.pendingMeta}>
                      <Text style={styles.pendingFrom}>{item.from}</Text>
                      {item.from ? (
                        <>
                          <ESSIDot color={palette.textDim as string} size={3} />
                          <Text style={styles.pendingTime}>now</Text>
                        </>
                      ) : null}
                    </View>
                    <Text style={styles.pendingTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </View>
                  <View style={styles.reviewButton}>
                    <Text style={styles.reviewButtonText}>Review</Text>
                  </View>
                </View>
              </ESSISurface>
            ))}
          </View>
        </>
      )}

      {/* Recent Credentials — horizontal scroll */}
      {recentCredentials.length > 0 && (
        <>
          <ESSISectionLabel
            label={t('Home.RecentCredentials') || 'Recent credentials'}
            right={
              <Pressable onPress={() => navigation.navigate(Stacks.CredentialStack as any)}>
                <Text style={styles.seeAll}>All</Text>
              </Pressable>
            }
            style={styles.recentSection}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentScroll}
          >
            {recentCredentials.map((cred) => {
              const overlay = overlays[cred.id] || {}
              return (
                <View key={cred.id} style={styles.recentCard}>
                  <ESSICredentialCardFactory
                    overlay={overlay}
                    issuerFallback={t('Credentials.UnknownIssuer')}
                    nameFallback={getEffectiveCredentialName(cred) || t('Credentials.UnknownCredential')}
                    onPress={() => handleCredentialPress(cred.id)}
                  />
                </View>
              )
            })}
          </ScrollView>
        </>
      )}

      {/* Empty state — when no notifications and no credentials */}
      {pendingItems.length === 0 && recentCredentials.length === 0 && (
        <View style={styles.emptyState}>
          <ESSISurface padding={20}>
            <View style={styles.emptyContent}>
              <ESSIIcon name="wallet" size={32} color={palette.textMuted as string} />
              <Text style={styles.emptyTitle}>{t('Home.Welcome')}</Text>
              <Text style={styles.emptySubtitle}>
                {t('Home.GetStarted') || 'Scan a QR code to receive credentials or connect with an organization.'}
              </Text>
            </View>
          </ESSISurface>
        </View>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  // ── Scan CTA ──
  scanCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: palette.text,
    marginBottom: 18,
  },
  scanCtaIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanCtaText: {
    flex: 1,
  },
  scanCtaTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: palette.bg,
  },
  scanCtaSub: {
    fontSize: 12,
    color: palette.bg,
    opacity: 0.6,
  },
  // ── Pending items ──
  seeAll: {
    fontSize: 12,
    color: palette.textMuted as string,
  },
  pendingList: {
    gap: 10,
    marginBottom: 22,
  },
  pendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  pendingIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pendingContent: {
    flex: 1,
    minWidth: 0,
  },
  pendingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pendingFrom: {
    fontSize: 11.5,
    color: palette.textMuted as string,
    fontWeight: '500',
  },
  pendingTime: {
    fontSize: 11.5,
    color: palette.textDim as string,
  },
  pendingTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: palette.text,
    marginTop: 2,
  },
  reviewButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: palette.text,
  },
  reviewButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.bg,
  },
  // ── Recent credentials ──
  recentSection: {
    marginTop: 22,
  },
  recentScroll: {
    paddingHorizontal: 0,
    paddingVertical: 4,
    gap: 12,
  },
  recentCard: {
    width: 240,
    maxWidth: 240,
  },
  // ── Empty state ──
  emptyState: {
    marginTop: spacing.xl,
  },
  emptyContent: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  emptyTitle: {
    ...typography.bodyBold,
    color: palette.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.caption,
    color: palette.textMuted as string,
    textAlign: 'center',
    lineHeight: 20,
  },
})

export default ESSIHome
