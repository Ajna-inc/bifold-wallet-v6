import { createStackNavigator } from '@react-navigation/stack'
import React from 'react'
import { useTranslation } from 'react-i18next'

import { HomeStackParams, Screens } from '../types/navigators'
import ESSIHome from '../screens/essi/ESSIHome'
import ESSICredentialOffer from '../screens/essi/ESSICredentialOffer'
import ESSIGovernmentIDTypes from '../screens/essi/ESSIGovernmentIDTypes'
import ESSIAadharImport from '../screens/essi/ESSIAadharImport'
import ESSIAadharList from '../screens/essi/ESSIAadharList'
import ESSIDigilockerImport from '../screens/essi/ESSIDigilockerImport'
import ESSICalendar from '../screens/essi/ESSICalendar'
import ESSICalendarInbox from '../screens/essi/ESSICalendarInbox'
import ESSICalendarDetail from '../screens/essi/ESSICalendarDetail'
import ESSICalendarCompose from '../screens/essi/ESSICalendarCompose'
import ESSIVault from '../screens/essi/ESSIVault'
import ESSISign from '../screens/essi/ESSISign'
import ESSIPoeRequest from '../screens/essi/ESSIPoeRequest'
import ESSIPdfSigningHome from '../screens/essi/ESSIPdfSigningHome'
import ESSIPdfSigningUpload from '../screens/essi/ESSIPdfSigningUpload'
import ESSIPdfFieldPlacement from '../screens/essi/ESSIPdfFieldPlacement'
import ESSIPdfSign from '../screens/essi/ESSIPdfSign'
import ESSIPdfVerify from '../screens/essi/ESSIPdfVerify'
import ESSIKeyManager from '../screens/essi/ESSIKeyManager'
import ESSIKeyCreate from '../screens/essi/ESSIKeyCreate'
import ESSIKeyImport from '../screens/essi/ESSIKeyImport'
import { palette } from '../theme/essi'

const CredentialOfferScreen = ({ navigation, route }: any) => (
  <ESSICredentialOffer navigation={navigation} credentialId={route.params?.credentialId} />
)

const ESSIHomeStack: React.FC = () => {
  const Stack = createStackNavigator<HomeStackParams>()
  const { t } = useTranslation()

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: palette.background },
      }}
    >
      <Stack.Screen
        name={Screens.Home}
        component={ESSIHome}
        options={{
          title: t('Screens.Home'),
        }}
      />
      <Stack.Screen
        name={Screens.ESSIGovernmentIDTypes}
        component={ESSIGovernmentIDTypes}
        options={{
          title: 'Add ID',
        }}
      />
      <Stack.Screen
        name={Screens.ESSIAadharImport}
        component={ESSIAadharImport}
        options={{
          title: 'Import Aadhar',
        }}
      />
      <Stack.Screen
        name={Screens.ESSIAadharList}
        component={ESSIAadharList}
        options={{
          title: 'My Documents',
        }}
      />
      <Stack.Screen
        name={Screens.ESSIDigilockerImport}
        component={ESSIDigilockerImport}
        options={{
          title: 'Import via DigiLocker',
        }}
      />
      <Stack.Screen
        name={Screens.ESSICalendar}
        component={ESSICalendar}
        options={{ title: 'Calendar' }}
      />
      <Stack.Screen
        name={Screens.CalendarInbox as any}
        component={ESSICalendarInbox}
        options={{ title: 'Calendar Inbox' }}
      />
      <Stack.Screen
        name={Screens.CalendarDetail as any}
        component={ESSICalendarDetail}
        options={{ title: 'Event Detail' }}
      />
      <Stack.Screen
        name={Screens.CalendarCompose as any}
        component={ESSICalendarCompose}
        options={{ title: 'New Event' }}
      />
      <Stack.Screen
        name={Screens.ESSIVault}
        component={ESSIVault}
        options={{ title: 'Vault' }}
      />
      <Stack.Screen
        name={Screens.ESSISign}
        component={ESSISign}
        options={{ title: 'Signing' }}
      />
      <Stack.Screen
        name={Screens.ESSIPoeRequest}
        component={ESSIPoeRequest}
        options={{ title: 'PoE Request' }}
      />
      <Stack.Screen
        name={Screens.CredentialOffer as any}
        component={CredentialOfferScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name={Screens.ESSIPdfSigningHome as any}
        component={ESSIPdfSigningHome}
        options={{ title: 'PDF Signing' }}
      />
      <Stack.Screen
        name={Screens.ESSIPdfSigningUpload as any}
        component={ESSIPdfSigningUpload}
        options={{ title: 'Send for signing' }}
      />
      <Stack.Screen
        name={Screens.ESSIPdfFieldPlacement as any}
        component={ESSIPdfFieldPlacement}
        options={{ title: 'Place fields' }}
      />
      <Stack.Screen
        name={Screens.ESSIPdfSign as any}
        component={ESSIPdfSign}
        options={{ title: 'Sign PDF' }}
      />
      <Stack.Screen
        name={Screens.ESSIPdfVerify as any}
        component={ESSIPdfVerify}
        options={{ title: 'Verify' }}
      />
      <Stack.Screen
        name={Screens.ESSIKeyManager as any}
        component={ESSIKeyManager}
        options={{ title: 'Signing Keys' }}
      />
      <Stack.Screen
        name={Screens.ESSIKeyCreate as any}
        component={ESSIKeyCreate}
        options={{ title: 'New Key' }}
      />
      <Stack.Screen
        name={Screens.ESSIKeyImport as any}
        component={ESSIKeyImport}
        options={{ title: 'Import Key' }}
      />
    </Stack.Navigator>
  )
}

export default ESSIHomeStack
