import React, { useRef, useState, useEffect, useImperativeHandle, forwardRef } from 'react'
import { View, TextInput, StyleSheet, Text, Pressable } from 'react-native'
import { palette, radius, spacing } from '../../theme/essi'

interface ESSICodeInputProps {
  length?: number
  onComplete: (code: string) => void
  secureTextEntry?: boolean
  testID?: string
  autoReset?: boolean
}

export interface ESSICodeInputRef {
  reset: () => void
  focus: () => void
}

const ESSICodeInputComponent = (
  { length = 6, onComplete, secureTextEntry = true, testID, autoReset = false }: ESSICodeInputProps,
  ref: React.ForwardedRef<ESSICodeInputRef>
) => {
  const [code, setCode] = useState('')
  const [shouldReset, setShouldReset] = useState(false)
  const inputRef = useRef<TextInput>(null)

  useImperativeHandle(ref, () => ({
    reset: () => {
      setCode('')
      inputRef.current?.focus()
    },
    focus: () => {
      inputRef.current?.focus()
    },
  }))

  useEffect(() => {
    if (shouldReset && code.length === 0) {
      setShouldReset(false)
    }
  }, [code, shouldReset])

  const handleChangeText = (text: string) => {
    const numericText = text.replace(/[^0-9]/g, '').slice(0, length)
    setCode(numericText)

    if (numericText.length === length) {
      onComplete(numericText)
      if (autoReset) {
        setTimeout(() => {
          setCode('')
          setShouldReset(true)
        }, 300)
      }
    }
  }

  const boxes = Array.from({ length }, (_, i) => {
    const filled = i < code.length
    const active = i === code.length

    return (
      <View key={i} style={[styles.box, filled && styles.boxFilled, active && styles.boxActive]}>
        {filled && !secureTextEntry && <Text style={styles.digit}>{code[i]}</Text>}
        {filled && secureTextEntry && <View style={styles.dot} />}
      </View>
    )
  })

  return (
    <View style={styles.container} testID={testID}>
      <TextInput
        ref={inputRef}
        value={code}
        onChangeText={handleChangeText}
        keyboardType="number-pad"
        maxLength={length}
        style={styles.hiddenInput}
        autoFocus
        testID={`${testID}-input`}
      />
      <Pressable style={styles.boxes} onPress={() => inputRef.current?.focus()} testID={`${testID}-boxes`}>
        {boxes}
      </Pressable>
    </View>
  )
}

ESSICodeInputComponent.displayName = 'ESSICodeInput'

export const ESSICodeInput = forwardRef<ESSICodeInputRef, ESSICodeInputProps>(ESSICodeInputComponent)

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  boxes: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  box: {
    width: 48,
    height: 56,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: palette.outline,
    backgroundColor: palette.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: palette.primary,
    backgroundColor: palette.surface,
  },
  boxActive: {
    borderColor: palette.primary,
  },
  digit: {
    fontSize: 24,
    fontWeight: '600',
    color: palette.text,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: palette.text,
  },
})
