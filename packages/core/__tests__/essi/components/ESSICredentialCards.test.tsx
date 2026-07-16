import React from 'react'
import { render } from '@testing-library/react-native'

import { ESSIFlatCard } from '../../../src/components/essi/ESSIFlatCard'
import { ESSIGradientCard } from '../../../src/components/essi/ESSIGradientCard'
import { ESSIMonoCard } from '../../../src/components/essi/ESSIMonoCard'
import { ESSICredentialCardFactory } from '../../../src/components/essi/ESSICredentialCardFactory'
import { overlayWithBranding, overlayBare, overlayWithLogoOnly, emptyOverlay } from '../fixtures/ocaOverlay'

describe('ESSIFlatCard', () => {
  it('renders issuer and title', () => {
    const { getByText } = render(<ESSIFlatCard issuer="Test Org" title="ID Card" />)
    expect(getByText('Test Org')).toBeTruthy()
    expect(getByText('ID Card')).toBeTruthy()
  })

  it('renders chip when provided', () => {
    const { getByText } = render(<ESSIFlatCard issuer="Org" title="Card" chipLabel="Verified" />)
    expect(getByText('Verified')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ESSIFlatCard issuer="Gov India" title="Aadhaar" subtitle="KYC verified" chipLabel="mDoc" />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSIGradientCard', () => {
  it('renders issuer and title', () => {
    const { getByText } = render(<ESSIGradientCard issuer="University" title="Degree" />)
    expect(getByText('UNIVERSITY')).toBeTruthy()
    expect(getByText('Degree')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ESSIGradientCard issuer="Ajna Inc" title="Employment" subtitle="Active" primaryColor="#3B82F6" />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSIMonoCard', () => {
  it('renders issuer and title', () => {
    const { getByText } = render(<ESSIMonoCard issuer="IIT Delhi" title="B.Tech" />)
    expect(getByText('B.Tech')).toBeTruthy()
  })

  it('renders format label', () => {
    const { getByText } = render(<ESSIMonoCard issuer="Org" title="Cert" formatLabel="SD-JWT" />)
    expect(getByText('SD-JWT')).toBeTruthy()
  })

  it('snapshot', () => {
    const { toJSON } = render(
      <ESSIMonoCard issuer="IIT" title="Certificate" subtitle="Honours" meta="2024" />
    )
    expect(toJSON()).toMatchSnapshot()
  })
})

describe('ESSICredentialCardFactory', () => {
  it('renders FlatCard for bare overlay (no branding colors)', () => {
    const { getByText } = render(
      <ESSICredentialCardFactory overlay={overlayBare as any} />
    )
    expect(getByText('Generic Credential')).toBeTruthy()
  })

  it('renders GradientCard when primaryBackgroundColor present', () => {
    const { getByText } = render(
      <ESSICredentialCardFactory overlay={overlayWithBranding as any} />
    )
    expect(getByText('Degree Certificate')).toBeTruthy()
  })

  it('uses metaOverlay issuer/name', () => {
    const { getByText } = render(
      <ESSICredentialCardFactory overlay={overlayWithBranding as any} />
    )
    expect(getByText('Degree Certificate')).toBeTruthy()
  })

  it('falls back to issuerFallback/nameFallback', () => {
    const { getByText } = render(
      <ESSICredentialCardFactory overlay={emptyOverlay as any} issuerFallback="Fallback Issuer" nameFallback="Fallback Name" />
    )
    expect(getByText('Fallback Name')).toBeTruthy()
  })

  it('renders MonoCard when forced', () => {
    const { getByText } = render(
      <ESSICredentialCardFactory overlay={overlayBare as any} cardStyle="mono" />
    )
    expect(getByText('Generic Credential')).toBeTruthy()
  })
})
