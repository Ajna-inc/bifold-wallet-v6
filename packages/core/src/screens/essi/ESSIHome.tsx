import React, { useCallback, useEffect, useMemo } from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useCredentials, useAgent, useConnections } from '@credo-ts/react-hooks'
import { DidCommCredentialState as CredentialState } from '@credo-ts/didcomm'
import { MdocRecord, SdJwtVcRecord, W3cCredentialRecord } from '@credo-ts/core'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSITopIconButton,
  ESSIDot,
} from '../../components/essi'
import { CredentialCard, REVOKED_OVERLAY_COLOR, REVOKED_THEME } from './ESSICredentials'
import { useCredentialErrorsFromRegistry } from '../../modules/openid/hooks/useCredentialErrorsFromRegistry'
import { CredentialErrors } from '../../types/credentials'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens, Stacks, TabStacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { TOKENS, useServices } from '../../container-api'
import { useStore } from '../../contexts/store'
import { getEffectiveCredentialName, ensureCredentialMetadata } from '../../utils/credential'
import { useOpenIDCredentials } from '../../modules/openid/context/OpenIDCredentialRecordProvider'
import { getCredentialForDisplay } from '../../modules/openid/display'
import { getConnectionName } from '../../utils/helpers'
import type { BifoldAgent } from '../../utils/agent'

interface RecentOID4VCICardProps {
  cred: W3cCredentialRecord | SdJwtVcRecord | MdocRecord
  onPress: () => void
}

// Recent-credentials row card for OID4VCI credentials (W3C/SD-JWT/mDL) — a separate
// component so it can safely call the revocation-status hook once per credential.
const RecentOID4VCICard: React.FC<RecentOID4VCICardProps> = ({ cred, onPress }) => {
  const errors = useCredentialErrorsFromRegistry(cred, [])
  const isRevoked = errors.includes(CredentialErrors.Revoked)

  let credName = 'Credential'
  let issuer = ''
  let bgColor = palette.accent

  // Try standard OpenID display first
  try {
    const display = getCredentialForDisplay(cred as any)
    if (display?.display?.name) credName = display.display.name
    if (display?.display?.issuer?.name) issuer = display.display.issuer.name
    if (display?.display?.backgroundColor) bgColor = display.display.backgroundColor
  } catch { /* ignore */ }

  // If still generic, try OpenBadge/W3C credential data
  if (credName === 'Credential' || !credName) {
    const credData = (cred as any).credential || (cred as any)
    const types = credData?.type || []
    const subject = credData?.credentialSubject || {}
    const achievement = subject?.achievement || {}

    if (Array.isArray(types) && types.includes('OpenBadgeCredential')) {
      credName = achievement?.name || 'Badge'
      bgColor = '#6366f1'
    } else {
      credName = credData?.name || subject?.name || 'Credential'
    }
    issuer = credData?.issuer?.name || (typeof credData?.issuer === 'string' ? '' : credData?.issuer?.id) || issuer
  }

  return (
    <Pressable
      style={[
        styles.openIdCard,
        { backgroundColor: isRevoked ? REVOKED_THEME.gradientStart : bgColor, overflow: 'hidden' },
      ]}
      onPress={onPress}
    >
      <Text style={[styles.openIdIssuer, isRevoked && { color: '#ddd' }]} numberOfLines={1}>{issuer}</Text>
      <Text style={[styles.openIdName, isRevoked && { color: '#ddd' }]} numberOfLines={2}>{credName}</Text>
      {isRevoked && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 14, backgroundColor: REVOKED_OVERLAY_COLOR }]} />
      )}
    </Pressable>
  )
}

const ESSIHome: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { t: _t } = useTranslation()
  const t = _t as (key: string) => string
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [store] = useStore()
  const [{ useNotifications }] = useServices([TOKENS.NOTIFICATIONS, TOKENS.NOTIFICATIONS_LIST_ITEM])
  const notifications = useNotifications({})
  const { records: credentials } = useCredentials()
  const { records: connectionRecords } = useConnections()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined

  // Resolve a connection's display name from its id (uses alternate names + theirLabel/alias).
  const getNameFor = useCallback(
    (connectionId?: string) => {
      if (!connectionId) return ''
      const conn = connectionRecords.find((c) => c.id === connectionId)
      const name = getConnectionName(conn as any, store.preferences.alternateContactNames)
      // Hide bare UUIDs — they look ugly in the UI.
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(name)) return (conn as any)?.theirLabel || ''
      return name
    },
    [connectionRecords, store.preferences.alternateContactNames]
  )

  const walletName = store.preferences.walletName || t('Home.Welcome')

  // Recent credentials (last 5, accepted only)
  const {
    openIdState: { w3cCredentialRecords, sdJwtVcRecords, mdocVcRecords },
  } = useOpenIDCredentials()

  const recentCredentials = useMemo(() => {
    const didcomm = (credentials || [])
      .filter((c) => c.state === CredentialState.CredentialReceived || c.state === CredentialState.Done)
    // Skip W3C/SD-JWT/mDL records already referenced by a DIDComm exchange — otherwise
    // an AnonCreds-W3C credential shows up twice (once as exchange, once as raw record).
    const didcommCredIds = new Set<string>()
    for (const cred of didcomm) {
      const bindings = (cred as any).credentials as Array<{ credentialRecordId?: string }> | undefined
      if (bindings) {
        for (const b of bindings) {
          if (b?.credentialRecordId) didcommCredIds.add(b.credentialRecordId)
        }
      }
    }
    const openId = [...w3cCredentialRecords, ...sdJwtVcRecords, ...mdocVcRecords]
      .filter((c) => !didcommCredIds.has(c.id))
    return [...didcomm, ...openId]
      .sort((a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf())
      .slice(0, 5)
  }, [credentials, w3cCredentialRecords, sdJwtVcRecords, mdocVcRecords])

  // Ensure credential metadata is loaded for recent credentials
  useEffect(() => {
    if (!agent || recentCredentials.length === 0) return
    recentCredentials.forEach((cred) => {
      ensureCredentialMetadata(cred, agent as any).catch(() => { })
    })
  }, [agent, recentCredentials])

  // Pending action items from notifications
  const pendingItems = useMemo(() => {
    if (!notifications) return []
    return notifications
      .filter((item: any) => {
        // Credential notifications only belong here while an actual decision is
        // pending (accept/decline an offer). Already-accepted/done credentials
        // are FYI-only and are surfaced through the Inbox instead.
        if (item.type === 'CredentialRecord' && item.state !== CredentialState.OfferReceived) {
          return false
        }
        return true
      })
      .slice(0, 3)
      .map((item: any) => {
        let kind: 'proof' | 'offer' | 'workflow' | 'message' | 'calendar' | 'other' = 'other'
        let title = ''
        let from = ''
        let icon: 'shield' | 'badge' | 'doc' | 'flow' | 'inbox' | 'cal' = 'doc'

        const senderName = getNameFor(item.connectionId)
        if (item.type === 'ProofRecord' || item.type === 'ProofExchangeRecord') {
          kind = 'proof'
          title = item.proofRequestName || item.requestMessage?.comment || (t('Home.NewProofRequest') || 'New proof request')
          from = senderName || t('Contacts.UnknownContact') || 'Unknown'
          icon = 'shield'
        } else if (item.type === 'CredentialRecord') {
          kind = 'offer'
          const credName = item.credentialAttributes?.find?.((a: any) => a.name === 'name')?.value
            || item.metadata?.get?.('_anoncreds/credential')?.credentialDefinitionId
            || item.offerMessage?.comment
          title = credName ? `Credential: ${credName}` : (t('Home.NewCredentialOffer') || 'New credential offer')
          from = senderName || t('Contacts.UnknownContact') || 'Unknown'
          icon = 'badge'
        } else if (item.type === 'WorkflowInstanceRecord') {
          kind = 'workflow'
          const wfTitle = item.template?.name || item.templateName || item.name || item.workflowName
          title = wfTitle ? `Workflow: ${wfTitle}` : (t('Home.NewWorkflow') || 'Workflow needs input')
          from = senderName || ''
          icon = 'flow'
        } else if (item.type === 'BasicMessageRecord') {
          kind = 'message'
          // Show the actual message body (truncated by numberOfLines={1} in the UI).
          title = item.content || (t('Home.NewMessage') || 'New message')
          from = senderName || t('Contacts.UnknownContact') || 'Unknown'
          icon = 'inbox'
        } else if (item.event && (item.eventId || item.event.event_id)) {
          // CalendarEventRecord (no `type` field — disambiguated by the `event`
          // sub-object). Pending invitation awaiting RSVP.
          kind = 'calendar'
          const ev = item.event
          const evTitle = ev.title || 'Calendar event'
          const start = ev.start ? new Date(ev.start) : null
          const when = start
            ? `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
            : ''
          title = ev.type === 'call' ? `${evTitle} · video call` : evTitle
          from = when || senderName || ''
          icon = 'cal'
        } else {
          title = t('Home.NewNotification') || 'Notification'
          from = senderName
        }

        return { id: item.id, kind, title, from, icon, item }
      })
  }, [notifications, t, getNameFor])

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
      if (item.kind === 'proof') {
        navigation.navigate(Screens.ProofRequest as any, { proofId: item.item.id })
      } else if (item.kind === 'offer') {
        navigation.navigate(Screens.CredentialOffer as any, { credentialId: item.item.id })
      } else if (item.kind === 'workflow') {
        navigation.navigate(Screens.WorkflowDetails as any, { instanceId: item.item.id })
      } else if (item.kind === 'calendar') {
        const eventId = item.item.eventId || item.item.event?.event_id || item.item.id
        navigation.navigate(Screens.CalendarDetail as any, { eventId })
      } else if (item.kind === 'message') {
        // Open the conversation for this message
        const connectionId = item.item.connectionId
        if (connectionId) {
          navigation.navigate(Stacks.ContactStack as any, {
            screen: Screens.Chat,
            params: { connectionId },
          })
        }
      } else {
        // Fallback: jump to the inbox so the user can see what arrived.
        navigation.navigate(TabStacks.ConnectStack as any)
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
            <ESSITopIconButton
              icon="cal"
              onPress={() => navigation.navigate(Screens.ESSICalendar as any)}
            />
            <ESSITopIconButton
              icon="bell"
              badge={notifications?.length || undefined}
              // Inbox lives in the tab-level Connect stack (InboxStack), not the
              // legacy Stacks.ConnectStack which contains Scan/PasteUrl/etc.
              // Navigating to the wrong stack silently fell back to Scan.
              onPress={() => navigation.navigate(TabStacks.ConnectStack as any)}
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

      {/* PDF Signing tile */}
      <Pressable
        style={styles.pdfTile}
        onPress={() => navigation.navigate(Screens.ESSIPdfSigningHome as any)}
      >
        <View style={styles.pdfTileIcon}>
          <ESSIIcon name="doc" size={20} color={palette.text} />
        </View>
        <View style={styles.pdfTileText}>
          <Text style={styles.pdfTileTitle}>Sign documents</Text>
          <Text style={styles.pdfTileSub}>Send & sign PDFs · keys stay on device</Text>
        </View>
        <ESSIIcon name="chev" size={14} color={palette.textDim as string} />
      </Pressable>

      {/* Pending Decisions */}
      {pendingItems.length > 0 && (
        <>
          <ESSISectionLabel
            label={t('Home.NeedsYourDecision') || 'Needs your decision'}
            right={
              <Pressable onPress={() => navigation.navigate(TabStacks.ConnectStack as any)}>
                <Text style={styles.seeAll}>
                  {t('Home.SeeAll') || 'See all'}
                </Text>
              </Pressable>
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
              <Pressable onPress={() => navigation.navigate(TabStacks.CredentialStack as any)}>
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
              // DIDComm credentials have credentialAttributes and threadId
              const isDIDComm = 'threadId' in cred && 'credentialAttributes' in cred
              if (isDIDComm) {
                return (
                  <View key={cred.id} style={styles.recentCard}>
                    <CredentialCard
                      credential={cred as any}
                      credentialName={getEffectiveCredentialName(cred as any) || t('Credentials.UnknownCredential')}
                      attributes={(cred as any).credentialAttributes?.map((a: any) => ({ name: a.name, value: a.value })) || []}
                      agent={agent as any}
                      onPress={() => handleCredentialPress(cred.id)}
                      compact
                    />
                  </View>
                )
              }
              // OpenID / OpenBadge credential (W3C/SD-JWT/mDL)
              return (
                <View key={cred.id} style={styles.recentCard}>
                  <RecentOID4VCICard cred={cred as any} onPress={() => handleCredentialPress(cred.id)} />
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
  // ── PDF signing tile ──
  pdfTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
    marginBottom: 18,
  },
  pdfTileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfTileText: { flex: 1 },
  pdfTileTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  pdfTileSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 2 },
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
    width: 200,
    maxWidth: 200,
    height: 120,
    overflow: 'hidden',
    borderRadius: 14,
  },
  openIdCard: {
    borderRadius: 14,
    padding: 14,
    height: 120,
    justifyContent: 'space-between',
  },
  openIdIssuer: {
    fontSize: 11,
    color: '#fff',
    opacity: 0.8,
    fontWeight: '500',
  },
  openIdName: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '700',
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
