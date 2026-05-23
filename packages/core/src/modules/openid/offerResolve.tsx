import {
  OpenId4VcCredentialHolderBinding,
  OpenId4VciCredentialBindingOptions,
  OpenId4VciCredentialFormatProfile,
  OpenId4VciRequestTokenResponse,
  OpenId4VciResolvedCredentialOffer,
} from '@credo-ts/openid4vc'
import {
  Agent,
  DidJwk,
  Kms,
  MdocRecord,
  SdJwtVcRecord,
  W3cCredentialRecord,
  W3cV2CredentialRecord,
} from '@credo-ts/core'
import { EddsaRdfc2022Cryptosuite } from '@ajna-inc/openbadges'
import {
  extractOpenId4VcCredentialMetadata,
  setOpenId4VcCredentialMetadata,
  temporaryMetaVanillaObject,
} from './metadata'
import { installJsonLdRnLoader } from './jsonldRnPolyfill'
import {
  receiveAnonCredsCredentialFromOffer,
  type AnonCredsOidcResult,
} from './anonCredsOfferFlow'

/**
 * Tagged result for AnonCreds OID4VCI issuance. Returned in lieu of a
 * SdJwtVcRecord/MdocRecord/W3cCredentialRecord so callers can dispatch.
 *
 * Spec: docs/specs/anoncreds-oid4vci-profile.md
 */
export interface AnonCredsOpenId4VciResult {
  type: 'anoncreds'
  result: AnonCredsOidcResult
}

export const resolveOpenId4VciOffer = async ({
  agent,
  data,
  uri,
  authorization,
}: {
  agent: Agent
  // Either data itself (the offer) or uri can be passed
  data?: string
  uri?: string
  fetchAuthorization?: boolean
  authorization?: { clientId: string; redirectUri: string }
}): Promise<OpenId4VciResolvedCredentialOffer> => {
  let offerUri = uri

  if (!offerUri && data) {
    // FIXME: Credo only support credential offer string, but we already parsed it before. So we construct an offer here
    // but in the future we need to support the parsed offer in Credo directly
    offerUri = `openid-credential-offer://credential_offer=${encodeURIComponent(JSON.stringify(data))}`
  } else if (!offerUri) {
    throw new Error('either data or uri must be provided')
  }

  agent.config.logger.info(`Receiving openid uri ${offerUri}`, {
    offerUri,
    data: data,
    uri: offerUri,
  })

  const resolvedCredentialOffer = await agent.modules.openid4vc.holder.resolveCredentialOffer(offerUri)

  if (authorization) {
    throw new Error('Authorization flow is not supported yet as of Credo 0.5.13')
  }

  return resolvedCredentialOffer
}

export async function acquirePreAuthorizedAccessToken({
  agent,
  resolvedCredentialOffer,
  txCode,
}: {
  agent: Agent
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer
  txCode?: string
}): Promise<OpenId4VciRequestTokenResponse> {
  return await agent.modules.openid4vc.holder.requestToken({
    resolvedCredentialOffer,
    txCode,
  })
}

export const customCredentialBindingResolver = async ({
  agent,
  resolvedCredentialOffer: _resolvedCredentialOffer,
  pidSchemes,
  ...options
}: OpenId4VciCredentialBindingOptions & {
  agent: Agent
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer
  pidSchemes?: { sdJwtVcVcts: Array<string>; msoMdocDoctypes: Array<string> }
}): Promise<OpenId4VcCredentialHolderBinding> => {
  // First, we try to pick a did method
  // Prefer did:jwk, otherwise use did:key, otherwise use undefined
  let didMethod: 'key' | 'jwk' | undefined =
    options.supportsAllDidMethods || options.supportedDidMethods?.includes('did:jwk')
      ? 'jwk'
      : options.supportedDidMethods?.includes('did:key')
      ? 'key'
      : undefined

  // If supportedDidMethods is undefined, and supportsJwk is false, we will default to did:key
  // this is important as part of MATTR launchpad support which MUST use did:key but doesn't
  // define which did methods they support
  if (!options.supportedDidMethods && !options.supportsJwk) {
    didMethod = 'key'
  }

  const offeredCredentialConfiguration = options.credentialConfiguration

  const shouldKeyBeHardwareBackedForMsoMdoc =
    offeredCredentialConfiguration?.format === OpenId4VciCredentialFormatProfile.MsoMdoc &&
    pidSchemes?.msoMdocDoctypes.includes(offeredCredentialConfiguration.doctype)

  const shouldKeyBeHardwareBackedForSdJwtVc =
    offeredCredentialConfiguration?.format === 'vc+sd-jwt' &&
    (offeredCredentialConfiguration.vct
      ? pidSchemes?.sdJwtVcVcts.includes(offeredCredentialConfiguration.vct)
      : false)

  const shouldKeyBeHardwareBacked = shouldKeyBeHardwareBackedForSdJwtVc || shouldKeyBeHardwareBackedForMsoMdoc

  // NOTE: Credo 0.6.x moved key creation to KMS.
  // We select a signature algorithm based on what the issuer supports, then create a key for it.
  const supportedAlgorithms: Kms.KnownJwaSignatureAlgorithm[] = [
    ...(options.proofTypes?.jwt?.supportedSignatureAlgorithms ?? []),
    ...(options.proofTypes?.attestation?.supportedSignatureAlgorithms ?? []),
  ]
  const algorithm: Kms.KnownJwaSignatureAlgorithm = supportedAlgorithms[0] ?? 'EdDSA'

  // TODO: map shouldKeyBeHardwareBacked to a KMS backend (if/when we configure one)
  void shouldKeyBeHardwareBacked

  const createKeyType =
    algorithm === 'ES256'
      ? ({ kty: 'EC', crv: 'P-256' } as const)
      : ({ kty: 'OKP', crv: 'Ed25519' } as const)

  if (didMethod) {
    const didResult = await agent.dids.create({
      method: didMethod,
      options: {
        createKey: {
          type: createKeyType,
        },
      },
    })

    if (didResult.didState.state !== 'finished') {
      throw new Error('DID creation failed.')
    }

    let verificationMethodId: string
    const did = didResult.didState.did
    if (didMethod === 'jwk') {
      const didJwk = DidJwk.fromDid(did)
      verificationMethodId = didJwk.verificationMethodId
    } else {
      verificationMethodId = `${did}#${did.split('did:key:')[1]}`
    }

    return {
      didUrls: [verificationMethodId],
      method: 'did',
    }
  }

  // Otherwise we also support plain jwk for sd-jwt only
  if (
    options.supportsJwk &&
    (options.credentialFormat === OpenId4VciCredentialFormatProfile.SdJwtVc ||
      options.credentialFormat === OpenId4VciCredentialFormatProfile.MsoMdoc)
  ) {
    const { publicJwk } = await agent.kms.createKeyForSignatureAlgorithm({ algorithm })
    return {
      method: 'jwk',
      keys: [Kms.PublicJwk.fromPublicJwk(publicJwk)],
    }
  }

  throw new Error(
    `No supported binding method could be found. Supported methods are did:key and did:jwk, or plain jwk for sd-jwt/mdoc. Issuer supports ${
      options.supportsJwk ? 'jwk, ' : ''
    }${options.supportedDidMethods?.join(', ') ?? 'Unknown'}`
  )
}

export const receiveCredentialFromOpenId4VciOffer = async ({
  agent,
  resolvedCredentialOffer,
  tokenResponse,
  credentialConfigurationIdsToRequest,
  clientId,
  pidSchemes,
}: {
  agent: Agent
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer
  tokenResponse: OpenId4VciRequestTokenResponse
  credentialConfigurationIdsToRequest?: string[]
  clientId?: string
  pidSchemes?: { sdJwtVcVcts: Array<string>; msoMdocDoctypes: Array<string> }
}) => {
  const offeredCredentialConfigurationIds = Object.keys(resolvedCredentialOffer.offeredCredentialConfigurations)
  const credentialConfigurationIds = credentialConfigurationIdsToRequest ?? [offeredCredentialConfigurationIds[0]]

  if (credentialConfigurationIds.some((id) => !resolvedCredentialOffer.offeredCredentialConfigurations[id])) {
    throw new Error(
      `Parameter 'credentialConfigurationIdsToRequest' with values ${credentialConfigurationIdsToRequest} is not a credential_configuration_id in the credential offer.`
    )
  }

  const { credentials } = await agent.modules.openid4vc.holder.requestCredentials({
    resolvedCredentialOffer,
    accessToken: tokenResponse.accessToken,
    cNonce: tokenResponse.cNonce,
    dpop: tokenResponse.dpop,
    clientId,
    credentialConfigurationIds,
    verifyCredentialStatus: false,
    allowedProofOfPossessionSignatureAlgorithms: [
      // NOTE: MATTR launchpad for JFF MUST use EdDSA. So it is important that the default (first allowed one)
      // is EdDSA. The list is ordered by preference, so if no suites are defined by the issuer, the first one
      // will be used
      'EdDSA',
      'ES256',
    ],
    credentialBindingResolver: async ({
      supportedDidMethods,
      supportsAllDidMethods,
      supportsJwk,
      credentialFormat,
      credentialConfigurationId,
      credentialConfiguration,
      proofTypes,
      metadata,
      issuerMaxBatchSize,
      agentContext,
      cNonce,
    }: OpenId4VciCredentialBindingOptions) => {
      return customCredentialBindingResolver({
        agent,
        supportedDidMethods,
        supportsAllDidMethods,
        supportsJwk,
        credentialFormat,
        credentialConfigurationId,
        credentialConfiguration,
        proofTypes,
        metadata,
        issuerMaxBatchSize,
        agentContext,
        cNonce,
        resolvedCredentialOffer,
        pidSchemes,
      })
    },
  })

  // We only support one credential for now
  const [firstCredential] = credentials

  if (!firstCredential)
    throw new Error('Error retrieving credential using pre authorized flow: firstCredential undefined!.')

  const record: SdJwtVcRecord | W3cCredentialRecord | MdocRecord | W3cV2CredentialRecord = firstCredential.record

  if (firstCredential.notificationId) {
    temporaryMetaVanillaObject.notification = {
      notificationId: firstCredential.notificationId,
      metadata: resolvedCredentialOffer.metadata,
    }
  }

  if (record instanceof W3cV2CredentialRecord) {
    // W3cV2CredentialRecord proof integrity is verified by the Credo framework
    // during requestCredentials. Our custom eddsa-rdfc-2022 check below applies
    // only to the legacy W3cCredentialRecord path.
    agent.config.logger.warn(
      'Received W3cV2CredentialRecord — DataIntegrityProof verified by Credo only; custom eddsa-rdfc-2022 check skipped.'
    )
  }

  if (record instanceof W3cCredentialRecord) {
    const ldpCredential = record.firstCredential as any
    const proof = ldpCredential?.proof
    const rawProof = Array.isArray(proof) ? proof[0] : proof

    const proofType = Array.isArray(proof) ? proof[0]?.type : proof?.type
    if (proofType === 'DataIntegrityProof' && rawProof?.cryptosuite === 'eddsa-rdfc-2022') {
      if (!rawProof.verificationMethod) {
        throw new Error('DataIntegrityProof: missing verificationMethod in proof')
      }

      // Fix 1: verificationMethod DID must match the credential issuer
      const vmDid = rawProof.verificationMethod.split('#')[0]
      const credentialIssuer =
        typeof ldpCredential.issuer === 'string' ? ldpCredential.issuer : ldpCredential.issuer?.id
      if (!credentialIssuer || vmDid !== credentialIssuer) {
        throw new Error(
          `DataIntegrityProof: verificationMethod DID (${vmDid}) does not match credential issuer (${credentialIssuer})`
        )
      }

      // Fix 2: proof purpose must be assertionMethod
      if (rawProof.proofPurpose && rawProof.proofPurpose !== 'assertionMethod') {
        throw new Error(
          `DataIntegrityProof: invalid proofPurpose "${rawProof.proofPurpose}", expected "assertionMethod"`
        )
      }

      const didDocument = await agent.dids.resolveDidDocument(vmDid)

      // Fix 2 (cont): verificationMethod must be listed under assertionMethod in the DID document
      const assertionMethods: string[] = (didDocument.assertionMethod ?? []).map((am: any) =>
        typeof am === 'string' ? am : am?.id
      )
      if (!assertionMethods.includes(rawProof.verificationMethod)) {
        throw new Error(
          `DataIntegrityProof: verificationMethod "${rawProof.verificationMethod}" is not listed under assertionMethod in the issuer DID document`
        )
      }

      const vm = didDocument.dereferenceVerificationMethod(rawProof.verificationMethod) as any
      // Prefer publicKeyMultibase; fall back to fingerprint for did:key Ed25519 VMs
      const publicKeyMultibase: string | undefined = vm?.publicKeyMultibase

      if (!publicKeyMultibase) {
        throw new Error(`DataIntegrityProof: cannot resolve publicKeyMultibase for ${rawProof.verificationMethod}`)
      }

      installJsonLdRnLoader()

      const credentialJson = ldpCredential?.jsonCredential ?? ldpCredential
      const suite = new EddsaRdfc2022Cryptosuite()
      const result = await suite.verify({
        document: credentialJson,
        proof: rawProof,
        publicKeyMultibase,
        useNetworkContexts: true,
      })

      if (!result.verified) {
        throw new Error(`DataIntegrityProof verification failed (eddsa-rdfc-2022): ${(result as any).error ?? 'invalid signature'}`)
      }
    }
  }

  const openId4VcMetadata = extractOpenId4VcCredentialMetadata(
    firstCredential.credentialConfiguration,
    {
      id: resolvedCredentialOffer.credentialOfferPayload.credential_issuer,
      display: resolvedCredentialOffer.metadata.credentialIssuer.display,
    },
    firstCredential.credentialConfigurationId
  )

  setOpenId4VcCredentialMetadata(record, openId4VcMetadata)

  return record
}

/**
 * Returns true when the resolved offer's first (or specified) credential
 * configuration is the AnonCreds format profile.
 *
 * Use this to route between `receiveCredentialFromOpenId4VciOffer` (the
 * standard JWT/SD-JWT/mdoc path) and `receiveAnonCredsOpenId4VciOffer`
 * below.
 */
export function isAnonCredsOffer(
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer,
  credentialConfigurationId?: string,
): boolean {
  const ids = Object.keys(resolvedCredentialOffer.offeredCredentialConfigurations)
  const id = credentialConfigurationId ?? ids[0]
  const cfg = resolvedCredentialOffer.offeredCredentialConfigurations[id] as any
  return cfg?.format === 'anoncreds'
}

/**
 * AnonCreds OID4VCI variant of `receiveCredentialFromOpenId4VciOffer`.
 *
 * Returns a tagged result instead of a Credo credential record because
 * AnonCreds credentials live in their own repository
 * (`AnonCredsCredentialRepository`) — there is no shared "record" interface
 * with SD-JWT/mdoc. Screens dispatch on the tag.
 *
 * Spec: docs/specs/anoncreds-oid4vci-profile.md (this profile is non-
 * standard; defined and reference-implemented in ESSI Studio).
 */
export async function receiveAnonCredsOpenId4VciOffer({
  agent,
  resolvedCredentialOffer,
  credentialConfigurationIdsToRequest,
  txCode,
}: {
  agent: Agent
  resolvedCredentialOffer: OpenId4VciResolvedCredentialOffer
  credentialConfigurationIdsToRequest?: string[]
  txCode?: string
}): Promise<AnonCredsOpenId4VciResult> {
  const offeredIds = Object.keys(resolvedCredentialOffer.offeredCredentialConfigurations)
  const id = credentialConfigurationIdsToRequest?.[0] ?? offeredIds[0]
  const result = await receiveAnonCredsCredentialFromOffer({
    agent,
    resolvedCredentialOffer,
    credentialConfigurationId: id,
    txCode,
  })
  return { type: 'anoncreds', result }
}
