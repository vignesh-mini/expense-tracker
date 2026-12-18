/**
 * Lesson 30: the security-rules tests run against the Firestore EMULATOR, not
 * the app's jest-expo preset, so they get their own config. `npm run test:rules`
 * starts the emulator, runs this, and stops it; plain `npm test` ignores the folder.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/rules-tests'],
  testMatch: ['**/*.test.js'],
  testTimeout: 20000,
};
