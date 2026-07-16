// Web Crypto API type declarations for React Native environment.
// These are standard browser types not included in es2021 lib but used
// by the pkijs-based PDF signing module.

declare type JsonWebKey = {
  alg?: string
  crv?: string
  d?: string
  dp?: string
  dq?: string
  e?: string
  ext?: boolean
  k?: string
  key_ops?: string[]
  kty?: string
  n?: string
  oth?: RsaOtherPrimesInfo[]
  p?: string
  q?: string
  qi?: string
  use?: string
  x?: string
  y?: string
}

declare type RsaOtherPrimesInfo = {
  d?: string
  r?: string
  t?: string
}

declare type KeyUsage =
  | 'decrypt'
  | 'deriveBits'
  | 'deriveKey'
  | 'encrypt'
  | 'sign'
  | 'unwrapKey'
  | 'verify'
  | 'wrapKey'

declare type KeyFormat = 'jwk' | 'pkcs8' | 'raw' | 'spki'
declare type KeyType = 'private' | 'public' | 'secret'

declare interface CryptoKey {
  readonly algorithm: KeyAlgorithm
  readonly extractable: boolean
  readonly type: KeyType
  readonly usages: KeyUsage[]
}

declare interface KeyAlgorithm {
  name: string
}

declare interface CryptoKeyPair {
  privateKey: CryptoKey
  publicKey: CryptoKey
}

declare interface RsaKeyGenParams extends Algorithm {
  modulusLength: number
  publicExponent: BigInteger
}

declare interface RsaHashedKeyGenParams extends RsaKeyGenParams {
  hash: HashAlgorithmIdentifier
}

declare interface EcKeyGenParams extends Algorithm {
  namedCurve: NamedCurve
}

declare interface RsaHashedImportParams extends Algorithm {
  hash: HashAlgorithmIdentifier
}

declare interface EcKeyImportParams extends Algorithm {
  namedCurve: NamedCurve
}

declare type HashAlgorithmIdentifier = AlgorithmIdentifier
declare type AlgorithmIdentifier = Algorithm | string
declare type NamedCurve = string
declare type BigInteger = Uint8Array

declare interface Algorithm {
  name: string
  [key: string]: unknown
}

declare interface SubtleCrypto {
  decrypt(algorithm: AlgorithmIdentifier, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>
  deriveBits(algorithm: AlgorithmIdentifier, baseKey: CryptoKey, length: number): Promise<ArrayBuffer>
  deriveKey(algorithm: AlgorithmIdentifier, baseKey: CryptoKey, derivedKeyType: AlgorithmIdentifier, extractable: boolean, keyUsages: KeyUsage[]): Promise<CryptoKey>
  digest(algorithm: AlgorithmIdentifier, data: BufferSource): Promise<ArrayBuffer>
  encrypt(algorithm: AlgorithmIdentifier, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>
  exportKey(format: 'jwk', key: CryptoKey): Promise<JsonWebKey>
  exportKey(format: KeyFormat, key: CryptoKey): Promise<ArrayBuffer>
  generateKey(algorithm: RsaHashedKeyGenParams | EcKeyGenParams | Algorithm, extractable: boolean, keyUsages: KeyUsage[]): Promise<CryptoKeyPair | CryptoKey>
  importKey(format: 'jwk', keyData: JsonWebKey, algorithm: AlgorithmIdentifier, extractable: boolean, keyUsages: KeyUsage[]): Promise<CryptoKey>
  importKey(format: KeyFormat, keyData: BufferSource, algorithm: AlgorithmIdentifier, extractable: boolean, keyUsages: KeyUsage[]): Promise<CryptoKey>
  sign(algorithm: AlgorithmIdentifier, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>
  unwrapKey(format: KeyFormat, wrappedKey: BufferSource, unwrappingKey: CryptoKey, unwrapAlgorithm: AlgorithmIdentifier, unwrappedKeyAlgorithm: AlgorithmIdentifier, extractable: boolean, keyUsages: KeyUsage[]): Promise<CryptoKey>
  verify(algorithm: AlgorithmIdentifier, key: CryptoKey, signature: BufferSource, data: BufferSource): Promise<boolean>
  wrapKey(format: KeyFormat, key: CryptoKey, wrappingKey: CryptoKey, wrapAlgorithm: AlgorithmIdentifier): Promise<ArrayBuffer>
}

declare type BufferSource = ArrayBufferView | ArrayBuffer
