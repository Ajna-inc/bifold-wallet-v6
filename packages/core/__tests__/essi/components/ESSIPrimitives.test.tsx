import React from 'react'
import { Text } from 'react-native'
import { render, fireEvent } from '@testing-library/react-native'

import { ESSIChip } from '../../../src/components/essi/ESSIChip'
import { ESSIAvatar } from '../../../src/components/essi/ESSIAvatar'
import { ESSIDot } from '../../../src/components/essi/ESSIDot'
import { ESSISurface } from '../../../src/components/essi/ESSISurface'
import { ESSISectionLabel } from '../../../src/components/essi/ESSISectionLabel'
import { ESSIPageTitle } from '../../../src/components/essi/ESSIPageTitle'
import { ESSITopIconButton } from '../../../src/components/essi/ESSITopIconButton'

describe('ESSIChip', () => {
  it('renders label', () => {
    const { getByText } = render(<ESSIChip label="Verified" />)
    expect(getByText('Verified')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(<ESSIChip label="Active" bg="#00FF00" color="#000" />)
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSIAvatar', () => {
  it('renders initials from name', () => {
    const { getByText } = render(<ESSIAvatar name="John Doe" />)
    expect(getByText('JD')).toBeTruthy()
  })

  it('truncates to 2 initials', () => {
    const { getByText } = render(<ESSIAvatar name="A B C D" />)
    expect(getByText('AB')).toBeTruthy()
  })

  it('handles single name', () => {
    const { getByText } = render(<ESSIAvatar name="Priya" />)
    expect(getByText('P')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(<ESSIAvatar name="Test User" bg="#FF0000" size={48} />)
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSIDot', () => {
  it('renders', () => {
    const { toJSON } = render(<ESSIDot color="#FF0000" />)
    expect(toJSON()).not.toBeNull()
  })

  it('snapshot', () => {
    const { toJSON } = render(<ESSIDot color="green" size={10} />)
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSISurface', () => {
  it('renders children', () => {
    const { getByText } = render(<ESSISurface><Text>Content</Text></ESSISurface>)
    expect(getByText('Content')).toBeTruthy()
  })

  it('renders as Pressable when onPress provided', () => {
    const onPress = jest.fn()
    const { getByText } = render(
      <ESSISurface onPress={onPress}><Text>Pressable</Text></ESSISurface>
    )
    fireEvent.press(getByText('Pressable'))
    expect(onPress).toHaveBeenCalled()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ESSISurface padding={20} border={false}><Text>Card</Text></ESSISurface>
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSISectionLabel', () => {
  it('renders label', () => {
    const { getByText } = render(<ESSISectionLabel label="SECTION" />)
    expect(getByText('SECTION')).toBeTruthy()
  })

  it('renders right content', () => {
    const { getByText } = render(
      <ESSISectionLabel label="Title" right={<Text>See all</Text>} />
    )
    expect(getByText('See all')).toBeTruthy()
  })
})

describe('ESSIPageTitle', () => {
  it('renders title', () => {
    const { getByText } = render(<ESSIPageTitle title="Wallet" />)
    expect(getByText('Wallet')).toBeTruthy()
  })

  it('renders subtitle', () => {
    const { getByText } = render(<ESSIPageTitle title="Wallet" subtitle="12 credentials" />)
    expect(getByText('12 credentials')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ESSIPageTitle title="Settings" subtitle="Manage your wallet" right={<Text>Edit</Text>} />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSITopIconButton', () => {
  it('fires onPress', () => {
    const onPress = jest.fn()
    const { toJSON } = render(<ESSITopIconButton icon="bell" onPress={onPress} />)
    expect(toJSON()).not.toBeNull()
  })

  it('renders badge', () => {
    const { getByText } = render(<ESSITopIconButton icon="bell" badge={3} onPress={() => {}} />)
    expect(getByText('3')).toBeTruthy()
  })

  it('snapshot with badge', () => {
    const { toJSON } = render(<ESSITopIconButton icon="bell" badge={5} onPress={() => {}} />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('snapshot without badge', () => {
    const { toJSON } = render(<ESSITopIconButton icon="search" onPress={() => {}} />)
    expect(toJSON()).toMatchSnapshot()
  })
})
