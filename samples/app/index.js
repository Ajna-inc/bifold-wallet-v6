// reflect-metadata MUST be first — tsyringe decorator metadata depends on Reflect.metadata
// being available before ANY @credo-ts or @ajna-inc module evaluates its class decorators
require('reflect-metadata')

// Pure-JS crypto.subtle.digest shim — must run before any module that loads
// @digitalcredentials/jsonld. jsonld.esm.js captures `self.crypto` at module-scope
// eval time; this ensures it is already set when that happens.
require('../../packages/core/src/modules/openid/jsonldRnPolyfill').installSubtleDigestPolyfill()

// WebCrypto polyfill — overwrites global.crypto with the native QuickCrypto implementation.
require('react-native-quick-crypto').install()

require('react-native-url-polyfill/auto') // polyfill URL.search/searchParams for Hermes
require('fast-text-encoding') // polyfill for TextEncoder and TextDecoder
require('react-native-gesture-handler')

require('@formatjs/intl-getcanonicallocales/polyfill')
require('@formatjs/intl-locale/polyfill')
require('@formatjs/intl-pluralrules/polyfill')
require('@formatjs/intl-pluralrules/locale-data/en')
require('@formatjs/intl-displaynames/polyfill')
require('@formatjs/intl-displaynames/locale-data/en')
require('@formatjs/intl-listformat/polyfill')
require('@formatjs/intl-listformat/locale-data/en')
require('@formatjs/intl-numberformat/polyfill')
require('@formatjs/intl-numberformat/locale-data/en')
require('@formatjs/intl-relativetimeformat/polyfill')
require('@formatjs/intl-relativetimeformat/locale-data/en')
require('@formatjs/intl-datetimeformat/polyfill')
require('@formatjs/intl-datetimeformat/locale-data/en')
require('@formatjs/intl-datetimeformat/add-all-tz')

const { decode, encode } = require('base-64')

if (!global.btoa) {
  global.btoa = encode
}
if (!global.atob) {
  global.atob = decode
}

const { Buffer } = require('buffer')

if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer
}

// react-native-quick-base64 native module may not be linked; provide JS fallback
// so SD-JWT-VC validation (which calls global.base64ToArrayBuffer) doesn't crash
if (typeof global.base64ToArrayBuffer !== 'function') {
  global.base64ToArrayBuffer = (base64) => {
    const buf = Buffer.from(base64, 'base64')
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  }
}
if (typeof global.base64FromArrayBuffer !== 'function') {
  global.base64FromArrayBuffer = (buffer, urlSafe = false) => {
    const encoding = urlSafe ? 'base64url' : 'base64'
    return Buffer.from(buffer).toString(encoding)
  }
}

const { initLanguages, translationResources, createApp, MainContainer } = require('@bifold/core')
const { AppRegistry, LogBox } = require('react-native')
const { container } = require('tsyringe')
const { name: appName } = require('./app.json')
const { AppContainer } = require('./container-imp')

LogBox.ignoreAllLogs()

initLanguages(translationResources)
const bifoldContainer = new MainContainer(container.createChildContainer()).init()
const appContainer = new AppContainer(bifoldContainer).init()
const App = createApp(appContainer)
AppRegistry.registerComponent(appName, () => App)
