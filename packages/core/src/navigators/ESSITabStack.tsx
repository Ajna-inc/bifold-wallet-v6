import { useAgent } from '@credo-ts/react-hooks'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp, createStackNavigator } from '@react-navigation/stack'
import React, { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Text, StyleSheet, DeviceEventEmitter, View, Pressable, Platform } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'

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

  const CustomTabBar = useCallback(({ state, descriptors, navigation: tabNav }: any) => {
    const insets = useSafeAreaInsets()
    return (
      <View style={[styles.tabBarOuter, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {/* Gradient fade using stacked opacity layers */}
        <View style={[StyleSheet.absoluteFill, styles.gradientTop]} pointerEvents="none" />
        <View style={[StyleSheet.absoluteFill, styles.gradientBottom]} pointerEvents="none" />
        <View style={styles.tabBarInner}>
          {state.routes.map((route: any, index: number) => {
            const tab = tabs[index]
            if (!tab) return null
            const isActive = state.index === index
            const color = isActive ? palette.text : (palette.textMuted as string)
            const badgeCount = tab.name === TabStacks.HomeStack ? notifications.length : 0
            return (
              <Pressable
                key={route.key}
                onPress={() => tabNav.navigate(route.name)}
                style={styles.tabItem}
                accessibilityLabel={tab.label}
                testID={testIdWithKey(tab.label)}
              >
                <View>
                  <ESSIIcon name={tab.icon} size={22} color={color} strokeWidth={isActive ? 2 : 1.6} />
                  {badgeCount > 0 && (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabBarLabel, { color, fontWeight: isActive ? '600' : '500' }]}>
                  {tab.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    )
  }, [tabs, notifications.length])

  return (
    <View style={styles.container}>
      <Tab.Navigator
        initialRouteName={TabStacks.HomeStack}
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          unmountOnBlur: true,
          header: () => null,
        }}
      >
        {tabs.map((tab) => (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
          />
        ))}
      </Tab.Navigator>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  tabBarOuter: {
    // Natural layout — bottom-tabs navigator allocates space for this so
    // screens never render behind the tab bar. (Was position:absolute,
    // which caused chat input + page footers to be hidden underneath.)
    borderTopWidth: 0.5,
    borderTopColor: palette.border as string,
    backgroundColor: 'rgba(245,243,238,1)',
    paddingTop: 10,
  },
  gradientTop: {
    // Subtle top fade kept for visual continuity within the tab bar.
    bottom: '40%',
    backgroundColor: 'rgba(245,243,238,0.5)',
    opacity: 0.6,
  },
  gradientBottom: {
    backgroundColor: 'rgba(245,243,238,0.95)',
  },
  tabBarInner: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: palette.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  oldTabBarBadge: {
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
