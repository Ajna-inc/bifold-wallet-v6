// reflect-metadata MUST be first — tsyringe decorator metadata depends on Reflect.metadata
// being available before ANY @credo-ts or @ajna-inc module evaluates its class decorators
import 'reflect-metadata'
import 'react-native-url-polyfill/auto' // polyfill URL.search/searchParams for Hermes
import 'fast-text-encoding' // polyfill for TextEncoder and TextDecoder

// WebCrypto polyfill for PDF signing (pkijs/asn1js). Provides crypto.subtle so
// pkijs can sign/verify. quick-crypto's install() does `global.crypto = QuickCrypto`,
// where SubtleCrypto lives at `crypto.webcrypto.subtle` — our `webcrypto.ts` resolves
// either path. Must run before any module that imports pkijs.
import { install as installQuickCrypto } from 'react-native-quick-crypto'
installQuickCrypto()

import 'react-native-gesture-handler'
import '@formatjs/intl-getcanonicallocales/polyfill'
import '@formatjs/intl-locale/polyfill'
import '@formatjs/intl-pluralrules/polyfill'
import '@formatjs/intl-pluralrules/locale-data/en' // locale-data for en
import '@formatjs/intl-displaynames/polyfill'
import '@formatjs/intl-displaynames/locale-data/en' // locale-data for en
import '@formatjs/intl-listformat/polyfill'
import '@formatjs/intl-listformat/locale-data/en' // locale-data for en
import '@formatjs/intl-numberformat/polyfill'
import '@formatjs/intl-numberformat/locale-data/en' // locale-data for en
import '@formatjs/intl-relativetimeformat/polyfill'
import '@formatjs/intl-relativetimeformat/locale-data/en' // locale-data for en
import '@formatjs/intl-datetimeformat/polyfill'
import '@formatjs/intl-datetimeformat/locale-data/en' // locale-data for en
import '@formatjs/intl-datetimeformat/add-all-tz' // Add ALL tz data

//Used to decode base64 in sub-modules like openID4Vp, or any other decoder
import { decode, encode } from 'base-64'

if (!global.btoa) {
  global.btoa = encode
}

if (!global.atob) {
  global.atob = decode
}

import { Buffer } from 'buffer'

if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer
}

import { initLanguages, translationResources, createApp, MainContainer } from '@bifold/core'
import { AppRegistry, LogBox } from 'react-native'
import { container } from 'tsyringe'

import { name as appName } from './app.json'
import { AppContainer } from './container-imp'

LogBox.ignoreAllLogs()

initLanguages(translationResources)
const bifoldContainer = new MainContainer(container.createChildContainer()).init()
const appContainer = new AppContainer(bifoldContainer).init()
const App = createApp(appContainer)
AppRegistry.registerComponent(appName, () => App)
