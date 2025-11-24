import { createStackNavigator } from '@react-navigation/stack'
import React from 'react'
import { useTranslation } from 'react-i18next'

import { ContactStackParams, Screens } from '../types/navigators'
import ESSIConnections from '../screens/essi/ESSIConnections'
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
    </Stack.Navigator>
  )
}

export default ESSIContactStack
