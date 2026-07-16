import React from 'react'
import { View, Text, Image, StyleSheet, Pressable, Platform, ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'

import { palette } from '../../theme/essi'
import { toImageSource } from '../../utils/credential'
import { ESSIIcon } from './ESSIIcon'

export interface ESSIGradientCardProps {
  /** Issuer label */
  issuer: string
  /** Credential name */
  title: string
  /** Secondary text */
  subtitle?: string
  /** OCA brandingOverlay.primaryBackgroundColor */
  primaryColor?: string
  /** OCA brandingOverlay.secondaryBackgroundColor */
  secondaryColor?: string
  /** OCA brandingOverlay.backgroundImage */
  backgroundImage?: unknown
  /** OCA brandingOverlay.logo */
  logo?: unknown
  /** Press handler */
  onPress?: () => void
  /** Minimum height */
  minHeight?: number
  style?: ViewStyle
  testID?: string
}

/** Default gradient fallback when no OCA colors provided */
const DEFAULT_PRIMARY = '#3c8ff4'
const DEFAULT_SECONDARY = '#6B5CE7'

export const ESSIGradientCard: React.FC<ESSIGradientCardProps> = ({
  issuer,
  title,
  subtitle,
  primaryColor,
  secondaryColor,
  backgroundImage,
  logo,
  onPress,
  minHeight = 168,
  style,
  testID,
}) => {
  const gradientStart = primaryColor || DEFAULT_PRIMARY
  const gradientEnd = secondaryColor || primaryColor || DEFAULT_SECONDARY
  const gradientId = `essi-grad-${title?.replace(/\s/g, '') || 'card'}`

  const content = (
    <View style={[styles.container, { minHeight }, style]}>
      {/* Gradient background */}
      <View style={StyleSheet.absoluteFillObject}>
        <Svg height="100%" width="100%" style={StyleSheet.absoluteFillObject}>
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={gradientStart} />
              <Stop offset="100%" stopColor={gradientEnd} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" rx={20} ry={20} fill={`url(#${gradientId})`} />
        </Svg>
      </View>

      {/* Optional background image overlay */}
      {backgroundImage ? (
        <Image
          source={toImageSource(backgroundImage)}
          style={[StyleSheet.absoluteFillObject, styles.bgImage]}
          resizeMode="cover"
        />
      ) : null}

      {/* Bottom darkening gradient overlay */}
      <View style={styles.darkenOverlay} />

      {/* Top row: issuer + icon/logo */}
      <View style={styles.topRow}>
        <Text style={styles.issuer} numberOfLines={1}>
          {issuer}
        </Text>
        {logo ? (
          <Image source={toImageSource(logo)} style={styles.logoImage} resizeMode="contain" />
        ) : (
          <ESSIIcon name="shield" size={16} color="rgba(255,255,255,0.85)" />
        )}
      </View>

      {/* Bottom: title + subtitle */}
      <View style={styles.bottom}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} testID={testID} style={({ pressed }) => pressed && styles.pressed}>
        {content}
      </Pressable>
    )
  }

  return <View testID={testID}>{content}</View>
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(20,18,40,0.15)',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 1,
        shadowRadius: 30,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  bgImage: {
    borderRadius: 20,
    opacity: 0.9,
  },
  darkenOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    // Simulate bottom darkening — RN doesn't support linear-gradient in Views
    // so we use a semi-transparent overlay
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  issuer: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    flex: 1,
  },
  logoImage: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  bottom: {
    zIndex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    lineHeight: 24,
    color: '#fff',
  },
  subtitle: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
  },
  pressed: {
    opacity: 0.9,
  },
})
