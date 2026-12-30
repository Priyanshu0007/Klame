const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Test builds take `open-picker.e2e.ts` instead of `open-picker.ts`, and so on.
if (process.env.KLAME_E2E === '1') config.resolver.sourceExts.unshift('e2e.ts');

module.exports = config;
