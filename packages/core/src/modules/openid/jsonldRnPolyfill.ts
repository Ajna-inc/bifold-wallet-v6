import { sha1 } from '@noble/hashes/legacy'
import { sha256 } from '@noble/hashes/sha2'

let subtleInstalled = false
let loaderInstalled = false

/**
 * Install global.self alias and a pure-JS crypto.subtle.digest shim.
 *
 * Two problems solved here:
 * 1. In React Native/Hermes, `self` is not a global — rdf-canonize's
 *    MessageDigest-browser.js uses `self.crypto`, which evaluates to undefined.
 *    Aliasing global.self = global fixes this for all packages at once.
 * 2. react-native-quick-crypto installs AFTER this polyfill, so we provide a
 *    noble/hashes fallback for the brief window before native crypto is ready.
 *    After quick-crypto installs, self.crypto === global.crypto (native).
 *
 * Call order in index.js: reflect-metadata → this → react-native-quick-crypto
 */
export function installSubtleDigestPolyfill(): void {
  if (subtleInstalled) return

  const digest = async (
    algorithm: string | { name?: string },
    data: ArrayBuffer | ArrayBufferView
  ): Promise<ArrayBuffer> => {
    const algoName = typeof algorithm === 'string' ? algorithm : (algorithm?.name ?? '')
    const normalized = algoName.toUpperCase().replace(/-/g, '')
    const bytes =
      data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : new Uint8Array(
            (data as ArrayBufferView).buffer,
            (data as ArrayBufferView).byteOffset,
            (data as ArrayBufferView).byteLength
          )
    let out: Uint8Array
    if (normalized === 'SHA256') out = sha256(bytes)
    else if (normalized === 'SHA1') out = sha1(bytes)
    else throw new Error(`Unsupported digest algorithm: ${algoName}`)
    const ab = new ArrayBuffer(out.length)
    new Uint8Array(ab).set(out)
    return ab
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any
  // In React Native/Hermes, `self` is not defined — rdf-canonize uses `self.crypto`.
  // Aliasing self → global makes `self.crypto` resolve to `global.crypto` everywhere.
  if (!g.self) g.self = g
  if (!g.crypto) g.crypto = {}
  if (!g.crypto.subtle) g.crypto.subtle = {}
  if (typeof g.crypto.subtle.digest !== 'function') {
    g.crypto.subtle.digest = digest
  }

  subtleInstalled = true
}

/**
 * Register a fetch-based document loader as jsonld.documentLoaders.node.
 *
 * @ajna-inc/openbadges' contextPreprocessor calls jsonld.documentLoaders.node()
 * to reach the network. In React Native the node loader doesn't exist, so it
 * silently falls back to empty contexts and canonicalization fails. This
 * replaces it with a fetch-based loader so arbitrary @context URLs resolve.
 *
 * Call this just before any EddsaRdfc2022Cryptosuite.verify() call.
 */
export function installJsonLdRnLoader(): void {
  installSubtleDigestPolyfill()
  if (loaderInstalled) return

  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
  const jsonldNS = require('@digitalcredentials/jsonld') as any
  const jsonld = jsonldNS?.default ?? jsonldNS
  if (!jsonld?.documentLoaders) return
  if (typeof jsonld.documentLoaders.node === 'function') {
    loaderInstalled = true
    return
  }

  const fetchLoader = async (url: string) => {
    const response = await fetch(url, {
      headers: { Accept: 'application/ld+json, application/json' },
    })
    if (!response.ok) throw new Error(`Failed to fetch JSON-LD context ${url}: ${response.status}`)
    const document = await response.json()
    return { contextUrl: null, document, documentUrl: url }
  }

  jsonld.documentLoaders.node = () => fetchLoader
  loaderInstalled = true
}
