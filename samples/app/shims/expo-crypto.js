// Shim for expo-crypto in bare React Native (no Expo native modules).
// @credo-ts/react-native uses expo-crypto for digest/random.
// In bare RN we delegate to react-native-get-random-values + global crypto.

require('react-native-get-random-values')

module.exports = {
  getRandomValues: (arr) => globalThis.crypto.getRandomValues(arr),
  getRandomBytes: (size) => {
    const bytes = new Uint8Array(size)
    globalThis.crypto.getRandomValues(bytes)
    return bytes
  },
  digestStringAsync: async (algorithm, data) => {
    // Use SubtleCrypto if available
    const algo = algorithm === 'SHA-256' ? 'SHA-256' : algorithm === 'SHA-512' ? 'SHA-512' : algorithm
    const encoder = new TextEncoder()
    const buf = await globalThis.crypto.subtle.digest(algo, encoder.encode(data))
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
  },
  CryptoDigestAlgorithm: {
    SHA256: 'SHA-256',
    SHA384: 'SHA-384',
    SHA512: 'SHA-512',
  },
  CryptoEncoding: {
    HEX: 'hex',
    BASE64: 'base64',
  },
}
