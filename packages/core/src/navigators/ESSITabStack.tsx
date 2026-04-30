import { useAgent } from '@credo-ts/react-hooks'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp, createStackNavigator } from '@react-navigation/stack'
import React, { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Text, StyleSheet, DeviceEventEmitter, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { EventTypes } from '../constants'
import { TOKENS, useServices } from '../container-api'
import { DispatchAction } from '../contexts/reducers/store'
import { useStore } from '../contexts/store'
import { BifoldError } from '../types/error'
import { Screens, TabStackParams, TabStacks } from '../types/navigators'
import type { BifoldAgent } from '../utils/agent'
import { connectFromScanOrDeepLink } from '../utils/helpers'
import { testIdWithKey } from '../utils/testable'
import { palette } from '../theme/essi'
import { ESSIIcon } from '../components/essi/ESSIIcon'
import type { IconName } from '../components/essi/icon-paths'

import ESSICredentialStack from './ESSICredentialStack'
import ESSIHomeStack from './ESSIHomeStack'
import ESSIContactStack from './ESSIContactStack'
import ESSISettingStack from './ESSISettingStack'
import ESSIInbox from '../screens/essi/ESSIInbox'
import ESSICredentialOffer from '../screens/essi/ESSICredentialOffer'

const Tab = createBottomTabNavigator<TabStackParams>()

const InboxCredentialOfferScreen = ({ navigation, route }: any) => (
  <ESSICredentialOffer navigation={navigation} credentialId={route.params?.credentialId} />
)

const InboxStack: React.FC = () => {
  const Stack = createStackNavigator<any>()
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: palette.background } }}>
      <Stack.Screen name="ESSIInbox" component={ESSIInbox} />
      <Stack.Screen name={Screens.CredentialOffer} component={InboxCredentialOfferScreen} />
    </Stack.Navigator>
  )
}

interface TabConfig {
  name: TabStacks
  component: React.FC<any>
  icon: IconName
  label: string
}

const ESSITabStack: React.FC = () => {
  const { t } = useTranslation()
  const [store, dispatch] = useStore()
  const { agent } = useAgent()
  const navigation = useNavigation<StackNavigationProp<TabStackParams>>()
  const [{ useNotifications }, { enableImplicitInvitations, enableReuseConnections }, logger] = useServices([
    TOKENS.NOTIFICATIONS,
    TOKENS.CONFIG,
    TOKENS.UTIL_LOGGER,
  ])
  const notifications = useNotifications({})

  const handleDeepLink = useCallback(
    async (deepLink: string) => {
      logger.info(`Handling deeplink: ${deepLink}`)

      if (deepLink.search(/oob=|c_i=|d_m=|url=/) < 0) {
        dispatch({
          type: DispatchAction.ACTIVE_DEEP_LINK,
          payload: [undefined],
        })
        return
      }

      try {
        await connectFromScanOrDeepLink(
          deepLink,
          agent as unknown as BifoldAgent,
          logger,
          navigation,
          true,
          enableImplicitInvitations,
          enableReuseConnections,
          store.preferences.walletName || 'ESSI Wallet'
        )
      } catch (err: unknown) {
        const error = new BifoldError(
          t('Error.Title1039'),
          t('Error.Message1039'),
          (err as Error)?.message ?? err,
          1039
        )
        DeviceEventEmitter.emit(EventTypes.ERROR_ADDED, error)
      } finally {
        dispatch({
          type: DispatchAction.ACTIVE_DEEP_LINK,
          payload: [undefined],
        })
      }
    },
    [agent, enableImplicitInvitations, enableReuseConnections, logger, navigation, t, dispatch]
  )

  useEffect(() => {
    if (store.deepLink && agent && store.authentication.didAuthenticate) {
      handleDeepLink(store.deepLink)
    }
  }, [store.deepLink, agent, store.authentication.didAuthenticate, handleDeepLink])

  const tabs: TabConfig[] = [
    { name: TabStacks.HomeStack, component: ESSIHomeStack, icon: 'home', label: 'Home' },
    { name: TabStacks.CredentialStack, component: ESSICredentialStack, icon: 'wallet', label: 'Wallet' },
    { name: TabStacks.ConnectStack, component: InboxStack, icon: 'inbox', label: 'Inbox' },
    { name: TabStacks.ContactStack, component: ESSIContactStack, icon: 'users', label: 'Chats' },
    { name: TabStacks.SettingStack, component: ESSISettingStack, icon: 'gear', label: 'Settings' },
  ]

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'top']}>
      <Tab.Navigator
        initialRouteName={TabStacks.HomeStack}
        screenOptions={{
          unmountOnBlur: true,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: palette.text,
          tabBarInactiveTintColor: palette.textMuted as string,
          header: () => null,
          tabBarShowLabel: true,
          tabBarLabelStyle: styles.tabBarLabel,
        }}
      >
        {tabs.map((tab) => (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
            options={{
              tabBarIcon: ({ color, focused }) => (
                <ESSIIcon name={tab.icon} size={22} color={color} strokeWidth={focused ? 2 : 1.6} />
              ),
              tabBarLabel: ({ color }) => (
                <Text style={[styles.tabBarLabel, { color }]}>{tab.label}</Text>
              ),
              tabBarAccessibilityLabel: tab.label,
              tabBarTestID: testIdWithKey(tab.label),
              ...(tab.name === TabStacks.HomeStack && {
                tabBarBadge: notifications.length || undefined,
                tabBarBadgeStyle: styles.tabBarBadge,
              }),
            }}
          />
        ))}
      </Tab.Navigator>
      <SafeAreaView style={styles.bottomSafeArea} edges={['bottom']} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  tabBar: {
    backgroundColor: palette.surface,
    borderTopWidth: 0.5,
    borderTopColor: palette.border as string,
    height: 72,
    paddingBottom: 10,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  tabBarBadge: {
    backgroundColor: palette.danger,
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    minWidth: 16,
    height: 16,
  },
  bottomSafeArea: {
    backgroundColor: palette.surface,
  },
})

export default ESSITabStack
