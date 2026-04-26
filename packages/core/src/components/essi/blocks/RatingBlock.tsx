import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { BlockLabel } from './BlockLabel'

interface RatingBlockProps {
  label?: string
  value?: number
  onChange?: (v: number) => void
}

export const RatingBlock: React.FC<RatingBlockProps> = ({ label, value = 0, onChange }) => (
  <View>
    <BlockLabel label={label} />
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value
        return (
          <Pressable
            key={n}
            onPress={() => onChange?.(n)}
            style={[styles.button, on && styles.buttonActive]}
          >
            <Text style={[styles.text, on && styles.textActive]}>{n}</Text>
          </Pressable>
        )
      })}
    </View>
  </View>
)

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: {
    width: 44, height: 44, borderRadius: 10,
    backgroundColor: palette.surface,
    borderWidth: 0.5, borderColor: palette.border as string,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonActive: { backgroundColor: palette.accent, borderColor: 'transparent' },
  text: { fontSize: 18, fontWeight: '600', color: palette.textMuted as string },
  textActive: { color: '#fff' },
})
