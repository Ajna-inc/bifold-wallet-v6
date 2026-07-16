import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIChip } from '../ESSIChip'
import { BlockLabel } from './BlockLabel'

interface RadioOption {
  value: string
  label: string
  sub?: string
  badge?: string
  default?: boolean
}

interface RadioBlockProps {
  label?: string
  required?: boolean
  options: RadioOption[]
  value?: string
  onChange?: (v: string) => void
}

export const RadioBlock: React.FC<RadioBlockProps> = ({
  label, required, options, value, onChange,
}) => (
  <View>
    <BlockLabel label={label} required={required} />
    <View style={styles.container}>
      {options.map((o, i) => {
        const on = value === o.value || (!value && o.default)
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange?.(o.value)}
            style={[
              styles.option,
              on && styles.optionActive,
              i > 0 && styles.optionBorder,
            ]}
          >
            <View style={[styles.radio, on && styles.radioActive]}>
              {on ? <View style={styles.radioInner} /> : null}
            </View>
            <View style={styles.optionContent}>
              <Text style={[styles.optionLabel, on && styles.optionLabelActive]}>{o.label}</Text>
              {o.sub ? <Text style={styles.optionSub}>{o.sub}</Text> : null}
            </View>
            {o.badge ? (
              <ESSIChip label={o.badge} bg={palette.surface3} color={palette.textMuted as string} />
            ) : null}
          </Pressable>
        )
      })}
    </View>
  </View>
)

const styles = StyleSheet.create({
  container: {
    backgroundColor: palette.surface,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: palette.border as string,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 13,
    paddingHorizontal: 14,
  },
  optionActive: { backgroundColor: palette.accentSoft },
  optionBorder: { borderTopWidth: 0.5, borderTopColor: palette.border as string },
  radio: {
    width: 18, height: 18, borderRadius: 999, marginTop: 1, flexShrink: 0,
    borderWidth: 1.5, borderColor: palette.borderStrong as string,
    alignItems: 'center', justifyContent: 'center',
  },
  radioActive: { borderColor: palette.accent },
  radioInner: { width: 8, height: 8, borderRadius: 999, backgroundColor: palette.accent },
  optionContent: { flex: 1 },
  optionLabel: { fontSize: 14, fontWeight: '600', color: palette.text },
  optionLabelActive: { color: palette.accentInk },
  optionSub: { fontSize: 12, color: palette.textMuted as string, marginTop: 2, lineHeight: 17 },
})
