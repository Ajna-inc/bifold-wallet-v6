import React from 'react'
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native'

import { palette, radius } from '../../theme/essi'

type ESSIStackedCardProps = {
  children: React.ReactNode
  /**
   * Number of "back" layers behind the main card.
   * Set to 0 to disable while keeping a stable wrapper.
   */
  layers?: 0 | 1 | 2
  /**
   * Vertical offset (px) for each back layer.
   */
  offsetY?: number
  /**
   * Slight scale down per layer for depth.
   */
  scaleStep?: number
  /**
   * Background for the back layers. Defaults to a subtle surface.
   */
  layerColor?: string
  style?: StyleProp<ViewStyle>
}

export const ESSIStackedCard: React.FC<ESSIStackedCardProps> = ({
  children,
  layers = 2,
  offsetY = 12,
  scaleStep = 0.025,
  layerColor = palette.surfaceSecondary,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      {layers >= 2 && (
        <View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              backgroundColor: layerColor,
              transform: [{ translateY: offsetY * 2 }, { scale: 1 - scaleStep * 2 }],
            },
          ]}
        />
      )}
      {layers >= 1 && (
        <View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              backgroundColor: layerColor,
              transform: [{ translateY: offsetY }, { scale: 1 - scaleStep }],
            },
          ]}
        />
      )}
      <View style={styles.top}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.outline,
    opacity: 0.75,
  },
  top: {
    // Ensure the top card stays above the layers even on Android.
    zIndex: 2,
  },
})

