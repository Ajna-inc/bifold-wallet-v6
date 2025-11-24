import React from 'react'
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import FeatherIcon from 'react-native-vector-icons/Feather'
import { useCredentials } from '@credo-ts/react-hooks'

import { ESSIScreen, ESSIInfoCard } from '../../components/essi'
import { palette, radius, spacing, typography } from '../../theme/essi'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'

interface CredentialCardProps {
  id: string
  name: string
  issuer: string
  issuedAt: string
  onPress: () => void
  testID?: string
}

const CredentialCard: React.FC<CredentialCardProps> = ({ name, issuer, issuedAt, onPress, testID }) => {
  return (
    <Pressable style={styles.credentialCard} onPress={onPress} testID={testID}>
      <View style={styles.credentialHeader}>
        <View style={styles.credentialIcon}>
          <FeatherIcon name="credit-card" size={24} color={palette.text} />
        </View>
        <FeatherIcon name="chevron-right" size={20} color={palette.muted} />
      </View>
      <Text style={styles.credentialName}>{name}</Text>
      <View style={styles.credentialMeta}>
        <Text style={styles.credentialIssuer}>{issuer}</Text>
        <Text style={styles.credentialDate}>{issuedAt}</Text>
      </View>
    </Pressable>
  )
}

const ESSICredentials: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { records: credentials } = useCredentials()

  const handleCredentialPress = (credentialId: string) => {
    navigation.navigate(Screens.CredentialDetails as any, { credentialId })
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

  const renderCredentialItem = ({ item }: { item: any }) => {
    const credentialName =
      item.credentialAttributes?.find((attr: any) => attr.name === 'name' || attr.name === 'type')?.value ||
      t('Credentials.UnknownCredential')

    const issuer = item.connectionLabel || t('Credentials.UnknownIssuer')
    const issuedAt = new Date(item.createdAtMs).toLocaleDateString()

    return (
      <CredentialCard
        id={item.id}
        name={credentialName}
        issuer={issuer}
        issuedAt={issuedAt}
        onPress={() => handleCredentialPress(item.id)}
        testID={testIdWithKey(`Credential-${item.id}`)}
      />
    )
  }

  return (
    <ESSIScreen
      headerTitle={t('Screens.Credentials')}
      headerRight={
        credentials && credentials.length > 0 ? (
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
      {credentials && credentials.length > 0 ? (
        <FlatList
          data={credentials}
          renderItem={renderCredentialItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          numColumns={2}
          columnWrapperStyle={styles.row}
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
    paddingVertical: spacing.md,
  },
  row: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  credentialCard: {
    flex: 1,
    backgroundColor: palette.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: palette.outline,
    minHeight: 160,
  },
  credentialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  credentialIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  credentialName: {
    ...typography.bodyBold,
    color: palette.text,
    marginBottom: spacing.xs,
    flex: 1,
  },
  credentialMeta: {
    marginTop: 'auto',
  },
  credentialIssuer: {
    ...typography.caption,
    color: palette.muted,
    marginBottom: spacing.xxs,
  },
  credentialDate: {
    ...typography.caption,
    color: palette.muted,
  },
})

export default ESSICredentials
