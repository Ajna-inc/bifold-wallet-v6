import React from 'react'
import { ESSIIcon } from './ESSIIcon'

/**
 * @deprecated Use ESSIIcon directly with icon-paths.ts names.
 * This wrapper exists for backward compat with old Feather icon name references.
 */

// Map legacy Feather icon names to ESSI icon names
const LEGACY_MAP: Record<string, string> = {
  'home': 'home',
  'users': 'users',
  'credit-card': 'card',
  'settings': 'gear',
  'camera': 'cam',
  'chevron-right': 'chev',
  'chevron-left': 'chevL',
  'chevron-down': 'chevD',
  'x': 'x',
  'check': 'check',
  'check-circle': 'check',
  'x-circle': 'x',
  'plus': 'plus',
  'minus': 'x',
  'search': 'search',
  'user': 'user',
  'bell': 'bell',
  'bell-off': 'bell',
  'shield': 'shield',
  'lock': 'lock',
  'unlock': 'lock',
  'eye': 'eye',
  'eye-off': 'eye',
  'info': 'info',
  'alert-circle': 'warn',
  'alert-triangle': 'warn',
  'help-circle': 'info',
  'phone': 'call',
  'video': 'cam',
  'file': 'doc',
  'file-text': 'doc',
  'send': 'arrow',
  'inbox': 'inbox',
  'clock': 'clock',
  'calendar': 'cal',
  'map-pin': 'pin',
  'globe': 'globe',
  'star': 'badge',
  'heart': 'badge',
  'award': 'badge',
  'share': 'share',
  'share-2': 'share',
  'copy': 'doc',
  'trash-2': 'x',
  'edit-3': 'sign',
  'more-vertical': 'more',
  'refresh-cw': 'spark',
  'log-out': 'arrow',
  'download': 'arrowU',
  'upload': 'upload',
  'paperclip': 'paper',
  'clipboard': 'doc',
  'monitor': 'screen',
  'smartphone': 'screen',
}

interface IconProps {
  name: string
  size?: number
  color?: string
  style?: any
}

export const Icon: React.FC<IconProps> = ({ name, size = 24, color = '#FFFFFF', style }) => {
  const mapped = LEGACY_MAP[name] || 'doc'
  return <ESSIIcon name={mapped} size={size} color={color} style={style} />
}
