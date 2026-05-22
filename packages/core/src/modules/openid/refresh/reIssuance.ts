import {
  Agent,
  MdocRecord,
  SdJwtVcRecord,
  W3cCredentialRecord,
  W3cV2CredentialRecord,
} from '@credo-ts/core'
import { RefreshResponse } from '../types'
import {
  OpenId4VciCredentialBindingOptions,
  OpenId4VciResolvedCredentialOffer,
} from '@credo-ts/openid4vc'
import { customCredentialBindingResolver } from '../offerResolve'
import { BifoldLogger } from '../../../services/logger'
import {
  extractOpenId4VcCredentialMetadata,
  getRefreshCredentialMetadata,
  setOpenId4VcCredentialMetadata,
  setRefreshCredentialMetadata,
} from '../metadata'
import { RefreshStatus } from './types'

type ReissueWithAccessTokenInput = {
  agent: Agent
  logger: BifoldLogger
  record?: SdJwtVcRecord | W3cCredentialRecord | MdocRecord | W3cV2CredentialRecord
  tokenResponse: RefreshResponse
  resolvedOffer?: OpenId4VciResolvedCredentialOffer
  clientId?: string
  // optional: pass to your resolver if you need PID schemes again
  pidSchemes?: { sdJwtVcVcts: string[]; msoMdocDoctypes: string[] }
}

export async function reissueCredentialWithAccessToken({
  agent,
  logger,
  record,
  tokenResponse,
  clientId,
  pidSchemes,
}: ReissueWithAccessTokenInput): Promise<W3cCredentialRecord | SdJwtVcRecord | MdocRecord | W3cV2CredentialRecord | undefined> {
  if (!record) {
    throw new Error('No credential record provided for re-issuance.')
  }

  const refreshMetaData = getRefreshCredentialMetadata(record)
  if (!refreshMetaData) {
    throw new Error('No refresh metadata found on the record for re-issuance.')
  }
  const { credentialConfigurationId, resolvedCredentialOffer } = refreshMetaData

  if (!resolvedCredentialOffer) {
    throw new Error('No resolved credential offer found in the refresh metadata for re-issuance.')
  }

  if (!tokenResponse.access_token) {
    throw new Error('No access token found in the token response for re-issuance.')
  }

  logger.info('*** Starting to get new credential via re-issuance flow ***')
  // Request a **new** credential using the *existing* configuration id
  const { credentials } = await agent.modules.openid4vc.holder.requestCredentials({
    resolvedCredentialOffer,
    accessToken: tokenResponse.access_token,
    cNonce: tokenResponse.c_nonce,
    clientId,
    credentialConfigurationIds: [credentialConfigurationId],
    verifyCredentialStatus: false, // you’ll check after storing
    allowedProofOfPossessionSignatureAlgorithms: ['EdDSA', 'Ed25519', 'ES256'],
    credentialBindingResolver: async (opts: OpenId4VciCredentialBindingOptions) => {
      return customCredentialBindingResolver({
        agent,
        resolvedCredentialOffer,
        pidSchemes,
        ...opts,
      })
    },
  })

  logger.info('*** New credential received via re-issuance flow ***.')

  // Normalize to your local record types
  const [firstCredential] = credentials
  if (!firstCredential) {
    throw new Error('Issuer returned empty or malformed credential on re-issuance.')
  }

  const newRecord = firstCredential.record

  const openId4VcMetadata = extractOpenId4VcCredentialMetadata(
    firstCredential.credentialConfiguration,
    {
      id: resolvedCredentialOffer.credentialOfferPayload.credential_issuer,
      display: resolvedCredentialOffer.metadata.credentialIssuer.display,
    },
    firstCredential.credentialConfigurationId
  )

  setOpenId4VcCredentialMetadata(newRecord, openId4VcMetadata)

  setRefreshCredentialMetadata(newRecord, {
    ...refreshMetaData,
    refreshToken: tokenResponse.refresh_token || refreshMetaData.refreshToken,
    lastCheckedAt: Date.now(),
    lastCheckResult: RefreshStatus.Valid,
  })

  return newRecord
}
