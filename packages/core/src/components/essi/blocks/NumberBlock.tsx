import React from 'react'
import { View, TextInput, Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { BlockLabel } from './BlockLabel'
import { FieldShell } from './FieldShell'

interface NumberBlockProps {
  label?: string
  required?: boolean
  prefix?: string
  suffix?: string
  value?: string
  onChange?: (v: string) => void
}

export const NumberBlock: React.FC<NumberBlockProps> = ({
  label, required, prefix, suffix, value, onChange,
}) => (
  <View>
    <BlockLabel label={label} required={required} />
    <FieldShell style={styles.row}>
      {prefix ? <Text style={styles.affix}>{prefix}</Text> : null}
      <TextInput
        value={value ?? ''}
        onChangeText={onChange}
        keyboardType="numeric"
        style={styles.input}
        placeholderTextColor={palette.textDim as string}
      />
      {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
    </FieldShell>
  </View>
)

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  affix: { color: palette.textMuted as string, fontSize: 15 },
  suffix: { color: palette.textMuted as string, fontSize: 13 },
  input: { flex: 1, fontSize: 15, fontWeight: '500', color: palette.text, padding: 0 },
})
