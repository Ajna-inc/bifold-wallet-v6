/* eslint-disable import/no-extraneous-dependencies */
/* eslint-disable @typescript-eslint/no-var-requires */
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config')
const escape = require('escape-string-regexp')
const exclusionList = require('metro-config/src/defaults/exclusionList')
const path = require('path')

const packageDirs = [
  path.resolve(__dirname, '../../packages/core'),
  path.resolve(__dirname, '../../packages/oca'),
  path.resolve(__dirname, '../../packages/verifier'),
]

const watchFolders = [...packageDirs]
const appModules = path.join(__dirname, 'node_modules')
const cryptoShim = path.join(__dirname, 'shims/crypto.js')

const rootModules = path.resolve(__dirname, '../../node_modules')

const extraExclusionlist = [
  path.join(appModules, '@ajna-inc/payments'),
  // path.join(appModules, '@ajna-inc/vaults'),
  // Block root node_modules copies of DI-critical packages to prevent duplicate class identity
  path.join(rootModules, '@credo-ts'),
  path.join(rootModules, '@ajna-inc'),
  path.join(rootModules, 'tsyringe'),
  path.join(rootModules, '@openwallet-foundation'),
  path.join(rootModules, '@hyperledger'),
]
const extraNodeModules = {}

for (const packageDir of packageDirs) {
  const pak = require(path.join(packageDir, 'package.json'))
  const modules = Object.keys({
    ...pak.peerDependencies,
    ...pak.devDependencies,
  })
  extraExclusionlist.push(...modules.map((m) => path.join(packageDir, 'node_modules', m)))
  modules.reduce((acc, name) => {
    acc[name] = path.join(appModules, name)
    return acc
  }, extraNodeModules)
}

const {
  resolver: { sourceExts, assetExts },
} = getDefaultConfig()

const config = {
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
  resolver: {
    blacklistRE: exclusionList(extraExclusionlist.map((m) => new RegExp(`^${escape(m)}\\/.*$`))),
    extraNodeModules: extraNodeModules,
    assetExts: assetExts.filter((ext) => ext !== 'svg'),
    sourceExts: [...sourceExts, 'svg', 'cjs'],
    unstable_enablePackageExports: true,
    unstable_conditionNames: ['react-native', 'browser', 'import', 'require'],
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName === 'crypto' || moduleName === 'node:crypto') {
        return { filePath: cryptoShim, type: 'sourceFile' }
      }
      if (moduleName === 'node:path' || moduleName === 'node:fs' || moduleName === 'node:url') {
        return { filePath: path.join(__dirname, 'shims/node-empty.js'), type: 'sourceFile' }
      }
      if (moduleName === 'expo-crypto') {
        return { filePath: path.join(__dirname, 'shims/expo-crypto.js'), type: 'sourceFile' }
      }
      return context.resolveRequest(context, moduleName, platform)
    },
  },
  watchFolders,
}

module.exports = mergeConfig(getDefaultConfig(__dirname), config)
