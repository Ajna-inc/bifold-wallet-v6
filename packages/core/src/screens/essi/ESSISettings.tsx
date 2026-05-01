import React from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView, Switch } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIAvatar,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { fontFamilies } from '../../theme/essi/essi-typography'
import { Screens, Stacks } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import { useStore } from '../../contexts/store'
import { DispatchAction } from '../../contexts/reducers/store'
import { POE_ENABLED } from '../../utils/featureFlags'

// ── Row component ──
interface RowProps {
  icon: IconName
  title: string
  subtitle?: string
  right?: React.ReactNode
  last?: boolean
  onPress?: () => void
  testID?: string
}

const Row: React.FC<RowProps> = ({ icon, title, subtitle, right, last, onPress, testID }) => {
  const content = (
    <View style={[rowStyles.row, !last && rowStyles.border]}>
      <View style={rowStyles.iconBox}>
        <ESSIIcon name={icon} size={15} />
      </View>
      <View style={rowStyles.content}>
        <Text style={rowStyles.title}>{title}</Text>
        {subtitle ? <Text style={rowStyles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right || <ESSIIcon name="chev" size={14} color={palette.textDim as string} />}
    </View>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} testID={testID} style={({ pressed }) => pressed && rowStyles.pressed}>
        {content}
      </Pressable>
    )
  }
  return <View testID={testID}>{content}</View>
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    paddingHorizontal: 14,
  },
  border: {
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border as string,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '500',
    letterSpacing: -0.15,
    color: palette.text,
  },
  subtitle: {
    fontSize: 12,
    color: palette.textMuted as string,
    marginTop: 1,
  },
  pressed: {
    opacity: 0.7,
  },
})

// ── Toggle component ──
const Toggle: React.FC<{ on: boolean; onToggle: (v: boolean) => void }> = ({ on, onToggle }) => (
  <Switch
    value={on}
    onValueChange={onToggle}
    trackColor={{ false: palette.surface3, true: palette.accent }}
    thumbColor="#fff"
    style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
  />
)

// ── Main Screen ──
const ESSISettings: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [store, dispatch] = useStore()

  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true)

  const walletName = store.preferences.walletName || 'Wallet'

  return (
    <ESSIScreen testID={testIdWithKey('Settings')} scrollable={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
        {/* Page Title */}
        <ESSIPageTitle title={t('Screens.Settings')} />

        {/* Profile Card */}
        <ESSISurface
          padding={16}
          style={styles.profileCard}
          onPress={() => {}}
        >
          <View style={styles.profileRow}>
            <ESSIAvatar name={walletName} bg={palette.accent} size={52} />
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{walletName}</Text>
              <Text style={styles.profileDid} numberOfLines={1}>
                did:key:z6Mk…h4bn
              </Text>
            </View>
            <ESSIIcon name="chev" size={14} color={palette.textDim as string} />
          </View>
        </ESSISurface>

        {/* Security Section */}
        <ESSISectionLabel label={t('Settings.Security')} />
        <ESSISurface padding={0} style={styles.section}>
          <Row
            icon="lock"
            title={t('Settings.ChangePIN')}
            subtitle={t('Settings.ChangePINDescription')}
            onPress={() => navigation.navigate(Screens.ChangePIN as any)}
            testID={testIdWithKey('ChangePIN')}
          />
          <Row
            icon="eye"
            title={t('Settings.Biometrics')}
            subtitle={t('Settings.BiometricsDescription')}
            right={<Toggle on={store.preferences.useBiometry} onToggle={() => navigation.navigate(Screens.ToggleBiometry as any)} />}
            onPress={() => navigation.navigate(Screens.ToggleBiometry as any)}
            testID={testIdWithKey('Biometrics')}
          />
          <Row
            icon="shield"
            title={t('Settings.Backup')}
            subtitle={t('Settings.BackupDescription')}
            last
            onPress={() => navigation.navigate(Screens.ExportWallet as any)}
            testID={testIdWithKey('Backup')}
          />
        </ESSISurface>

        {/* Wallet Section */}
        <ESSISectionLabel label="Wallet" />
        <ESSISurface padding={0} style={styles.section}>
          <Row
            icon="users"
            title={t('Screens.Contacts')}
            subtitle={`${27} contacts`}
            onPress={() => navigation.navigate(Stacks.ContactStack as any)}
            testID={testIdWithKey('Connections')}
          />
          <Row
            icon="card"
            title="Payment methods"
            subtitle="3 linked"
            onPress={() => {}}
            testID={testIdWithKey('PaymentMethods')}
          />
          <Row
            icon="bell"
            title={t('Settings.Notifications')}
            right={<Toggle on={notificationsEnabled} onToggle={setNotificationsEnabled} />}
            testID={testIdWithKey('Notifications')}
          />
          <Row
            icon="flow"
            title="Mediator & network"
            subtitle="Connected"
            onPress={() => navigation.navigate(Screens.ConfigureMediator as any)}
            last
            testID={testIdWithKey('Mediator')}
          />
        </ESSISurface>

        {/* About Section */}
        <ESSISectionLabel label={t('Settings.About')} />
        <ESSISurface padding={0} style={styles.section}>
          <Row
            icon="info"
            title={t('Settings.AboutApp')}
            onPress={() => navigation.navigate(Screens.About as any)}
            testID={testIdWithKey('About')}
          />
          <Row
            icon="doc"
            title={t('Settings.Privacy')}
            onPress={() => navigation.navigate(Screens.PrivacyPolicy as any)}
            testID={testIdWithKey('Privacy')}
          />
          <Row
            icon="spark"
            title="ESSI Wallet"
            subtitle="v1.0"
            last
            right={null}
            testID={testIdWithKey('Version')}
          />
        </ESSISurface>

        {/* PoE Beta */}
        {POE_ENABLED ? (
          <>
            <ESSISectionLabel label={t('Settings.BetaFeatures')} />
            <ESSISurface padding={0} style={styles.section}>
              <Row
                icon="stamp"
                title={t('BetaFeatures.EnablePOE')}
                subtitle={t('BetaFeatures.EnablePOEDescription')}
                right={
                  <Toggle
                    on={store.preferences.usePOEFeatures ?? false}
                    onToggle={(v) =>
                      dispatch({ type: DispatchAction.USE_POE_FEATURES, payload: [v] })
                    }
                  />
                }
                testID={testIdWithKey('POEToggle')}
              />
              {store.preferences.usePOEFeatures ? (
                <>
                  <Row
                    icon="clock"
                    title={t('Screens.POETimeProof')}
                    subtitle={t('BetaFeatures.TimeProofDescription')}
                    onPress={() => navigation.navigate(Screens.POETimeProof as any)}
                    testID={testIdWithKey('POETimeProof')}
                  />
                  <Row
                    icon="pin"
                    title={t('Screens.POELocationProof')}
                    subtitle={t('BetaFeatures.LocationProofDescription')}
                    onPress={() => navigation.navigate(Screens.POELocationProof as any)}
                    last
                    testID={testIdWithKey('POELocationProof')}
                  />
                </>
              ) : null}
            </ESSISurface>
          </>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 40,
  },
  profileCard: {
    marginBottom: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: palette.text,
  },
  profileDid: {
    fontSize: 12,
    color: palette.textMuted as string,
    fontFamily: fontFamilies.mono,
    marginTop: 2,
  },
  section: {
    marginBottom: 18,
  },
  bottomSpacer: {
    height: 40,
  },
})

export default ESSISettings
