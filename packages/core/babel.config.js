const presets = ['module:@react-native/babel-preset']
const plugins = [
  [
    'module-resolver',
    {
      root: ['.'],
      extensions: ['.tsx', 'ts'],
    },
  ],
]

if (process.env['ENV'] === 'prod') {
  plugins.push('transform-remove-console')
}

module.exports = {
  presets,
  plugins,
  overrides: [
    {
      // RN 0.77 ships Flow source in node_modules — strip Flow types
      test: /node_modules\/react-native\//,
      plugins: [
        ['@babel/plugin-transform-flow-strip-types', { allowDeclareFields: true }],
      ],
    },
  ],
}
