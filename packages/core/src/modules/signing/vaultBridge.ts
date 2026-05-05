// Bridge between the local PdfSigner and the @ajna-inc/signing DIDComm protocol.
//
// Since the @ajna-inc/vaults WASM module is unavailable on Metro/RN, this
// bridge transports PDF bytes via the SigningApi's "inline-base64" delivery
// strategy. The session record is the source of truth for state.
//
// Flow:
//   Owner    : requestSigning(pdfBytes, fields)  → SignableObject + InlineBase64 artifact
//   Signer   : on RequestSigning event → openForSigning() → sign locally → provideFinalArtifacts()
//   Owner    : on ArtifactsDelivered  → verify & save to filesystem
import { Buffer } from 'buffer'
import RNFS from 'react-native-fs'

import type { SigningField } from './types'
import { PdfSigner } from './PdfSigner'
import type { SigningKey } from './KeyManager'
import { stampSignaturesOnPdf } from './signatureStamper'
import { getSubtle } from './webcrypto'

const MEDIA_TYPE_PDF = 'application/pdf'
const SUITE_ID = 'pades-b-lta@1'

export interface SigningRequestPayload {
  /** Original (unsigned) PDF base64 */
  pdfBase64: string
  /** Owner-defined signing fields */
  fields: SigningField[]
  /** Display title */
  title: string
  /** Optional description */
  description?: string
}

export interface SignedArtifactPayload {
  /** Signed PDF base64 */
  signedPdfBase64: string
  /** SHA-256 digest of the signed PDF, base64 */
  digest: string
  signerName: string
  signedAt: string // ISO
}

async function sha256Base64(bytes: Uint8Array): Promise<string> {
  const subtle = getSubtle()
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const hash = await subtle.digest('SHA-256', ab)
  const u = new Uint8Array(hash)
  let bin = ''
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i])
  return globalThis.btoa(bin)
}

function uint8ToBase64(u: Uint8Array): string {
  return Buffer.from(u).toString('base64')
}
function base64ToUint8(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

function nowId(): string {
  return `so-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

/**
 * Owner: send a signing request over DIDComm with the PDF inline-base64.
 */
export async function requestSigning(
  agent: any,
  connectionId: string,
  pdfBytes: Uint8Array,
  payload: { fields: SigningField[]; title: string; description?: string }
): Promise<{ sessionId: string; objectId: string }> {
  const signing = (agent as any)?.modules?.signing
  if (!signing?.requestSigning) {
    throw new Error('@ajna-inc/signing module not registered on the agent')
  }
  const digest = await sha256Base64(pdfBytes)
  const requestPayload: SigningRequestPayload = {
    pdfBase64: uint8ToBase64(pdfBytes),
    fields: payload.fields,
    title: payload.title,
    description: payload.description,
  }
  const objectId = nowId()
  const session = await signing.requestSigning(connectionId, {
    object: {
      id: objectId,
      mediaType: MEDIA_TYPE_PDF,
      canonicalization: { method: 'pdf-incremental-update@1' },
      digest: { alg: 'sha-256', value: digest },
      displayHints: { title: payload.title, summary: payload.description },
      // Per-suite attachment: we piggy-back the original PDF + fields on the request.
      // The signer reads `displayHints.previewLinks[0]` as a marker; the full payload
      // is encoded as base64 of the JSON.
      previewLinks: [`data:application/json;base64,${Buffer.from(JSON.stringify(requestPayload)).toString('base64')}`],
    } as any,
    suite: {
      suite: SUITE_ID,
      keyBinding: { controller: 'self', proofPurpose: 'assertionMethod' },
    },
  })
  return { sessionId: session.sessionId, objectId }
}

/**
 * Decode the PDF + fields embedded in a SignableObject's previewLinks payload.
 */
export function decodeSigningRequest(object: any): SigningRequestPayload | null {
  try {
    const link: string | undefined = object?.displayHints?.previewLinks?.[0] || object?.previewLinks?.[0]
    if (!link || !link.startsWith('data:application/json;base64,')) return null
    const b64 = link.slice('data:application/json;base64,'.length)
    const json = Buffer.from(b64, 'base64').toString('utf8')
    return JSON.parse(json) as SigningRequestPayload
  } catch {
    return null
  }
}

/**
 * Resolve a SigningSessionRecord by either its protocol sessionId or its
 * BaseRecord id. `agent.modules.signing.getById` only accepts the record ID,
 * so for sessionId-based callers we fall back to a tag query.
 */
async function resolveSessionRecord(agent: any, idOrSessionId: string): Promise<any | null> {
  const signing = (agent as any)?.modules?.signing
  if (!signing) return null
  if (typeof signing.getById === 'function') {
    try {
      const direct = await signing.getById(idOrSessionId)
      if (direct) return direct
    } catch {
      // ignore and fall through
    }
  }
  if (typeof signing.findAllByQuery === 'function') {
    try {
      const matches = await signing.findAllByQuery({ sessionId: idOrSessionId })
      if (matches && matches.length > 0) return matches[0]
    } catch {
      // ignore
    }
  }
  if (typeof signing.getAll === 'function') {
    try {
      const all = await signing.getAll()
      const found = (all || []).find((r: any) => r?.sessionId === idOrSessionId || r?.id === idOrSessionId)
      if (found) return found
    } catch {
      // ignore
    }
  }
  return null
}

export { resolveSessionRecord }

/**
 * Signer: list pending signing requests where we are the signer.
 */
export async function listSigningInbox(
  agent: any
): Promise<Array<{ sessionId: string; connectionId?: string; object: any; createdAt?: Date }>> {
  const signing = (agent as any)?.modules?.signing
  if (!signing?.getAll) return []
  const sessions = await signing.getAll()
  return (sessions || [])
    .filter((s: any) => s?.role === 'signer' && (s?.state === 'request-received' || s?.state === 'consent-sent'))
    .map((s: any) => ({
      sessionId: s.sessionId,
      connectionId: s.connectionId,
      object: s.object,
      createdAt: s.createdAt,
    }))
}

/**
 * Signer: produce the signed PDF locally (visual stamp + PKCS#7) and send back as artifact.
 */
export async function signAndReturn(
  agent: any,
  sessionId: string,
  signingKey: SigningKey,
  completions: Record<string, string>,
  signerNameDisplay: string
): Promise<{ signedFilePath: string; digest: string }> {
  const signing = (agent as any)?.modules?.signing
  if (!signing) throw new Error('@ajna-inc/signing module not registered')
  const session: any = await resolveSessionRecord(agent, sessionId)
  if (!session) throw new Error(`Signing session ${sessionId} not found`)
  const requestPayload = decodeSigningRequest(session.object)
  if (!requestPayload) throw new Error('Signing request missing inline PDF payload')

  const pdfBytes = base64ToUint8(requestPayload.pdfBase64)

  // 1) Stamp the visual signature/initials/date/name on the PDF.
  const stamped = await stampSignaturesOnPdf(pdfBytes, requestPayload.fields, completions, signerNameDisplay)

  // 2) PKCS#7 detached signature.
  const signedPdf = await PdfSigner.signPdf(stamped, signingKey, {
    reason: 'Signed via ESSI Wallet',
    location: 'Mobile',
    contactInfo: signingKey.name,
  })

  const digest = await sha256Base64(signedPdf)

  // 3) Persist locally (so user can re-export later).
  const fileName = `signed-${sessionId}.pdf`
  const path = `${RNFS.DocumentDirectoryPath}/${fileName}`
  await RNFS.writeFile(path, uint8ToBase64(signedPdf), 'base64')

  // 4) Hand artifact bytes to the protocol — InlineBase64 strategy will encode it.
  if (signing?.provideFinalArtifacts) {
    try {
      await signing.provideFinalArtifacts(sessionId, {
        artifactData: signedPdf,
        artifactMimeType: MEDIA_TYPE_PDF,
      })
    } catch (err) {
      // Non-fatal: the file is saved locally; user can resend later.
      // eslint-disable-next-line no-console
      console.warn('[vaultBridge] provideFinalArtifacts failed:', err)
    }
  }

  return { signedFilePath: path, digest }
}

/**
 * Owner: pull the signed PDF artifact from a completed session.
 */
export async function fetchSignedArtifact(agent: any, sessionId: string): Promise<Uint8Array | null> {
  const session: any = await resolveSessionRecord(agent, sessionId)
  if (!session) return null
  const artifact = session?.artifacts?.find?.((a: any) => a?.type === SUITE_ID || a?.reference?.deliveryMethod)
  const dataB64 = artifact?.reference?.data
  if (typeof dataB64 === 'string' && dataB64.length > 0) {
    return base64ToUint8(dataB64)
  }
  if (artifact?.data) {
    // some impls return Buffer directly
    return new Uint8Array(artifact.data)
  }
  return null
}

/**
 * Owner: verify a signed PDF (structural CMS check via PdfSigner.verifySignature).
 */
export async function verifySignedPdf(pdfBytes: Uint8Array) {
  return PdfSigner.verifySignature(pdfBytes)
}

/** Save bytes to the user's documents directory. */
export async function savePdfToDocuments(pdfBytes: Uint8Array, fileName: string): Promise<string> {
  const path = `${RNFS.DocumentDirectoryPath}/${fileName}`
  await RNFS.writeFile(path, uint8ToBase64(pdfBytes), 'base64')
  return path
}

export const SUITE = SUITE_ID
export const PDF_MEDIA_TYPE = MEDIA_TYPE_PDF
