import React from 'react'
import { View, Text, Image, StyleSheet, Pressable } from 'react-native'

import { palette } from '../../theme/essi'
import { toImageSource } from '../../utils/credential'
import { ESSIIcon } from './ESSIIcon'
import { ESSIChip } from './ESSIChip'
import type { IconName } from './icon-paths'

export interface ESSIFlatCardProps {
  /** Issuer label (from OCA metaOverlay.issuer or connection label) */
  issuer: string
  /** Credential name (from OCA metaOverlay.name) */
  title: string
  /** Secondary text (e.g. "Offline KYC · verified") */
  subtitle?: string
  /** OCA brandingOverlay.logo — URI string or ImageSource */
  logo?: unknown
  /** Fallback icon if no logo */
  iconName?: IconName
  /** Chip label (e.g. "Verified", "mDoc") */
  chipLabel?: string
  /** Chip background color */
  chipBg?: string
  /** Chip text color */
  chipColor?: string
  /** Press handler */
  onPress?: () => void
  /** Additional styles */
  style?: object
  testID?: string
}

export const ESSIFlatCard: React.FC<ESSIFlatCardProps> = ({
  issuer,
  title,
  subtitle,
  logo,
  iconName = 'shield',
  chipLabel,
  chipBg,
  chipColor,
  onPress,
  style,
  testID,
}) => {
  const content = (
    <View style={[styles.container, style]}>
      {/* Top row: icon + issuer + chip */}
      <View style={styles.topRow}>
        <View style={styles.issuerRow}>
          <View style={styles.iconBox}>
            {logo ? (
              <Image source={toImageSource(logo)} style={styles.logoImage} resizeMode="contain" />
            ) : (
              <ESSIIcon name={iconName} size={16} color={palette.accentInk} />
            )}
          </View>
          <Text style={styles.issuer} numberOfLines={1}>
            {issuer}
          </Text>
        </View>
        {chipLabel ? <ESSIChip label={chipLabel} bg={chipBg || palette.accentSoft} color={chipColor || palette.accentInk} /> : null}
      </View>

      {/* Title + subtitle */}
      <View>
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
    borderRadius: 18,
    padding: 18,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  issuerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: palette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 24,
    height: 24,
  },
  issuer: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: palette.text,
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
    lineHeight: 22,
    color: palette.text,
  },
  subtitle: {
    color: palette.textMuted as string,
    fontSize: 13,
    marginTop: 4,
  },
  pressed: {
    opacity: 0.85,
  },
})
