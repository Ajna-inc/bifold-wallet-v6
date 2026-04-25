import { DidCommCredentialExchangeRecord } from '@credo-ts/didcomm'
import React from 'react'
import { Dimensions, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Icon from 'react-native-vector-icons/MaterialCommunityIcons'

import { useTheme } from '../../contexts/theme'
import { CredentialErrors, GenericCredentialExchangeRecord } from '../../types/credentials'
import CredentialCard from './CredentialCard'

const { width } = Dimensions.get('window')
const CARD_MARGIN = 15
const CARD_WIDTH = width - CARD_MARGIN * 4

interface Props {
  credentials: GenericCredentialExchangeRecord[]
  onPress: (cred: GenericCredentialExchangeRecord) => void
  onUnfavorite: (id: string) => void
}

const CredentialFavoritesCarousel: React.FC<Props> = ({ credentials, onPress, onUnfavorite }) => {
  const { ColorPalette, TextTheme } = useTheme()

  if (credentials.length === 0) return null

  return (
    <View style={styles.container}>
      <Text style={[TextTheme.labelTitle, { marginHorizontal: CARD_MARGIN, marginBottom: 10, marginTop: 15 }]}>
        Favourites
      </Text>
      <FlatList
        horizontal
        data={credentials}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + CARD_MARGIN}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: CARD_MARGIN, paddingBottom: 4 }}
        renderItem={({ item }) => (
          <View style={[styles.cardWrapper, { shadowColor: ColorPalette.brand.primary }]}>
            <CredentialCard
              credential={item as DidCommCredentialExchangeRecord}
              credentialErrors={
                (item as DidCommCredentialExchangeRecord).revocationNotification?.revocationDate
                  ? [CredentialErrors.Revoked]
                  : undefined
              }
              onPress={() => onPress(item)}
            />
            <TouchableOpacity
              style={styles.starButton}
              onPress={() => onUnfavorite(item.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="star" size={20} color="#FFD700" />
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 4,
  },
  cardWrapper: {
    width: CARD_WIDTH,
    marginRight: CARD_MARGIN,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  starButton: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 14,
    padding: 5,
    zIndex: 10,
  },
})

export default CredentialFavoritesCarousel
