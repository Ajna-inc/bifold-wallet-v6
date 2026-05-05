// Touch-driven signature pad. Captures freehand strokes via PanResponder,
// rasterizes via react-native-view-shot to a PNG data URL.
import React, { useImperativeHandle, useRef, useState, forwardRef } from 'react'
import { View, StyleSheet, PanResponder } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import ViewShot from 'react-native-view-shot'

import { palette } from '../../../theme/essi'

export interface SignaturePadHandle {
  toDataUrl: () => Promise<string>
  clear: () => void
  isEmpty: () => boolean
}

interface Props {
  width?: number
  height?: number
}

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(({ width = 320, height = 140 }, ref) => {
  const [paths, setPaths] = useState<string[]>([])
  const currentPath = useRef<string>('')
  const shotRef = useRef<ViewShot | null>(null)

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent
        currentPath.current = `M${locationX},${locationY}`
        setPaths((p) => [...p, currentPath.current])
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent
        currentPath.current = `${currentPath.current} L${locationX},${locationY}`
        setPaths((p) => {
          const next = [...p]
          next[next.length - 1] = currentPath.current
          return next
        })
      },
      onPanResponderRelease: () => {
        currentPath.current = ''
      },
    })
  ).current

  useImperativeHandle(ref, () => ({
    toDataUrl: async () => {
      if (!shotRef.current) throw new Error('Signature pad not mounted')
      const uri = await shotRef.current.capture!()
      // ViewShot in PNG mode returns a data URI when result='data-uri'
      return uri
    },
    clear: () => setPaths([]),
    isEmpty: () => paths.length === 0,
  }))

  return (
    <ViewShot ref={shotRef} options={{ format: 'png', result: 'data-uri', quality: 1 }} style={{ width, height }}>
      <View style={[styles.surface, { width, height }]} {...responder.panHandlers}>
        <Svg width={width} height={height}>
          {paths.map((d, i) => (
            <Path
              key={i}
              d={d}
              stroke={palette.text as string}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
        </Svg>
      </View>
    </ViewShot>
  )
})

const styles = StyleSheet.create({
  surface: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: palette.border as string,
  },
})

export default SignaturePad
