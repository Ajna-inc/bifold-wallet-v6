import React from 'react'
import { View, StyleSheet } from 'react-native'
import { SvgXml } from 'react-native-svg'

import { BrandingOverlay } from '@bifold/oca'
import type { CredentialOverlay } from '@bifold/oca/build/legacy'

import { radius } from '../../theme/essi'
import { ESSIFlatCard } from './ESSIFlatCard'
import { ESSIGradientCard } from './ESSIGradientCard'
import { ESSIMonoCard } from './ESSIMonoCard'
import type { IconName } from './icon-paths'

export type CardStyle = 'flat' | 'gradient' | 'mono' | 'auto'

export interface ESSICredentialCardFactoryProps {
  /** OCA overlay (resolved via bundleResolver.resolveAllBundles) */
  overlay: CredentialOverlay<BrandingOverlay>
  /** Fallback issuer name (from connection label) */
  issuerFallback?: string
  /** Fallback credential name */
  nameFallback?: string
  /** Subtitle text */
  subtitle?: string
  /** Force a specific card style. Defaults to 'auto' (picks based on overlay data) */
  cardStyle?: CardStyle
  /** Chip label to display (e.g. "Verified") */
  chipLabel?: string
  /** Chip background color */
  chipBg?: string
  /** Chip text color */
  chipColor?: string
  /** Fallback icon name when no OCA logo */
  iconName?: IconName
  /** Optional SVG XML from useSvgTemplate() */
  svgXml?: string | null
  /** Format label for mono cards */
  formatLabel?: string
  /** Bottom-right meta text for mono cards */
  meta?: string
  /** Press handler */
  onPress?: () => void
  style?: object
  testID?: string
}

/**
 * Auto-detect the best card style from overlay data:
 * 1. If SVG template → render SVG (full custom card)
 * 2. If gradient colors (primary + secondary bg) → GradientCard
 * 3. If single primary bg color → GradientCard with single color
 * 4. If background image → GradientCard (image overlay)
 * 5. Otherwise → FlatCard
 */
function detectCardStyle(
  overlay: CredentialOverlay<BrandingOverlay>,
  svgXml?: string | null
): 'svg' | 'gradient' | 'flat' {
  if (svgXml) return 'svg'

  const branding = overlay.brandingOverlay
  if (!branding) return 'flat'

  if (branding.backgroundImage) return 'gradient'
  if (branding.primaryBackgroundColor && branding.secondaryBackgroundColor) return 'gradient'
  if (branding.primaryBackgroundColor) return 'gradient'

  return 'flat'
}

export const ESSICredentialCardFactory: React.FC<ESSICredentialCardFactoryProps> = ({
  overlay,
  issuerFallback = 'Unknown Issuer',
  nameFallback = 'Credential',
  subtitle,
  cardStyle = 'auto',
  chipLabel,
  chipBg,
  chipColor,
  iconName = 'shield',
  svgXml,
  formatLabel,
  meta,
  onPress,
  style,
  testID,
}) => {
  const issuer = overlay.metaOverlay?.issuer || issuerFallback
  const title = overlay.metaOverlay?.name || nameFallback
  const branding = overlay.brandingOverlay
  const logo = branding?.logo

  // Determine which card to render
  let resolved: 'flat' | 'gradient' | 'mono' | 'svg'

  if (cardStyle === 'auto') {
    resolved = detectCardStyle(overlay, svgXml)
  } else if (cardStyle === 'mono') {
    resolved = 'mono'
  } else if (cardStyle === 'gradient') {
    resolved = 'gradient'
  } else {
    resolved = 'flat'
  }

  // SVG template — full custom rendering from OCA
  if (resolved === 'svg' && svgXml) {
    return (
      <View style={[styles.svgContainer, style]} testID={testID}>
        <SvgXml xml={svgXml} width="100%" height="100%" />
      </View>
    )
  }

  // Mono card
  if (resolved === 'mono') {
    return (
      <ESSIMonoCard
        issuer={issuer}
        title={title}
        subtitle={subtitle || overlay.metaOverlay?.description}
        meta={meta}
        formatLabel={formatLabel}
        logo={logo}
        onPress={onPress}
        style={style}
        testID={testID}
      />
    )
  }

  // Gradient card
  if (resolved === 'gradient') {
    return (
      <ESSIGradientCard
        issuer={issuer}
        title={title}
        subtitle={subtitle}
        primaryColor={branding?.primaryBackgroundColor}
        secondaryColor={branding?.secondaryBackgroundColor}
        backgroundImage={branding?.backgroundImage}
        logo={logo}
        onPress={onPress}
        style={style}
        testID={testID}
      />
    )
  }

  // Flat card (default)
  return (
    <ESSIFlatCard
      issuer={issuer}
      title={title}
      subtitle={subtitle}
      logo={logo}
      iconName={iconName}
      chipLabel={chipLabel}
      chipBg={chipBg}
      chipColor={chipColor}
      onPress={onPress}
      style={style}
      testID={testID}
    />
  )
}

const styles = StyleSheet.create({
  svgContainer: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    minHeight: 168,
  },
})
