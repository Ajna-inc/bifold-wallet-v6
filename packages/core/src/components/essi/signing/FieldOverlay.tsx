// Touch-draggable field overlay used by ESSIPdfFieldPlacement.
// Coords are stored as % of page so they survive across resolutions.
import React, { useRef } from 'react'
import { View, Text, StyleSheet, PanResponder, Pressable } from 'react-native'

import { palette } from '../../../theme/essi'
import type { SigningField } from '../../../modules/signing'

interface Props {
  field: SigningField
  pageWidthPx: number
  pageHeightPx: number
  onChange: (next: SigningField) => void
  onDelete: () => void
}

export const FieldOverlay: React.FC<Props> = ({ field, pageWidthPx, pageHeightPx, onChange, onDelete }) => {
  const startX = useRef(0)
  const startY = useRef(0)

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startX.current = field.x
        startY.current = field.y
      },
      onPanResponderMove: (_evt, gesture) => {
        const dxPct = (gesture.dx / pageWidthPx) * 100
        const dyPct = (gesture.dy / pageHeightPx) * 100
        const nextX = Math.max(0, Math.min(100 - field.width, startX.current + dxPct))
        const nextY = Math.max(0, Math.min(100 - field.height, startY.current + dyPct))
        onChange({ ...field, x: nextX, y: nextY })
      },
    })
  ).current

  const left = (field.x / 100) * pageWidthPx
  const top = (field.y / 100) * pageHeightPx
  const w = (field.width / 100) * pageWidthPx
  const h = (field.height / 100) * pageHeightPx

  return (
    <View
      style={[styles.field, { left, top, width: w, height: h }]}
      {...responder.panHandlers}
    >
      <Text style={styles.label} numberOfLines={1}>
        {field.label || field.type}
      </Text>
      <Pressable onPress={onDelete} hitSlop={6} style={styles.x}>
        <Text style={styles.xText}>×</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: palette.accent,
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255, 184, 92, 0.12)',
    borderRadius: 4,
    padding: 4,
    justifyContent: 'center',
  },
  label: { color: palette.text, fontSize: 10, fontWeight: '600' },
  x: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: palette.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xText: { color: '#fff', fontSize: 14, lineHeight: 14, fontWeight: '700' },
})

export default FieldOverlay
