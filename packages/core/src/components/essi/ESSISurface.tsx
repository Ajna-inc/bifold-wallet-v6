import React from 'react'
import { View, Pressable, StyleSheet, ViewStyle, Platform } from 'react-native'

import { palette } from '../../theme/essi'

interface ESSISurfaceProps {
  children: React.ReactNode
  padding?: number
  border?: boolean
  style?: ViewStyle
  onPress?: () => void
  testID?: string
}

export const ESSISurface: React.FC<ESSISurfaceProps> = ({
  children,
  padding = 16,
  border = true,
  style,
  onPress,
  testID,
}) => {
  const surfaceStyle: ViewStyle = {
    backgroundColor: palette.surface,
    borderRadius: 18,
    borderWidth: border ? 0.5 : 0,
    borderColor: palette.border as string,
    padding,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  }

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        style={({ pressed }) => [surfaceStyle, pressed && styles.pressed, style]}
        onPress={onPress}
      >
        {children}
      </Pressable>
    )
  }

  return (
    <View testID={testID} style={[surfaceStyle, style]}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
})
