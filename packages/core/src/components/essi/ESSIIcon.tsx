import React from 'react'
import { ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { palette } from '../../theme/essi'
import { ICON_PATHS } from './icon-paths'
import type { IconName } from './icon-paths'

export interface ESSIIconProps {
  name: string
  size?: number
  color?: string
  strokeWidth?: number
  style?: ViewStyle
}

export const ESSIIcon: React.FC<ESSIIconProps> = ({
  name,
  size = 20,
  color = palette.text,
  strokeWidth = 1.6,
  style,
}) => {
  const d = ICON_PATHS[name as IconName]
  if (!d) return null

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      <Path d={d} />
    </Svg>
  )
}

export type { IconName }
