import type {
  ITheme,
  IBrandColors,
  IColorPalette,
  IGrayscaleColors,
  ISemanticColors,
  INotificationColors,
} from '../../theme'
import { ThemeBuilder } from '../../theme-builder'
import { bifoldTheme } from '../../theme'
import { palette, gradients, opacity } from './essi-colors'
import { typography } from './essi-typography'
import { spacing, radius, density, activeDensity } from './essi-spacing'

// Map ESSI colors to Bifold's color structure
const ESSIGrayscaleColors: IGrayscaleColors = {
  black: palette.bg,
  darkGrey: palette.surface,
  mediumGrey: palette.surface2,
  lightGrey: palette.surface3,
  veryLightGrey: palette.border as string,
  white: palette.text,
}

const ESSIBrandColors: IBrandColors = {
  primary: palette.accent,
  primaryDisabled: palette.accent + '50',
  secondary: palette.surface2,
  secondaryDisabled: palette.surface2 + '50',
  tertiary: palette.surface3,
  tertiaryDisabled: palette.surface3 + '50',
  primaryLight: palette.accentSoft,
  highlight: palette.accentInk,
  primaryBackground: palette.bg,
  secondaryBackground: palette.surface,
  tertiaryBackground: palette.surface2,
  modalPrimary: palette.accent,
  modalSecondary: palette.text,
  modalTertiary: palette.text,
  modalPrimaryBackground: palette.bg,
  modalSecondaryBackground: palette.surface,
  modalTertiaryBackground: palette.surface2,
  modalIcon: palette.text,
  unorderedList: palette.text,
  unorderedListModal: palette.text,
  link: palette.accent,
  credentialLink: palette.accent,
  text: palette.text,
  icon: palette.text,
  headerIcon: palette.text,
  headerText: palette.text,
  buttonText: palette.text,
  tabBarInactive: palette.textMuted as string,
  inlineError: palette.danger,
  inlineWarning: palette.warn,
}

const ESSISemanticColors: ISemanticColors = {
  error: palette.danger,
  success: palette.success,
  focus: palette.accent,
}

const ESSINotificationColors: INotificationColors = {
  success: palette.surface,
  successBorder: palette.success,
  successIcon: palette.success,
  successText: palette.text,
  info: palette.surface,
  infoBorder: palette.accent,
  infoIcon: palette.accent,
  infoText: palette.text,
  warn: palette.surface,
  warnBorder: palette.warn,
  warnIcon: palette.warn,
  warnText: palette.text,
  error: palette.surface,
  errorBorder: palette.danger,
  errorIcon: palette.danger,
  errorText: palette.text,
  popupOverlay: palette.bg + 'CC',
}

export const ESSIColorPalette: IColorPalette = {
  brand: ESSIBrandColors,
  semantic: ESSISemanticColors,
  notification: ESSINotificationColors,
  grayscale: ESSIGrayscaleColors,
}

/**
 * Complete ESSI Theme
 * Uses ThemeBuilder to create a full ITheme object with ESSI colors.
 * This theme applies the new ESSI design system palette.
 */
export const essiTheme: ITheme = new ThemeBuilder(bifoldTheme)
  .setColorPalette(ESSIColorPalette)
  .withOverrides({
    themeName: 'essi',
  })
  .build()

// Export ESSI-specific values for use in components
export { palette, gradients, opacity, typography, spacing, radius, density, activeDensity }
