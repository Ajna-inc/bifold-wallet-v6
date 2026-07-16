// Empty shim for Node.js built-ins not available in React Native.
// Used by @ajna-inc/vaults WASM loader (vault_crypto.mjs) which is
// server-side only. The wallet uses DIDComm protocol for vault operations.
module.exports = {}
