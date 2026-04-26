import React from 'react'
import { View, Text, Image, StyleSheet } from 'react-native'

interface ESSIAvatarProps {
  name: string
  bg?: string
  color?: string
  size?: number
  imageUri?: string
}

export const ESSIAvatar: React.FC<ESSIAvatarProps> = ({
  name = 'P',
  bg = '#6B7280',
  color = '#fff',
  size = 36,
  imageUri,
}) => {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  if (imageUri) {
    return (
      <Image
        source={{ uri: imageUri }}
        style={[
          styles.base,
          {
            width: size,
            height: size,
            borderRadius: 999,
          },
        ]}
      />
    )
  }

  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: 999,
          backgroundColor: bg,
        },
      ]}
    >
      <Text
        style={{
          color,
          fontWeight: '600',
          fontSize: size * 0.4,
          letterSpacing: -0.2,
        }}
      >
        {initials}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
})
