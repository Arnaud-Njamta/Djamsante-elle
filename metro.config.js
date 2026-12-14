// Configuration Metro : expo-sqlite sur le web (aperçu) charge un module WebAssembly.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');

module.exports = config;
