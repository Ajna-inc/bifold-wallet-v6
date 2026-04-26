import React from 'react'
import { Pressable, View, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native'

import { palette, radius, spacing, typography } from '../../theme/essi'

interface ESSIButtonProps {
  title?: string
  children?: React.ReactNode
  onPress: () => void
  variant?: 'primary' | 'accent' | 'subtle' | 'ghost' | 'danger' | 'secondary' | 'outline'
  /** @deprecated Use 'subtle' instead */
  secondary?: boolean
  /** @deprecated Use 'ghost' instead */
  outline?: boolean
  disabled?: boolean
  loading?: boolean
  fullWidth?: boolean
  icon?: React.ReactNode
  testID?: string
  style?: ViewStyle
}

const variantStyles: Record<string, { bg: ViewStyle; text: TextStyle }> = {
  primary: {
    bg: { backgroundColor: palette.text },
    text: { color: palette.bg },
  },
  accent: {
    bg: { backgroundColor: palette.accent },
    text: { color: '#fff' },
  },
  subtle: {
    bg: { backgroundColor: palette.surface3 },
    text: { color: palette.text },
  },
  ghost: {
    bg: {
      backgroundColor: 'transparent',
      borderWidth: 0.5,
      borderColor: palette.borderStrong as string,
    },
    text: { color: palette.text },
  },
  danger: {
    bg: { backgroundColor: palette.danger },
    text: { color: '#fff' },
  },
}

export const ESSIButton: React.FC<ESSIButtonProps> = ({
  title,
  children,
  onPress,
  variant = 'primary',
  secondary,
  outline,
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  testID,
  style,
}) => {
  // Handle deprecated variant names and props
  let resolvedVariant = variant
  if (resolvedVariant === 'secondary') resolvedVariant = 'subtle'
  if (resolvedVariant === 'outline') resolvedVariant = 'ghost'
  if (secondary) resolvedVariant = 'subtle'
  if (outline) resolvedVariant = 'ghost'

  const vs = variantStyles[resolvedVariant] || variantStyles.primary
  const displayText = children || title

  return (
    <Pressable
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        vs.bg,
        fullWidth && styles.fullWidth,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator
          color={resolvedVariant === 'ghost' || resolvedVariant === 'subtle' ? palette.text : '#fff'}
        />
      ) : (
        <View style={styles.content}>
          {icon}
          {displayText ? <Text style={[styles.text, vs.text]}>{displayText}</Text> : null}
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  text: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
})
