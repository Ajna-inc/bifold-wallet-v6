/**
 * Bifold AnonCreds OID4VCI holder client — unit tests.
 *
 * Tests the wire shape produced by buildAnonCredsRequestBody and the input
 * validation guards. The Credo holder service is stubbed via a fake
 * dependency manager, so these tests don't need a real wallet.
 */

// Mock the @credo-ts/anoncreds package — we only need the
// AnonCredsHolderServiceSymbol identity here. The real package is an ESM
// bundle that Jest can't load without extra transform config.
const FakeHolderServiceSymbol = Symbol.for('AnonCredsHolderService.test')
jest.mock('@credo-ts/anoncreds', () => ({
  AnonCredsHolderServiceSymbol: FakeHolderServiceSymbol,
}))

import {
  buildAnonCredsRequestBody,
  ensureLinkSecret,
  processAnonCredsCredentialResponse,
} from '../../src/modules/openid/anonCredsHolderClient'
const AnonCredsHolderServiceSymbol = FakeHolderServiceSymbol

function makeAgentStub(holderService: any, modules: any = {}) {
  return {
    context: { stub: true },
    dependencyManager: {
      resolve: (sym: any) => {
        if (sym === AnonCredsHolderServiceSymbol) return holderService
        throw new Error(`Unexpected resolve(${String(sym)})`)
      },
    },
    modules: {
      anoncreds: {
        getLinkSecretIds: jest.fn(async () => modules.linkSecretIds ?? []),
        createLinkSecret: jest.fn(async () => modules.newLinkSecretId ?? 'ls-1'),
      },
    },
  } as any
}

describe('ensureLinkSecret', () => {
  it('returns the existing default link secret if present', async () => {
    const agent = makeAgentStub({}, { linkSecretIds: ['existing'] })
    expect(await ensureLinkSecret(agent)).toBe('existing')
    expect(agent.modules.anoncreds.createLinkSecret).not.toHaveBeenCalled()
  })

  it('creates a new link secret when none exists', async () => {
    const agent = makeAgentStub({}, { linkSecretIds: [], newLinkSecretId: 'fresh' })
    expect(await ensureLinkSecret(agent)).toBe('fresh')
    expect(agent.modules.anoncreds.createLinkSecret).toHaveBeenCalled()
  })
})

describe('buildAnonCredsRequestBody', () => {
  const offer = {
    schema_id: 'did:example:1',
    cred_def_id: 'did:example:2',
    nonce: '12345',
    key_correctness_proof: { c: '0' },
  }
  const credDef = { issuerId: 'did:example:0', type: 'CL' as const, tag: 'default' }

  function holderStub() {
    return {
      createCredentialRequest: jest.fn(async (_ctx: any, args: any) => ({
        credentialRequest: {
          cred_def_id: args.credentialOffer.cred_def_id,
          blinded_ms: { u: '1', hidden_attributes: ['master_secret'], committed_attributes: {} },
          blinded_ms_correctness_proof: { c: '2' },
          nonce: args.credentialOffer.nonce,
        },
        credentialRequestMetadata: { link_secret_name: args.linkSecretId, nonce: args.credentialOffer.nonce },
      })),
    }
  }

  it('produces a wire body with proof_type=anoncreds and the blinded ms', async () => {
    const holder = holderStub()
    const agent = makeAgentStub(holder, { linkSecretIds: ['ls-existing'] })

    const result = await buildAnonCredsRequestBody({
      agent,
      credentialConfigurationId: 'UniversityDegree_AnonCreds',
      credentialDefinition: credDef,
      anoncredsOffer: offer,
      cNonce: '12345',
    })

    expect(result.wireBody.format).toBe('anoncreds')
    expect(result.wireBody.credential_identifier).toBe('UniversityDegree_AnonCreds')
    expect(result.wireBody.proof.proof_type).toBe('anoncreds')
    expect(result.wireBody.proof.anoncreds.cred_def_id).toBe(offer.cred_def_id)
    expect(result.wireBody.proof.anoncreds.nonce).toBe('12345')
    expect(result.wireBody.proof.anoncreds.blinded_ms).toBeDefined()
    expect(result.wireBody.proof.anoncreds.blinded_ms_correctness_proof).toBeDefined()
    expect(result.linkSecretId).toBe('ls-existing')

    // Holder service must receive the offer (with the synced nonce)
    expect(holder.createCredentialRequest).toHaveBeenCalledWith(
      agent.context,
      expect.objectContaining({
        credentialOffer: offer,
        credentialDefinition: credDef,
        linkSecretId: 'ls-existing',
      }),
    )
  })

  it('refuses to build a request when c_nonce mismatches the anoncreds_offer nonce', async () => {
    const holder = holderStub()
    const agent = makeAgentStub(holder, { linkSecretIds: ['ls-existing'] })

    await expect(
      buildAnonCredsRequestBody({
        agent,
        credentialConfigurationId: 'cfg',
        credentialDefinition: credDef,
        anoncredsOffer: offer, // nonce '12345'
        cNonce: '99999',
      }),
    ).rejects.toThrow(/must equal token c_nonce/)

    expect(holder.createCredentialRequest).not.toHaveBeenCalled()
  })

  it('falls back to creating a link secret if none exists', async () => {
    const holder = holderStub()
    const agent = makeAgentStub(holder, { linkSecretIds: [], newLinkSecretId: 'newly-created' })

    const result = await buildAnonCredsRequestBody({
      agent,
      credentialConfigurationId: 'cfg',
      credentialDefinition: credDef,
      anoncredsOffer: offer,
      cNonce: '12345',
    })

    expect(agent.modules.anoncreds.createLinkSecret).toHaveBeenCalled()
    expect(result.linkSecretId).toBe('newly-created')
  })
})

describe('processAnonCredsCredentialResponse', () => {
  it('forwards storeCredential and returns the wallet id', async () => {
    const holder = {
      storeCredential: jest.fn(async () => 'wallet-cred-id-123'),
    }
    const agent = makeAgentStub(holder)
    const credential = { schema_id: 's', cred_def_id: 'c', values: {}, signature: {}, signature_correctness_proof: {} }
    const credentialDefinition = { type: 'CL' }
    const schema = { name: 'degree', version: '1.0', attrNames: [] }

    const out = await processAnonCredsCredentialResponse({
      agent,
      credential,
      credentialRequestMetadata: { link_secret_name: 'ls', nonce: '12345' },
      credentialDefinition,
      credentialDefinitionId: 'cred-def',
      schema,
    })

    expect(out.credentialId).toBe('wallet-cred-id-123')
    expect(holder.storeCredential).toHaveBeenCalledWith(
      agent.context,
      expect.objectContaining({
        credential,
        credentialDefinitionId: 'cred-def',
        schema,
      }),
    )
  })
})
