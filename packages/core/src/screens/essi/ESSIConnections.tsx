import React, { useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useConnections } from '@credo-ts/react-hooks'
import { DidCommConnectionType as ConnectionType, DidCommDidExchangeState as DidExchangeState } from '@credo-ts/didcomm'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSIIcon,
  ESSIAvatar,
  ESSIChip,
  ESSITopIconButton,
} from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { ContactStackParams, Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { formatTime } from '../../utils/helpers'

type TabKey = 'people' | 'requests' | 'invites'

const ESSIConnections: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<ContactStackParams>>()
  const { records: allConnections } = useConnections()
  const [activeTab, setActiveTab] = useState<TabKey>('people')

  // Filter out mediator connections
  const connections = useMemo(
    () => (allConnections || []).filter((conn) => !conn.connectionTypes?.includes(ConnectionType.Mediator)),
    [allConnections]
  )

  // Categorize connections
  const completedConnections = useMemo(
    () => connections.filter((c) => c.state === DidExchangeState.Completed),
    [connections]
  )
  const pendingConnections = useMemo(
    () =>
      connections.filter(
        (c) =>
          c.state === DidExchangeState.RequestSent ||
          c.state === DidExchangeState.RequestReceived ||
          c.state === DidExchangeState.ResponseSent ||
          c.state === DidExchangeState.ResponseReceived
      ),
    [connections]
  )
  const invitedConnections = useMemo(
    () =>
      connections.filter(
        (c) => c.state === DidExchangeState.InvitationSent || c.state === DidExchangeState.InvitationReceived
      ),
    [connections]
  )

  const activeList =
    activeTab === 'requests' ? pendingConnections : activeTab === 'invites' ? invitedConnections : completedConnections

  const formatDate = (createdAt: Date | string | undefined): string => {
    if (!createdAt) return ''
    try {
      const date = createdAt instanceof Date ? createdAt : new Date(createdAt)
      return formatTime(date, { shortMonth: true })
    } catch {
      return ''
    }
  }

  const handleConnectionPress = (connectionId: string) => {
    navigation.navigate(Screens.Chat, { connectionId })
  }

  const renderItem = ({ item }: { item: any }) => {
    const name = item.theirLabel || t('Contacts.UnknownContact')
    const isCompleted = item.state === DidExchangeState.Completed

    return (
      <Pressable
        style={({ pressed }) => [styles.contactRow, pressed && styles.pressed]}
        onPress={() => handleConnectionPress(item.id)}
        testID={testIdWithKey(`Connection-${item.id}`)}
      >
        <ESSIAvatar name={name} bg={palette.accent} size={44} />
        <View style={styles.contactInfo}>
          <View style={styles.contactNameRow}>
            <Text style={styles.contactName} numberOfLines={1}>
              {name}
            </Text>
            {isCompleted ? (
              <ESSIChip
                label="Verified"
                bg={palette.accentSoft}
                color={palette.accentInk}
                icon={<ESSIIcon name="check" size={10} color={palette.accentInk} />}
              />
            ) : null}
          </View>
          <Text style={styles.contactSub} numberOfLines={1}>
            {isCompleted ? t('Contacts.StateConnected') : t('Contacts.StatePending')}
          </Text>
        </View>
        <View style={styles.contactRight}>
          <Text style={styles.contactTime}>{formatDate(item.createdAt)}</Text>
        </View>
      </Pressable>
    )
  }

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'people', label: 'People' },
    { key: 'requests', label: `Requests · ${pendingConnections.length}` },
    { key: 'invites', label: 'Invites' },
  ]

  return (
    <ESSIScreen testID={testIdWithKey('Connections')} scrollable={false}>
      <ESSIPageTitle
        title={t('Screens.Contacts')}
        subtitle={`${connections.length} contacts`}
        right={
          <View style={styles.headerActions}>
            <ESSITopIconButton icon="search" onPress={() => {}} />
            <ESSITopIconButton
              icon="plus"
              onPress={() => navigation.navigate(Screens.ESSICreateInvite)}
            />
          </View>
        }
      />

      {/* Segmented Tabs */}
      <View style={styles.segmented}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <Pressable
              key={tab.key}
              style={[styles.segmentedTab, isActive && styles.segmentedTabActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.segmentedText, isActive && styles.segmentedTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {/* Contact list */}
      {activeList.length > 0 ? (
        <ESSISurface padding={0} style={styles.listSurface}>
          <FlatList
            data={activeList}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
          />
        </ESSISurface>
      ) : (
        <View style={styles.emptyContainer}>
          <ESSIIcon name="users" size={40} color={palette.textDim as string} />
          <Text style={styles.emptyText}>{t('Contacts.EmptyList')}</Text>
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
  // ── Segmented ──
  segmented: {
    flexDirection: 'row',
    backgroundColor: palette.surface3,
    borderRadius: 10,
    padding: 3,
    marginBottom: 18,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentedTabActive: {
    backgroundColor: palette.surface,
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.textMuted as string,
  },
  segmentedTextActive: {
    fontWeight: '600',
    color: palette.text,
  },
  // ── Contact list ──
  listSurface: {
    flex: 1,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    paddingHorizontal: 14,
  },
  pressed: {
    opacity: 0.7,
  },
  contactInfo: {
    flex: 1,
    minWidth: 0,
  },
  contactNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contactName: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: palette.text,
    flex: 1,
  },
  contactSub: {
    fontSize: 13,
    color: palette.textMuted as string,
    marginTop: 2,
  },
  contactRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  contactTime: {
    fontSize: 11.5,
    color: palette.textDim as string,
  },
  separator: {
    height: 0.5,
    backgroundColor: palette.border as string,
  },
  // ── Empty ──
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 60,
  },
  emptyText: {
    ...typography.body,
    color: palette.textMuted as string,
    textAlign: 'center',
  },
})

export default ESSIConnections
