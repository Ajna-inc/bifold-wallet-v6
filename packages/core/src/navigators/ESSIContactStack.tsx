import { createStackNavigator } from '@react-navigation/stack'
import React from 'react'
import { useTranslation } from 'react-i18next'

import { ContactStackParams, Screens } from '../types/navigators'
import ESSIConnections from '../screens/essi/ESSIConnections'
import ESSICreateInvite from '../screens/essi/ESSICreateInvite'
import Chat from '../screens/Chat'
import ContactDetails from '../screens/ContactDetails'
import { palette } from '../theme/essi'

const ESSIContactStack: React.FC = () => {
  const Stack = createStackNavigator<ContactStackParams>()
  const { t } = useTranslation()

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: palette.background },
      }}
    >
      <Stack.Screen
        name={Screens.Contacts}
        component={ESSIConnections}
        options={{
          title: t('Screens.Contacts'),
        }}
      />
      <Stack.Screen
        name={Screens.ESSICreateInvite}
        component={ESSICreateInvite}
        options={{
          title: t('CreateInvite.Title'),
        }}
      />
      <Stack.Screen
        name={Screens.Chat}
        component={Chat}
        options={{
          title: t('Screens.Chat'),
          headerShown: true,
        }}
      />
      <Stack.Screen
        name={Screens.ContactDetails}
        component={ContactDetails}
        options={{
          title: t('Screens.ContactDetails'),
          headerShown: true,
        }}
      />
    </Stack.Navigator>
  )
}

export default ESSIContactStack
