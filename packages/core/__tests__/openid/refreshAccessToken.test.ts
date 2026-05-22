// Jest in this repo cannot reliably load the upstream Credo ESM bundle.
// For these unit tests we only need a few symbols to exist at runtime.
jest.mock('@credo-ts/core', () => ({
  MdocRecord: class MdocRecord {},
  SdJwtVcRecord: class SdJwtVcRecord {},
  W3cCredentialRecord: class W3cCredentialRecord {},
  W3cV2CredentialRecord: class W3cV2CredentialRecord {},
  W3cCredentialRepository: class W3cCredentialRepository {},
  W3cV2CredentialRepository: class W3cV2CredentialRepository {},
  SdJwtVcRepository: class SdJwtVcRepository {},
  MdocRepository: class MdocRepository {},
  ClaimFormat: {},
  Kms: { KnownJwaSignatureAlgorithm: {} },
}))

jest.mock('../../src/modules/openid/metadata', () => {
  const actual = jest.requireActual('../../src/modules/openid/metadata')
  return {
    ...actual,
    persistCredentialRecord: jest.fn(async () => undefined),
  }
})

import { refreshAccessToken } from '../../src/modules/openid/refresh/refreshToken'
import { getRefreshCredentialMetadata } from '../../src/modules/openid/metadata'

function makeLogger() {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as any
}

function makeCred(initialMeta: any) {
  const store = new Map<string, any>()
  store.set('_bifold/refreshCredentialMetadata', initialMeta)
  return {
    id: 'cred-1',
    metadata: {
      get: (k: string) => store.get(k),
      set: (k: string, v: any) => store.set(k, v),
      delete: (k: string) => store.delete(k),
    },
  } as any
}

describe('refreshAccessToken', () => {
  beforeEach(() => {
    ;(global as any).fetch = jest.fn()
  })

  it('refreshes using HttpOnly cookie when refresh token is not present', async () => {
    const logger = makeLogger()
    const cred = makeCred({
      authServer: 'https://as.example',
      tokenEndpoint: 'https://as.example/token',
      // refreshToken intentionally absent
      credentialIssuer: 'https://issuer.example',
      credentialConfigurationId: 'cfg-1',
      issuerMetadataCache: { credential_issuer: 'https://issuer.example' },
    })

    ;(global as any).fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ access_token: 'at-1', token_type: 'Bearer', expires_in: 60 }),
    })

    const token = await refreshAccessToken({ logger, cred, agentContext: {} as any })

    expect(token?.access_token).toBe('at-1')
    expect((global as any).fetch).toHaveBeenCalledTimes(1)
    const [, init] = (global as any).fetch.mock.calls[0]
    expect(init.credentials).toBe('include')
    expect(String(init.body)).not.toContain('refresh_token=')
  })

  it('persists rotated refresh token when returned', async () => {
    const logger = makeLogger()
    const cred = makeCred({
      authServer: 'https://as.example',
      tokenEndpoint: 'https://as.example/token',
      refreshToken: 'rt-old',
      credentialIssuer: 'https://issuer.example',
      credentialConfigurationId: 'cfg-1',
      issuerMetadataCache: { credential_issuer: 'https://issuer.example' },
    })

    ;(global as any).fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ access_token: 'at-2', refresh_token: 'rt-new', token_type: 'Bearer', expires_in: 60 }),
    })

    await refreshAccessToken({ logger, cred, agentContext: {} as any })

    const meta = getRefreshCredentialMetadata(cred)
    expect(meta?.refreshToken).toBe('rt-new')
  })
})
