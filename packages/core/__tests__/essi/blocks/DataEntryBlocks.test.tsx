import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'

import { InputBlock } from '../../../src/components/essi/blocks/InputBlock'
import { TextareaBlock } from '../../../src/components/essi/blocks/TextareaBlock'
import { NumberBlock } from '../../../src/components/essi/blocks/NumberBlock'
import { DateBlock } from '../../../src/components/essi/blocks/DateBlock'
import { SelectBlock } from '../../../src/components/essi/blocks/SelectBlock'
import { RadioBlock } from '../../../src/components/essi/blocks/RadioBlock'
import { CheckboxBlock } from '../../../src/components/essi/blocks/CheckboxBlock'
import { RatingBlock } from '../../../src/components/essi/blocks/RatingBlock'
import { SignatureBlock } from '../../../src/components/essi/blocks/SignatureBlock'
import { FileBlock } from '../../../src/components/essi/blocks/FileBlock'

describe('InputBlock', () => {
  it('renders label', () => {
    const { getByText } = render(<InputBlock label="Full Name" />)
    expect(getByText('Full Name')).toBeTruthy()
  })

  it('renders required indicator', () => {
    const { getByText } = render(<InputBlock label="Email" required />)
    expect(getByText('*')).toBeTruthy()
  })

  it('fires onChange', () => {
    const onChange = jest.fn()
    const { getByPlaceholderText } = render(<InputBlock placeholder="Type here" onChange={onChange} />)
    fireEvent.changeText(getByPlaceholderText('Type here'), 'hello')
    expect(onChange).toHaveBeenCalledWith('hello')
  })
})

describe('TextareaBlock', () => {
  it('renders with label', () => {
    const { getByText } = render(<TextareaBlock label="Description" />)
    expect(getByText('Description')).toBeTruthy()
  })
})

describe('NumberBlock', () => {
  it('renders prefix and suffix', () => {
    const { getByText } = render(<NumberBlock label="Amount" prefix="₹" suffix="INR" />)
    expect(getByText('₹')).toBeTruthy()
    expect(getByText('INR')).toBeTruthy()
  })
})

describe('DateBlock', () => {
  it('renders placeholder when no value', () => {
    const { getByText } = render(<DateBlock label="Birthday" placeholder="Select date" />)
    expect(getByText('Select date')).toBeTruthy()
  })

  it('renders value when set', () => {
    const { getByText } = render(<DateBlock label="Birthday" value="2024-01-15" />)
    expect(getByText('2024-01-15')).toBeTruthy()
  })
})

describe('SelectBlock', () => {
  it('renders placeholder when no value', () => {
    const { getByText } = render(<SelectBlock label="Country" placeholder="Choose…" />)
    expect(getByText('Choose…')).toBeTruthy()
  })

  it('renders selected label', () => {
    const opts = [{ value: 'in', label: 'India' }, { value: 'us', label: 'USA' }]
    const { getByText } = render(<SelectBlock label="Country" options={opts} value="in" />)
    expect(getByText('India')).toBeTruthy()
  })
})

describe('RadioBlock', () => {
  it('renders all options', () => {
    const opts = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
    const { getByText } = render(<RadioBlock label="Pick" options={opts} />)
    expect(getByText('Alpha')).toBeTruthy()
    expect(getByText('Beta')).toBeTruthy()
  })

  it('fires onChange on option press', () => {
    const onChange = jest.fn()
    const opts = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
    const { getByText } = render(<RadioBlock options={opts} onChange={onChange} />)
    fireEvent.press(getByText('Beta'))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('renders subtitle', () => {
    const opts = [{ value: 'a', label: 'Alpha', sub: 'First option' }]
    const { getByText } = render(<RadioBlock options={opts} />)
    expect(getByText('First option')).toBeTruthy()
  })
})

describe('CheckboxBlock', () => {
  it('renders all options', () => {
    const opts = [{ value: 'x', label: 'Option X' }, { value: 'y', label: 'Option Y' }]
    const { getByText } = render(<CheckboxBlock options={opts} />)
    expect(getByText('Option X')).toBeTruthy()
    expect(getByText('Option Y')).toBeTruthy()
  })

  it('toggles on press', () => {
    const onChange = jest.fn()
    const opts = [{ value: 'x', label: 'Toggle me' }]
    const { getByText } = render(<CheckboxBlock options={opts} value={[]} onChange={onChange} />)
    fireEvent.press(getByText('Toggle me'))
    expect(onChange).toHaveBeenCalledWith(['x'])
  })

  it('removes on second press', () => {
    const onChange = jest.fn()
    const opts = [{ value: 'x', label: 'Toggle me' }]
    const { getByText } = render(<CheckboxBlock options={opts} value={['x']} onChange={onChange} />)
    fireEvent.press(getByText('Toggle me'))
    expect(onChange).toHaveBeenCalledWith([])
  })
})

describe('RatingBlock', () => {
  it('renders 5 buttons', () => {
    const { getByText } = render(<RatingBlock />)
    for (let i = 1; i <= 5; i++) {
      expect(getByText(String(i))).toBeTruthy()
    }
  })

  it('fires onChange with rating value', () => {
    const onChange = jest.fn()
    const { getByText } = render(<RatingBlock onChange={onChange} />)
    fireEvent.press(getByText('4'))
    expect(onChange).toHaveBeenCalledWith(4)
  })
})

describe('SignatureBlock', () => {
  it('renders placeholder when no value', () => {
    const { getByText } = render(<SignatureBlock />)
    expect(getByText('Tap to sign')).toBeTruthy()
  })

  it('renders signature when value set', () => {
    const { getByText } = render(<SignatureBlock value="John Doe" />)
    expect(getByText('John Doe')).toBeTruthy()
  })
})

describe('FileBlock', () => {
  it('renders dropzone', () => {
    const { getByText } = render(<FileBlock label="Upload" />)
    expect(getByText('Drop or browse')).toBeTruthy()
  })

  it('renders attached file', () => {
    const file = { name: 'test.pdf', size: '1.2 MB' }
    const { getByText } = render(<FileBlock value={file} />)
    expect(getByText('test.pdf')).toBeTruthy()
  })
})
