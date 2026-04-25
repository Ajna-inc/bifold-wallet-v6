import { DidCommCredentialExchangeRecord } from '@credo-ts/didcomm'
import React, { useCallback, useRef } from 'react'
import { Animated, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import Icon from 'react-native-vector-icons/MaterialCommunityIcons'

import { useTheme } from '../../contexts/theme'
import { CredentialErrors, GenericCredentialExchangeRecord } from '../../types/credentials'
import CredentialCard from './CredentialCard'

const STACK_OVERLAP = 90 // px visible per card when stacked

interface Props {
  credentials: GenericCredentialExchangeRecord[]
  favorites: string[]
  onPress: (cred: GenericCredentialExchangeRecord) => void
  onToggleFavorite: (id: string) => void
}

interface StackCardItemProps {
  item: GenericCredentialExchangeRecord
  index: number
  isFavorite: boolean
  onPress: () => void
  onToggleFavorite: () => void
}

const StackCardItem: React.FC<StackCardItemProps> = ({ item, index, isFavorite, onPress, onToggleFavorite }) => {
  const { ColorPalette } = useTheme()
  const scaleAnim = useRef(new Animated.Value(1)).current
  const elevationAnim = useRef(new Animated.Value(0)).current

  const handlePress = useCallback(() => {
    Animated.parallel([
      Animated.sequence([
        Animated.spring(scaleAnim, { toValue: 1.03, useNativeDriver: true, speed: 50, bounciness: 4 }),
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 0 }),
      ]),
      Animated.timing(elevationAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start(() => {
      elevationAnim.setValue(0)
      onPress()
    })
  }, [onPress, scaleAnim, elevationAnim])

  return (
    <Animated.View
      style={[
        styles.cardWrapper,
        {
          marginTop: index === 0 ? 0 : -STACK_OVERLAP,
          zIndex: index,
          shadowColor: ColorPalette.brand.primary,
          transform: [{ scale: scaleAnim }],
          opacity: elevationAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }),
        },
      ]}
    >
      <CredentialCard
        credential={item as DidCommCredentialExchangeRecord}
        credentialErrors={
          (item as DidCommCredentialExchangeRecord).revocationNotification?.revocationDate
            ? [CredentialErrors.Revoked]
            : undefined
        }
        onPress={handlePress}
      />
      <TouchableOpacity
        style={styles.starButton}
        onPress={onToggleFavorite}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Icon
          name={isFavorite ? 'star' : 'star-outline'}
          size={20}
          color={isFavorite ? ColorPalette.brand.primary : 'rgba(255,255,255,0.8)'}
        />
      </TouchableOpacity>
    </Animated.View>
  )
}

const CredentialCardsStack: React.FC<Props> = ({ credentials, favorites, onPress, onToggleFavorite }) => {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {credentials.map((cred, index) => (
        <StackCardItem
          key={cred.id}
          item={cred}
          index={index}
          isFavorite={favorites.includes(cred.id)}
          onPress={() => onPress(cred)}
          onToggleFavorite={() => onToggleFavorite(cred.id)}
        />
      ))}
      <View style={{ height: 60 }} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 15,
    paddingTop: 15,
  },
  cardWrapper: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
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

export default CredentialCardsStack
