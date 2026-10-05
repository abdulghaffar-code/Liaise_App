const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// 1) Allow importing .sql migration files (Drizzle + Expo pattern).
config.resolver.sourceExts.push('sql');

// 2) expo-sqlite web worker imports wa-sqlite.wasm — required for web.
//    (expo-doctor applies this automatically; kept explicit here because we
//    maintain metro.config.js ourselves.)
config.resolver.assetExts.push('wasm');

// SQLite's web worker requires cross-origin isolation for SharedArrayBuffer.
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const enhanced = enhanceMiddleware ? enhanceMiddleware(middleware, server) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhanced(req, res, next);
  };
};

module.exports = config;
