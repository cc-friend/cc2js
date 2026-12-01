/*
 * The shared esbuild service. Both pipelines need it — transpile() for the old
 * single-bundle shape, bundleGraph() for the code-split ESM shape — so the
 * choice of build and the one-time setup live here.
 *
 * Native esbuild first, esbuild-wasm as the fallback. The native Go binary is
 * an optional dependency: it is fast and has no memory ceiling, which matters
 * since re-bundling a recent code-split release (3500+ modules) needs more than
 * the 4 GB a 32-bit WebAssembly instance can address, so esbuild-wasm dies with
 * "out of memory". But the native binary may be missing (optional deps skipped,
 * unsupported platform) or unable to run — on older macOS (10.15–11) it refuses
 * to load since it links macOS 12+ symbols. Then esbuild-wasm keeps cc2js
 * working anywhere Node 18+ runs, just slower and only for releases that fit.
 *
 * Both packages have the same API. esbuild-wasm needs a one-time initialize()
 * (once per process); in Node it auto-loads its own bundled esbuild.wasm — the
 * wasmURL/wasmModule/worker options are browser-only and throw here.
 *
 * CC2JS_FORCE_WASM=1 skips the native build, e.g. to test the fallback.
 */
type Esbuild = typeof import('esbuild-wasm');

export type EsbuildFlavor = 'native' | 'wasm';

function load(): { esbuild: Esbuild; flavor: EsbuildFlavor } {
  if (!process.env.CC2JS_FORCE_WASM) {
    try {
      const native: Esbuild = require('esbuild');
      native.transformSync('1'); // throws if the binary is missing or cannot run
      return { esbuild: native, flavor: 'native' };
    } catch {
      // fall through to esbuild-wasm
    }
  }
  return { esbuild: require('esbuild-wasm'), flavor: 'wasm' };
}

const loaded = load();
const esbuild = loaded.esbuild;

/** which esbuild build is in use: the native binary or the WebAssembly fallback */
export const esbuildFlavor: EsbuildFlavor = loaded.flavor;

let ready: Promise<void> | undefined;

export function ensureReady(): Promise<void> {
  if (!ready) ready = esbuildFlavor === 'wasm' ? esbuild.initialize({}) : Promise.resolve();
  return ready;
}

export { esbuild };
