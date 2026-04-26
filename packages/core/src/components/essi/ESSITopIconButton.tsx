import React from 'react'
import { Pressable, View, Text, StyleSheet } from 'react-native'

import { palette } from '../../theme/essi'
import { ESSIIcon } from './ESSIIcon'
import type { IconName } from './icon-paths'

interface ESSITopIconButtonProps {
  icon: IconName
  onPress?: () => void
  badge?: number | string
  size?: number
  testID?: string
}

export const ESSITopIconButton: React.FC<ESSITopIconButtonProps> = ({
  icon,
  onPress,
  badge,
  size = 36,
  testID,
}) => (
  <Pressable
    testID={testID}
    onPress={onPress}
    style={({ pressed }) => [
      styles.button,
      { width: size, height: size },
      pressed && styles.pressed,
    ]}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
  >
    <ESSIIcon name={icon} size={18} />
    {badge != null && (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{badge}</Text>
      </View>
    )}
  </Pressable>
)

const styles = StyleSheet.create({
  button: {
    borderRadius: 999,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 999,
    backgroundColor: palette.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
})
