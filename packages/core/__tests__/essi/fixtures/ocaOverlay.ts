/**
 * Mock OCA overlay data for credential card tests.
 */

export const emptyOverlay = {}

export const overlayWithBranding = {
  metaOverlay: {
    issuer: 'Test University',
    name: 'Degree Certificate',
    description: 'Bachelor of Science',
  },
  brandingOverlay: {
    primaryBackgroundColor: '#3B82F6',
    secondaryBackgroundColor: '#6366F1',
    logo: 'https://example.com/logo.png',
    primaryAttribute: 'name',
    secondaryAttribute: 'degree',
  },
  presentationFields: [
    { name: 'name', label: 'Full Name', value: 'John Doe' },
    { name: 'degree', label: 'Degree', value: 'B.Sc Computer Science' },
  ],
}

export const overlayWithLogoOnly = {
  metaOverlay: {
    issuer: 'Govt of India',
    name: 'Aadhaar ID',
  },
  brandingOverlay: {
    logo: 'https://example.com/aadhaar.png',
  },
}

export const overlayBare = {
  metaOverlay: {
    issuer: 'Unknown Issuer',
    name: 'Generic Credential',
  },
}
