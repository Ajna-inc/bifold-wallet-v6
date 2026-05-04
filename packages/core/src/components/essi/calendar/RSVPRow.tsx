import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native'
import { palette } from '../../../theme/essi/essi-colors'
import { ESSIIcon } from '../ESSIIcon'

export type RSVPValue = 'accept' | 'tentative' | 'decline' | null

interface RSVPRowProps {
  value: RSVPValue
  onChange: (value: RSVPValue) => void
  disabled?: boolean
}

const items: Array<{ key: RSVPValue; icon: string; label: string; color: string }> = [
  { key: 'accept', icon: 'check', label: 'Accept', color: palette.success },
  { key: 'tentative', icon: 'clock', label: 'Maybe', color: palette.warn },
  { key: 'decline', icon: 'x', label: 'Decline', color: palette.danger },
]

const RSVPRow: React.FC<RSVPRowProps> = ({ value, onChange, disabled }) => {
  return (
    <View style={styles.row}>
      {items.map((item) => {
        const active = value === item.key
        return (
          <TouchableOpacity
            key={item.key}
            style={[
              styles.button,
              active
                ? { backgroundColor: item.color, borderColor: 'transparent' }
                : { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            onPress={() => onChange(active ? null : item.key!)}
            disabled={disabled}
            activeOpacity={0.7}
          >
            <ESSIIcon name={item.icon as any} size={16} color={active ? '#fff' : palette.text} />
            <Text style={[styles.label, { color: active ? '#fff' : palette.text }]}>{item.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 0.5,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
})

export default RSVPRow
