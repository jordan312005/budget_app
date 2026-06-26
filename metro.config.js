// Metro config customized for expo-sqlite on web.
//
// expo-sqlite runs in the browser via a WebAssembly build of SQLite (wa-sqlite)
// that persists to the Origin Private File System (OPFS). Two things are required
// for that to work:
//   1. `.wasm` must be treated as an asset so Metro bundles/serves it.
//   2. The page must be cross-origin isolated (COOP/COEP headers) so the worker
//      can use SharedArrayBuffer + OPFS.
// Native (iOS/Android) ignores all of this and uses the built-in SQLite.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm');

config.server = config.server || {};
const previousEnhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const wrapped = (req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    return middleware(req, res, next);
  };
  return previousEnhanceMiddleware ? previousEnhanceMiddleware(wrapped, server) : wrapped;
};

module.exports = config;
