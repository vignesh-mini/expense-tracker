// https://docs.expo.dev/guides/using-eslint/
//
// Flat config (SDK 53+). `eslint-config-expo` brings the React, React Native,
// TypeScript and import rules; Prettier runs as an ESLint rule so formatting
// problems show up in the same place as everything else (and `--fix` fixes them).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    // build output, source artwork, test coverage, and editor tooling that is not ours
    ignores: ['dist/*', 'design/*', 'coverage/*', '.github/*'],
  },
]);
