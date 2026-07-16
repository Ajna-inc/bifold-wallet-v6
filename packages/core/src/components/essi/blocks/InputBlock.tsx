import React from 'react'
import { View, TextInput, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { BlockLabel } from './BlockLabel'
import { FieldShell } from './FieldShell'

interface InputBlockProps {
  label?: string
  required?: boolean
  help?: string
  placeholder?: string
  value?: string
  onChange?: (v: string) => void
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'url'
}

export const InputBlock: React.FC<InputBlockProps> = ({
  label, required, help, placeholder, value, onChange, keyboardType = 'default',
}) => (
  <View>
    <BlockLabel label={label} required={required} help={help} />
    <FieldShell>
      <TextInput
        value={value ?? ''}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={palette.textDim as string}
        style={styles.input}
        keyboardType={keyboardType}
        autoCapitalize="none"
      />
    </FieldShell>
  </View>
)

const styles = StyleSheet.create({
  input: { fontSize: 15, fontWeight: '500', color: palette.text, padding: 0 },
})
