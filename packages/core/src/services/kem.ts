import 'react-native-get-random-values'

import type { DidCommBasicMessageRecord } from '@credo-ts/didcomm'
import EncryptedStorage from 'react-native-encrypted-storage'
import { Buffer } from 'buffer'
import { v4 as uuidv4 } from 'uuid'
import { createMlKem768 } from 'mlkem'

export const KEM_MESSAGE_TYPE = 'kem-key-exchange'
export const KEM_ALGORITHM = 'ML-KEM-768'
export const KEM_PROTOCOL_URI = 'https://essi.studio/kem-key-exchange/1.0'
const KEM_FEATURE_MATCH = 'https://essi.studio/kem-key-exchange/*'

const LOCAL_KEY_PREFIX = 'kem:local:'
const PEER_KEY_PREFIX = 'kem:peer:'

export interface KemKeypairRecord {
  kid: string
  publicKey: string // base64url
  secretKey: string // base64url
  algorithm: string
  createdAt: string
}

export interface KemPeerKeyRecord {
  kid: string
  publicKey: string // base64url
  algorithm: string
  receivedAt: string
}

export interface KemMessage {
  type: string
  kid: string
  publicKey: string
  algorithm?: string
  timestamp?: string
}

export interface KemAutoExchangeResult {
  supported: boolean
  action?: 'initiated' | 'accepted' | 'skipped'
}

type KemCapableAgent = {
  basicMessages: {
    sendMessage: (connectionId: string, message: string) => Promise<unknown>
    findAllByQuery: (query: Record<string, unknown>) => Promise<DidCommBasicMessageRecord[]>
  }
  discovery: {
    queryFeatures: (options: any) => Promise<any>
  }
}

export const toBase64Url = (bytes: Uint8Array): string => {
  const base64 = Buffer.from(bytes).toString('base64')
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export const isKemMessage = (content: string): boolean => {
  return tryParseKemMessage(content) !== null
}

export const tryParseKemMessage = (content: string): KemMessage | null => {
  try {
    const parsed = JSON.parse(content)
    if (parsed?.type !== KEM_MESSAGE_TYPE) return null
    if (!parsed?.kid || !parsed?.publicKey) return null
    return parsed as KemMessage
  } catch {
    return null
  }
}

export const syncPeerKemKeyFromMessages = async (
  agent: KemCapableAgent,
  connectionId: string
): Promise<KemPeerKeyRecord | null> => {
  const basicMessages = await agent.basicMessages.findAllByQuery({ connectionId })
  let latest: KemPeerKeyRecord | null = null

  for (const message of basicMessages) {
    if (message.role !== 'receiver') continue
    const kem = tryParseKemMessage(message.content)
    if (!kem) continue

    latest = {
      kid: kem.kid,
      publicKey: kem.publicKey,
      algorithm: kem.algorithm || KEM_ALGORITHM,
      receivedAt: kem.timestamp || message.createdAt?.toISOString?.() || new Date().toISOString(),
    }
  }

  if (latest) {
    const existing = await getPeerKemKey(connectionId)
    if (!existing || existing.kid !== latest.kid) {
      await storePeerKemKey(connectionId, latest)
    }
  }

  return latest
}

export const discoverKemSupport = async (
  agent: KemCapableAgent,
  connectionId: string,
  timeoutMs = 5000
): Promise<boolean> => {
  try {
    const result = await agent.discovery.queryFeatures({
      connectionId,
      protocolVersion: 'v2',
      queries: [{ featureType: 'protocol', match: KEM_FEATURE_MATCH }],
      awaitDisclosures: true,
      awaitDisclosuresTimeoutMs: timeoutMs,
    })

    const features = result?.features || []
    return features.some((f: any) => f.type === 'protocol' && f.id?.startsWith(KEM_PROTOCOL_URI))
  } catch {
    return false
  }
}

export const autoKemExchangeForConnection = async (
  agent: KemCapableAgent,
  connectionId: string
): Promise<KemAutoExchangeResult> => {
  const supported = await discoverKemSupport(agent, connectionId)
  if (!supported) return { supported, action: 'skipped' }

  await syncPeerKemKeyFromMessages(agent, connectionId)

  const local = await getLocalKemKeypair(connectionId)
  const peer = await getPeerKemKey(connectionId)

  if (peer && !local) {
    const keypair = await generateKemKeypair()
    await storeLocalKemKeypair(connectionId, keypair)
    await agent.basicMessages.sendMessage(connectionId, buildKemMessage(keypair))
    return { supported, action: 'accepted' }
  }

  if (!local) {
    const keypair = await generateKemKeypair()
    await storeLocalKemKeypair(connectionId, keypair)
    await agent.basicMessages.sendMessage(connectionId, buildKemMessage(keypair))
    return { supported, action: 'initiated' }
  }

  return { supported, action: 'skipped' }
}

export const getLocalKemKeypair = async (connectionId: string): Promise<KemKeypairRecord | null> => {
  const raw = await EncryptedStorage.getItem(`${LOCAL_KEY_PREFIX}${connectionId}`)
  if (!raw) return null
  try {
    return JSON.parse(raw) as KemKeypairRecord
  } catch {
    return null
  }
}

export const storeLocalKemKeypair = async (connectionId: string, keypair: KemKeypairRecord) => {
  await EncryptedStorage.setItem(`${LOCAL_KEY_PREFIX}${connectionId}`, JSON.stringify(keypair))
}

export const getPeerKemKey = async (connectionId: string): Promise<KemPeerKeyRecord | null> => {
  const raw = await EncryptedStorage.getItem(`${PEER_KEY_PREFIX}${connectionId}`)
  if (!raw) return null
  try {
    return JSON.parse(raw) as KemPeerKeyRecord
  } catch {
    return null
  }
}

export const storePeerKemKey = async (connectionId: string, peerKey: KemPeerKeyRecord) => {
  await EncryptedStorage.setItem(`${PEER_KEY_PREFIX}${connectionId}`, JSON.stringify(peerKey))
}

export const generateKemKeypair = async (): Promise<KemKeypairRecord> => {
  const kem = await createMlKem768()
  const generated = kem.generateKeyPair()

  let publicKey: Uint8Array
  let secretKey: Uint8Array

  if (Array.isArray(generated)) {
    [publicKey, secretKey] = generated
  } else {
    const kp = generated as { publicKey: Uint8Array; secretKey: Uint8Array }
    publicKey = kp.publicKey
    secretKey = kp.secretKey
  }

  return {
    kid: uuidv4(),
    publicKey: toBase64Url(publicKey),
    secretKey: toBase64Url(secretKey),
    algorithm: KEM_ALGORITHM,
    createdAt: new Date().toISOString(),
  }
}

export const buildKemMessage = (keypair: KemKeypairRecord): string => {
  return JSON.stringify({
    type: KEM_MESSAGE_TYPE,
    kid: keypair.kid,
    publicKey: keypair.publicKey,
    algorithm: keypair.algorithm || KEM_ALGORITHM,
    timestamp: new Date().toISOString(),
  })
}
