import React from 'react'
import { render } from '@testing-library/react-native'

import { ESSIIcon } from '../../../src/components/essi/ESSIIcon'

describe('ESSIIcon', () => {
  it('renders without crashing for known icon', () => {
    const { toJSON } = render(<ESSIIcon name="home" />)
    expect(toJSON()).not.toBeNull()
  })

  it('renders null for unknown icon', () => {
    const { toJSON } = render(<ESSIIcon name="nonexistent-icon" />)
    expect(toJSON()).toBeNull()
  })

  it('respects size prop', () => {
    const { toJSON } = render(<ESSIIcon name="home" size={32} />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('respects color prop', () => {
    const { toJSON } = render(<ESSIIcon name="shield" color="#FF0000" />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders multiple icon names correctly', () => {
    const icons = ['home', 'wallet', 'shield', 'check', 'x', 'bell', 'gear', 'qr', 'user', 'lock']
    icons.forEach((name) => {
      const { toJSON } = render(<ESSIIcon name={name} />)
      expect(toJSON()).not.toBeNull()
    })
  })
})
