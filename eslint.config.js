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
  {
    // Lesson 26 (fonts): all text goes through the app's Text / TextInput so the typeface
    // is applied everywhere. The two wrappers opt out with an eslint-disable comment.
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message:
                "Import Text from '@/components/Text' and TextInput from '@/components/TextInput' (app typeface).",
            },
          ],
        },
      ],
    },
  },
]);
