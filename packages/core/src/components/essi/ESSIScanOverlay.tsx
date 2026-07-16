import React from 'react'
import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native'

import { palette, spacing, typography } from '../../theme/essi'
import { ESSIIcon } from './ESSIIcon'

const { width, height } = Dimensions.get('window')
const SCAN_AREA_SIZE = 240
const CORNER_SIZE = 36
const CORNER_THICKNESS = 3

interface ESSIScanOverlayProps {
  onClose?: () => void
  onPaste?: () => void
  message?: string
  subtitle?: string
  testID?: string
}

export const ESSIScanOverlay: React.FC<ESSIScanOverlayProps> = ({
  onClose,
  onPaste,
  message = 'Point at a QR',
  subtitle = 'Credential offers, proof requests, payments and workflow links are all supported.',
  testID,
}) => (
  <View style={styles.container} testID={testID} pointerEvents="box-none">
    {/* Darkened overlay with cutout */}
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.topOverlay} />
      <View style={styles.middleRow}>
        <View style={styles.sideOverlay} />
        <View style={styles.scanArea}>
          {/* Accent corners */}
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
            <View
              key={c}
              style={[
                styles.corner,
                c.includes('t') ? { top: 0 } : { bottom: 0 },
                c.includes('l') ? { left: 0 } : { right: 0 },
                c.includes('t') && c.includes('l') && styles.cornerTL,
                c.includes('t') && c.includes('r') && styles.cornerTR,
                c.includes('b') && c.includes('l') && styles.cornerBL,
                c.includes('b') && c.includes('r') && styles.cornerBR,
              ]}
            />
          ))}
          {/* Scanning line */}
          <View style={styles.scanLine} />
        </View>
        <View style={styles.sideOverlay} />
      </View>
      <View style={styles.bottomOverlay} />
    </View>

    {/* Top controls */}
    <View style={styles.topControls}>
      {onClose ? (
        <Pressable onPress={onClose} style={styles.glassButton} testID={`${testID}-close`}>
          <ESSIIcon name="x" size={18} color="#fff" />
        </Pressable>
      ) : (
        <View style={{ width: 36 }} />
      )}
      {onPaste ? (
        <Pressable onPress={onPaste} style={styles.pasteButton}>
          <Text style={styles.pasteText}>Paste link</Text>
        </Pressable>
      ) : null}
    </View>

    {/* Bottom copy */}
    <View style={styles.bottomContent}>
      <Text style={styles.messageText}>{message}</Text>
      <Text style={styles.subtitleText}>{subtitle}</Text>
    </View>
  </View>
)

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
  },
  topOverlay: {
    height: (height - SCAN_AREA_SIZE) / 2 - 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  middleRow: {
    flexDirection: 'row',
    height: SCAN_AREA_SIZE,
  },
  sideOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  scanArea: {
    width: SCAN_AREA_SIZE,
    height: SCAN_AREA_SIZE,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
  },
  cornerTL: {
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: palette.accent,
    borderTopLeftRadius: 18,
  },
  cornerTR: {
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: palette.accent,
    borderTopRightRadius: 18,
  },
  cornerBL: {
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: palette.accent,
    borderBottomLeftRadius: 18,
  },
  cornerBR: {
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: palette.accent,
    borderBottomRightRadius: 18,
  },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: '50%',
    height: 1.5,
    backgroundColor: palette.accent,
    opacity: 0.9,
    borderRadius: 1,
  },
  bottomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  // ── Controls ──
  topControls: {
    position: 'absolute',
    top: 56,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  glassButton: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasteButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  pasteText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  // ── Bottom copy ──
  bottomContent: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 60,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  messageText: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.4,
    color: '#fff',
  },
  subtitleText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
})
