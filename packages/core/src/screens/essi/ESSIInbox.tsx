import React, { useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { DidCommCredentialState as CredentialState } from '@credo-ts/didcomm'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSIIcon,
  ESSIChip,
  ESSIDot,
  ESSITopIconButton,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { palette, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { TOKENS, useServices } from '../../container-api'

type FilterKey = 'all' | 'action' | 'waiting' | 'done'

interface InboxItem {
  id: string
  category: string
  icon: IconName
  iconBg: string
  iconColor: string
  title: string
  from: string
  time: string
  screen?: string
  params?: Record<string, unknown>
}

const ESSIInbox: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [filter, setFilter] = useState<FilterKey>('all')

  const [{ useNotifications }] = useServices([TOKENS.NOTIFICATIONS])
  const notifications = useNotifications({})

  // Map notifications to inbox items
  const items: InboxItem[] = useMemo(() => {
    if (!notifications) return []
    return notifications.map((item: any, i: number) => {
      let category = 'Notification'
      let icon: IconName = 'bell'
      let iconBg: string = palette.surface3
      let iconColor: string = palette.text
      let title = 'New notification'
      let screen: string | undefined
      let params: Record<string, unknown> | undefined

      if (item.type === 'ProofRecord' || item.type === 'ProofExchangeRecord') {
        category = 'Proof'
        icon = 'shield'
        iconBg = palette.accentSoft
        iconColor = palette.accentInk
        title = 'Verify your identity'
        screen = Screens.ProofRequest as any
        params = { proofId: item.id }
      } else if (item.type === 'CredentialRecord') {
        if (item.revocationNotification) {
          category = 'Revocation'
          icon = 'warn'
          iconBg = palette.danger + '20'
          iconColor = palette.danger
          title = 'Credential revoked'
        } else if (item.state === CredentialState.OfferReceived) {
          category = 'Offer'
          icon = 'badge'
          iconBg = palette.warnBgLight
          iconColor = palette.warnTextLight
          title = 'Credential offered'
          screen = Screens.CredentialOffer as any
          params = { credentialId: item.id }
        } else {
          category = 'Accepted'
          icon = 'check'
          iconBg = palette.successBgLight
          iconColor = palette.successTextLight
          title = 'Credential received'
          screen = Screens.CredentialDetails as any
          params = { credentialId: item.id }
        }
      } else if (item.type === 'WorkflowInstanceRecord') {
        category = 'Workflow'
        icon = 'flow'
        title = 'Workflow update'
        screen = Screens.WorkflowDetails as any
        params = { instanceId: item.id }
      }

      return {
        id: item.id || `inbox-${i}`,
        category,
        icon,
        iconBg,
        iconColor,
        title,
        from: item.connectionLabel || '',
        time: '',
        screen,
        params,
      }
    })
  }, [notifications])

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items
    if (filter === 'action') return items.filter((i) => i.category === 'Offer' || i.category === 'Proof' || i.category === 'Workflow')
    if (filter === 'waiting') return items.filter((i) => i.category === 'Workflow')
    if (filter === 'done') return items.filter((i) => i.category === 'Revocation' || i.category === 'Accepted')
    return items
  }, [items, filter])

  const handlePress = (item: InboxItem) => {
    if (item.screen) {
      navigation.navigate(item.screen, item.params)
    }
  }

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'action', label: 'Action required' },
    { key: 'waiting', label: 'Waiting' },
    { key: 'done', label: 'Done' },
  ]

  const renderItem = ({ item }: { item: InboxItem }) => (
    <Pressable
      style={[styles.itemRow, styles.itemBorder]}
      onPress={() => handlePress(item)}
    >
      <View style={[styles.itemIcon, { backgroundColor: item.iconBg }]}>
        <ESSIIcon name={item.icon} size={18} color={item.iconColor} />
      </View>
      <View style={styles.itemContent}>
        <View style={styles.itemMeta}>
          <ESSIChip label={item.category} bg={palette.surface3} color={palette.textMuted as string} />
          {item.time ? (
            <>
              <ESSIDot color={palette.textDim as string} size={3} />
              <Text style={styles.itemTime}>{item.time}</Text>
            </>
          ) : null}
        </View>
        <Text style={styles.itemTitle} numberOfLines={1}>{item.title}</Text>
        {item.from ? <Text style={styles.itemFrom}>{item.from}</Text> : null}
      </View>
      <ESSIIcon name="chev" size={14} color={palette.textDim as string} />
    </Pressable>
  )

  return (
    <ESSIScreen testID={testIdWithKey('Inbox')} scrollable={false}>
      <ESSIPageTitle
        title="Inbox"
        subtitle="All pending actions"
        right={<ESSITopIconButton icon="search" onPress={() => {}} />}
      />

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {filters.map((f) => {
          const active = filter === f.key
          return (
            <Pressable
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {filteredItems.length > 0 ? (
        <ESSISurface padding={0} style={styles.listSurface}>
          <FlatList
            data={filteredItems}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
          />
        </ESSISurface>
      ) : (
        <View style={styles.emptyContainer}>
          <ESSIIcon name="inbox" size={40} color={palette.textDim as string} />
          <Text style={styles.emptyText}>You're all caught up</Text>
        </View>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  filterChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: palette.surface,
    borderWidth: 0.5, borderColor: palette.border as string,
  },
  filterChipActive: { backgroundColor: palette.text, borderColor: 'transparent' },
  filterText: { fontSize: 12.5, fontWeight: '600', color: palette.text },
  filterTextActive: { color: palette.bg },
  listSurface: { flex: 1 },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
  },
  itemBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  itemIcon: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  itemContent: { flex: 1, minWidth: 0 },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  itemTime: { fontSize: 11.5, color: palette.textDim as string },
  itemTitle: { fontSize: 14.5, fontWeight: '600', letterSpacing: -0.15, color: palette.text },
  itemFrom: { fontSize: 12, color: palette.textMuted as string, marginTop: 1 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingBottom: 60 },
  emptyText: { ...typography.body, color: palette.textMuted as string },
})

export default ESSIInbox
