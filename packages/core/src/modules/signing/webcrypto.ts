// pkijs CryptoEngine wired to react-native-quick-crypto's WebCrypto.
//
// quick-crypto's `install()` sets `global.crypto = QuickCrypto`, but the WebCrypto
// SubtleCrypto lives at `QuickCrypto.webcrypto.subtle`, not `QuickCrypto.subtle`.
// We resolve the subtle from either location to handle both polyfilled and
// native-WebCrypto environments.
import * as pkijs from 'pkijs'

let configured = false
let resolvedCrypto: any = null
let resolvedSubtle: any = null

function resolveCrypto(): { crypto: any; subtle: any } {
  if (resolvedCrypto && resolvedSubtle) return { crypto: resolvedCrypto, subtle: resolvedSubtle }
  const g: any = globalThis as any
  // 1) quick-crypto polyfilled root: global.crypto.webcrypto.subtle
  // 2) standard WebCrypto: global.crypto.subtle
  // 3) explicit fallback: try requiring the module
  let cryptoObj: any = g.crypto
  let subtle: any = cryptoObj?.subtle ?? cryptoObj?.webcrypto?.subtle
  if (!subtle) {
    try {
      // Lazy require so non-RN environments (jest) don't blow up
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const qc = require('react-native-quick-crypto')
      cryptoObj = qc?.default ?? qc
      subtle = cryptoObj?.webcrypto?.subtle ?? cryptoObj?.subtle
    } catch {
      // fall through
    }
  }
  if (!subtle) {
    throw new Error(
      '[signing] WebCrypto SubtleCrypto unavailable. Ensure react-native-quick-crypto is installed and its install() ' +
        'is called from app entry before any signing module loads.'
    )
  }
  resolvedCrypto = cryptoObj
  resolvedSubtle = subtle
  return { crypto: cryptoObj, subtle }
}

export function ensureCryptoEngine(): void {
  if (configured) return
  const { crypto: cryptoObj, subtle } = resolveCrypto()
  const engine = new pkijs.CryptoEngine({
    name: 'webcrypto',
    crypto: cryptoObj,
    subtle,
  }) as unknown as pkijs.ICryptoEngine
  pkijs.setEngine('webcrypto', cryptoObj as any, engine)
  configured = true
}

export function getSubtle(): SubtleCrypto {
  ensureCryptoEngine()
  return resolvedSubtle as SubtleCrypto
}

export function getRandomBytes(n: number): Uint8Array {
  ensureCryptoEngine()
  const arr = new Uint8Array(n)
  const c: any = resolvedCrypto
  if (typeof c?.getRandomValues === 'function') {
    c.getRandomValues(arr)
  } else if (typeof (globalThis as any).crypto?.getRandomValues === 'function') {
    ;(globalThis as any).crypto.getRandomValues(arr)
  } else {
    // last-ditch fallback — should not happen on mobile
    for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256)
  }
  return arr
}
