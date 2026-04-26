import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { BlockLabel } from './BlockLabel'

interface CheckboxOption {
  value: string
  label: string
}

interface CheckboxBlockProps {
  label?: string
  required?: boolean
  options: CheckboxOption[]
  value?: string[]
  onChange?: (v: string[]) => void
}

export const CheckboxBlock: React.FC<CheckboxBlockProps> = ({
  label, required, options, value = [], onChange,
}) => {
  const toggle = (v: string) => {
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v]
    onChange?.(next)
  }

  return (
    <View>
      <BlockLabel label={label} required={required} />
      <View style={styles.container}>
        {options.map((o, i) => {
          const on = value.includes(o.value)
          return (
            <Pressable
              key={o.value}
              onPress={() => toggle(o.value)}
              style={[styles.option, i > 0 && styles.optionBorder]}
            >
              <View style={[styles.checkbox, on && styles.checkboxActive]}>
                {on ? <ESSIIcon name="check" size={11} color="#fff" strokeWidth={3} /> : null}
              </View>
              <Text style={styles.optionLabel}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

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
    alignItems: 'center',
    gap: 12,
    padding: 13,
    paddingHorizontal: 14,
  },
  optionBorder: { borderTopWidth: 0.5, borderTopColor: palette.border as string },
  checkbox: {
    width: 18, height: 18, borderRadius: 5, flexShrink: 0,
    borderWidth: 1.5, borderColor: palette.borderStrong as string,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  optionLabel: { fontSize: 14, fontWeight: '500', color: palette.text },
})
