// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Plan 77: .expo/ holds generated route types, not our code.
    ignores: ['dist/*', '.expo/**'],
  },
  {
    // Plan 77: these two files are pinned byte-for-byte by test/native-twins.test.ts (plan 72, v1.0 freeze),
    // so their plain "'" in JSX text stays. It renders correctly; the rule only guards against typos.
    files: ['src/features/staff/components/StatCard.web.tsx', 'src/features/staff/components/StatCard.tsx'],
    rules: { 'react/no-unescaped-entities': 'off' },
  },
  {
    // Plan 77: server.js is the plain Node (CommonJS) server for the Docker web image.
    files: ['server.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { __dirname: 'readonly', __filename: 'readonly', require: 'readonly', module: 'writable', process: 'readonly', console: 'readonly' },
    },
  },
]);
