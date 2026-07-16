import React, { PropsWithChildren } from 'react'
import { render } from '@testing-library/react-native'

/**
 * Lightweight render helper for ESSI component tests.
 * Most ESSI components only need palette (imported directly, no context).
 * For screens that need full DI, use BasicAppContext from ../helpers/app.tsx.
 */
export function renderESSI(component: React.ReactElement) {
  return render(component)
}

/**
 * Re-export common testing-library utils for convenience.
 */
export { render, fireEvent, act, waitFor } from '@testing-library/react-native'
