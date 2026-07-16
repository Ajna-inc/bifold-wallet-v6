/**
 * AnonCreds OID4VCI offer flow orchestrator (Bifold).
 *
 * Drives offer-resolve → token → blinded request → unblind → store, and
 * returns an `AnonCredsCredentialInfo` shaped record so the rest of the
 * wallet (display, screens) can treat it like any other credential.
 *
 * Spec: docs/specs/anoncreds-oid4vci-profile.md
 */

import type { Agent } from '@credo-ts/core'
import type { OpenId4VciResolvedCredentialOffer } from '@credo-ts/openid4vc'
import {
  buildAnonCredsRequestBody,
  processAnonCredsCredentialResponse,
  type AnonCredsCredentialOffer,
} from './anonCredsHolderClient'

export interface AnonCredsOidcResult {
  /** The wallet's credential id (storeCredential return value). */
  credentialId: string
  /** Issuer + cred-def + schema info, for downstream display. */
  context: {
    credentialIssuer: string
    credentialConfigurationId: string
    credentialDefinitionId: string
    schemaId: string
    revocationRegistryId?: string
  }
  /** The raw response body (for the wire-payload inspector / debugging). */
  rawCredentialResponse: unknown
}

interface ReceiveAnonCredsParams {
  agent: Agent
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer
  credentialConfigurationId: string
  txCode?: string
  /**
   * HTTP transport. Injected so unit tests can stub the network. Returns the
   * parsed JSON body. Should throw on non-2xx with a useful message.
   */
  fetch?: typeof globalThis.fetch
}

const defaultFetch: typeof globalThis.fetch = (...args) => globalThis.fetch(...args)

async function postJson(
  url: string,
  body: unknown,
  bearer: string | undefined,
  fetchImpl: typeof globalThis.fetch,
): Promise<any> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  const text = await res.text()
  let json: any
  try {
    json = text ? JSON.parse(text) : {}
  } catch {
    json = { raw: text }
  }
  if (!res.ok) {
    throw new Error(`POST ${url} → HTTP ${res.status}: ${JSON.stringify(json)}`)
  }
  return json
}

/**
 * Receive a credential whose `format` is `anoncreds`.
 *
 * Implementation notes:
 *   - Token exchange goes through Credo (`requestToken`), so we still get
 *     standard pre-authorized-code + tx_code handling.
 *   - The Token Response carries an `anoncreds_offer` extension (spec §5.1.1)
 *     containing schema_id + cred_def_id + key_correctness_proof + nonce.
 *   - The Credential Endpoint POST is hand-rolled because Credo's holder
 *     module doesn't know `proof_type: "anoncreds"`. The wire body shape
 *     mirrors spec §6.1.
 */
export async function receiveAnonCredsCredentialFromOffer(
  params: ReceiveAnonCredsParams,
): Promise<AnonCredsOidcResult> {
  const { agent, resolvedCredentialOffer, credentialConfigurationId, txCode } = params
  const fetchImpl = params.fetch ?? defaultFetch

  const config = (resolvedCredentialOffer.offeredCredentialConfigurations as Record<string, any>)[
    credentialConfigurationId
  ]
  if (!config) {
    throw new Error(`Credential configuration '${credentialConfigurationId}' not in offer`)
  }
  if (config.format !== 'anoncreds') {
    throw new Error(`Expected format='anoncreds', got '${config.format}'`)
  }

  const credDefId: string = config.anoncreds?.credential_definition?.id
  const schemaId: string = config.anoncreds?.schema?.id
  if (!credDefId || !schemaId) {
    throw new Error('Issuer metadata is missing anoncreds.credential_definition.id / schema.id')
  }

  // 1. Token exchange (Credo handles pre-auth-code + tx_code + DPoP).
  const tokenResponse = (await agent.modules.openid4vc.holder.requestToken({
    resolvedCredentialOffer,
    txCode,
  })) as any

  // The OID4VCI profile extension surfaces the issuer's anoncreds offer
  // object inside the Token Response (spec §5.1.1). It may be on
  // `tokenResponse.anoncredsOffer` (camelCase Credo accessor) or the raw
  // body if available — try both.
  const anoncredsOffer: AnonCredsCredentialOffer | undefined =
    tokenResponse.anoncredsOffer ??
    tokenResponse.anoncreds_offer ??
    tokenResponse.fullResponse?.anoncreds_offer ??
    tokenResponse.fullResponse?.anoncredsOffer
  if (!anoncredsOffer) {
    throw new Error('Token response missing `anoncreds_offer` — issuer is not implementing the AnonCreds OID4VCI profile')
  }

  // 2. Resolve schema + cred-def.
  const credDef = await (agent.modules as any).anoncreds.getCredentialDefinition(credDefId)
  if (!credDef?.credentialDefinition) {
    throw new Error(`Failed to resolve credential definition ${credDefId}`)
  }
  const schemaResult = await (agent.modules as any).anoncreds.getSchema(schemaId)
  if (!schemaResult?.schema) {
    throw new Error(`Failed to resolve schema ${schemaId}`)
  }

  // 3. Build the blinded credential request.
  const { wireBody, credentialRequestMetadata } = await buildAnonCredsRequestBody({
    agent,
    credentialConfigurationId,
    credentialDefinition: credDef.credentialDefinition,
    anoncredsOffer,
    cNonce: tokenResponse.cNonce,
  })

  // 4. POST to the Credential Endpoint.
  const credentialEndpoint =
    (resolvedCredentialOffer.metadata as any).credentialIssuer.credential_endpoint
  const credentialResponse = await postJson(
    credentialEndpoint,
    wireBody,
    tokenResponse.accessToken,
    fetchImpl,
  )
  if (credentialResponse.format !== 'anoncreds') {
    throw new Error(`Expected anoncreds response, got format='${credentialResponse.format}'`)
  }

  // 5. Unblind + store.
  const { credentialId } = await processAnonCredsCredentialResponse({
    agent,
    credential: credentialResponse.credential,
    credentialRequestMetadata,
    credentialDefinition: credDef.credentialDefinition,
    credentialDefinitionId: credDefId,
    schema: schemaResult.schema,
    revocationRegistry:
      credentialResponse.credential.rev_reg_id && credentialResponse.credential.rev_reg
        ? {
            id: credentialResponse.credential.rev_reg_id,
            definition: credentialResponse.credential.rev_reg,
          }
        : undefined,
  })

  return {
    credentialId,
    context: {
      credentialIssuer: resolvedCredentialOffer.credentialOfferPayload.credential_issuer,
      credentialConfigurationId,
      credentialDefinitionId: credDefId,
      schemaId,
      revocationRegistryId: credentialResponse.credential.rev_reg_id,
    },
    rawCredentialResponse: credentialResponse,
  }
}
