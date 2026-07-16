import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { BlockLabel } from './BlockLabel'
import { FieldShell } from './FieldShell'

interface SelectBlockProps {
  label?: string
  required?: boolean
  placeholder?: string
  options?: Array<{ value: string; label: string }>
  value?: string
  onChange?: (v: string) => void
}

export const SelectBlock: React.FC<SelectBlockProps> = ({
  label, required, placeholder = 'Choose…', options, value, onChange,
}) => {
  const selectedLabel = options?.find((o) => o.value === value)?.label

  return (
    <View>
      <BlockLabel label={label} required={required} />
      <Pressable onPress={() => {
        // Cycle through options for now — replace with ActionSheet/modal picker
        if (!options || options.length === 0) return
        const idx = options.findIndex((o) => o.value === value)
        const next = options[(idx + 1) % options.length]
        onChange?.(next.value)
      }}>
        <FieldShell style={styles.row}>
          <Text style={[styles.text, !value && styles.placeholder]}>
            {selectedLabel || value || placeholder}
          </Text>
          <ESSIIcon name="chevD" size={14} color={palette.textDim as string} />
        </FieldShell>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, fontSize: 15, fontWeight: '500', color: palette.text },
  placeholder: { color: palette.textMuted as string },
})
