// Shim for node:crypto in React Native
// @ajna-inc/signing uses webcrypto from node:crypto for InlineBase64Strategy.
// In React Native, we use the global crypto provided by react-native-get-random-values.

// Ensure polyfill is loaded
require('react-native-get-random-values')

module.exports = {
  webcrypto: globalThis.crypto,
  randomUUID: () => globalThis.crypto.randomUUID(),
  randomBytes: (size) => {
    const bytes = new Uint8Array(size)
    globalThis.crypto.getRandomValues(bytes)
    return bytes
  },
  createHash: () => {
    throw new Error('node:crypto createHash not available in React Native — use @credo-ts/core Hasher instead')
  },
}
