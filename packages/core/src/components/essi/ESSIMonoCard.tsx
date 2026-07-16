import React from 'react'
import { View, Text, Image, StyleSheet, Pressable, ViewStyle } from 'react-native'

import { palette } from '../../theme/essi'
import { fontFamilies } from '../../theme/essi/essi-typography'
import { toImageSource } from '../../utils/credential'

export interface ESSIMonoCardProps {
  /** Issuer label */
  issuer: string
  /** Credential name */
  title: string
  /** Bottom-left text (e.g. "Honours") */
  subtitle?: string
  /** Bottom-right text (e.g. "2024") */
  meta?: string
  /** Credential format label (e.g. "SD-JWT · v1") */
  formatLabel?: string
  /** OCA brandingOverlay.logo */
  logo?: unknown
  /** Press handler */
  onPress?: () => void
  style?: ViewStyle
  testID?: string
}

const MONO_BG_DARK = '#0F0F12'
const MONO_TEXT = '#F4F3F0'

export const ESSIMonoCard: React.FC<ESSIMonoCardProps> = ({
  issuer,
  title,
  subtitle,
  meta,
  formatLabel = 'SD-JWT · v1',
  logo,
  onPress,
  style,
  testID,
}) => {
  const content = (
    <View style={[styles.container, style]}>
      {/* Top row: issuer + format */}
      <View style={styles.topRow}>
        <View style={styles.issuerRow}>
          {logo ? <Image source={toImageSource(logo)} style={styles.logoImage} resizeMode="contain" /> : null}
          <Text style={styles.issuer} numberOfLines={1}>
            {issuer}
          </Text>
        </View>
        <Text style={styles.format}>{formatLabel}</Text>
      </View>

      {/* Title */}
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>

      {/* Bottom row: subtitle + meta */}
      <View style={styles.bottomRow}>
        {subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
        {meta && <Text style={styles.meta}>{meta}</Text>}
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
    borderRadius: 16,
    padding: 20,
    backgroundColor: MONO_BG_DARK,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 22,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  issuerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  issuer: {
    fontFamily: fontFamilies.mono,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: MONO_TEXT,
    opacity: 0.55,
    flex: 1,
  },
  format: {
    fontFamily: fontFamilies.mono,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: MONO_TEXT,
    opacity: 0.55,
  },
  logoImage: {
    width: 20,
    height: 20,
    borderRadius: 4,
    opacity: 0.7,
  },
  title: {
    fontSize: 22,
    fontWeight: '500',
    lineHeight: 24,
    letterSpacing: -0.4,
    color: MONO_TEXT,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  subtitle: {
    fontFamily: fontFamilies.mono,
    fontSize: 10.5,
    color: MONO_TEXT,
    opacity: 0.6,
    letterSpacing: 0.4,
    flex: 1,
  },
  meta: {
    fontFamily: fontFamilies.mono,
    fontSize: 10.5,
    color: MONO_TEXT,
    opacity: 0.6,
    letterSpacing: 0.4,
  },
  pressed: {
    opacity: 0.9,
  },
})
