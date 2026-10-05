#!/usr/bin/env node
/**
 * Postinstall patch — fixes Expo SDK 57 bug expo#50153 (upstream fix expo#50244).
 *
 * Problem: `expo start` on web fails with
 *   "Worker chunk not found for: .../expo-sqlite/web/worker.ts"
 * because Metro's development bundles are lazy (includeAsyncPaths) and never
 * include worker dependencies in the graph, while the chunk serializer asserts
 * every worker dependency got a sealed chunk. expo-sqlite's web implementation
 * uses a web worker, so every web dev request 500s.
 *
 * Fix: skip worker-chunk gathering in lazy bundles — mirrors the merged
 * upstream patch (https://github.com/expo/expo/pull/50244).
 *
 * This script is idempotent and skips patching when the installed
 * @expo/metro-config no longer contains the bug.
 */

const fs = require('fs');
const path = require('path');

const target = path.join(
  __dirname,
  '..',
  'node_modules',
  '@expo',
  'metro-config',
  'build',
  'serializer',
  'serializeChunks.js'
);

if (!fs.existsSync(target)) {
  console.log('[patch-expo-worker] @expo/metro-config not found — skipping.');
  process.exit(0);
}

let source = fs.readFileSync(target, 'utf8');

if (source.includes('PATCH (upstream expo#50244')) {
  console.log('[patch-expo-worker] Already patched.');
  process.exit(0);
}

const buggy = `                const asyncChunks = gatherChunks(runtimePremodules, chunks, { test: pathToRegex(dependency.absolutePath) }, isWorker ? runtimePremodules : [], graph, options, true, isWorker);
                // Seal all chunks that are for web workers, as these must be self-sufficient chunks
                if (isWorker) {
                    (0, assert_1.default)(asyncChunks.size, \`Worker chunk not found for: \${dependency.absolutePath}\`);`;

const patched = `                // PATCH (upstream expo#50244, fixes expo#50153): In lazy development
                // bundles (includeAsyncPaths), Metro never adds async/worker deps to the
                // graph, so gatherChunks finds nothing and the worker assertion throws
                // "Worker chunk not found". Workers are served as their own dev-server
                // bundles there, so no worker chunk is needed in the entry chunk.
                if (isWorker && options.includeAsyncPaths) {
                    continue;
                }
                const asyncChunks = gatherChunks(runtimePremodules, chunks, { test: pathToRegex(dependency.absolutePath) }, isWorker ? runtimePremodules : [], graph, options, true, isWorker);
                // Seal all chunks that are for web workers, as these must be self-sufficient chunks
                if (isWorker) {
                    (0, assert_1.default)(asyncChunks.size, \`Worker chunk not found for: \${dependency.absolutePath}\`);`;

if (!source.includes(buggy)) {
  console.log(
    '[patch-expo-worker] Expected code not found — @expo/metro-config may already be fixed upstream. Skipping.'
  );
  process.exit(0);
}

fs.writeFileSync(target, source.replace(buggy, patched));
console.log('[patch-expo-worker] Applied expo#50244 worker-chunk fix to @expo/metro-config.');
