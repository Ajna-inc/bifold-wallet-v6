import React from 'react'
import { View, Text, StyleSheet, Pressable } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import FeatherIcon from 'react-native-vector-icons/Feather'

import { ESSIScreen } from '../../components/essi'
import { palette, radius, spacing, typography } from '../../theme/essi'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'

const ESSIHome: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()

  const handleScanPress = () => {
    navigation.navigate(Stacks.ConnectStack as any, { screen: Screens.Scan })
  }

  const handleGetCredentialsPress = () => {
    // Navigate to government ID types list
    navigation.navigate(Screens.ESSIGovernmentIDTypes as any)
  }

  return (
    <ESSIScreen scrollable={true} testID={testIdWithKey('Home')}>
      {/* Camera Button - Top Right */}
      <Pressable
        style={styles.cameraButton}
        onPress={handleScanPress}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        testID={testIdWithKey('ScanButton')}
      >
        <FeatherIcon name="camera" size={24} color={palette.text} />
      </Pressable>

      <Text style={styles.sectionTitle}>{t('Screens.Contacts')}</Text>

      <View style={styles.card}>
        <FeatherIcon name="users" size={36} color={palette.text} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{t('Contacts.EmptyList')}</Text>
          <Text style={styles.cardSubtitle}>{t('Contacts.PeopleAndOrganizations')}</Text>
        </View>
      </View>

      {/* Scan Button */}
      <Pressable style={styles.scanButton} onPress={handleScanPress} testID={testIdWithKey('CircularScanButton')}>
        <FeatherIcon name="camera" size={36} color={palette.text} />
      </Pressable>

      <Text style={styles.scanLabel}>{t('Scan.ScanQRCode')}</Text>
      <Text style={styles.scanDescription}>{t('Scan.ScanDescription')}</Text>

      {/* Get Credentials Card */}
      <Pressable
        style={styles.credentialTab}
        onPress={handleGetCredentialsPress}
        testID={testIdWithKey('GetCredentialsCard')}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.credentialTitle}>{t('Credentials.GetVerifiableCredentials')}</Text>
          <Text style={styles.credentialSubtitle}>{t('Credentials.LinkGovernmentIDs')}</Text>
        </View>
        <FeatherIcon name="chevron-right" size={20} color={palette.text} />
      </Pressable>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  cameraButton: {
    position: 'absolute',
    top: -spacing.gutter - spacing.md,
    right: 0,
    zIndex: 10,
    padding: spacing.xs,
  },
  sectionTitle: {
    ...typography.bodyBold,
    color: palette.text,
    marginBottom: spacing.sm,
  },
  card: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: palette.surfaceSecondary,
    borderWidth: 1,
    borderColor: palette.outline,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  cardTitle: {
    ...typography.bodyBold,
    color: palette.text,
    marginBottom: spacing.xs,
  },
  cardSubtitle: {
    ...typography.body,
    color: palette.muted,
  },
  scanButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: spacing.xl,
  },
  scanLabel: {
    ...typography.bodyBold,
    color: palette.text,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  scanDescription: {
    ...typography.body,
    color: palette.muted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  credentialTab: {
    marginTop: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceSecondary,
    padding: spacing.lg,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  credentialTitle: {
    ...typography.bodyBold,
    color: palette.text,
  },
  credentialSubtitle: {
    ...typography.body,
    color: palette.muted,
    marginTop: spacing.xs,
  },
})

export default ESSIHome
