/**
 * AnonCreds OID4VCI holder client (Bifold).
 *
 * Implements the wallet-side wire protocol from
 * docs/specs/anoncreds-oid4vci-profile.md (ESSI Studio).
 *
 * Why we route around `agent.modules.openid4vc.holder.requestCredentials`:
 *   Credo 0.6.1's holder service only emits JWT-style key-binding proofs.
 *   AnonCreds requires a blinded link-secret commitment (`proof_type:
 *   "anoncreds"`), so we build the credential request and POST it directly.
 *   When upstream Credo gains a credential-format-service plugin point, the
 *   bypass can be removed.
 */

import type { Agent } from '@credo-ts/core'

// The symbol is loaded lazily so unit tests that mock @credo-ts/anoncreds
// don't need to resolve the package's ESM bundle eagerly.
function getHolderServiceSymbol(): symbol {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('@credo-ts/anoncreds')
  return mod.AnonCredsHolderServiceSymbol as symbol
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = Record<string, unknown>

export interface AnonCredsCredentialOffer {
  schema_id: string
  cred_def_id: string
  nonce: string
  key_correctness_proof: Json
}

export interface AnonCredsCredentialRequestWire {
  prover_did?: string
  entropy?: string
  cred_def_id: string
  blinded_ms: Json
  blinded_ms_correctness_proof: Json
  nonce: string
}

export interface BuildRequestParams {
  agent: Agent
  credentialConfigurationId: string
  credentialDefinition: Json
  anoncredsOffer: AnonCredsCredentialOffer
  /** The c_nonce returned from the OID4VCI Token Endpoint. MUST equal anoncredsOffer.nonce. */
  cNonce: string
  linkSecretId?: string
}

export interface BuildRequestResult {
  /** POST this body to the OID4VCI Credential Endpoint per spec §6.1. */
  wireBody: {
    format: 'anoncreds'
    credential_identifier: string
    proof: { proof_type: 'anoncreds'; anoncreds: AnonCredsCredentialRequestWire }
  }
  credentialRequest: AnonCredsCredentialRequestWire
  /** Opaque holder state — keep until the credential response arrives. */
  credentialRequestMetadata: Json
  linkSecretId: string
}

/**
 * Ensure a default link secret exists, returning its id.
 */
export async function ensureLinkSecret(agent: Agent): Promise<string> {
  const ids = await (agent.modules as any).anoncreds.getLinkSecretIds()
  if (ids.length > 0) return ids[0]
  return (agent.modules as any).anoncreds.createLinkSecret({ setAsDefault: true })
}

/**
 * Build the wire body for a Credential Request with `proof_type: "anoncreds"`.
 */
export async function buildAnonCredsRequestBody(
  params: BuildRequestParams,
): Promise<BuildRequestResult> {
  const { agent, anoncredsOffer, cNonce, credentialConfigurationId, credentialDefinition } = params

  if (anoncredsOffer.nonce !== cNonce) {
    throw new Error(
      `anoncreds_offer.nonce (${anoncredsOffer.nonce}) must equal token c_nonce (${cNonce}); refusing to build request`,
    )
  }

  const linkSecretId = params.linkSecretId ?? (await ensureLinkSecret(agent))
  const holderService = agent.dependencyManager.resolve<any>(getHolderServiceSymbol() as never)

  const { credentialRequest, credentialRequestMetadata } = await holderService.createCredentialRequest(
    agent.context,
    {
      credentialOffer: anoncredsOffer,
      credentialDefinition,
      linkSecretId,
    },
  )

  return {
    wireBody: {
      format: 'anoncreds',
      credential_identifier: credentialConfigurationId,
      proof: { proof_type: 'anoncreds', anoncreds: credentialRequest },
    },
    credentialRequest,
    credentialRequestMetadata,
    linkSecretId,
  }
}

export interface ProcessResponseParams {
  agent: Agent
  credential: Json
  credentialRequestMetadata: Json
  credentialDefinition: Json
  credentialDefinitionId: string
  schema: Json
  revocationRegistry?: { id: string; definition: Json }
  credentialId?: string
}

/**
 * Unblind and store the credential. Returns the wallet credential id.
 */
export async function processAnonCredsCredentialResponse(
  params: ProcessResponseParams,
): Promise<{ credentialId: string }> {
  const holderService = params.agent.dependencyManager.resolve<any>(getHolderServiceSymbol() as never)
  const credentialId = await holderService.storeCredential(params.agent.context, {
    credential: params.credential,
    credentialRequestMetadata: params.credentialRequestMetadata,
    credentialDefinition: params.credentialDefinition,
    credentialDefinitionId: params.credentialDefinitionId,
    schema: params.schema,
    revocationRegistry: params.revocationRegistry,
    credentialId: params.credentialId,
  })
  return { credentialId }
}
