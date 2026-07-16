import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'

import { ESSIButton } from '../../../src/components/essi/ESSIButton'

describe('ESSIButton', () => {
  const onPress = jest.fn()

  beforeEach(() => jest.clearAllMocks())

  it('renders with title', () => {
    const { getByText } = render(<ESSIButton title="Submit" onPress={onPress} />)
    expect(getByText('Submit')).toBeTruthy()
  })

  it('fires onPress', () => {
    const { getByText } = render(<ESSIButton title="Click" onPress={onPress} />)
    fireEvent.press(getByText('Click'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does not fire when disabled', () => {
    const { getByText } = render(<ESSIButton title="Disabled" onPress={onPress} disabled />)
    fireEvent.press(getByText('Disabled'))
    expect(onPress).not.toHaveBeenCalled()
  })

  it.each(['primary', 'accent', 'subtle', 'ghost', 'danger'] as const)('renders %s variant', (variant) => {
    const { toJSON } = render(<ESSIButton title={variant} onPress={onPress} variant={variant} />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('handles legacy "outline" variant', () => {
    const { toJSON } = render(<ESSIButton title="Outline" onPress={onPress} variant="outline" />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('handles legacy "secondary" variant', () => {
    const { toJSON } = render(<ESSIButton title="Secondary" onPress={onPress} variant="secondary" />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders fullWidth', () => {
    const { toJSON } = render(<ESSIButton title="Full" onPress={onPress} fullWidth />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders with icon', () => {
    const icon = <></>
    const { toJSON } = render(<ESSIButton title="With Icon" onPress={onPress} icon={icon} />)
    expect(toJSON()).toMatchSnapshot()
  })
})
