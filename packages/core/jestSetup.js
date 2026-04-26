/* eslint-disable no-undef */
// eslint-disable-next-line import/no-extraneous-dependencies
import 'reflect-metadata'
import 'react-native-gesture-handler/jestSetup'
import mockRNCNetInfo from '@react-native-community/netinfo/jest/netinfo-mock.js'
import mockRNLocalize from 'react-native-localize/mock'
import mockRNDeviceInfo from 'react-native-device-info/jest/react-native-device-info-mock'

mockRNDeviceInfo.getVersion = jest.fn(() => '1')
mockRNDeviceInfo.getBuildNumber = jest.fn(() => '1')

// RN 0.77: safe-area-context mock triggers internal RN module resolution.
// Use inline mock to avoid the chain.
jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, right: 0, bottom: 0, left: 0 }
  const frame = { x: 0, y: 0, width: 390, height: 844 }
  return {
    SafeAreaProvider: jest.fn().mockImplementation(function SafeAreaProvider({ children }) { return children }),
    SafeAreaView: jest.fn().mockImplementation(function SafeAreaView({ children }) { return children }),
    useSafeAreaInsets: jest.fn().mockReturnValue(insets),
    useSafeAreaFrame: jest.fn().mockReturnValue(frame),
    SafeAreaInsetsContext: {
      Consumer: jest.fn().mockImplementation(function Consumer({ children }) { return children(insets) }),
    },
    initialWindowMetrics: { insets, frame },
  }
})
jest.mock('react-native-device-info', () => mockRNDeviceInfo)
jest.mock('@react-native-community/netinfo', () => mockRNCNetInfo)

// RN 0.77+: these internal modules were removed/moved — virtual mock
jest.mock('react-native/Libraries/Animated/NativeAnimatedHelper', () => ({}), { virtual: true })
jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter', () => {
  const NativeEventEmitter = jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeListeners: jest.fn(),
    removeSubscription: jest.fn(),
  }))
  return { __esModule: true, default: NativeEventEmitter, NativeEventEmitter }
}, { virtual: true })

jest.mock('react-native-localize', () => mockRNLocalize)
jest.mock('react-native-fs', () => ({}))
jest.mock('@hyperledger/anoncreds-react-native', () => ({}))
jest.mock('@openwallet-foundation/askar-react-native', () => ({ askar: {} }))
jest.mock('@hyperledger/indy-vdr-react-native', () => ({}))
jest.mock('react-native-permissions', () => ({
  PERMISSIONS: { ANDROID: { CAMERA: 'android.permission.CAMERA' }, IOS: { CAMERA: 'ios.permission.CAMERA' } },
  RESULTS: { GRANTED: 'granted', DENIED: 'denied', BLOCKED: 'blocked', UNAVAILABLE: 'unavailable', LIMITED: 'limited' },
  check: jest.fn().mockResolvedValue('granted'),
  request: jest.fn().mockResolvedValue('granted'),
  openSettings: jest.fn(),
}))
jest.mock('react-native-vision-camera', () => {
  return require('./__mocks__/custom/react-native-camera')
})

// Mock react-native-svg for snapshot tests
jest.mock('react-native-svg', () => {
  const React = require('react')
  function makeMock(name) {
    return jest.fn().mockImplementation(function MockComponent(props) {
      return React.createElement(name, props, props.children)
    })
  }
  return {
    __esModule: true,
    default: makeMock('Svg'),
    Svg: makeMock('Svg'),
    Path: makeMock('Path'),
    Defs: makeMock('Defs'),
    LinearGradient: makeMock('LinearGradient'),
    RadialGradient: makeMock('RadialGradient'),
    Stop: makeMock('Stop'),
    Rect: makeMock('Rect'),
    Circle: makeMock('Circle'),
    G: makeMock('G'),
    SvgXml: makeMock('SvgXml'),
  }
})

// Mock react-native-toast-message
jest.mock('react-native-toast-message', () => ({
  show: jest.fn(),
  hide: jest.fn(),
}))

// Mock react-native-config
jest.mock('react-native-config', () => ({
  MEDIATOR_URL: 'https://test.mediator.url',
  ESSI_BACKEND_URL: 'http://localhost:3002',
}))

// Mock kanon
jest.mock('kanon-react-native', () => ({
  KanonModule: jest.fn(),
  KanonModuleConfig: jest.fn(),
  KanonAnonCredsRegistry: jest.fn(),
  KanonDIDRegistrar: jest.fn(),
  KanonDIDResolver: jest.fn(),
  EthereumLedgerService: jest.fn(),
}))

// Fix timezone issues in tests
process.env.TZ = 'UTC'
// Freeze "now" without enabling fake timers (prevents act() overlaps)
const FIXED_NOW = new Date('2024-01-01T00:00:00Z').valueOf()
let dateNowSpy

beforeAll(() => {
  dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => FIXED_NOW)
})

afterAll(() => {
  if (dateNowSpy) dateNowSpy.mockRestore()
})
