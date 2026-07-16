import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'

import { ChatPaymentCard } from '../../../src/components/essi/chat/ChatPaymentCard'
import { ChatProofCard } from '../../../src/components/essi/chat/ChatProofCard'
import { ChatFileCard } from '../../../src/components/essi/chat/ChatFileCard'
import { ChatPoECard } from '../../../src/components/essi/chat/ChatPoECard'
import { ChatActionCard } from '../../../src/components/essi/chat/ChatActionCard'
import { ChatShareSheet } from '../../../src/components/essi/chat/ChatShareSheet'

describe('ChatPaymentCard', () => {
  it('renders amount and title', () => {
    const { getByText } = render(
      <ChatPaymentCard title="Consulting" amount="4,200" currency="₹" />
    )
    expect(getByText('4,200')).toBeTruthy()
    expect(getByText('Consulting')).toBeTruthy()
  })

  it('renders payment methods', () => {
    const { getByText } = render(
      <ChatPaymentCard title="Test" amount="100" methods={['UPI', 'Card']} />
    )
    expect(getByText('UPI')).toBeTruthy()
    expect(getByText('Card')).toBeTruthy()
  })

  it('fires onReview and onDecline', () => {
    const onReview = jest.fn()
    const onDecline = jest.fn()
    const { getByText } = render(
      <ChatPaymentCard title="T" amount="1" onReview={onReview} onDecline={onDecline} />
    )
    fireEvent.press(getByText('Review & pay'))
    expect(onReview).toHaveBeenCalled()
    fireEvent.press(getByText('Decline'))
    expect(onDecline).toHaveBeenCalled()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ChatPaymentCard title="Invoice" amount="1,200" currency="₹" memo="Consultation" due="Apr 30" invoice="INV-001" />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ChatProofCard', () => {
  it('renders from and attributes', () => {
    const { getByText } = render(
      <ChatProofCard from="Alice" attrs={['Name', 'Age']} />
    )
    expect(getByText('from Alice')).toBeTruthy()
    expect(getByText('Name')).toBeTruthy()
    expect(getByText('Age')).toBeTruthy()
  })

  it('renders purpose', () => {
    const { getByText } = render(
      <ChatProofCard from="Bob" purpose="Verify identity" attrs={['Email']} />
    )
    expect(getByText('Verify identity')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ChatProofCard from="Org" purpose="KYC" attrs={['Name', 'DOB', 'Address']} selective />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ChatFileCard', () => {
  it('renders filename', () => {
    const { getByText } = render(<ChatFileCard name="document.pdf" size="2.4 MB" />)
    expect(getByText('document.pdf')).toBeTruthy()
  })

  it('fires onSave and onOpen', () => {
    const onSave = jest.fn()
    const onOpen = jest.fn()
    const { getByText } = render(
      <ChatFileCard name="test.pdf" onSave={onSave} onOpen={onOpen} />
    )
    fireEvent.press(getByText('Save to vault'))
    expect(onSave).toHaveBeenCalled()
    fireEvent.press(getByText('Open'))
    expect(onOpen).toHaveBeenCalled()
  })
})

describe('ChatPoECard', () => {
  it('renders title and attestation kinds', () => {
    const { getByText } = render(
      <ChatPoECard title="Prove location" kinds={['time', 'location']} />
    )
    expect(getByText('Prove location')).toBeTruthy()
    expect(getByText('Prove time')).toBeTruthy()
    expect(getByText('Prove location')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ChatPoECard title="Site visit" reason="Delivery confirmation" kinds={['time', 'location', 'device']} requester="BlueDart" />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ChatActionCard', () => {
  it.each(['offer', 'sign', 'flow', 'cal'] as const)('renders %s kind', (kind) => {
    const { getByText } = render(
      <ChatActionCard kind={kind} title={`Test ${kind}`} />
    )
    expect(getByText(`Test ${kind}`)).toBeTruthy()
  })

  it('renders action button', () => {
    const onPress = jest.fn()
    const { getByText } = render(
      <ChatActionCard kind="cal" title="Meeting" action="Accept invite" onPress={onPress} />
    )
    fireEvent.press(getByText('Accept invite'))
    expect(onPress).toHaveBeenCalled()
  })

  it('renders meta chips', () => {
    const { getByText } = render(
      <ChatActionCard kind="cal" title="Review" meta={['Video call', '45 min']} />
    )
    expect(getByText('Video call')).toBeTruthy()
    expect(getByText('45 min')).toBeTruthy()
  })
})

describe('ChatShareSheet', () => {
  it('renders all share actions', () => {
    const { getByText } = render(<ChatShareSheet />)
    expect(getByText('Request proof')).toBeTruthy()
    expect(getByText('Offer credential')).toBeTruthy()
    expect(getByText('Request payment')).toBeTruthy()
    expect(getByText('Propose meeting')).toBeTruthy()
  })

  it('renders contact name', () => {
    const { getByText } = render(<ChatShareSheet contactName="Alice" />)
    expect(getByText('Send to Alice')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(<ChatShareSheet contactName="Bob" />)
    expect(toJSON()).toMatchSnapshot()
  })
})
