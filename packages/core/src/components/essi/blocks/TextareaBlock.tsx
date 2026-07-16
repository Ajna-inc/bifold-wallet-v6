import React from 'react'
import { View, TextInput, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { BlockLabel } from './BlockLabel'
import { FieldShell } from './FieldShell'

interface TextareaBlockProps {
  label?: string
  required?: boolean
  placeholder?: string
  rows?: number
  value?: string
  onChange?: (v: string) => void
}

export const TextareaBlock: React.FC<TextareaBlockProps> = ({
  label, required, placeholder, rows = 3, value, onChange,
}) => (
  <View>
    <BlockLabel label={label} required={required} />
    <FieldShell style={{ padding: 12 }}>
      <TextInput
        value={value ?? ''}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={palette.textDim as string}
        multiline
        numberOfLines={rows}
        style={[styles.input, { minHeight: rows * 22 }]}
        textAlignVertical="top"
      />
    </FieldShell>
  </View>
)

const styles = StyleSheet.create({
  input: { fontSize: 14.5, fontWeight: '500', color: palette.text, padding: 0 },
})
