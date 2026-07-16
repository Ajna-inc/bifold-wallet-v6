import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { BlockLabel } from './BlockLabel'
import { FieldShell } from './FieldShell'

interface DateBlockProps {
  label?: string
  required?: boolean
  placeholder?: string
  value?: string
  onChange?: (v: string) => void
}

export const DateBlock: React.FC<DateBlockProps> = ({
  label, required, placeholder = 'Select date', value, onChange,
}) => (
  <View>
    <BlockLabel label={label} required={required} />
    <Pressable onPress={() => onChange?.(value || new Date().toISOString().split('T')[0])}>
      <FieldShell style={styles.row}>
        <ESSIIcon name="cal" size={16} color={palette.textMuted as string} />
        <Text style={[styles.text, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        <ESSIIcon name="chevD" size={14} color={palette.textDim as string} />
      </FieldShell>
    </Pressable>
  </View>
)

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1, fontFamily: 'Menlo', fontSize: 14, color: palette.text },
  placeholder: { color: palette.textMuted as string },
})
