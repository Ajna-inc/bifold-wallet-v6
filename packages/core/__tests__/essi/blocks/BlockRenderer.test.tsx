import React from 'react'
import { render } from '@testing-library/react-native'

import { BlockRenderer } from '../../../src/components/essi/blocks/BlockRenderer'

describe('BlockRenderer', () => {
  it('renders heading block', () => {
    const { getByText } = render(<BlockRenderer block={{ kind: 'heading', text: 'Hello' }} />)
    expect(getByText('Hello')).toBeTruthy()
  })

  it('renders text block', () => {
    const { getByText } = render(<BlockRenderer block={{ kind: 'text', text: 'Body text' }} />)
    expect(getByText('Body text')).toBeTruthy()
  })

  it('renders divider block', () => {
    const { toJSON } = render(<BlockRenderer block={{ kind: 'divider' }} />)
    expect(toJSON()).not.toBeNull()
  })

  it('renders input block', () => {
    const onChange = jest.fn()
    const { toJSON } = render(
      <BlockRenderer block={{ kind: 'input', label: 'Name' }} value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders radio block with options', () => {
    const { getByText } = render(
      <BlockRenderer
        block={{ kind: 'radio', label: 'Pick one', options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] }}
        value="a"
        onChange={jest.fn()}
      />
    )
    expect(getByText('Alpha')).toBeTruthy()
    expect(getByText('Beta')).toBeTruthy()
  })

  it('renders checkbox block', () => {
    const { getByText } = render(
      <BlockRenderer
        block={{ kind: 'checkbox', options: [{ value: 'x', label: 'Option X' }] }}
        value={[]}
        onChange={jest.fn()}
      />
    )
    expect(getByText('Option X')).toBeTruthy()
  })

  it('renders progress block', () => {
    const { toJSON } = render(
      <BlockRenderer block={{ kind: 'progress', label: 'Upload', value: 65 }} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders callout block', () => {
    const { getByText } = render(
      <BlockRenderer block={{ kind: 'callout', text: 'Warning message', tone: 'warn' }} />
    )
    expect(getByText('Warning message')).toBeTruthy()
  })

  it('renders unknown block with error', () => {
    const { getByText } = render(<BlockRenderer block={{ kind: 'invalid-block-type' }} />)
    expect(getByText('Unknown block: invalid-block-type')).toBeTruthy()
  })

  it('renders rating block', () => {
    const { toJSON } = render(
      <BlockRenderer block={{ kind: 'rating', label: 'Rate this' }} value={3} onChange={jest.fn()} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders signature block', () => {
    const { toJSON } = render(
      <BlockRenderer block={{ kind: 'signature', label: 'Sign here' }} value="" onChange={jest.fn()} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('renders file block', () => {
    const { toJSON } = render(
      <BlockRenderer block={{ kind: 'file', label: 'Upload doc' }} value={null} onChange={jest.fn()} />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})
