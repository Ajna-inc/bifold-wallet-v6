import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { BlockLabel } from './BlockLabel'

interface SignatureBlockProps {
  label?: string
  required?: boolean
  value?: string
  onChange?: (v: string) => void
}

export const SignatureBlock: React.FC<SignatureBlockProps> = ({
  label = 'Signature', required, value, onChange,
}) => (
  <View>
    <BlockLabel label={label} required={required} />
    <Pressable
      onPress={() => onChange?.(value ? '' : 'Signed')}
      style={styles.area}
    >
      {value ? (
        <Text style={styles.signature}>{value}</Text>
      ) : (
        <View style={styles.placeholder}>
          <ESSIIcon name="sign" size={15} color={palette.textMuted as string} />
          <Text style={styles.placeholderText}>Tap to sign</Text>
        </View>
      )}
    </Pressable>
  </View>
)

const styles = StyleSheet.create({
  area: {
    padding: 20, borderRadius: 12, minHeight: 88,
    backgroundColor: palette.surface,
    borderWidth: 0.5, borderStyle: 'dashed',
    borderColor: palette.borderStrong as string,
    alignItems: 'center', justifyContent: 'center',
  },
  signature: {
    fontSize: 30, fontStyle: 'italic', fontWeight: '400', color: palette.text,
  },
  placeholder: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  placeholderText: { fontSize: 13, color: palette.textMuted as string },
})
