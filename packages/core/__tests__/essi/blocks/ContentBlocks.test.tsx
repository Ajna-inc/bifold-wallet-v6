import React from 'react'
import { render } from '@testing-library/react-native'

import { HeadingBlock } from '../../../src/components/essi/blocks/HeadingBlock'
import { TextBlock } from '../../../src/components/essi/blocks/TextBlock'
import { CalloutBlock } from '../../../src/components/essi/blocks/CalloutBlock'
import { DividerBlock } from '../../../src/components/essi/blocks/DividerBlock'
import { ProgressBlock } from '../../../src/components/essi/blocks/ProgressBlock'

describe('HeadingBlock', () => {
  it('renders text', () => {
    const { getByText } = render(<HeadingBlock text="Welcome" />)
    expect(getByText('Welcome')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(<HeadingBlock text="Title Here" />)
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('TextBlock', () => {
  it('renders text', () => {
    const { getByText } = render(<TextBlock text="Body paragraph" />)
    expect(getByText('Body paragraph')).toBeTruthy()
  })
})

describe('CalloutBlock', () => {
  it.each(['info', 'warn', 'danger', 'success'] as const)('renders %s tone', (tone) => {
    const { getByText, toJSON } = render(<CalloutBlock text={`${tone} message`} tone={tone} />)
    expect(getByText(`${tone} message`)).toBeTruthy()
    expect(toJSON()).toMatchSnapshot()
  })

  it('defaults to info tone', () => {
    const { toJSON } = render(<CalloutBlock text="Default callout" />)
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('DividerBlock', () => {
  it('renders', () => {
    const { toJSON } = render(<DividerBlock />)
    expect(toJSON()).not.toBeNull()
  })
})

describe('ProgressBlock', () => {
  it('renders label and percentage', () => {
    const { getByText } = render(<ProgressBlock label="Upload" value={75} />)
    expect(getByText('Upload')).toBeTruthy()
    expect(getByText('75%')).toBeTruthy()
  })

  it('renders without label', () => {
    const { toJSON } = render(<ProgressBlock value={50} />)
    expect(toJSON()).toMatchSnapshot()
  })

  it('clamps at 0-100', () => {
    const { toJSON } = render(<ProgressBlock value={150} />)
    expect(toJSON()).toMatchSnapshot()
  })
})
