import type {
  CredentialDisplay,
  CredentialIssuerDisplay,
  JffW3cCredentialJson,
  OpenId4VcCredentialMetadata,
  W3cCredentialDisplay,
  W3cCredentialJson,
} from './types'
import {
  ClaimFormat,
  Hasher,
  JsonTransformer,
  Mdoc,
  MdocRecord,
  SdJwtVcRecord,
  TypedArrayEncoder,
  W3cCredentialRecord,
  W3cV2CredentialRecord,
} from '@credo-ts/core'
import { decodeSdJwtSync, getClaimsSync } from '@sd-jwt/decode'
import { CredentialForDisplayId } from './types'
import { detectImageMimeType, formatDate, getHostNameFromUrl, isDateString, sanitizeString } from './utils/utils'
import { getOpenId4VcCredentialMetadata } from './metadata'

type JwkJson = Record<string, unknown>

const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

function findDisplay<Display extends { locale?: string }>(display?: unknown): Display | undefined {
  if (!Array.isArray(display)) return undefined
  const displayItems = display as Display[]

  let item = displayItems.find((d) => d.locale?.startsWith('en-'))
  if (!item) item = displayItems.find((d) => !d.locale)
  if (!item) item = displayItems[0]

  return item
}

type OpenIdDisplayImage = {
  url?: unknown
  uri?: unknown
  alt_text?: unknown
}

type OpenIdIssuerDisplayItem = {
  locale?: string
  name?: unknown
  logo?: unknown
}

type OpenIdCredentialDisplayItem = {
  locale?: string
  name?: unknown
  description?: unknown
  text_color?: unknown
  background_color?: unknown
  background_image?: unknown
  logo?: unknown
  primary_overlay_attribute?: unknown
}

function getOpenId4VcIssuerDisplay(openId4VcMetadata?: OpenId4VcCredentialMetadata | null): CredentialIssuerDisplay {
  const issuerDisplay: Partial<CredentialIssuerDisplay> = {}

  // Try to extract from openid metadata first
  if (openId4VcMetadata) {
    const openidIssuerDisplay = findDisplay<OpenIdIssuerDisplayItem>(openId4VcMetadata.issuer.display)

    if (openidIssuerDisplay) {
      issuerDisplay.name = asString(openidIssuerDisplay.name)

      if (openidIssuerDisplay.logo) {
        const logo = openidIssuerDisplay.logo as OpenIdDisplayImage
        issuerDisplay.logo = {
          url: asString(logo.url) ?? asString(logo.uri),
          altText: asString(logo.alt_text),
        }
      }
    }

    // If the credentialDisplay contains a logo, and the issuerDisplay does not, use the logo from the credentialDisplay
    const openidCredentialDisplay = findDisplay<OpenIdCredentialDisplayItem>(openId4VcMetadata.credential.display)
    if (openidCredentialDisplay && !issuerDisplay.logo && openidCredentialDisplay.logo) {
      const logo = openidCredentialDisplay.logo as OpenIdDisplayImage
      issuerDisplay.logo = {
        url: asString(logo.url) ?? asString(logo.uri),
        altText: asString(logo.alt_text),
      }
    }
  }

  // Last fallback: use issuer id from openid4vc
  if (!issuerDisplay.name && openId4VcMetadata?.issuer.id) {
    issuerDisplay.name = getHostNameFromUrl(openId4VcMetadata.issuer.id)
  }

  if (openId4VcMetadata?.issuer.id) {
    issuerDisplay.domain = getHostNameFromUrl(openId4VcMetadata.issuer.id)
  }

  return {
    ...issuerDisplay,
    name: issuerDisplay.name ?? 'Unknown',
  }
}

function getIssuerDisplay(metadata: OpenId4VcCredentialMetadata | null | undefined): Partial<CredentialIssuerDisplay> {
  const issuerDisplay: Partial<CredentialIssuerDisplay> = {}
  // Try to extract from openid metadata first
  const openidIssuerDisplay = findDisplay<OpenIdIssuerDisplayItem>(metadata?.issuer.display)
  issuerDisplay.name = asString(openidIssuerDisplay?.name)
  issuerDisplay.logo = openidIssuerDisplay?.logo && typeof openidIssuerDisplay.logo === 'object'
    ? {
        url: asString((openidIssuerDisplay.logo as OpenIdDisplayImage).url) ?? asString((openidIssuerDisplay.logo as OpenIdDisplayImage).uri),
        altText: asString((openidIssuerDisplay.logo as OpenIdDisplayImage).alt_text),
      }
    : undefined

  // If the credentialDisplay contains a logo, and the issuerDisplay does not, use the logo from the credentialDisplay
  const openidCredentialDisplay = findDisplay<OpenIdCredentialDisplayItem>(metadata?.credential.display)
  if (openidCredentialDisplay && !issuerDisplay.logo && openidCredentialDisplay.logo) {
    const logo = openidCredentialDisplay.logo as OpenIdDisplayImage
    issuerDisplay.logo = {
      url: asString(logo.url) ?? asString(logo.uri),
      altText: asString(logo.alt_text),
    }
  }

  return issuerDisplay
}

function processIssuerDisplay(
  metadata: OpenId4VcCredentialMetadata | null | undefined,
  issuerDisplay: Partial<CredentialIssuerDisplay>
): CredentialIssuerDisplay {
  // Last fallback: use issuer id from openid4vc
  if (!issuerDisplay.name && metadata?.issuer.id) {
    issuerDisplay.name = getHostNameFromUrl(metadata.issuer.id)
  }

  return {
    ...issuerDisplay,
    name: issuerDisplay.name ?? 'Unknown',
  }
}

function getW3cIssuerDisplay(
  credential: W3cCredentialJson,
  openId4VcMetadata?: OpenId4VcCredentialMetadata | null
): CredentialIssuerDisplay {
  const issuerDisplay: Partial<CredentialIssuerDisplay> = getIssuerDisplay(openId4VcMetadata)

  // If openid metadata is not available, try to extract display metadata from the credential based on JFF metadata
  const jffCredential = credential as JffW3cCredentialJson
  const issuerJson = typeof jffCredential.issuer === 'string' ? undefined : jffCredential.issuer

  // Issuer Display from JFF
  if (!issuerDisplay.logo || !issuerDisplay.logo.url) {
    issuerDisplay.logo = issuerJson?.logoUrl
      ? { url: issuerJson?.logoUrl }
      : issuerJson?.image
      ? { url: typeof issuerJson.image === 'string' ? issuerJson.image : issuerJson.image.id }
      : undefined
  }

  // Issuer name from JFF
  if (!issuerDisplay.name) {
    issuerDisplay.name = issuerJson?.name
  }

  return processIssuerDisplay(openId4VcMetadata, issuerDisplay)
}

function getCredentialDisplay(
  credentialPayload: Record<string, unknown>,
  openId4VcMetadata?: OpenId4VcCredentialMetadata | null
): Partial<CredentialDisplay> {
  const credentialDisplay: Partial<CredentialDisplay> = {}

  if (openId4VcMetadata) {
    const openidCredentialDisplay = findDisplay<OpenIdCredentialDisplayItem>(openId4VcMetadata.credential.display)
    credentialDisplay.name = asString(openidCredentialDisplay?.name)
    credentialDisplay.description = asString(openidCredentialDisplay?.description)
    credentialDisplay.textColor = asString(openidCredentialDisplay?.text_color)
    credentialDisplay.backgroundColor = asString(openidCredentialDisplay?.background_color)
    credentialDisplay.backgroundImage = openidCredentialDisplay?.background_image && typeof openidCredentialDisplay.background_image === 'object'
      ? {
          url:
            asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).url) ??
            asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).uri),
          altText: asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).alt_text),
        }
      : undefined
    credentialDisplay.logo = openidCredentialDisplay?.logo && typeof openidCredentialDisplay.logo === 'object'
      ? {
          url: asString((openidCredentialDisplay.logo as OpenIdDisplayImage).url) ?? asString((openidCredentialDisplay.logo as OpenIdDisplayImage).uri),
          altText: asString((openidCredentialDisplay.logo as OpenIdDisplayImage).alt_text),
        }
      : undefined
    credentialDisplay.primary_overlay_attribute = asString(openidCredentialDisplay?.primary_overlay_attribute)
  }

  return credentialDisplay
}

function getW3cCredentialDisplay(
  credential: W3cCredentialJson,
  openId4VcMetadata?: OpenId4VcCredentialMetadata | null
) {
  const credentialDisplay: Partial<CredentialDisplay> = getCredentialDisplay(credential, openId4VcMetadata)

  // If openid metadata is not available, try to extract display metadata from the credential based on JFF metadata
  const jffCredential = credential as JffW3cCredentialJson

  if (!credentialDisplay.name) {
    credentialDisplay.name = jffCredential.name
  }

  // If there's no name for the credential, we extract it from the last type
  // and sanitize it. This is not optimal. But provides at least something.
  if (!credentialDisplay.name && jffCredential.type.length > 1) {
    const lastType = jffCredential.type[jffCredential.type.length - 1]
    credentialDisplay.name = lastType && !lastType.startsWith('http') ? sanitizeString(lastType) : undefined
  }

  // Use background color from the JFF credential if not provided by the OID4VCI metadata
  if (!credentialDisplay.backgroundColor && jffCredential.credentialBranding?.backgroundColor) {
    credentialDisplay.backgroundColor = jffCredential.credentialBranding.backgroundColor
  }

  return {
    ...credentialDisplay,
    // Last fallback, if there's really no name for the credential, we use a generic name
    name: credentialDisplay.name ?? 'Credential',
  }
}

function getSdJwtCredentialDisplay(
  credentialPayload: Record<string, unknown>,
  openId4VcMetadata?: OpenId4VcCredentialMetadata | null
) {
  const credentialDisplay: Partial<CredentialDisplay> = getCredentialDisplay(credentialPayload, openId4VcMetadata)

  if (!credentialDisplay.name && typeof credentialPayload.vct === 'string') {
    credentialDisplay.name = sanitizeString(credentialPayload.vct)
  }

  return {
    ...credentialDisplay,
    name: credentialDisplay.name ?? 'Credential',
  }
}

function getMdocCredentialDisplay(
  credentialPayload: Record<string, unknown>,
  openId4VcMetadata?: OpenId4VcCredentialMetadata | null
) {
  const credentialDisplay: Partial<CredentialDisplay> = {}

  if (openId4VcMetadata) {
    const openidCredentialDisplay = findDisplay<OpenIdCredentialDisplayItem>(openId4VcMetadata.credential.display)

    if (openidCredentialDisplay) {
      credentialDisplay.name = asString(openidCredentialDisplay.name)
      credentialDisplay.description = asString(openidCredentialDisplay.description)
      credentialDisplay.textColor = asString(openidCredentialDisplay.text_color)
      credentialDisplay.backgroundColor = asString(openidCredentialDisplay.background_color)

      if (openidCredentialDisplay.background_image && typeof openidCredentialDisplay.background_image === 'object') {
        credentialDisplay.backgroundImage = {
          url:
            asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).url) ??
            asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).uri),
          altText: asString((openidCredentialDisplay.background_image as OpenIdDisplayImage).alt_text),
        }
      }

      // NOTE: logo is used in issuer display (not sure if that's right though)
    }
  }

  // TODO: mdoc
  // If there's no name for the credential, we extract it from the last type
  // and sanitize it. This is not optimal. But provides at least something.
  // if (!credentialDisplay.name && typeof credentialPayload.vct === 'string') {
  //   credentialDisplay.name = sanitizeString(credentialPayload.vct)
  // }

  return {
    ...credentialDisplay,
    // Last fallback, if there's really no name for the credential, we use a generic name
    // TODO: use on-device AI to determine a name for the credential based on the credential data
    name: credentialDisplay.name ?? 'Credential',
  }
}

export interface DisplayImage {
  url?: string
  altText?: string
}

export interface CredentialMetadata {
  type: string
  issuer: string
  holder?: string
  validUntil?: string
  validFrom?: string
  issuedAt?: string
}

function safeCalculateJwkThumbprint(jwk: JwkJson): string | undefined {
  try {
    const thumbprint = TypedArrayEncoder.toBase64URL(
      Hasher.hash(
        JSON.stringify({ k: jwk.k, e: jwk.e, crv: jwk.crv, kty: jwk.kty, n: jwk.n, x: jwk.x, y: jwk.y }),
        'sha-256'
      )
    )
    return `urn:ietf:params:oauth:jwk-thumbprint:sha-256:${thumbprint}`
  } catch (e) {
    return undefined
  }
}

export function filterAndMapSdJwtKeys(sdJwtVcPayload: Record<string, unknown>) {
  type SdJwtVcPayload = {
    iss: string
    cnf: Record<string, unknown>
    vct: string
    iat?: number
    nbf?: number
    exp?: number
    [key: string]: unknown
  }
  // TODO: We should map these claims to nice format and names
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _sd_alg, _sd_hash, iss, vct, cnf, iat, exp, nbf, ...visibleProperties } = sdJwtVcPayload as SdJwtVcPayload

  const holder =
    typeof cnf?.kid === 'string'
      ? cnf.kid
      : cnf?.jwk
        ? safeCalculateJwkThumbprint(cnf.jwk as JwkJson)
        : undefined

  const credentialMetadata: CredentialMetadata = {
    type: vct,
    issuer: iss,
    holder,
  }

  if (iat) {
    credentialMetadata.issuedAt = formatDate(new Date(iat * 1000))
  }
  if (exp) {
    credentialMetadata.validUntil = formatDate(new Date(exp * 1000))
  }
  if (nbf) {
    credentialMetadata.validFrom = formatDate(new Date(nbf * 1000))
  }

  return {
    visibleProperties: Object.fromEntries(
      Object.entries(visibleProperties).map(([key, value]) => [key, recursivelyMapAttribues(value)])
    ),
    metadata: credentialMetadata,
    raw: {
      issuedAt: iat ? new Date(iat * 1000) : undefined,
      validUntil: exp ? new Date(exp * 1000) : undefined,
      validFrom: nbf ? new Date(nbf * 1000) : undefined,
    },
  }
}

export function getCredentialForDisplay(
  credentialRecord: W3cCredentialRecord | W3cV2CredentialRecord | SdJwtVcRecord | MdocRecord
): W3cCredentialDisplay {
  if (credentialRecord instanceof SdJwtVcRecord) {
    // FIXME: we should probably add a decode method on the SdJwtVcRecord
    // as you now need the agent context to decode the sd-jwt vc, while that's
    // not really needed
    const { disclosures, jwt } = decodeSdJwtSync(credentialRecord.encoded, (data, alg) => Hasher.hash(data, alg))
    const decodedPayload: Record<string, unknown> = getClaimsSync(jwt.payload, disclosures, (data, alg) =>
      Hasher.hash(data, alg)
    )

    const openId4VcMetadata = getOpenId4VcCredentialMetadata(credentialRecord)
    const issuerDisplay = getOpenId4VcIssuerDisplay(openId4VcMetadata)
    const credentialDisplay = getSdJwtCredentialDisplay(decodedPayload, openId4VcMetadata)

    const mapped = filterAndMapSdJwtKeys(decodedPayload)

    return {
      id: `sd-jwt-vc-${credentialRecord.id}` satisfies CredentialForDisplayId,
      createdAt: credentialRecord.createdAt,
      display: {
        ...credentialDisplay,
        issuer: issuerDisplay,
      },
      attributes: mapped.visibleProperties,
      metadata: mapped.metadata,
      claimFormat: ClaimFormat.SdJwtW3cVc,
      validUntil: mapped.raw.validUntil,
      validFrom: mapped.raw.validFrom,
      credentialSubject: openId4VcMetadata?.credential.credential_subject,
    }
  }

  if (credentialRecord instanceof MdocRecord) {
    const openId4VcMetadata = getOpenId4VcCredentialMetadata(credentialRecord)
    const issuerDisplay = getOpenId4VcIssuerDisplay(openId4VcMetadata)
    const credentialDisplay = getMdocCredentialDisplay({}, openId4VcMetadata)

    const mdocInstance = Mdoc.fromBase64Url(credentialRecord.encoded)
    const attributes = Object.fromEntries(
      Object.values(mdocInstance.issuerSignedNamespaces).flatMap((v) =>
        Object.entries(v).map(([key, value]) => [key, recursivelyMapAttribues(value)])
      )
    )

    return {
      id: `mdoc-${credentialRecord.id}` satisfies CredentialForDisplayId,
      createdAt: credentialRecord.createdAt,
      display: {
        ...credentialDisplay,
        issuer: issuerDisplay,
      },
      attributes,
      // TODO:
      metadata: {
        // holder: 'Unknown',
        issuer: 'Unknown',
        type: mdocInstance.docType,
      } satisfies CredentialMetadata,
      claimFormat: ClaimFormat.MsoMdoc,
      validUntil: mdocInstance.validityInfo.validUntil,
      validFrom: mdocInstance.validityInfo.validFrom,
      credentialSubject: openId4VcMetadata?.credential.credential_subject,
    }
  }

  if (credentialRecord instanceof W3cV2CredentialRecord) {
    const openId4VcMetadata = getOpenId4VcCredentialMetadata(credentialRecord)
    const issuerDisplay = getOpenId4VcIssuerDisplay(openId4VcMetadata)

    const firstCredential = credentialRecord.firstCredential as unknown as {
      resolvedCredential?: Record<string, unknown>
      claimFormat: ClaimFormat
    }
    const resolvedCredential = firstCredential.resolvedCredential ?? {}

    const credentialDisplay = getCredentialDisplay(resolvedCredential, openId4VcMetadata)

    const credentialSubjectRaw = (resolvedCredential as { credentialSubject?: unknown }).credentialSubject
    const credentialAttributes =
      Array.isArray(credentialSubjectRaw) ? ((credentialSubjectRaw[0] ?? {}) as Record<string, unknown>) : (credentialSubjectRaw as Record<string, unknown> | undefined)

    const issuerId = asString((resolvedCredential as { issuerId?: unknown }).issuerId)
    const subjectIds = (resolvedCredential as { credentialSubjectIds?: unknown }).credentialSubjectIds
    const holderId =
      Array.isArray(subjectIds) && typeof subjectIds[0] === 'string' ? (subjectIds[0] as string) : undefined

    const types = (resolvedCredential as { type?: unknown }).type
    const lastType =
      Array.isArray(types) && typeof types[types.length - 1] === 'string' ? (types[types.length - 1] as string) : undefined

    const issuanceDate = asString((resolvedCredential as { issuanceDate?: unknown }).issuanceDate)
    const expirationDate = asString((resolvedCredential as { expirationDate?: unknown }).expirationDate)

    return {
      id: `w3c-credential-${credentialRecord.id}` satisfies CredentialForDisplayId,
      createdAt: credentialRecord.createdAt,
      display: {
        ...credentialDisplay,
        name: credentialDisplay.name ?? 'Credential',
        issuer: issuerDisplay,
      },
      attributes: (credentialAttributes ?? {}) as any,
      metadata: {
        holder: holderId,
        issuer: issuerId ?? 'Unknown',
        type: lastType ?? 'Credential',
        issuedAt: issuanceDate ? formatDate(new Date(issuanceDate)) : undefined,
        validUntil: expirationDate ? formatDate(new Date(expirationDate)) : undefined,
        validFrom: issuanceDate ? formatDate(new Date(issuanceDate)) : undefined,
      } satisfies CredentialMetadata,
      claimFormat: firstCredential.claimFormat,
      validUntil: expirationDate ? new Date(expirationDate) : undefined,
      validFrom: issuanceDate ? new Date(issuanceDate) : undefined,
      credentialSubject: openId4VcMetadata?.credential.credential_subject,
    }
  }

  const firstCredential = credentialRecord.firstCredential
  const credential = firstCredential.jsonCredential as W3cCredentialJson

  const openId4VcMetadata = getOpenId4VcCredentialMetadata(credentialRecord)
  const issuerDisplay = getW3cIssuerDisplay(credential, openId4VcMetadata)
  const credentialDisplay = getW3cCredentialDisplay(credential, openId4VcMetadata)

  // to be implimented later support credential with multiple subjects
  const credentialAttributes = Array.isArray(credential.credentialSubject)
    ? credential.credentialSubject[0] ?? {}
    : credential.credentialSubject

  return {
    id: `w3c-credential-${credentialRecord.id}` satisfies CredentialForDisplayId,
    createdAt: credentialRecord.createdAt,
    display: {
      ...credentialDisplay,
      issuer: issuerDisplay,
    },
    credential,
    attributes: credentialAttributes,
    metadata: {
      holder: firstCredential.credentialSubjectIds[0],
      issuer: firstCredential.issuerId,
      type: firstCredential.type[firstCredential.type.length - 1],
      // VC v2 credentials use validFrom instead of issuanceDate
      issuedAt: firstCredential.issuanceDate
        ? formatDate(new Date(firstCredential.issuanceDate))
        : (firstCredential as any).validFrom
        ? formatDate(new Date((firstCredential as any).validFrom))
        : undefined,
      validUntil: (firstCredential.expirationDate || (firstCredential as any).validUntil)
        ? formatDate(new Date(firstCredential.expirationDate ?? (firstCredential as any).validUntil))
        : undefined,
      validFrom: (firstCredential as any).validFrom
        ? formatDate(new Date((firstCredential as any).validFrom))
        : undefined,
    } satisfies CredentialMetadata,
    claimFormat: firstCredential.claimFormat,
    validUntil: (firstCredential.expirationDate || (firstCredential as any).validUntil)
      ? new Date(firstCredential.expirationDate ?? (firstCredential as any).validUntil)
      : undefined,
    validFrom: (firstCredential.issuanceDate || (firstCredential as any).validFrom)
      ? new Date(firstCredential.issuanceDate ?? (firstCredential as any).validFrom)
      : undefined,
    credentialSubject: openId4VcMetadata?.credential.credential_subject,
  }
}

type MappedAttributesReturnType =
  | string
  | number
  | boolean
  | { [key: string]: MappedAttributesReturnType }
  | null
  | undefined
  | Array<MappedAttributesReturnType>
export function recursivelyMapAttribues(value: unknown): MappedAttributesReturnType {
  if (value instanceof Uint8Array) {
    const imageMimeType = detectImageMimeType(value)
    if (imageMimeType) {
      return `data:${imageMimeType};base64,${TypedArrayEncoder.toBase64(value)}`
    }

    // TODO: what to do with a buffer that is not an image?
    return TypedArrayEncoder.toUtf8String(value)
  }
  if (value === null || value === undefined || typeof value === 'number' || typeof value === 'boolean') return value

  if (value instanceof Date || (typeof value === 'string' && isDateString(value))) {
    // TODO: handle DateOnly (should be handled as time is 0 then)
    return formatDate(value)
  }
  if (typeof value === 'string') return value
  if (value instanceof Map) {
    return Object.fromEntries(Array.from(value.entries()).map(([key, value]) => [key, recursivelyMapAttribues(value)]))
  }
  if (Array.isArray(value)) return value.map(recursivelyMapAttribues)

  return Object.fromEntries(Object.entries(value).map(([key, value]) => [key, recursivelyMapAttribues(value)]))
}
