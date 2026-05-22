// MMKV-backed encrypted key store. Mirrors the web IndexedDBStore shape
// (encryptedPrivateKey/iv/salt) so PKCS#12 import/export from web is
// byte-identical and round-trips cleanly. Each key is wrapped with
// PBKDF2(password, salt) → AES-GCM, exactly like the web implementation.
import { createMMKV, type MMKV } from 'react-native-mmkv'
import { getSubtle, getRandomBytes } from './webcrypto'

const KEYS_INDEX_NAME = 'signing.keys.index'
const KEY_PREFIX = 'signing.keys.'

const storage: MMKV = createMMKV({ id: 'essi-signing-keys' })

export interface StoredKeyData {
  id: string
  name: string
  algorithm: string
  createdAt: string // ISO
  expiresAt: string // ISO
  encryptedPrivateKey: string // base64 (AES-GCM ciphertext of JWK JSON)
  certificate: string // PEM
  iv: string // base64 (12 bytes)
  salt: string // base64 (16 bytes)
}

const enc = new TextEncoder()
const dec = new TextDecoder()

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return globalThis.btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = globalThis.atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = getSubtle()
  const passwordKey = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

async function encryptData(data: string, password: string): Promise<{ encrypted: string; iv: string; salt: string }> {
  const subtle = getSubtle()
  const salt = getRandomBytes(16)
  const iv = getRandomBytes(12)
  const key = await deriveKey(password, salt)
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv: ivBuf }, key, enc.encode(data))
  return {
    encrypted: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
  }
}

async function decryptData(encryptedB64: string, ivB64: string, saltB64: string, password: string): Promise<string> {
  const subtle = getSubtle()
  const encrypted = base64ToBytes(encryptedB64)
  const iv = base64ToBytes(ivB64)
  const salt = base64ToBytes(saltB64)
  const key = await deriveKey(password, salt)
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const ctBuf = encrypted.buffer.slice(encrypted.byteOffset, encrypted.byteOffset + encrypted.byteLength) as ArrayBuffer
  const decrypted = await subtle.decrypt({ name: 'AES-GCM', iv: ivBuf }, key, ctBuf)
  return dec.decode(decrypted)
}

function readIndex(): string[] {
  const raw = storage.getString(KEYS_INDEX_NAME)
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function writeIndex(ids: string[]): void {
  storage.set(KEYS_INDEX_NAME, JSON.stringify(ids))
}

export const KeyStore = {
  async saveKey(
    id: string,
    name: string,
    algorithm: string,
    privateKeyJwk: JsonWebKey,
    certificatePem: string,
    createdAt: Date,
    expiresAt: Date,
    password: string
  ): Promise<void> {
    const { encrypted, iv, salt } = await encryptData(JSON.stringify(privateKeyJwk), password)
    const record: StoredKeyData = {
      id,
      name,
      algorithm,
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      encryptedPrivateKey: encrypted,
      certificate: certificatePem,
      iv,
      salt,
    }
    storage.set(KEY_PREFIX + id, JSON.stringify(record))
    const ids = readIndex()
    if (!ids.includes(id)) {
      ids.push(id)
      writeIndex(ids)
    }
  },

  listKeys(): Array<Omit<StoredKeyData, 'encryptedPrivateKey' | 'iv' | 'salt'>> {
    const ids = readIndex()
    const out: Array<Omit<StoredKeyData, 'encryptedPrivateKey' | 'iv' | 'salt'>> = []
    for (const id of ids) {
      const raw = storage.getString(KEY_PREFIX + id)
      if (!raw) continue
      try {
        const k: StoredKeyData = JSON.parse(raw)
        out.push({
          id: k.id,
          name: k.name,
          algorithm: k.algorithm,
          createdAt: k.createdAt,
          expiresAt: k.expiresAt,
          certificate: k.certificate,
        })
      } catch {
        // skip corrupted record
      }
    }
    return out
  },

  async getKey(
    id: string,
    password: string
  ): Promise<{ privateKeyJwk: JsonWebKey; certificate: string; name: string; algorithm: string } | null> {
    const raw = storage.getString(KEY_PREFIX + id)
    if (!raw) return null
    let record: StoredKeyData
    try {
      record = JSON.parse(raw)
    } catch (e) {
      throw new Error(`Key record for id "${id}" is corrupted and cannot be read. You may need to re-import the key.`)
    }
    let decryptedJwk: string
    try {
      decryptedJwk = await decryptData(record.encryptedPrivateKey, record.iv, record.salt, password)
    } catch {
      throw new Error('Invalid password or corrupted key data')
    }
    return {
      privateKeyJwk: JSON.parse(decryptedJwk) as JsonWebKey,
      certificate: record.certificate,
      name: record.name,
      algorithm: record.algorithm,
    }
  },

  deleteKey(id: string): void {
    storage.remove(KEY_PREFIX + id)
    const ids = readIndex().filter((i) => i !== id)
    writeIndex(ids)
  },

  hasKeys(): boolean {
    return readIndex().length > 0
  },

  clearAll(): void {
    const ids = readIndex()
    for (const id of ids) storage.remove(KEY_PREFIX + id)
    storage.remove(KEYS_INDEX_NAME)
  },
}
