import React from 'react'
import { render } from '@testing-library/react-native'

import { SchemaFieldRenderer } from '../../../src/components/essi/blocks/SchemaFieldRenderer'

describe('SchemaFieldRenderer', () => {
  const onChange = jest.fn()

  beforeEach(() => jest.clearAllMocks())

  it('maps string type to InputBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'string' }} fieldKey="name" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps string + enum (<=5 options) to RadioBlock', () => {
    const { getByText } = render(
      <SchemaFieldRenderer
        schema={{ type: 'string', enum: ['A', 'B', 'C'] }}
        fieldKey="choice"
        value=""
        onChange={onChange}
      />
    )
    expect(getByText('A')).toBeTruthy()
    expect(getByText('B')).toBeTruthy()
  })

  it('maps string + enum (>5 options) to SelectBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer
        schema={{ type: 'string', enum: ['A', 'B', 'C', 'D', 'E', 'F'] }}
        fieldKey="country"
        value=""
        onChange={onChange}
      />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps number type to NumberBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'number' }} fieldKey="age" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps integer type to NumberBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'integer' }} fieldKey="count" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps boolean type to CheckboxBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'boolean' }} fieldKey="agree" value={false} onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps format:date to DateBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'string', format: 'date' }} fieldKey="dob" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps format:email to InputBlock with email keyboard', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'string', format: 'email' }} fieldKey="email" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps x-widget:rating to RatingBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'number', 'x-widget': 'rating' }} fieldKey="rating" value={0} onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps x-widget:signature to SignatureBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'string', 'x-widget': 'signature' }} fieldKey="sig" value="" onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('maps x-widget:file to FileBlock', () => {
    const { toJSON } = render(
      <SchemaFieldRenderer schema={{ type: 'string', 'x-widget': 'file' }} fieldKey="doc" value={null} onChange={onChange} />
    )
    expect(toJSON()).toMatchSnapshot()
  })

  it('generates label from fieldKey when no title', () => {
    const { getByText } = render(
      <SchemaFieldRenderer schema={{ type: 'string' }} fieldKey="firstName" value="" onChange={onChange} />
    )
    expect(getByText('First Name')).toBeTruthy()
  })

  it('uses schema.title as label', () => {
    const { getByText } = render(
      <SchemaFieldRenderer schema={{ type: 'string', title: 'Custom Label' }} fieldKey="x" value="" onChange={onChange} />
    )
    expect(getByText('Custom Label')).toBeTruthy()
  })
})
