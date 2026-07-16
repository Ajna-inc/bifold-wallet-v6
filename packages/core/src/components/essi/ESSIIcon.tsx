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

// Map legacy Feather-style names → ESSI icon-paths keys
const ICON_ALIAS: Record<string, string> = {
  'arrow-left': 'chevL',
  'arrow-right': 'chev',
  'chevron-left': 'chevL',
  'chevron-right': 'chev',
  'chevron-down': 'chevD',
  'chevron-up': 'arrowU',
  'send': 'arrow',
  'video': 'cam',
  'refresh-cw': 'spark',
  'loader': 'spark',
  'check-circle': 'check',
  'git-branch': 'flow',
  'mail': 'paper',
  'edit': 'sign',
  'edit-2': 'sign',
  'edit-3': 'sign',
  'copy': 'doc',
  'clipboard': 'doc',
  'file': 'doc',
  'file-text': 'doc',
  'phone': 'call',
  'phone-call': 'call',
  'phone-off': 'call',
  'camera': 'photo',
  'image': 'photo',
  'settings': 'gear',
  'log-out': 'arrow',
  'trash': 'x',
  'trash-2': 'x',
  'alert-triangle': 'warn',
  'alert-circle': 'warn',
  'help-circle': 'info',
  'external-link': 'globe',
  'link': 'globe',
  'map-pin': 'pin',
  'navigation': 'compass',
  'credit-card': 'card',
  'dollar-sign': 'money',
  'zap': 'spark',
  'star': 'badge',
  'heart': 'badge',
  'bookmark': 'badge',
  'share-2': 'share',
  'upload-cloud': 'upload',
  'download': 'arrowU',
  'clock': 'clock',
  'calendar': 'cal',
  'bar-chart': 'motion',
  'activity': 'motion',
  'mic': 'mic',
  'volume-2': 'mic',
  'wifi': 'wifi',
  'bluetooth': 'ping',
  'shield': 'shield',
  'lock': 'lock',
  'unlock': 'lock',
  'eye': 'eye',
  'eye-off': 'eye',
  'search': 'search',
  'plus': 'plus',
  'minus': 'x',
  'x': 'x',
  'more-horizontal': 'more',
  'more-vertical': 'more',
  'menu': 'more',
  'grid': 'scanL',
  'list': 'doc',
  'user': 'user',
  'users': 'users',
  'home': 'home',
  'globe': 'globe',
  'info': 'info',
  'smartphone': 'screen',
}

export const ESSIIcon: React.FC<ESSIIconProps> = ({
  name,
  size = 20,
  color = palette.text,
  strokeWidth = 1.6,
  style,
}) => {
  const resolved = ICON_ALIAS[name] || name
  const d = ICON_PATHS[resolved as IconName]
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
