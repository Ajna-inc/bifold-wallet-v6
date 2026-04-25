import { AnonCredsCredentialMetadataKey } from '@credo-ts/anoncreds'
import { SdJwtVcRecord, W3cCredentialRecord } from '@credo-ts/core'
import { DidCommCredentialExchangeRecord as CredentialExchangeRecord, DidCommCredentialState as CredentialState } from '@credo-ts/didcomm'
import { useCredentialByState } from '@credo-ts/react-hooks'
import { useNavigation, useIsFocused } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import React, { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import Icon from 'react-native-vector-icons/MaterialCommunityIcons'

import CredentialCard from '../components/misc/CredentialCard'
import CredentialCardsStack from '../components/misc/CredentialCardsStack'
import CredentialFavoritesCarousel from '../components/misc/CredentialFavoritesCarousel'
import { DispatchAction } from '../contexts/reducers/store'
import { useStore } from '../contexts/store'
import { useTheme } from '../contexts/theme'
import { useTour } from '../contexts/tour/tour-context'
import { useCredentialFavorites } from '../hooks/useCredentialFavorites'
import { RootStackParams, Screens } from '../types/navigators'
import { TOKENS, useServices } from '../container-api'
import { EmptyListProps } from '../components/misc/EmptyList'
import { CredentialListFooterProps } from '../types/credential-list-footer'
import { useOpenIDCredentials } from '../modules/openid/context/OpenIDCredentialRecordProvider'
import { CredentialErrors, GenericCredentialExchangeRecord } from '../types/credentials'
import { BaseTourID } from '../types/tour'
import { OpenIDCredentialType } from '../modules/openid/types'

const ListCredentials: React.FC = () => {
  const { t } = useTranslation()
  const [store, dispatch] = useStore()
  const [
    CredentialListOptions,
    credentialEmptyList,
    credentialListFooter,
    { enableTours: enableToursConfig, credentialHideList },
  ] = useServices([
    TOKENS.COMPONENT_CRED_LIST_OPTIONS,
    TOKENS.COMPONENT_CRED_EMPTY_LIST,
    TOKENS.COMPONENT_CRED_LIST_FOOTER,
    TOKENS.CONFIG,
  ])
  const navigation = useNavigation<StackNavigationProp<RootStackParams>>()
  const { ColorPalette } = useTheme()
  const { start, stop } = useTour()
  const screenIsFocused = useIsFocused()
  const {
    openIdState: { w3cCredentialRecords, sdJwtVcRecords },
  } = useOpenIDCredentials()
  const { favorites, toggleFavorite, isFavorite, viewType, setViewType } = useCredentialFavorites()

  let credentials: GenericCredentialExchangeRecord[] = [
    ...useCredentialByState(CredentialState.CredentialReceived),
    ...useCredentialByState(CredentialState.Done),
    ...w3cCredentialRecords,
    ...sdJwtVcRecords,
  ]

  const CredentialEmptyList = credentialEmptyList as React.FC<EmptyListProps>
  const CredentialListFooter = credentialListFooter as React.FC<CredentialListFooterProps>

  if (!store.preferences.developerModeEnabled) {
    credentials = credentials.filter((r) => {
      const credDefId = r.metadata.get(AnonCredsCredentialMetadataKey)?.credentialDefinitionId
      return !credentialHideList?.includes(credDefId)
    })
  }

  useEffect(() => {
    const shouldShowTour = enableToursConfig && store.tours.enableTours && !store.tours.seenCredentialsTour

    if (shouldShowTour && screenIsFocused) {
      start(BaseTourID.CredentialsTour)
      dispatch({
        type: DispatchAction.UPDATE_SEEN_CREDENTIALS_TOUR,
        payload: [true],
      })
    }
  }, [enableToursConfig, store.tours.enableTours, store.tours.seenCredentialsTour, screenIsFocused, start, dispatch])

  useEffect(() => {
    return stop
  }, [stop])

  const sortedCredentials = credentials.sort(
    (a, b) => new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf()
  )

  const favoriteCredentials = sortedCredentials.filter((c) => isFavorite(c.id))
  const nonFavoriteCredentials = sortedCredentials.filter((c) => !isFavorite(c.id))

  const navigateToCredential = (cred: GenericCredentialExchangeRecord) => {
    if (cred instanceof W3cCredentialRecord) {
      navigation.navigate(Screens.OpenIDCredentialDetails, {
        credentialId: cred.id,
        type: OpenIDCredentialType.W3cCredential,
      })
    } else if (cred instanceof SdJwtVcRecord) {
      navigation.navigate(Screens.OpenIDCredentialDetails, {
        credentialId: cred.id,
        type: OpenIDCredentialType.SdJwtVc,
      })
    } else {
      navigation.navigate(Screens.CredentialDetails, { credentialId: cred.id })
    }
  }

  const renderViewToggle = () => (
    <View style={[styles.toggleRow, { borderBottomColor: ColorPalette.brand.primary + '33' }]}>
      <TouchableOpacity
        style={[
          styles.toggleButton,
          viewType === 'list'
            ? { backgroundColor: ColorPalette.brand.primary }
            : { borderColor: 'rgba(255,255,255,0.3)', borderWidth: 1 },
        ]}
        onPress={() => setViewType('list')}
      >
        <Icon
          name="format-list-bulleted"
          size={20}
          color={viewType === 'list' ? '#fff' : 'rgba(255,255,255,0.6)'}
        />
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.toggleButton,
          viewType === 'stack'
            ? { backgroundColor: ColorPalette.brand.primary }
            : { borderColor: 'rgba(255,255,255,0.3)', borderWidth: 1 },
        ]}
        onPress={() => setViewType('stack')}
      >
        <Icon
          name="layers"
          size={20}
          color={viewType === 'stack' ? '#fff' : 'rgba(255,255,255,0.6)'}
        />
      </TouchableOpacity>
    </View>
  )

  if (viewType === 'stack') {
    return (
      <View style={{ flex: 1, backgroundColor: ColorPalette.brand.primaryBackground }}>
        {renderViewToggle()}
        {favoriteCredentials.length > 0 && (
          <CredentialFavoritesCarousel
            credentials={favoriteCredentials}
            onPress={navigateToCredential}
            onUnfavorite={toggleFavorite}
          />
        )}
        {sortedCredentials.length === 0 ? (
          <CredentialEmptyList message={t('Credentials.EmptyList')} />
        ) : (
          <CredentialCardsStack
            credentials={nonFavoriteCredentials}
            favorites={favorites}
            onPress={navigateToCredential}
            onToggleFavorite={toggleFavorite}
          />
        )}
        <CredentialListOptions />
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        style={{ backgroundColor: ColorPalette.brand.primaryBackground }}
        data={nonFavoriteCredentials}
        keyExtractor={(credential) => credential.id}
        ListHeaderComponent={
          <>
            {renderViewToggle()}
            {favoriteCredentials.length > 0 && (
              <CredentialFavoritesCarousel
                credentials={favoriteCredentials}
                onPress={navigateToCredential}
                onUnfavorite={toggleFavorite}
              />
            )}
          </>
        }
        renderItem={({ item: credential, index }) => (
          <View
            style={{
              marginHorizontal: 15,
              marginTop: 15,
              marginBottom: index === nonFavoriteCredentials.length - 1 ? 45 : 0,
            }}
          >
            <View>
              <CredentialCard
                credential={credential as CredentialExchangeRecord}
                credentialErrors={
                  (credential as CredentialExchangeRecord).revocationNotification?.revocationDate
                    ? [CredentialErrors.Revoked]
                    : undefined
                }
                onPress={() => navigateToCredential(credential)}
              />
              <TouchableOpacity
                style={styles.listStarButton}
                onPress={() => toggleFavorite(credential.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon
                  name={isFavorite(credential.id) ? 'star' : 'star-outline'}
                  size={20}
                  color={isFavorite(credential.id) ? ColorPalette.brand.primary : 'rgba(255,255,255,0.8)'}
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={() => <CredentialEmptyList message={t('Credentials.EmptyList')} />}
        ListFooterComponent={() => <CredentialListFooter credentialsCount={credentials.length} />}
      />
      <CredentialListOptions />
    </View>
  )
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleButton: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listStarButton: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 14,
    padding: 5,
    zIndex: 10,
  },
})

export default ListCredentials
