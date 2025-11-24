import React from 'react'
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import FeatherIcon from 'react-native-vector-icons/Feather'
import { useConnections } from '@credo-ts/react-hooks'

import { ESSIScreen, ESSIInfoCard } from '../../components/essi'
import { palette, radius, spacing, typography } from '../../theme/essi'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'

interface ConnectionItemProps {
  id: string
  name: string
  createdAt: string
  onPress: () => void
  testID?: string
}

const ConnectionItem: React.FC<ConnectionItemProps> = ({ name, createdAt, onPress, testID }) => {
  return (
    <Pressable style={styles.connectionItem} onPress={onPress} testID={testID}>
      <View style={styles.connectionAvatar}>
        <FeatherIcon name="user" size={24} color={palette.text} />
      </View>
      <View style={styles.connectionInfo}>
        <Text style={styles.connectionName}>{name}</Text>
        <Text style={styles.connectionDate}>{createdAt}</Text>
      </View>
      <FeatherIcon name="chevron-right" size={20} color={palette.muted} />
    </Pressable>
  )
}

const ESSIConnections: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { records: connections } = useConnections()

  const handleScanPress = () => {
    navigation.navigate(Stacks.ConnectStack as any, { screen: Screens.Scan })
  }

  const handleConnectionPress = (connectionId: string) => {
    navigation.navigate(Screens.ContactDetails as any, { connectionId })
  }

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <ESSIInfoCard
        icon={<FeatherIcon name="users" size={48} color={palette.text} />}
        title={t('Contacts.EmptyList')}
        subtitle={t('Contacts.PeopleAndOrganizations')}
        testID={testIdWithKey('ConnectionsEmptyState')}
      />
      <Text style={styles.emptyHint}>{t('Contacts.ScanQRCode')}</Text>
    </View>
  )

  const renderConnectionItem = ({ item }: { item: any }) => (
    <ConnectionItem
      id={item.id}
      name={item.theirLabel || t('Contacts.UnknownContact')}
      createdAt={new Date(item.createdAtMs).toLocaleDateString()}
      onPress={() => handleConnectionPress(item.id)}
      testID={testIdWithKey(`Connection-${item.id}`)}
    />
  )

  return (
    <ESSIScreen
      headerTitle={t('Screens.Contacts')}
      headerRight={
        <Pressable
          onPress={handleScanPress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          testID={testIdWithKey('ScanButton')}
        >
          <FeatherIcon name="camera" size={22} color={palette.text} />
        </Pressable>
      }
      testID={testIdWithKey('Connections')}
      scrollable={false}
    >
      {connections && connections.length > 0 ? (
        <FlatList
          data={connections}
          renderItem={renderConnectionItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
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
  emptyHint: {
    ...typography.body,
    color: palette.muted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  listContainer: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
  },
  connectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  connectionAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectionInfo: {
    flex: 1,
  },
  connectionName: {
    ...typography.bodyBold,
    color: palette.text,
    marginBottom: spacing.xxs,
  },
  connectionDate: {
    ...typography.caption,
    color: palette.muted,
  },
  separator: {
    height: spacing.sm,
  },
})

export default ESSIConnections
